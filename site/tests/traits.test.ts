import { describe, expect, it } from "vitest";
import demo from "../src/data/demo-profile.json" with { type: "json" };
import reference from "../src/data/reference.json" with { type: "json" };
import { Rng } from "../src/lib/rng.ts";
import { quantile, spearman } from "../src/lib/stats.ts";
import { demoTwoYears, demoYear } from "../src/synth/demo.ts";
import { gapBetween } from "../src/traits/gap.ts";
import { type History, HistoryBuilder } from "../src/traits/history.ts";
import { measure, measureYears, normalisedEntropy } from "../src/traits/metrics.ts";
import {
  bucket,
  buckets,
  bucketValue,
  CURVES,
  percentile,
  type Reference,
  traitValues,
} from "../src/traits/traits.ts";

const DAY = 86_400_000;
const HOUR = 3_600_000;
const T0 = Date.UTC(2026, 0, 1);
const utc = (t: number) => t;

type Play = [day: number, hour: number, artist: string, track: string, ms?: number, skipped?: -1 | 0 | 1];

/** `hour` is when the play starts. */
function history(plays: Play[]): History {
  const b = new HistoryBuilder();
  for (const [day, hour, artist, track, ms = 60_000, skipped = -1] of plays) {
    b.add(T0 + day * DAY + hour * HOUR + ms, ms, artist, track, skipped);
  }
  return b.finish();
}
const all = (h: History) => measure(h, 0, h.n, utc);

