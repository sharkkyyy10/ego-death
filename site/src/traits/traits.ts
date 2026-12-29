import reference from "../data/reference.json" with { type: "json" };
import type { Metrics } from "./metrics.ts";

export const TRAITS = [
  "explorer",
  "loyalist",
  "nightOwl",
  "restless",
  "ritualist",
  "looper",
  "shapeshifter",
  "alwaysOn",
] as const;
export type Trait = (typeof TRAITS)[number];

/** Hours per day beyond which "always on" cannot go any higher. */
export const MAX_HOURS = 16;

export const CURVES = [
  "exploreShare",
  "explorePerMonth",
  "top10Share",
  "nightShare",
  "skipFlag",
  "skipShort",
  "regularity",
  "repeatShare",
  "diversity",
  "hoursListening",
  "hoursAll",
] as const;
export type Curve = (typeof CURVES)[number];
export type Reference = Record<Curve, readonly number[]>;

/**
 * Position of `x` on a reference curve, from 0 to 100. A curve lists evenly spaced quantiles of the reference
 * crowd in ascending order; values between two quantiles are interpolated.
 */
export function percentile(curve: readonly number[], x: number): number {
  const last = curve.length - 1;
  if (!(x > curve[0])) return 0;
  if (x >= curve[last]) return 100;
  let lo = 0;
  let hi = last;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (curve[mid] < x) lo = mid;
    else hi = mid;
  }
  return (100 * (lo + (x - curve[lo]) / (curve[hi] - curve[lo]))) / last;
}

/** The eight traits, 0 to 100, in the order of TRAITS. `screenHours` is null when it was not entered. */
export function traitValues(
  m: Metrics,
  screenHours: number | null,
  ref: Reference = reference.curves,
): number[] {
  const hours = Math.min(MAX_HOURS, m.listenHoursPerDay + (screenHours ?? 0));
  return [
    (percentile(ref.exploreShare, m.exploreShare) + percentile(ref.explorePerMonth, m.explorePerMonth)) / 2,
    percentile(ref.top10Share, m.top10Share),
    percentile(ref.nightShare, m.nightShare),
    percentile(m.skipSource === "flag" ? ref.skipFlag : ref.skipShort, m.skipRate),
    percentile(ref.regularity, m.regularity),
    percentile(ref.repeatShare, m.repeatShare),
    percentile(ref.diversity, m.diversity),
    percentile(screenHours === null ? ref.hoursListening : ref.hoursAll, hours),
  ].map(Math.round);
}

/** Ten buckets of ten points; a perfect 100 shares the top bucket. */
export const bucket = (value: number): number => Math.min(9, Math.max(0, Math.floor(value / 10)));
export const buckets = (values: readonly number[]): number[] => values.map(bucket);
/** A representative value for a bucket, used when only the shared digits are known. */
export const bucketValue = (b: number): number => Math.min(100, b * 10 + 5);
