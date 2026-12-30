import { hash32, Rng } from "../lib/rng.ts";
import type { History } from "../traits/history.ts";
import { SHORT_PLAY } from "../traits/metrics.ts";

/**
 * Your double plays the same artists as you, the same number of times. Only one habit is swapped between two
 * of them. Both descriptions therefore hold the same words, and nothing but knowing yourself tells them apart.
 */
export const HABITS = ["hours", "days", "skips", "loops", "first", "plays"] as const;
export type Habit = (typeof HABITS)[number];

/** Midnight to 5, to noon, to 6 pm, to midnight. */
export const partOfDay = (hour: number): number => (hour < 5 ? 0 : hour < 12 ? 1 : hour < 18 ? 2 : 3);

export interface Round {
  habit: Habit;
  /** The habit belongs to `a`, not to `b`. The double claims the opposite. */
  a: string;
  b: string;
  /** For "hours": the part of the day that belongs to `a`, and the one that belongs to `b`. */
  parts?: [number, number];
  /** What the data shows for `a` and for `b`: percentages, play counts, or first plays in UTC milliseconds. */
  proof: [number, number];
}

export const ROUNDS = 8;
/** Fewer rounds than this say too little. */
export const MIN_ROUNDS = 5;
const BANK = 24;
const MIN_PLAYS = 30;
/** Weeks count by their weight: one busy week and seven quiet ones are not eight weeks of evidence. */
const MIN_WEEKS = 8;
const CANDIDATES = 40;
/** Up to 10,000 comparisons are tried, so a difference has to be far outside chance to become a question. */
const SURE = 6;
const CLEAR = 0.15;
const MAX_USES = 3;
const DAY = 86_400_000;
const HOUR = 3_600_000;

/** What is counted per artist and week. */
const [N, PART, WEEKEND, SKIPS, LOOPS, COLUMNS] = [0, 1, 5, 6, 7, 8];

interface Profile {
  name: string;
  plays: number;
  first: number;
  /** One row of counts for every week in which the artist was played. */
  weeks: number[][];
  /** Shares worked out so far: every artist is compared with many others. */
  known: Map<number, Share>;
}

/** `hits` out of `n`, with the squared standard error of the share. */
export interface Share {
  hits: number;
  n: number;
  variance: number;
}

/**
 * A share over weeks. Plays come in bursts, so ten plays in one week with one record are much less evidence than
 * ten plays in ten different weeks. The error is therefore a jackknife: how much does the share move when
 * any one week is left out?
 */
export function shareOf(weeks: readonly (readonly [hits: number, n: number])[]): Share {
  let hits = 0;
  let n = 0;
  let blocks = 0;
  let squares = 0;
  for (const [k, m] of weeks) {
    hits += k;
    n += m;
    squares += m * m;
    if (m > 0) blocks++;
  }
  let variance = 0;
  if (n * n < MIN_WEEKS * squares || n === 0) variance = Number.POSITIVE_INFINITY;
  else {
    for (const [k, m] of weeks) if (m > 0) variance += ((hits - k) / (n - m) - hits / n) ** 2;
    variance *= (blocks - 1) / blocks;
  }
  return { hits, n, variance };
}

/** Distance between two shares in standard errors, never more certain than independent plays would allow. */
export function separation(x: Share, y: Share): number {
  const p = (x.hits + y.hits) / (x.n + y.n);
  const independent = p * (1 - p) * (1 / x.n + 1 / y.n);
  const se = Math.sqrt(Math.max(independent, x.variance + y.variance));
  return se === 0 ? 0 : (x.hits / x.n - y.hits / y.n) / se;
}

