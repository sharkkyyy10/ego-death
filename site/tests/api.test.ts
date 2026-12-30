import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEdge, type Edge, headerRules } from "../dev/edge.ts";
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

describe("friend answers stay private", () => {
  const open = async (ip = "owner") =>
    (await (await edge.fetch("/api/cards", { method: "POST", ip })).json()) as {
      id: string;
      ownerKey: string;
    };
  const rate = (id: string, value: number, ip: string) =>
    edge.fetch(`/api/cards/${id}/ratings`, {
      method: "POST",
      body: JSON.stringify({ ratings: new Array(8).fill(value) }),
      ip,
    });
  const view = async ({ id, ownerKey }: { id: string; ownerKey: string }) =>
    (await edge.fetch(`/api/cards/${id}`, { headers: { "x-owner-key": ownerKey } })).json();

  it("the averages move only after every third answer, so no answer can be worked out", async () => {
    const card = await open();
    const seen: unknown[] = [];
    for (const [i, v] of [0, 30, 60, 100, 100, 100, 0].entries()) {
      await rate(card.id, v, `f${i}`);
      const { n, counted, means } = await view(card);
      seen.push([n, counted, means?.[0] ?? null]);
    }
    expect(seen).toEqual([
      [1, 0, null],
      [2, 0, null],
      [3, 3, 30],
      [4, 3, 30],
      [5, 3, 30],
      [6, 6, 65],
      [7, 6, 65],
    ]);
  });

  it("the database contains neither the card number nor a hash that can be searched for an address", async () => {
    const card = await open("9.8.7.6");
    await rate(card.id, 50, "9.8.7.6");
    const dump = JSON.stringify(["cards", "card_raters", "card_released", "ip_hits"].map(rows));
    expect(dump).not.toContain(card.id);
    expect(dump).not.toContain(card.ownerKey);
    // Without the card number or the salt of the day, equal inputs give different hashes.
    const other = await open("9.8.7.6");
    await rate(other.id, 50, "9.8.7.6");
    const hashes = (rows("card_raters") as { rater_hash: string }[]).map((r) => r.rater_hash);
    expect(new Set(hashes).size).toBe(2);
  });

  it("counts one answer when the same friend sends two at once", async () => {
    const card = await open();
    const replies = await Promise.all([rate(card.id, 10, "same"), rate(card.id, 90, "same")]);
    expect(replies.map((r) => r.status).sort()).toEqual([201, 409]);
    expect((await view(card)).n).toBe(1);
  });

  it("counts a whole IPv6 network as one friend", async () => {
    const card = await open();
    expect((await rate(card.id, 1, "2001:db8:0:1::1")).status).toBe(201);
    expect((await rate(card.id, 1, "2001:DB8::1:aaaa:bbbb:cccc:dddd")).status).toBe(409);
    expect((await rate(card.id, 1, "2001:db8:0:2::1")).status).toBe(201);
  });

  it("deletes expired cards, old hashes and their key before the next write", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2027, 0, 1) });
    try {
      const card = await open();
      for (const ip of ["a", "b", "c"]) await rate(card.id, 1, ip);
      const [salt] = rows("day_salts");
      vi.setSystemTime(Date.UTC(2027, 1, 5));
      await send({ consent: true, buckets: A });
      for (const table of ["cards", "card_raters", "card_released"]) expect(rows(table), table).toEqual([]);
      expect(rows("ip_hits")).toHaveLength(1);
      expect(rows("day_salts")).toHaveLength(1);
      expect(rows("day_salts")).not.toContainEqual(salt);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("abuse", () => {
  it("holds the daily limit when everything arrives at once", async () => {
    const replies = await Promise.all(
      Array.from({ length: 20 }, () => send({ consent: true, buckets: A }, "7.7.7.7")),
    );
    expect(replies.filter((r) => r.status === 201)).toHaveLength(5);
    expect((await rarity(A)).total).toBe(5);
  });

  it("refuses writes sent by other websites", async () => {
    const from = (headers: Record<string, string>) =>
      edge.fetch("/api/cards", { method: "POST", headers }).then((r) => r.status);
    expect(await from({ "sec-fetch-site": "cross-site" })).toBe(403);
    expect(await from({ "sec-fetch-site": "same-site" })).toBe(403);
    expect(await from({ origin: "https://evil.example" })).toBe(403);
    expect(await from({ origin: "http://edge.local" })).toBe(201);
    expect(await from({ "sec-fetch-site": "same-origin" })).toBe(201);
  });

  it("stops reading a body that never ends", async () => {
    let pulled = 0;
    const endless = new ReadableStream({
      pull(c) {
        pulled++;
        c.enqueue(new Uint8Array(1024));
      },
    });
    const res = await edge.fetch("/api/contribute", {
      method: "POST",
      body: endless,
      duplex: "half",
    } as never);
    expect(res.status).toBe(400);
    expect(pulled).toBeLessThan(10);
  });

  it("answers odd JSON with 400, not with a crash", async () => {
    for (const body of ["null", "3", '"x"', "[]", ""]) {
      expect((await edge.fetch("/api/contribute", { method: "POST", body })).status, body).toBe(400);
    }
  });
});

describe("headers", () => {
  const file = readFileSync(new URL("../public/_headers", import.meta.url), "utf8");
  const headers = headerRules(file);

  it("sends the page policy of index.html plus frame-ancestors", () => {
    const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
    const meta = /content="(default-src[^"]+)"/.exec(page)?.[1];
    for (const path of ["/", "/double", "/boot.js", "/assets/index-abc.js"]) {
      expect(headers(path).get("content-security-policy"), path).toBe(`${meta}; frame-ancestors 'none'`);
      expect(headers(path).get("x-content-type-options")).toBe("nosniff");
    }
  });

  it("cuts the script that reads the history off from the network", () => {
    expect(headers("/assets/worker-AbC_12-3.js").get("content-security-policy")).toBe(
      "default-src 'none'; script-src 'self'",
    );
  });

  it("stays within the limits of the host", () => {
    for (const line of file.split("\n")) expect(line.length).toBeLessThan(2000);
  });

  it("protects what the worker answers itself", async () => {
    const res = await edge.fetch("/api/health");
    expect(res.headers.get("content-security-policy")).toBe("default-src 'none'; frame-ancestors 'none'");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("never sends the home page in place of a missing script", async () => {
    const home = createEdge(
      async () => new Response("<title>home", { headers: { "content-type": "text/html" } }),
    );
    const missing = await home.fetch("/assets/a-1.js", { headers: { accept: "*/*" } });
    expect(missing.status).toBe(404);
    expect(missing.headers.get("cache-control")).toBe("no-store");
    expect((await home.fetch("/some/page", { headers: { accept: "text/html" } })).status).toBe(200);
  });
});
