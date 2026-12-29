import { describe, expect, it, vi } from "vitest";
import type { CardData } from "../src/card/face.ts";
import { look, morph } from "../src/card/morph.ts";
import { DRIFT_LINES, driftLine } from "../src/phrases/drift.ts";
import { lint, strings } from "../src/phrases/lint.ts";
import { demoTwoYears } from "../src/synth/demo.ts";
import { shifts, turn } from "../src/traits/drift.ts";
import { measure, measureYears } from "../src/traits/metrics.ts";
import { traitValues } from "../src/traits/traits.ts";

vi.stubGlobal("document", { documentElement: { dataset: {} } });

const utc = (t: number) => t;
const card = (values: number[], specimen: string): CardData => ({
  values,
  labels: [],
  title: specimen,
  specimen,
  tier: null,
  tierLabel: "",
  period: "",
  satire: "",
});

describe("two simulated years", () => {
  const history = demoTwoYears();
  const [before, after] = measureYears(history, utc);
  const [a, b] = [before, after].map((y) => traitValues(y.metrics, null));

  it("finds the changes that were planted", () => {
    const by = new Map(shifts(a, b).map((s) => [s.trait, s.delta]));
    expect(by.get(0)).toBeLessThan(-30); // novelty fell
    expect(by.get(2)).toBeGreaterThan(30); // nights grew
    expect(by.get(5)).toBeGreaterThan(15); // loops grew
  });

  it("measures each year as if it were alone", () => {
    const cut = before.metrics.plays;
    expect(measure(history, cut, history.n, utc)).toEqual(after);
    expect(measure(history, 0, cut, utc)).toEqual(before);
  });
});

describe("shifts", () => {
  it("rank by size, whatever the direction, and by trait on a tie", () => {
    const ranked = shifts([50, 50, 50, 50, 50, 50, 50, 50], [50, 32, 81, 50, 68, 50, 50, 51]);
    expect(ranked.slice(0, 4)).toEqual([
      { trait: 2, delta: 31 },
      { trait: 1, delta: -18 },
      { trait: 4, delta: 18 },
      { trait: 7, delta: 1 },
    ]);
  });

  it("recognise a steady year, a change of hours and a change of one trait", () => {
    const from = new Array(8).fill(50);
    const to = (change: Record<number, number>) => from.map((v, i) => v + (change[i] ?? 0));
    expect(turn(shifts(from, to({ 3: 4 })))).toEqual({ kind: "steady" });
    expect(turn(shifts(from, to({ 2: 30, 1: -10 })))).toEqual({ kind: "hours" });
    expect(turn(shifts(from, to({ 2: 30, 1: -18 })))).toEqual({ kind: "trait", trait: 2, up: true });
    expect(turn(shifts(from, to({ 0: -30 })))).toEqual({ kind: "trait", trait: 0, up: false });
    expect(driftLine({ kind: "hours" }, "en")).toBe("You didn't change your taste. You changed your hours.");
  });

  it("have a line for every case in both languages", () => {
    for (const lang of ["en", "fr"] as const) {
      const texts = strings(DRIFT_LINES[lang]);
      expect(new Set(texts).size).toBe(18);
      expect(texts.filter((t) => lint(t) !== null)).toEqual([]);
    }
  });
});

describe("morph", () => {
  const a = card([0, 10, 20, 30, 40, 50, 60, 70], "a");
  const b = card([100, 90, 80, 70, 60, 50, 40, 30], "b");

  it("is exactly the single cards at both ends", () => {
    expect(morph(a, b, 0)).toEqual(look(a));
    expect(morph(a, b, 1)).toEqual(look(b));
  });

  it("moves every value in a straight line and swaps the words halfway", () => {
    expect(morph(a, b, 0.25).data.values).toEqual([25, 30, 35, 40, 45, 50, 55, 60]);
    expect(morph(a, b, 0.49).data.title).toBe("a");
    expect(morph(a, b, 0.5).data.title).toBe("b");
  });
});
