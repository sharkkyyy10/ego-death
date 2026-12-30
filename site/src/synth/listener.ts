import { hash32, Rng } from "../lib/rng.ts";
import { type History, HistoryBuilder } from "../traits/history.ts";

/** The hidden habits of an invented listener. The traits should recover these from the plays alone. */
export interface Habits {
  playsPerDay: number;
  /** Artists already known on day one. */
  library: number;
  /** 1 = every known artist equally likely; higher values pile plays onto a few favourites. */
  skew: number;
  /** Chance that a play goes to a never-heard artist. */
  novelty: number;
  /** Chance that a play repeats a track from the last 24 hours. */
  loop: number;
  skip: number;
  /** Local hour of the daily peak, and how tightly plays cluster around it. */
  peakHour: number;
  focus: number;
  /** Share of plays drawn from a second, after-midnight peak. */
  night: number;
  screenHours: number;
  /** Gives every artist an own favourite part of the day and an own chance of being skipped. */
  quirks?: boolean;
}

export const DAY = 86_400_000;
const HOUR = 3_600_000;

const FIRST =
  "Velvet Paper Copper Glass Salt Neon Marble Static Hollow Amber Quiet Plastic Lunar Rust Silk Winter Borrowed Electric Crooked Distant Feral Gentle Hidden Ivory Jagged Linen Midnight Northern Orbital Pale Rented Saffron Tidal Umber Violet Woven Yellow Zinc Brittle Cobalt".split(
    " ",
  );
const SECOND =
  "Turbine Comet Orchard Antenna Parade Lagoon Ministry Cassette Harbour Pigeon Elevator Garden Theorem Motel Lantern Pavement Satellite Kettle Avenue Meridian Compass Glacier Balcony Teapot Furnace Corridor Almanac Tunnel Bakery Voltage Umbrella Archive Ferry Magnet Curtain Postcard Quarry Trombone Wardrobe Kiosk".split(
    " ",
  );
const TRACK_A =
  "Slow Second Last Open Blue Wrong Soft Early Double Empty Little Bright Lost Heavy Cold Golden".split(" ");
const TRACK_B =
  "Signal Morning Exit Weather Letter Machine Summer Window Station Orbit Season Mirror Engine River".split(
    " ",
  );
const TRACKS_PER_ARTIST = 14;

export function artistName(i: number): string {
  // 1600 pairs, visited in a scrambled but fixed order.
  const j = (i * 631 + 217) % (FIRST.length * SECOND.length);
  const lap = Math.floor(i / (FIRST.length * SECOND.length));
  const name = `${FIRST[j % FIRST.length]} ${SECOND[Math.floor(j / FIRST.length)]}`;
  return lap === 0 ? name : `${name} ${lap + 1}`;
}

function trackName(artist: number, t: number): string {
  const j = artist * 5 + t * 3;
  return `${TRACK_A[j % TRACK_A.length]} ${TRACK_B[(artist + t) % TRACK_B.length]}`;
}

/** Relative weight of each local hour: a daily peak, an optional night peak and a thin floor. */
function hourTable(h: Habits): Float64Array {
  const bump = (x: number, centre: number, k: number) =>
    Math.exp(k * (Math.cos(((x - centre) * Math.PI) / 12) - 1));
  const cumulative = new Float64Array(24);
  const raw = (centre: number, k: number) => {
    const w = Array.from({ length: 24 }, (_, i) => bump(i + 0.5, centre, k));
    const total = w.reduce((a, b) => a + b, 0);
    return w.map((v) => v / total);
  };
  const day = raw(h.peakHour, h.focus);
  const night = raw(2.5, 5);
  let sum = 0;
  for (let i = 0; i < 24; i++) {
    sum += (1 - h.night) * day[i] + h.night * night[i] + 0.0015;
    cumulative[i] = sum;
  }
  return cumulative.map((v) => v / sum);
}

