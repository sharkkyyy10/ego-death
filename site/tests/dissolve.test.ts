import { describe, expect, it } from "vitest";
import { demoYear } from "../src/synth/demo.ts";
import { DAY } from "../src/synth/listener.ts";
import { dissolve, distance, LOSSES } from "../src/traits/dissolve.ts";
import { type History, HistoryBuilder } from "../src/traits/history.ts";
import { measure, measureYears } from "../src/traits/metrics.ts";
import { traitValues } from "../src/traits/traits.ts";

const utc = (t: number) => t;

/** A copy of the history that never contained these artists. */
function without(h: History, names: string[]): History {
  const b = new HistoryBuilder();
  for (let i = 0; i < h.n; i++) {
    const name = h.artists[h.artist[i]];
    if (!names.includes(name))
      b.add(h.end[i], h.ms[i], name, h.tracks[h.track[i]], h.skipped[i] as -1 | 0 | 1);
  }
  return b.finish();
}

describe("dissolving a listener", () => {
  const h = demoYear();
  const losses = dissolve(h, utc);
  const original = traitValues(measureYears(h, utc)[0].metrics, null);

  it("shows what a history without those artists really measures", () => {
    expect(losses).toHaveLength(LOSSES);
    for (let k = 1; k <= losses.length; k++) {
      const rest = without(
        h,
        losses.slice(0, k).map((l) => l.artist),
      );
      expect(losses[k - 1].metrics).toEqual(measure(rest, 0, rest.n, utc).metrics);
      expect(losses[k - 1].control.plays).toBe(rest.n);
    }
  });

  it("starts with the single artist that changes the most", () => {
    const moved = (name: string) => {
      const rest = without(h, [name]);
      return distance(original, traitValues(measure(rest, 0, rest.n, utc).metrics, null));
    };
    const best = Math.max(...h.artists.map(moved));
    expect(moved(losses[0].artist)).toBe(best);
  });

  it("changes the listener more than losing as many random plays", () => {
    for (const l of losses) {
      const [aimed, random] = [l.metrics, l.control].map((m) => distance(original, traitValues(m, null)));
      expect(aimed).toBeGreaterThan(random);
    }
  });

  it("only looks at the latest year and gives the same answer every time", () => {
    const b = new HistoryBuilder();
    for (let i = 0; i < 500; i++)
      b.add(h.end[0] - (400 + (i % 300)) * DAY, 1000 + i, "Long gone", `x${i}`, 0);
    for (let i = 0; i < h.n; i++)
      b.add(h.end[i], h.ms[i], h.artists[h.artist[i]], h.tracks[h.track[i]], h.skipped[i] as -1 | 0 | 1);
    expect(dissolve(b.finish(), utc)).toEqual(losses);
  });

  it("stops before nothing is left", () => {
    expect(dissolve(new HistoryBuilder().finish(), utc)).toEqual([]);
    const b = new HistoryBuilder();
    for (let i = 0; i < 90; i++) b.add(i * DAY, 1000, i < 80 ? "a" : "b", "t", 0);
    // Without "a" only 10 plays would remain.
    expect(dissolve(b.finish(), utc).map((l) => l.artist)).toEqual(["b"]);
  });
});
