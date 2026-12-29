import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEdge, type Edge } from "../dev/edge.ts";
import { contribute, fetchRarity } from "../src/api/client.ts";

let edge: Edge;
beforeEach(() => {
  edge = createEdge();
});
afterEach(() => vi.unstubAllGlobals());

const send = (body: unknown, ip = "1.1.1.1") =>
  edge.fetch("/api/contribute", { method: "POST", body: JSON.stringify(body), ip });
const rarity = async (b: number[]) => (await edge.fetch(`/api/rarity?b=${b.join(",")}`)).json();
const rows = (table: string) => edge.db.prepare(`SELECT * FROM ${table}`).all();
const A = [1, 2, 3, 4, 5, 6, 7, 8];
const B = [9, 0, 9, 0, 9, 0, 9, 0];

describe("rarity", () => {
  it("reports a healthy database", async () => {
    expect(await (await edge.fetch("/api/health")).json()).toEqual({ db: "ok" });
  });

  it("falls back to the flat prior when nobody has contributed", async () => {
    expect(await rarity(A)).toEqual({ total: 0, oneIn: 1e8, tier: "mythic" });
  });

  it("calls a common profile less rare than an unusual one", async () => {
    for (let i = 0; i < 60; i++) await send({ consent: true, buckets: A }, `10.0.0.${i}`);
    const common = await rarity(A);
    const unusual = await rarity(B);
    expect(common.total).toBe(60);
    expect(common.oneIn).toBeLessThan(unusual.oneIn);
    // (60 + 20) / (60 + 200) per trait, by hand.
    expect(common.oneIn).toBe(Math.round((260 / 80) ** 8));
  });

  it("rejects anything that is not eight digits", async () => {
    for (const b of [
      "",
      "1,2,3",
      "1,2,3,4,5,6,7,10",
      "1,2,3,4,5,6,7,-1",
      "1,2,3,4,5,6,7,1.5",
      "a,b,c,d,e,f,g,h",
    ]) {
      expect((await edge.fetch(`/api/rarity?b=${b}`)).status, b).toBe(400);
    }
  });
});

describe("contributing", () => {
  it("requires explicit consent", async () => {
    for (const consent of [undefined, false, "true", 1]) {
      expect((await send({ consent, buckets: A })).status).toBe(400);
    }
    expect(rows("totals")).toEqual([]);
  });

  it("counts the contribution and stores counters only", async () => {
    const res = await send({ consent: true, buckets: A });
    expect(res.status).toBe(201);
    expect((await res.json()).total).toBe(1);
    expect(rows("trait_counts")).toEqual(A.map((bucket, trait) => ({ trait, bucket, n: 1 })));
    const [hit] = rows("ip_hits") as { ip_hash: string }[];
    expect(hit.ip_hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("stops the sixth contribution of a day from one address with 429", async () => {
    for (let i = 0; i < 5; i++) expect((await send({ consent: true, buckets: A })).status).toBe(201);
    expect((await send({ consent: true, buckets: A })).status).toBe(429);
    expect((await send({ consent: true, buckets: A }, "2.2.2.2")).status).toBe(201);
    expect((await rarity(A)).total).toBe(6);
  });

  it("rejects malformed and oversized bodies", async () => {
    const raw = (body: string) => edge.fetch("/api/contribute", { method: "POST", body });
    expect((await raw("{")).status).toBe(400);
    expect((await raw(JSON.stringify({ consent: true, buckets: A, pad: "x".repeat(5000) }))).status).toBe(
      400,
    );
    expect((await send({ consent: true, buckets: [1, 2, 3] })).status).toBe(400);
  });
});

describe("client", () => {
  it("talks to the worker and maps failures to plain reasons", async () => {
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) =>
      edge.fetch(path, { ...init, ip: "3.3.3.3" }),
    );
    expect(await fetchRarity(A)).toMatchObject({ ok: true, value: { tier: "mythic" } });
    for (let i = 0; i < 5; i++) expect((await contribute(A)).ok).toBe(true);
    expect(await contribute(A)).toEqual({ ok: false, reason: "limit" });
    expect(await fetchRarity([1])).toEqual({ ok: false, reason: "rejected" });
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("no network")));
    expect(await fetchRarity(A)).toEqual({ ok: false, reason: "offline" });
    vi.stubGlobal("fetch", async () => new Response("<html>", { status: 200 }));
    expect(await fetchRarity(A)).toEqual({ ok: false, reason: "offline" });
  });
});

describe("simultaneous friend ratings", () => {
  it("all count, even when they arrive at the same moment", async () => {
    const { id, ownerKey } = await (await edge.fetch("/api/cards", { method: "POST", ip: "owner" })).json();
    const ratings = [88, 85, 30, 20, 50, 75, 72, 95];
    const replies = await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        edge.fetch(`/api/cards/${id}/ratings`, {
          method: "POST",
          body: JSON.stringify({ ratings }),
          ip: `friend-${i}`,
        }),
      ),
    );
    expect(replies.map((r) => r.status)).toEqual(new Array(12).fill(201));
    const card = await (
      await edge.fetch(`/api/cards/${id}`, { headers: { "x-owner-key": ownerKey } })
    ).json();
    expect(card).toMatchObject({ n: 12, means: ratings });
  });
});
