import type { NewCard, Rarity } from "./api/client.ts";
import type { Reading } from "./parse/messages.ts";
import { NO_SCREEN, type ScreenTime } from "./parse/screen.ts";
import { TRAITS, traitValues } from "./traits/traits.ts";

/** Everything the site remembers. It lives in this browser's local storage and nowhere else. */
export interface Session {
  version: 1;
  /** The eight self-ratings, or null until they have been given. */
  self: number[] | null;
  screen: ScreenTime;
  zone: string | null;
  reading: Reading | null;
  /** Last rarity lookup, with the digits it was made for. */
  rarity: { digits: string; result: Rarity } | null;
  /** Digits already added to the public counters from this browser. */
  contributed: string | null;
  /** Digits of a challenger whose link was opened before this visitor had a card. */
  rival: string | null;
  /** The card friends can rate, with the averages seen last. */
  mirror: (NewCard & { n: number; counted: number; means: number[] | null }) | null;
  /** Result of the last test against the double. */
  double: { right: number; total: number } | null;
}

const KEY = "ego-death:session";
const fresh = (): Session => ({
  version: 1,
  self: null,
  screen: NO_SCREEN,
  zone: null,
  reading: null,
  rarity: null,
  contributed: null,
  rival: null,
  mirror: null,
  double: null,
});

const scores = (v: unknown): boolean =>
  Array.isArray(v) && v.length === TRAITS.length && v.every((n) => Number.isFinite(n) && n >= 0 && n <= 100);
// biome-ignore lint/suspicious/noExplicitAny: this is where data of unknown shape gets checked
type Unknown = any;
/** What a saved field must look like to be used. A field that fails is dropped; the others are kept. */
const VALID: { [K in keyof Session]: (v: Unknown) => boolean } = {
  version: (v) => v === 1,
  self: scores,
  screen: (v) => (v.hours === null || Number.isFinite(v.hours)) && Array.isArray(v.categories),
  zone: (v) => typeof v === "string",
  reading: (v) =>
    typeof v.zone === "string" &&
    Array.isArray(v.reports) &&
    v.years.length > 0 &&
    v.years.every(
      (y: Unknown) => Number.isFinite(y.from) && Number.isFinite(y.metrics.plays) && y.facts.hours,
    ),
  rarity: (v) => typeof v.digits === "string" && Number.isFinite(v.result.oneIn),
  contributed: (v) => typeof v === "string",
  rival: (v) => typeof v === "string",
  mirror: (v) =>
    typeof v.id === "string" && typeof v.ownerKey === "string" && (v.means === null || scores(v.means)),
  double: (v) => Number.isInteger(v.right) && Number.isInteger(v.total),
};

/** Turns whatever was saved, by an older version or by hand, into a session that every page can trust. */
export function restore(saved: Unknown): Session {
  const session = fresh();
  if (saved?.version !== 1) return session;
  for (const key of Object.keys(session) as (keyof Session)[]) {
    try {
      if (saved[key] !== null && VALID[key](saved[key])) Object.assign(session, { [key]: saved[key] });
    } catch {
      // Not even the right kind of thing.
    }
  }
  return session;
}

function load(): Session {
  try {
    return restore(JSON.parse(localStorage.getItem(KEY) ?? "null"));
  } catch {
    // Unreadable or blocked storage: start over.
    return fresh();
  }
}

let session = load();

export const state = (): Readonly<Session> => session;

/** Trait values of every measured year, oldest first. */
export function yearValues(): number[][] {
  return (session.reading?.years ?? []).map((y) => traitValues(y.metrics, session.screen.hours));
}

/** Trait values of the latest year, or null before any history was read. */
export const dataValues = (): number[] | null => yearValues().at(-1) ?? null;

export function patch(change: Partial<Session>): void {
  session = { ...session, ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    // Storage full or blocked: the session still works until the tab closes.
  }
}

export function forget(): void {
  session = fresh();
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Blocked storage holds nothing to remove.
  }
}
