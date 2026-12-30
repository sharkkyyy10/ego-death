import { describe, expect, it } from "vitest";
import {
  type Challenge,
  drawRounds,
  HABITS,
  luck,
  MIN_ROUNDS,
  packChallenge,
  partOfDay,
  type Round,
  separation,
  shareOf,
  unpackChallenge,
} from "../src/double/double.ts";
import { en } from "../src/i18n/en.ts";
import { fr } from "../src/i18n/fr.ts";
import { Rng } from "../src/lib/rng.ts";
import { lint } from "../src/phrases/lint.ts";
import { demoTwoYears, demoYear } from "../src/synth/demo.ts";
import { DAY, drawHabits, synthesise } from "../src/synth/listener.ts";
import { type History, HistoryBuilder } from "../src/traits/history.ts";

const utc = (t: number) => t;
const START = Date.UTC(2026, 0, 5);

/** The share or number a question is about, counted the slow and obvious way. */
function truth(h: History, r: Round, name: string): number {
  const mine = [...Array(h.n).keys()].filter((i) => h.artists[h.artist[i]] === name);
  const share = (test: (i: number) => boolean, of = mine) => of.filter(test).length / of.length;
  const part = (i: number) => partOfDay(new Date(h.end[i] - h.ms[i]).getUTCHours());
  if (r.habit === "plays") return mine.length;
  if (r.habit === "first") return -h.end[mine[0]];
  if (r.habit === "days") return share((i) => [0, 6].includes(new Date(h.end[i] - h.ms[i]).getUTCDay()));
  if (r.habit === "skips") return share((i) => (h.skipped[i] < 0 ? h.ms[i] < 30_000 : h.skipped[i] === 1));
  if (r.habit === "loops")
    return share((i) => mine.some((j) => j < i && h.track[j] === h.track[i] && h.end[i] - h.end[j] <= DAY));
  const [p, q] = r.parts as [number, number];
  return share(
    (i) => part(i) === p,
    mine.filter((i) => [p, q].includes(part(i))),
  );
}

describe("the double", () => {
  it.each([
    ["one year", demoYear()],
    ["two years", demoTwoYears()],
  ])("only asks questions whose answer the plays confirm (%s)", (_name, h) => {
    const rounds = drawRounds(h, utc);
    expect(rounds.length).toBeGreaterThanOrEqual(16);
    expect(new Set(rounds.map((r) => r.habit)).size).toBeGreaterThanOrEqual(4);
    for (const r of rounds) expect(truth(h, r, r.a), JSON.stringify(r)).toBeGreaterThan(truth(h, r, r.b));
  });

  it("finds weekend artists too", () => {
    const b = new HistoryBuilder();
    for (let d = 0; d < 364; d++) {
      const at = START + d * DAY + 12 * 3_600_000;
      b.add(at, 200_000, d % 7 >= 5 ? "Saturday" : "Tuesday", `t${d}`, 0);
    }
    expect(drawRounds(b.finish(), utc)).toContainEqual({
      habit: "days",
      a: "Saturday",
      b: "Tuesday",
      proof: [100, 0],
    });
  });

  it("offers nothing to spot: both descriptions are made of the same words", () => {
    const words = (s: string) => s.match(/[\p{L}\p{N}]+/gu)?.sort();
    for (const t of [en.double, fr.double]) {
      for (const who of [t.you, t.they]) {
        for (const habit of HABITS) {
          const say = (a: string, b: string) =>
            habit === "hours" ? who.hours(a, t.parts[0], b, t.parts[3]) : who[habit](a, b);
          const [real, fake] = [say("Aaa", "Bbb"), say("Bbb", "Aaa")];
          expect(real).not.toBe(fake);
          expect(words(real)).toEqual(words(fake));
          expect(lint(real)).toBeNull();
        }
      }
    }
  });

  it("stays silent about differences that are only chance", () => {
    // Simulated listeners treat all artists alike, so these habits can't differ between artists.
    let asked = 0;
    for (let i = 0; i < 100; i++) {
      const habits = drawHabits(new Rng(500 + i));
      const h = synthesise({ seed: i, start: START, periods: [{ days: 365, habits }] });
      asked += drawRounds(h, utc).filter((r) => ["hours", "days", "skips"].includes(r.habit)).length;
    }
    expect(asked).toBe(0);
  });

  it("uses no artist more than three times and repeats itself exactly", () => {
    const rounds = drawRounds(demoYear(), utc);
    const uses = new Map<string, number>();
    for (const n of rounds.flatMap((r) => [r.a, r.b])) uses.set(n, (uses.get(n) ?? 0) + 1);
    expect(Math.max(...uses.values())).toBeLessThanOrEqual(3);
    expect(drawRounds(demoYear(), utc)).toEqual(rounds);
  });

  it("copes with empty and tiny histories", () => {
    expect(drawRounds(new HistoryBuilder().finish(), utc)).toEqual([]);
    const b = new HistoryBuilder();
    b.add(START, 1000, "a", "t", 0);
    expect(drawRounds(b.finish(), utc)).toEqual([]);
  });
});