describe("formulas on hand-computed histories", () => {
  it("explorer: share of plays from artists first heard within the window, and new artists per month", () => {
    // 40 days: the window is 20 days, so plays after day 20 are judged.
    const { metrics, facts } = all(
      history([
        [0, 12, "old", "a"],
        [10, 12, "old", "b"],
        [25, 12, "old", "c"],
        [26, 12, "new", "d"],
        [30, 12, "new", "e"],
        [40, 12, "old", "f"],
      ]),
    );
    expect(metrics.exploreShare).toBeCloseTo(2 / 4);
    expect(facts.newArtists).toBe(1);
    expect(metrics.explorePerMonth).toBeCloseTo(1 / (20 / 30.4375));
  });

  it("explorer: an artist stops being new after 90 days", () => {
    const { metrics } = all(
      history([
        [0, 12, "old", "a"],
        [100, 12, "new", "b"],
        [189, 12, "new", "c"],
        [191, 12, "new", "d"],
        [300, 12, "old", "e"],
      ]),
    );
    expect(metrics.exploreShare).toBeCloseTo(2 / 4);
  });

  it("loyalist: listening time of the ten biggest artists", () => {
    const plays: Play[] = Array.from({ length: 12 }, (_, i) => [i, 12, `a${i}`, "t", (i + 1) * 1000]);
    // 1 + 2 + ... + 12 = 78; the two smallest are left out.
    expect(all(history(plays)).metrics.top10Share).toBeCloseTo(75 / 78);
  });

  it("night owl: listening time of plays started from 00:00 to 04:59, local time", () => {
    const h = history([
      [0, 23.9, "a", "t", 600_000],
      [1, 0, "a", "u", 300_000],
      [1, 4.99, "a", "v", 300_000],
      [1, 5, "a", "w", 400_000],
    ]);
    expect(all(h).metrics.nightShare).toBeCloseTo(600 / 1600);
    expect(measure(h, 0, h.n, (t) => t + 6 * HOUR).metrics.nightShare).toBeCloseTo(0);
  });

  it("restless: uses the skip flag when there is one, short plays otherwise", () => {
    const flagged = all(
      history([
        [0, 1, "a", "t", 200_000, 1],
        [0, 2, "a", "u", 10_000, 0],
        [0, 3, "a", "v", 10_000, 0],
        [0, 4, "a", "w", 200_000, 0],
      ]),
    ).metrics;
    expect(flagged).toMatchObject({ skipRate: 0.25, skipSource: "flag" });
    const plain = all(
      history([
        [0, 1, "a", "t", 29_999],
        [0, 2, "a", "u", 30_000],
      ]),
    ).metrics;
    expect(plain).toMatchObject({ skipRate: 0.5, skipSource: "short" });
  });

  it("ritualist: 1 for a single hour, 0 for an even spread, and 1 - ln2/ln24 for two hours", () => {
    const at = (hours: number[]) =>
      all(history(hours.map((h, i) => [i, h, "a", `t${i}`]))).metrics.regularity;
    expect(at([8, 8, 8])).toBeCloseTo(1);
    expect(at(Array.from({ length: 24 }, (_, i) => i))).toBeCloseTo(0);
    expect(at([8, 20])).toBeCloseTo(1 - Math.log(2) / Math.log(24));
  });

  it("comfort looper: the same track within 24 hours of its previous play", () => {
    const { metrics } = all(
      history([
        [0, 10, "a", "t"],
        [0, 12, "a", "t"],
        [1, 12, "a", "t"],
        [2, 13, "a", "t"],
        [2, 13.5, "b", "t"],
      ]),
    );
    expect(metrics.repeatShare).toBeCloseTo(2 / 5);
  });

  it("shapeshifter: normalised entropy over artists", () => {
    expect(all(history([[0, 1, "a", "t"]])).metrics.diversity).toBe(0);
    const uneven = all(
      history([
        [0, 1, "a", "t"],
        [0, 2, "a", "u"],
        [0, 3, "a", "v"],
        [0, 4, "b", "w"],
      ]),
    ).metrics.diversity;
    expect(uneven).toBeCloseTo(-(0.75 * Math.log2(0.75) + 0.25 * Math.log2(0.25)));
  });

  it("always on: hours per day, capped, and 0 with neither listening nor screen time", () => {
    const { metrics } = all(
      history([
        [0, 0, "a", "t", 2 * HOUR],
        [2, 0, "a", "u", 2 * HOUR],
      ]),
    );
    expect(metrics.listenHoursPerDay).toBeCloseTo(2);
    const silent = { ...metrics, listenHoursPerDay: 0 };
    expect(traitValues(silent, null)[7]).toBe(0);
    expect(traitValues(silent, 0)[7]).toBe(0);
    expect(traitValues(metrics, 24)[7]).toBe(100);
    expect(traitValues(metrics, 9)[7]).toBeGreaterThan(traitValues(metrics, 2)[7]);
  });

  it("entropy handles empty and single-slot input", () => {
    expect(normalisedEntropy([], 24)).toBe(0);
    expect(normalisedEntropy([5], 1)).toBe(0);
    expect(normalisedEntropy([1, 1, 1, 1], 4)).toBeCloseTo(1);
  });

  it("quotes facts that match the plays", () => {
    const { facts } = all(
      history([
        [0, 21, "a", "t"],
        [1, 21, "a", "t"],
        [1, 22, "b", "u"],
      ]),
    );
    expect(facts).toMatchObject({
      topArtist: "a",
      topArtistPlays: 2,
      topTrack: "t",
      peakHour: 21,
      artists: 2,
    });
  });
});