/** Draws one plausible set of habits. The spread is an assumption, not a measurement of real listeners. */
export function drawHabits(rng: Rng): Habits {
  return {
    playsPerDay: Math.min(110, Math.exp(2.9 + 0.7 * rng.normal())),
    library: Math.round(rng.range(15, 160)),
    skew: rng.range(1, 5),
    novelty: 0.14 * rng.next() ** 2.2,
    loop: 0.55 * rng.next() ** 1.8,
    skip: 0.02 + 0.5 * rng.next() ** 1.6,
    peakHour: (24 + 15 + 4.5 * rng.normal()) % 24,
    focus: Math.exp(rng.range(-0.8, 2.4)),
    night: 0.5 * rng.next() ** 3,
    screenHours: Math.min(11, Math.max(0.5, 4.2 + 1.9 * rng.normal())),
  };
}

export interface SynthOptions {
  seed: number;
  /** UTC start of the first day. Local time equals UTC for invented listeners. */
  start: number;
  /** One entry per consecutive period; habits may change between periods. */
  periods: { days: number; habits: Habits }[];
}

/** For a listener with quirks: swaps most artists that don't suit the hour for the next one that does. */
function suits(known: readonly number[], a: number, at: number): number {
  const want = Math.floor(((at % DAY) / DAY) * 4);
  if (hash32(`${a}@${at}`) % 10 < 3) return a;
  for (let step = 0; step < 12; step++) {
    const other = known[(known.indexOf(a) + step) % known.length];
    if (hash32(`artist ${other}`) % 4 === want) return other;
  }
  return a;
}

/** Simulates day after day of listening. Fully determined by its options. */
export function synthesise(opts: SynthOptions): History {
  const rng = new Rng(opts.seed);
  const out = new HistoryBuilder();
  // Ids in `out` per invented artist and track, so that names are only built once.
  const artistIds: number[] = [];
  const trackIds: number[] = [];
  const known: number[] = [];
  let discovered = 0;
  const discover = () => {
    known.push(discovered);
    return discovered++;
  };
  // Recent plays as parallel queues: time, artist, track.
  const recent: { at: number; a: number; t: number }[] = [];
  let head = 0;
  let day = opts.start;
  for (let i = 0; i < opts.periods[0].habits.library; i++) discover();
  for (const { days, habits } of opts.periods) {
    const hours = hourTable(habits);
    for (let d = 0; d < days; d++, day += DAY) {
      const mood = Math.exp(0.35 * rng.normal());
      const plays = Math.round(habits.playsPerDay * mood);
      const times = new Float64Array(plays);
      for (let i = 0; i < plays; i++) {
        const u = rng.next();
        let hour = 0;
        while (hour < 23 && hours[hour] < u) hour++;
        times[i] = day + hour * HOUR + Math.floor(rng.next() * HOUR);
      }
      times.sort();
      for (const at of times) {
        while (head < recent.length && recent[head].at < at - DAY) head++;
        let a: number;
        let t: number;
        if (head < recent.length && rng.next() < habits.loop) {
          const r = recent[head + rng.int(recent.length - head)];
          a = r.a;
          t = r.t;
        } else {
          a =
            rng.next() < habits.novelty
              ? discover()
              : known[Math.floor(known.length * rng.next() ** habits.skew)];
          if (habits.quirks) a = suits(known, a, at);
          t = Math.floor(TRACKS_PER_ARTIST * rng.next() ** 1.4);
        }
        const length = 150_000 + ((a * 7919 + t * 104_729) % 130) * 1000;
        const dislike = habits.quirks ? [0.2, 0.4, 1, 2.6][hash32(`skip ${a}`) % 4] : 1;
        const skipped = rng.next() < habits.skip * dislike;
        const ms = skipped ? Math.round(rng.range(1500, length * (rng.next() < 0.75 ? 0.18 : 0.8))) : length;
        artistIds[a] ??= out.artistId(artistName(a));
        const slot = a * TRACKS_PER_ARTIST + t;
        trackIds[slot] ??= out.trackId(artistIds[a], trackName(a, t));
        out.push(at + ms, ms, artistIds[a], trackIds[slot], skipped ? 1 : 0);
        recent.push({ at, a, t });
      }
      if (head > 4096) {
        recent.splice(0, head);
        head = 0;
      }
    }
  }
  return out.finish();
}