describe("chance", () => {
  it("matches the binomial distribution worked out by hand", () => {
    expect(luck(8, 8)).toBe(1 / 256);
    expect(luck(7, 8)).toBe(9 / 256);
    expect(luck(0, 8)).toBe(1);
    expect(luck(3, 5)).toBe(0.5);
  });

  it("measures distance in standard errors", () => {
    const single = (hits: number, n: number) =>
      shareOf(Array.from({ length: n }, (_, i) => [i < hits ? 1 : 0, 1] as const));
    // One play a day: the textbook formula for two independent shares, 60% and 40% of 100.
    expect(separation(single(60, 100), single(40, 100))).toBeCloseTo(0.2 / Math.sqrt(0.5 * 0.5 * 0.02), 10);
    expect(separation(single(0, 10), single(0, 10))).toBe(0);
  });

  it("trusts plays in a few bursts less than plays spread over time", () => {
    const steady = shareOf(Array.from({ length: 100 }, (_, i) => [i % 2, 1] as const));
    const bursts = shareOf(Array.from({ length: 10 }, (_, i) => [i % 2 ? 10 : 0, 10] as const));
    expect(bursts.hits / bursts.n).toBe(steady.hits / steady.n);
    // For equal blocks the jackknife is the usual p(1-p)/(blocks-1).
    expect(bursts.variance).toBeCloseTo(0.25 / 9, 10);
    expect(steady.variance).toBeCloseTo(0.25 / 99, 10);
    // One week that outweighs all others proves nothing.
    expect(shareOf([[90, 90], ...Array.from({ length: 9 }, () => [0, 1] as const)]).variance).toBeGreaterThan(
      0.5,
    );
    expect(
      shareOf([
        [9, 10],
        [9, 10],
      ]).variance,
    ).toBe(Number.POSITIVE_INFINITY);
  });
});

describe("challenge links", () => {
  const challenge: Challenge = { rounds: drawRounds(demoYear(), utc).slice(0, 8), score: 5 };

  it("survive the trip, whatever the artist is called", () => {
    expect(unpackChallenge(packChallenge(challenge))).toEqual(challenge);
    const odd = structuredClone(challenge);
    odd.rounds[0].a = 'Björk <img src=x onerror="alert(1)"> 椎名林檎 🎧';
    expect(packChallenge(odd)).toMatch(/^[\w-]+$/);
    expect(unpackChallenge(packChallenge(odd))).toEqual(odd);
  });

  it("are refused when anything is off", () => {
    const pack = (v: unknown) => btoa(JSON.stringify(v));
    const row = [2, "a", "b", 40, 10];
    const five = (r: unknown) => [r, row, row, row, row];
    expect(unpackChallenge(pack([3, five(row)]))).not.toBeNull();
    for (const bad of [
      null,
      7,
      [3],
      [3, []],
      [3, [row]],
      [6, five(row)],
      [-1, five(row)],
      ["3", five(row)],
      [3, five([9, "a", "b", 40, 10])],
      [3, five([2, "a", "a", 40, 10])],
      [3, five([2, "", "b", 40, 10])],
      [3, five([2, "a".repeat(121), "b", 40, 10])],
      [3, five([2, { x: 1 }, "b", 40, 10])],
      [3, five([2, "a", "b", 1e99, 10])],
      [3, five([0, "a", "b", 40, 10])],
      [3, five([0, "a", "b", 40, 10, 1, 1])],
      [3, five([0, "a", "b", 40, 10, 1, 4])],
      [3, new Array(9).fill(row)],
    ]) {
      expect(unpackChallenge(pack(bad)), JSON.stringify(bad)).toBeNull();
    }
    for (const text of ["", "%%%", "a", "x".repeat(20_000)]) expect(unpackChallenge(text)).toBeNull();
  });

  it("never crash on random damage", () => {
    const rng = new Rng(9);
    const good = packChallenge(challenge);
    for (let i = 0; i < 2000; i++) {
      const at = rng.int(good.length);
      const read = unpackChallenge(
        good.slice(0, at) + String.fromCharCode(33 + rng.int(90)) + good.slice(at + 1),
      );
      if (read) expect(read.rounds.length).toBeGreaterThanOrEqual(MIN_ROUNDS);
    }
  });
});