describe("mapping to 0-100", () => {
  const random = (seed: number): History => {
    const r = new Rng(seed);
    const artists = 1 + r.int(40);
    return history(
      Array.from({ length: 1 + r.int(400) }, () => [
        r.int(400),
        r.range(0, 24),
        `a${r.int(artists)}`,
        `t${r.int(9)}`,
        r.int(400_000),
        ([-1, 0, 1] as const)[r.int(3)],
      ]),
    );
  };

  it("keeps every trait within 0-100 for arbitrary histories", () => {
    for (let seed = 1; seed <= 200; seed++) {
      for (const screen of [null, 0, 6, 24]) {
        const values = traitValues(all(random(seed)).metrics, screen);
        expect(values).toHaveLength(8);
        for (const v of values) expect(Number.isInteger(v) && v >= 0 && v <= 100, `seed ${seed}`).toBe(true);
      }
    }
  });

  it("is monotonic on every reference curve, and so is bucketing", () => {
    for (const c of CURVES) {
      const curve = (reference.curves as Reference)[c];
      expect(curve).toHaveLength(21);
      let before = -1;
      for (let i = -5; i <= 1100; i++) {
        const p = percentile(curve, curve[0] + ((curve[20] - curve[0]) * i) / 1000);
        expect(p).toBeGreaterThanOrEqual(before);
        expect(bucket(p)).toBeGreaterThanOrEqual(bucket(Math.max(0, before)));
        before = p;
      }
      expect(before).toBe(100);
    }
  });

  it("interpolates between quantiles and survives flat stretches", () => {
    expect(percentile([0, 1, 3], 2)).toBeCloseTo(75);
    expect(percentile([0, 0, 0, 1], 0)).toBe(0);
    expect(percentile([0, 0, 0, 1], 0.5)).toBeCloseTo((100 * 2.5) / 3);
  });

  it("uses ten buckets", () => {
    expect(buckets([0, 9, 10, 55, 99, 100, 90, 89])).toEqual([0, 0, 1, 5, 9, 9, 9, 8]);
    for (let b = 0; b < 10; b++) expect(bucket(bucketValue(b))).toBe(b);
  });
});

describe("demo profile", () => {
  it("gives the demo listener the committed profile", () => {
    const [year] = measureYears(demoYear(), utc);
    // The sample file has minute resolution, so allow a point of rounding against the exact plays.
    traitValues({ ...year.metrics, ...noFlag() }, null).forEach((v, i) => {
      expect(Math.abs(v - demo.values[i])).toBeLessThanOrEqual(1);
    });
    function noFlag() {
      const h = demoYear();
      return measure({ ...h, skipped: new Int8Array(h.n).fill(-1) }, 0, h.n, utc).metrics;
    }
  });
});

describe("years", () => {
  it("finds two comparable years in the two-year demo", () => {
    const h = demoTwoYears();
    const years = measureYears(h, utc);
    expect(years).toHaveLength(2);
    expect(years[0].metrics.plays + years[1].metrics.plays).toBe(h.n);
    expect(years[0].to).toBeLessThan(years[1].from);
  });

  it("drops an old block that is too thin to compare", () => {
    const plays: Play[] = Array.from({ length: 365 }, (_, i) => [400 + i, 12, "a", `t${i}`]);
    expect(measureYears(history([[0, 1, "a", "x"], ...plays]), utc)).toHaveLength(1);
    expect(measureYears(history([]), utc)).toEqual([]);
  });
});

describe("gap", () => {
  it("measures data against self and finds the widest trait", () => {
    const gap = gapBetween([80, 50, 50, 50, 50, 50, 50, 50], [23, 50, 60, 50, 50, 50, 50, 57]);
    expect(gap.deltas[0]).toBe(-57);
    expect(gap.widest).toBe(0);
    expect(gap.index).toBe(Math.round((57 + 10 + 7) / 8));
  });

  it("prefers the first trait on a tie", () => {
    expect(gapBetween([0, 0, 0, 0, 0, 0, 0, 0], [0, 5, 5, 0, 0, 0, 0, 0]).widest).toBe(1);
  });
});

describe("statistics", () => {
  it("ranks with ties and interpolates quantiles", () => {
    expect(spearman([1, 2, 3, 4], [10, 20, 30, 90])).toBeCloseTo(1);
    expect(spearman([1, 2, 3, 4], [4, 3, 2, 1])).toBeCloseTo(-1);
    expect(spearman([1, 1, 2, 2], [1, 1, 2, 2])).toBeCloseTo(1);
    expect(quantile([0, 10], 0.25)).toBe(2.5);
  });
});
