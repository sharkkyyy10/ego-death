import type { NewCard, Rarity } from "./api/client.ts";
import type { Reading } from "./parse/messages.ts";
import { NO_SCREEN, type ScreenTime } from "./parse/screen.ts";
import { traitValues } from "./traits/traits.ts";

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
});

function load(): Session {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (saved?.version === 1) return { ...fresh(), ...saved };
  } catch {
    // Unreadable or blocked storage: start over.
  }
  return fresh();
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
