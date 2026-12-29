import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { hash32, Rng } from "../src/lib/rng.ts";
import { demoYear, toAccountJson } from "../src/synth/demo.ts";
import { artistName, DAY } from "../src/synth/listener.ts";
import { HistoryBuilder } from "../src/traits/history.ts";

describe("seeded randomness", () => {
  it("repeats for the same seed and differs for another", () => {
    const draw = (seed: number) => {
      const r = new Rng(seed);
      return [r.next(), r.next(), r.int(100), r.normal()];
    };
    expect(draw(7)).toEqual(draw(7));
    expect(draw(7)).not.toEqual(draw(8));
  });

  it("stays in [0, 1) with a mean near one half", () => {
    const r = new Rng(1);
    let sum = 0;
    for (let i = 0; i < 20_000; i++) {
      const v = r.next();
      expect(v >= 0 && v < 1).toBe(true);
      sum += v;
    }
    expect(sum / 20_000).toBeCloseTo(0.5, 1);
  });

  it("hashes text to a stable 32-bit number", () => {
    expect(hash32("explorer")).toBe(hash32("explorer"));
    expect(hash32("explorer")).not.toBe(hash32("explorer "));
  });
});

describe("demo listener", () => {
  it("matches the committed sample byte for byte", () => {
    const file = new URL("../public/samples/streaming-history-demo.json", import.meta.url);
    expect(toAccountJson(demoYear())).toBe(readFileSync(file, "utf8"));
  });

  it("covers one year in time order", () => {
    const h = demoYear();
    expect((h.end[h.n - 1] - h.end[0]) / DAY).toBeGreaterThan(360);
    for (let i = 1; i < h.n; i++) expect(h.end[i]).toBeGreaterThanOrEqual(h.end[i - 1]);
  });

  it("invents a different name for every artist", () => {
    expect(new Set(Array.from({ length: 4000 }, (_, i) => artistName(i))).size).toBe(4000);
  });
});

describe("history builder", () => {
  it("sorts by time, drops exact repeats and keeps names straight past its first capacity", () => {
    const b = new HistoryBuilder();
    for (let i = 5000; i > 0; i--) b.add(i * 1000, i, `a${i % 7}`, `t${i % 11}`, -1);
    b.add(3000, 3, "a3", "t3", -1);
    const h = b.finish();
    expect(h.n).toBe(5000);
    expect(h.end[0]).toBe(1000);
    expect(h.artists[h.artist[2]]).toBe("a3");
    expect(h.tracks[h.track[2]]).toBe("t3");
  });

  it("treats equal titles by different artists as different tracks", () => {
    const b = new HistoryBuilder();
    b.add(1, 1, "a", "Intro", -1);
    b.add(2, 1, "b", "Intro", -1);
    expect(b.finish().tracks).toHaveLength(2);
  });
});