function profiles(h: History, toLocal: (utc: number) => number): Profile[] {
  const plays = new Uint32Array(h.artists.length);
  for (let i = 0; i < h.n; i++) plays[h.artist[i]]++;
  const cast = new Map<number, Profile & { current: number }>();
  const biggest = [...plays.keys()]
    .filter((a) => plays[a] >= MIN_PLAYS)
    .sort((x, y) => plays[y] - plays[x] || x - y);
  for (const a of biggest.slice(0, CANDIDATES)) {
    cast.set(a, {
      name: h.artists[a],
      plays: plays[a],
      first: 0,
      weeks: [],
      known: new Map(),
      current: Number.NaN,
    });
  }
  const lastPlayed = new Float64Array(h.tracks.length).fill(Number.NEGATIVE_INFINITY);
  for (let i = 0; i < h.n; i++) {
    const p = cast.get(h.artist[i]);
    if (!p) continue;
    const local = toLocal(h.end[i] - h.ms[i]);
    const day = Math.floor(local / DAY);
    const week = Math.floor(day / 7);
    if (p.weeks.length === 0) p.first = h.end[i];
    if (p.current !== week) {
      p.weeks.push(new Array<number>(COLUMNS).fill(0));
      p.current = week;
    }
    const row = p.weeks[p.weeks.length - 1];
    row[N]++;
    row[PART + partOfDay(Math.floor(local / HOUR) % 24)]++;
    // Day 0 of the epoch was a Thursday.
    const weekday = (day + 4) % 7;
    if (weekday === 0 || weekday === 6) row[WEEKEND]++;
    if (h.skipped[i] >= 0 ? h.skipped[i] === 1 : h.ms[i] < SHORT_PLAY) row[SKIPS]++;
    if (h.end[i] - lastPlayed[h.track[i]] <= DAY) row[LOOPS]++;
    lastPlayed[h.track[i]] = h.end[i];
  }
  return [...cast.values()];
}

function shareIn(p: Profile, key: number, count: (week: number[]) => [hits: number, n: number]): Share {
  let share = p.known.get(key);
  if (!share) {
    share = shareOf(p.weeks.map(count));
    p.known.set(key, share);
  }
  return share;
}

const percent = ({ hits, n }: Share) => Math.round((100 * hits) / n);

/** A question about shares, or null when the difference could be chance or is too small to notice. */
function shares(habit: Habit, x: Profile, y: Profile, column: number): Round | null {
  const [sx, sy] = [x, y].map((p) => shareIn(p, column, (w) => [w[column], w[N]]));
  if (Math.abs(sx.hits / sx.n - sy.hits / sy.n) < CLEAR) return null;
  const z = separation(sx, sy);
  if (Math.abs(z) < SURE) return null;
  return z > 0
    ? { habit, a: x.name, b: y.name, proof: [percent(sx), percent(sy)] }
    : { habit, a: y.name, b: x.name, proof: [percent(sy), percent(sx)] };
}

function hours(x: Profile, y: Profile): Round | null {
  let best: Round | null = null;
  let strongest = SURE;
  for (let p = 0; p < 4; p++) {
    for (let q = 0; q < 4; q++) {
      if (p === q) continue;
      const [sx, sy] = [x, y].map((who) =>
        shareIn(who, 100 + 4 * p + q, (w) => [w[PART + p], w[PART + p] + w[PART + q]]),
      );
      // The description must hold both ways: x leans to p, and y leans to q.
      if (sx.n < MIN_PLAYS || sy.n < MIN_PLAYS || 2 * sx.hits <= sx.n || 2 * sy.hits >= sy.n) continue;
      const z = separation(sx, sy);
      if (z <= strongest) continue;
      strongest = z;
      best = { habit: "hours", a: x.name, b: y.name, parts: [p, q], proof: [percent(sx), percent(sy)] };
    }
  }
  return best;
}

function ask(habit: Habit, x: Profile, y: Profile, start: number): Round | null {
  switch (habit) {
    case "hours":
      return hours(x, y) ?? hours(y, x);
    case "days":
      return shares(habit, x, y, WEEKEND);
    case "skips":
      return shares(habit, x, y, SKIPS);
    case "loops":
      return shares(habit, x, y, LOOPS);
    case "first": {
      const [a, b] = x.first < y.first ? [x, y] : [y, x];
      // Artists from the opening weeks may be much older than the export, so only a later arrival is certain.
      if (b.first - start < 60 * DAY || b.first - a.first < 60 * DAY) return null;
      return { habit, a: a.name, b: b.name, proof: [a.first, b.first] };
    }
    case "plays": {
      const [a, b] = x.plays > y.plays ? [x, y] : [y, x];
      if (a.plays < 1.5 * b.plays || a.plays > 4 * b.plays) return null;
      return { habit, a: a.name, b: b.name, proof: [a.plays, b.plays] };
    }
  }
}

