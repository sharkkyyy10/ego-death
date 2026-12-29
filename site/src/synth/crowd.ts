import { Rng } from "../lib/rng.ts";
import { quantile } from "../lib/stats.ts";
import { type Measured, measure } from "../traits/metrics.ts";
import { CURVES, type Curve, MAX_HOURS, type Reference } from "../traits/traits.ts";
import { DAY, drawHabits, type Habits, synthesise } from "./listener.ts";

export interface Member {
  habits: Habits;
  /** The whole year with skip flags, and the same year as an export without them would show it. */
  year: Measured;
  unflagged: Measured;
  halves: [Measured, Measured];
}

const START = Date.UTC(2025, 0, 1);
const local = (utc: number) => utc;

/** Member `i` of the invented reference crowd. Each one depends only on its own number. */
export function member(i: number): Member {
  const habits = drawHabits(new Rng(1_000_003 * (i + 1)));
  const h = synthesise({ seed: 7_919 * (i + 1), start: START, periods: [{ days: 365, habits }] });
  let mid = 0;
  while (mid < h.n - 1 && h.end[mid] < START + 182.5 * DAY) mid++;
  return {
    habits,
    year: measure(h, 0, h.n, local),
    unflagged: measure({ ...h, skipped: new Int8Array(h.n).fill(-1) }, 0, h.n, local),
    halves: [measure(h, 0, mid, local), measure(h, mid, h.n, local)],
  };
}

const READ: Record<Curve, (m: Member) => number> = {
  exploreShare: (m) => m.year.metrics.exploreShare,
  explorePerMonth: (m) => m.year.metrics.explorePerMonth,
  top10Share: (m) => m.year.metrics.top10Share,
  nightShare: (m) => m.year.metrics.nightShare,
  skipFlag: (m) => m.year.metrics.skipRate,
  skipShort: (m) => m.unflagged.metrics.skipRate,
  regularity: (m) => m.year.metrics.regularity,
  repeatShare: (m) => m.year.metrics.repeatShare,
  diversity: (m) => m.year.metrics.diversity,
  hoursListening: (m) => Math.min(MAX_HOURS, m.year.metrics.listenHoursPerDay),
  hoursAll: (m) => Math.min(MAX_HOURS, m.year.metrics.listenHoursPerDay + m.habits.screenHours),
};

/** Quantile curves (0%, 5%, ... 100%) of every measurement over the crowd. */
export function calibrate(crowd: readonly Member[], steps = 20): Reference {
  const curve = (c: Curve): number[] => {
    const sorted = crowd.map(READ[c]).sort((a, b) => a - b);
    return Array.from({ length: steps + 1 }, (_, i) => Number(quantile(sorted, i / steps).toPrecision(6)));
  };
  return Object.fromEntries(CURVES.map((c) => [c, curve(c)])) as Record<Curve, number[]>;
}
