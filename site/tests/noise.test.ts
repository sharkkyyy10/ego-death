import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createEdge } from "../dev/edge.ts";
import { blur, NOISE } from "../src/mirror/noise.ts";

describe("blurred answers", () => {
  it("agree with the worker about the size of the blur", () => {
    const worker = readFileSync(new URL("../../worker/index.js", import.meta.url), "utf8");
    expect(worker).toContain(`const NOISE = ${NOISE};`);
  });

  it("use every offset about equally often and cancel out", () => {
    const seen = new Map<number, number>();
    const total = 31_000;
    let sum = 0;
    for (let i = 0; i < total / 8; i++) {
      for (const v of blur(new Array(8).fill(50))) {
        seen.set(v - 50, (seen.get(v - 50) ?? 0) + 1);
        sum += v - 50;
      }
    }
    expect(Math.min(...seen.keys())).toBe(-NOISE);
    expect(Math.max(...seen.keys())).toBe(NOISE);
    // Six standard deviations either way.
    for (const n of seen.values()) expect(Math.abs(n - 1000)).toBeLessThan(6 * Math.sqrt(1000));
    expect(Math.abs(sum / total)).toBeLessThan((6 * 8.95) / Math.sqrt(total));
  });

  it("are accepted at both ends, and the averages stay on the scale", async () => {
    const edge = createEdge();
    const { id, ownerKey } = await (await edge.fetch("/api/cards", { method: "POST" })).json();
    const send = (v: number, ip: string) =>
      edge.fetch(`/api/cards/${id}/ratings`, {
        method: "POST",
        body: JSON.stringify({ ratings: [v, 100 - v, 50, 50, 50, 50, 50, 50] }),
        ip,
      });
    expect((await send(-NOISE - 1, "x")).status).toBe(400);
    for (const ip of ["a", "b", "c"]) expect((await send(-NOISE, ip)).status).toBe(201);
    const view = await (
      await edge.fetch(`/api/cards/${id}`, { headers: { "x-owner-key": ownerKey } })
    ).json();
    expect(view.means.slice(0, 3)).toEqual([0, 100, 50]);
  });
});
