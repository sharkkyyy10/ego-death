import { describe, expect, it, vi } from "vitest";
import { topTwo } from "../src/card/describe.ts";
import { outline, R_MIN, radiusAt } from "../src/ui/organism.ts";

vi.stubGlobal("document", { documentElement: { dataset: {} } });

describe("card title", () => {
  it("names the two strongest traits, earlier ones first on a tie", () => {
    expect(topTwo([8, 95, 89, 47, 44, 80, 30, 55])).toEqual([1, 2]);
    expect(topTwo([50, 50, 50, 50, 50, 50, 50, 50])).toEqual([0, 1]);
  });
});

describe("organism outline", () => {
  const values = [0, 100, 20, 80, 40, 60, 10, 90];

  it("passes through every trait value at its own angle", () => {
    for (let k = 0; k < 8; k++) {
      expect(radiusAt(values, k / 8)).toBeCloseTo(R_MIN + ((1 - R_MIN) * values[k]) / 100);
    }
  });

  it("never leaves the range of its two neighbours and closes on itself", () => {
    for (let i = 0; i < 1000; i++) {
      const k = Math.floor((i / 1000) * 8);
      const [a, b] = [radiusAt(values, k / 8), radiusAt(values, (k + 1) / 8)];
      const r = radiusAt(values, i / 1000);
      expect(r).toBeGreaterThanOrEqual(Math.min(a, b) - 1e-9);
      expect(r).toBeLessThanOrEqual(Math.max(a, b) + 1e-9);
    }
    expect(radiusAt(values, 1)).toBeCloseTo(radiusAt(values, 0));
    expect(outline(values, 100)).toMatch(/^M.*Z$/);
  });
});
