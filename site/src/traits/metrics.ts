import type { History } from "./history.ts";

const DAY = 86_400_000;
const HOUR = 3_600_000;
const MONTH = 30.4375 * DAY;
/** An artist counts as new for this long after the first play. */
const NEW_FOR = 90 * DAY;
/** Without a skip flag, a play shorter than this counts as a skip. */
export const SHORT_PLAY = 30_000;

/** The raw measurements behind the traits. Formulas are documented in docs/TRAITS.md. */
export interface Metrics {
  days: number;
  plays: number;
  listenHoursPerDay: number;
  exploreShare: number;
  explorePerMonth: number;
  top10Share: number;
  nightShare: number;
  skipRate: number;
  /** Where the skip rate comes from: the export's own flag, or plays under 30 seconds. */
  skipSource: "flag" | "short";
  regularity: number;
  repeatShare: number;
  diversity: number;
}

/** Concrete details quoted by the report. */
export interface Facts {
  artists: number;
  newArtists: number;
  topArtist: string;
  topArtistPlays: number;
  topTrack: string;
  topTrackPlays: number;
  peakHour: number;
  nightPercent: number;
  skipPercent: number;
  repeatPercent: number;
  top10Percent: number;
  /** Plays started in each local hour. */
  hours: number[];
}

export interface Measured {
  from: number;
  to: number;
  metrics: Metrics;
  facts: Facts;
}

/** Shannon entropy of a set of counts, divided by its maximum for `slots` outcomes. */
export function normalisedEntropy(counts: ArrayLike<number>, slots: number): number {
  if (slots <= 1) return 0;
  let total = 0;
  for (let i = 0; i < counts.length; i++) total += counts[i];
  if (total === 0) return 0;
  let h = 0;
  for (let i = 0; i < counts.length; i++) {
    const p = counts[i] / total;
    if (p > 0) h -= p * Math.log(p);
  }
  return Math.min(1, h / Math.log(slots));
}

function argmax(values: ArrayLike<number>): number {
  let best = 0;
  for (let i = 1; i < values.length; i++) if (values[i] > values[best]) best = i;
  return best;
}

/** Measures the plays with index in [lo, hi). Nothing before `lo` is taken into account. */
export function measure(h: History, lo: number, hi: number, toLocal: (utc: number) => number): Measured {
  const plays = hi - lo;
  if (plays <= 0) throw new RangeError("nothing to measure");
  const start = h.end[lo];
  const span = Math.max(DAY, h.end[hi - 1] - start);
  // The opening stretch only teaches us which artists are already familiar.
  const window = Math.min(NEW_FOR, span / 2);
  const settled = start + window;

  const firstHeard = new Float64Array(h.artists.length).fill(Number.NaN);
  const lastPlayed = new Float64Array(h.tracks.length).fill(Number.NEGATIVE_INFINITY);
  const artistMs = new Float64Array(h.artists.length);
  const artistPlays = new Uint32Array(h.artists.length);
  const trackPlays = new Uint32Array(h.tracks.length);
  const hours = new Array<number>(24).fill(0);

  let totalMs = 0;
  let nightMs = 0;
  let judged = 0;
  let fresh = 0;
  let newArtists = 0;
  let artists = 0;
  let repeats = 0;
  let flagged = 0;
  let flaggedSkips = 0;
  let short = 0;

  for (let i = lo; i < hi; i++) {
    const end = h.end[i];
    const ms = h.ms[i];
    const a = h.artist[i];
    const t = h.track[i];
    totalMs += ms;
    artistMs[a] += ms;
    artistPlays[a]++;
    trackPlays[t]++;

    if (Number.isNaN(firstHeard[a])) {
      firstHeard[a] = end;
      artists++;
      if (end > settled) newArtists++;
    }
    if (end > settled) {
      judged++;
      if (end - firstHeard[a] < window) fresh++;
    }

    const hour = Math.floor(toLocal(end - ms) / HOUR) % 24;
    hours[hour]++;
    if (hour < 5) nightMs += ms;

    if (end - lastPlayed[t] <= DAY) repeats++;
    lastPlayed[t] = end;

    if (h.skipped[i] >= 0) {
      flagged++;
      flaggedSkips += h.skipped[i];
    }
    if (ms < SHORT_PLAY) short++;
  }

  const counts = artistPlays.filter((n) => n > 0);
  const top10 = artistMs
    .slice()
    .sort()
    .subarray(-10)
    .reduce((x, y) => x + y, 0);
  // A mixed history has flags on only part of its plays; use them once they cover most of it.
  const useFlag = flagged > plays / 2;
  const skipRate = useFlag ? flaggedSkips / flagged : short / plays;
  const topArtist = argmax(artistPlays);
  const topTrack = argmax(trackPlays);
  const metrics: Metrics = {
    days: span / DAY,
    plays,
    listenHoursPerDay: totalMs / HOUR / (span / DAY),
    exploreShare: judged === 0 ? 0 : fresh / judged,
    explorePerMonth: newArtists / ((span - window) / MONTH),
    top10Share: totalMs === 0 ? 0 : top10 / totalMs,
    nightShare: totalMs === 0 ? 0 : nightMs / totalMs,
    skipRate,
    skipSource: useFlag ? "flag" : "short",
    regularity: 1 - normalisedEntropy(hours, 24),
    repeatShare: repeats / plays,
    diversity: normalisedEntropy(counts, artists),
  };
  return {
    from: start,
    to: h.end[hi - 1],
    metrics,
    facts: {
      artists,
      newArtists,
      topArtist: h.artists[topArtist],
      topArtistPlays: artistPlays[topArtist],
      topTrack: h.tracks[topTrack],
      topTrackPlays: trackPlays[topTrack],
      peakHour: argmax(hours),
      nightPercent: Math.round(metrics.nightShare * 100),
      skipPercent: Math.round(skipRate * 100),
      repeatPercent: Math.round(metrics.repeatShare * 100),
      top10Percent: Math.round(metrics.top10Share * 100),
      hours,
    },
  };
}

function lowerBound(a: Float64Array, x: number): number {
  let lo = 0;
  let hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (a[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

const YEAR = 365 * DAY;
const MIN_PLAYS = 100;
const MIN_COVER = 270 * DAY;

/** Index of the first play of the latest 365 days. */
export const yearStart = (h: History): number => lowerBound(h.end, h.end[h.n - 1] - YEAR + 1);

/**
 * Splits a history into 365-day blocks counted back from the last play, oldest first. The newest block is
 * always kept; older ones only while they hold enough plays over enough of the year to be comparable.
 * Every block is measured in isolation, so "new artist" means the same thing in each.
 */
export function measureYears(h: History, toLocal: (utc: number) => number): Measured[] {
  const out: Measured[] = [];
  if (h.n === 0) return out;
  const last = h.end[h.n - 1];
  let hi = h.n;
  for (let k = 1; hi > 0; k++) {
    const lo = lowerBound(h.end, last - k * YEAR + 1);
    const enough = hi - lo >= MIN_PLAYS && h.end[hi - 1] - h.end[lo] >= MIN_COVER;
    if (k > 1 && !enough) break;
    out.unshift(measure(h, lo, hi, toLocal));
    hi = lo;
  }
  return out;
}