/** Draws questions from a history: as many habits as it supports, taken in turn, no artist more than thrice. */
export function drawRounds(h: History, toLocal: (utc: number) => number): Round[] {
  if (h.n === 0) return [];
  const cast = profiles(h, toLocal);
  const rng = new Rng(hash32(`${h.n}:${h.end[h.n - 1]}`));
  const decks = HABITS.map((habit) => {
    const deck: Round[] = [];
    for (let i = 0; i < cast.length; i++) {
      for (let j = i + 1; j < cast.length; j++) {
        const round = ask(habit, cast[i], cast[j], h.end[0]);
        if (round) deck.push(round);
      }
    }
    for (let i = deck.length - 1; i > 0; i--) {
      const j = rng.int(i + 1);
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  });
  const uses = new Map<string, number>();
  const free = (name: string) => (uses.get(name) ?? 0) < MAX_USES;
  const out: Round[] = [];
  for (let found = true; found && out.length < BANK; ) {
    found = false;
    for (const deck of decks) {
      let round = deck.pop();
      while (round && !(free(round.a) && free(round.b))) round = deck.pop();
      if (!round || out.length >= BANK) continue;
      for (const name of [round.a, round.b]) uses.set(name, (uses.get(name) ?? 0) + 1);
      out.push(round);
      found = true;
    }
  }
  return out;
}

/** Chance that flipping a coin gets at least `right` of `total`. */
export function luck(right: number, total: number): number {
  let ways = 1;
  let sum = 0;
  for (let k = 0; k <= total; k++) {
    if (k >= right) sum += ways;
    ways = (ways * (total - k)) / (k + 1);
  }
  return sum / 2 ** total;
}

export interface Challenge {
  rounds: Round[];
  /** How many the owner got right about themselves. */
  score: number;
}

const NAME_MAX = 120;

/** Packs a finished test into the part of a link that browsers never send. */
export function packChallenge({ rounds, score }: Challenge): string {
  const rows = rounds.map((r) => [
    HABITS.indexOf(r.habit),
    r.a,
    r.b,
    r.proof[0],
    r.proof[1],
    ...(r.parts ?? []),
  ]);
  const bytes = new TextEncoder().encode(JSON.stringify([score, rows]));
  let text = "";
  for (const b of bytes) text += String.fromCharCode(b);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Reads such a link. Anyone can write one, so everything is checked; null when anything is off. */
export function unpackChallenge(text: string): Challenge | null {
  try {
    if (text.length > 12_000) return null;
    const raw = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    const data = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))),
    );
    const [score, rows] = data as [unknown, unknown[][]];
    if (!Array.isArray(rows) || rows.length < MIN_ROUNDS || rows.length > ROUNDS) return null;
    if (!Number.isInteger(score) || (score as number) < 0 || (score as number) > rows.length) return null;
    const name = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= NAME_MAX;
    const rounds = rows.map(([habit, a, b, pa, pb, p, q]): Round => {
      const known = HABITS[habit as number];
      if (!known || !name(a) || !name(b) || a === b) throw new Error("bad row");
      if (!Number.isSafeInteger(pa) || !Number.isSafeInteger(pb)) throw new Error("bad proof");
      const round: Round = { habit: known, a, b, proof: [pa as number, pb as number] };
      if (known !== "hours") return round;
      if (![0, 1, 2, 3].includes(p as number) || ![0, 1, 2, 3].includes(q as number) || p === q)
        throw new Error("bad parts");
      return { ...round, parts: [p as number, q as number] };
    });
    return { rounds, score: score as number };
  } catch {
    return null;
  }
}
