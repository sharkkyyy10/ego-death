import { Rng } from "../lib/rng.ts";
import type { History } from "./history.ts";
import { type Metrics, measure, yearStart } from "./metrics.ts";
import { TRAITS, traitValues } from "./traits.ts";

export interface Loss {
  artist: string;
  /** Plays that go with this artist. */
  plays: number;
  /** The latest year without this artist and all earlier ones. */
  metrics: Metrics;
  /** The same year without as many plays picked at random: what losing music alone would do. */
  control: Metrics;
}

export const LOSSES = 8;
/** Artists tried at every step, biggest first. Smaller ones can't move a trait far. */
const CANDIDATES = 24;
const MIN_LEFT = 50;

function keep(h: History, wanted: (i: number) => boolean): History {
  const end = new Float64Array(h.n);
  const ms = new Uint32Array(h.n);
  const artist = new Uint32Array(h.n);
  const track = new Uint32Array(h.n);
  const skipped = new Int8Array(h.n);
  let n = 0;
  for (let i = 0; i < h.n; i++) {
    if (!wanted(i)) continue;
    end[n] = h.end[i];
    ms[n] = h.ms[i];
    artist[n] = h.artist[i];
    track[n] = h.track[i];
    skipped[n++] = h.skipped[i];
  }
  return {
    ...h,
    n,
    end: end.subarray(0, n),
    ms: ms.subarray(0, n),
    artist: artist.subarray(0, n),
    track: track.subarray(0, n),
    skipped: skipped.subarray(0, n),
  };
}

/** Always On is left out: it falls whenever any music goes, no matter whose. */
const COMPARED = TRAITS.length - 1;

/** Mean absolute change over the first seven traits, in points. */
export function distance(a: readonly number[], b: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < COMPARED; i++) sum += Math.abs(a[i] - b[i]);
  return sum / COMPARED;
}

/** Renumbers artists and tracks so that only those still present take up space. */
function compact(h: History): History {
  const pack = (ids: Uint32Array, names: string[]): [Uint32Array, string[]] => {
    const next = new Map<number, number>();
    const packed = ids.map((id) => {
      if (!next.has(id)) next.set(id, next.size);
      return next.get(id) as number;
    });
    return [packed, [...next.keys()].map((id) => names[id])];
  };
  const [artist, artists] = pack(h.artist, h.artists);
  const [track, tracks] = pack(h.track, h.tracks);
  return { ...h, artist, artists, track, tracks };
}

/**
 * Takes artists away one at a time. Every step removes the artist whose absence moves the traits
 * furthest from where they started. The search is greedy: each step is the best one, but another set of the
 * same size could go further.
 */
export function dissolve(h: History, toLocal: (utc: number) => number): Loss[] {
  if (h.n === 0) return [];
  const lo = yearStart(h);
  const year = compact(keep(h, (i) => i >= lo));
  // The clock is the slow part and the start times never change, so read it once.
  const local = new Map<number, number>();
  const clock = (utc: number) => {
    let v = local.get(utc);
    if (v === undefined) {
      v = toLocal(utc);
      local.set(utc, v);
    }
    return v;
  };
  const read = (x: History) => measure(x, 0, x.n, clock).metrics;
  const original = traitValues(read(year), null);

  const order = Uint32Array.from({ length: year.n }, (_, i) => i);
  const rng = new Rng(year.n);
  for (let i = order.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }

  const out: Loss[] = [];
  let left = year;
  while (out.length < LOSSES) {
    const plays = new Uint32Array(year.artists.length);
    for (let i = 0; i < left.n; i++) plays[left.artist[i]]++;
    const candidates = [...plays.keys()]
      .filter((a) => plays[a] > 0 && left.n - plays[a] >= MIN_LEFT)
      .sort((x, y) => plays[y] - plays[x] || x - y)
      .slice(0, CANDIDATES);
    let best: { a: number; rest: History; metrics: Metrics } | null = null;
    let furthest = -1;
    for (const a of candidates) {
      const rest = keep(left, (i) => left.artist[i] !== a);
      const metrics = read(rest);
      const d = distance(original, traitValues(metrics, null));
      if (d > furthest) {
        furthest = d;
        best = { a, rest, metrics };
      }
    }
    if (!best) break;
    left = best.rest;
    const gone = new Set(order.subarray(0, year.n - left.n));
    out.push({
      artist: year.artists[best.a],
      plays: plays[best.a],
      metrics: best.metrics,
      control: read(keep(year, (i) => !gone.has(i))),
    });
  }
  return out;
}
