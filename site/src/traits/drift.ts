export interface Shift {
  trait: number;
  /** Later value minus earlier value. */
  delta: number;
}

/** Smaller changes than this are not worth a headline. */
export const STEADY = 5;

/** All eight changes, biggest first; earlier traits come first on a tie. */
export function shifts(before: readonly number[], after: readonly number[]): Shift[] {
  return before
    .map((v, trait) => ({ trait, delta: after[trait] - v }))
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || a.trait - b.trait);
}

export type Turn = { kind: "steady" } | { kind: "hours" } | { kind: "trait"; trait: number; up: boolean };

const TASTE = [0, 1, 6];
const HOURS = [2, 4];

/** What kind of year it was: nothing moved, only the hours moved, or one trait moved the most. */
export function turn(ranked: readonly Shift[]): Turn {
  const top = ranked[0];
  if (Math.abs(top.delta) < STEADY) return { kind: "steady" };
  const tasteHeld = ranked.every((s) => !TASTE.includes(s.trait) || Math.abs(s.delta) <= 10);
  if (HOURS.includes(top.trait) && tasteHeld) return { kind: "hours" };
  return { kind: "trait", trait: top.trait, up: top.delta > 0 };
}
