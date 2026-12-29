import type { Rarity, Tier } from "./client.ts";

/** Odds of any card in a crowd spread evenly over ten levels of eight traits. */
export const FLAT = 1e8;
/** Below this many contributors the odds mostly restate the server's starting assumption. */
export const MIN_CONTRIBUTORS = 100;

const STEPS: readonly [number, Tier][] = [
  [1.5, "mythic"],
  [1.3, "legendary"],
  [1.15, "epic"],
  [1, "rare"],
];

/**
 * The gem shown on the card. The server's own tier uses fixed cut-offs that every eight-trait card clears
 * (see results/rarity.json), so the card compares its odds with those of a flat crowd instead. Returns null
 * while there are too few contributors to say anything.
 */
export function gem(r: Rarity): Tier | null {
  if (r.total < MIN_CONTRIBUTORS) return null;
  const ratio = r.oneIn / FLAT;
  return STEPS.find(([least]) => ratio >= least)?.[1] ?? "common";
}
