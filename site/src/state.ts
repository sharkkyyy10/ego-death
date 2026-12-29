import type { Reading } from "./parse/messages.ts";
import { NO_SCREEN, type ScreenTime } from "./parse/screen.ts";

/** Everything the site remembers. It lives in this browser's local storage and nowhere else. */
export interface Session {
  version: 1;
  screen: ScreenTime;
  zone: string | null;
  reading: Reading | null;
}

const KEY = "ego-death:session";
const fresh = (): Session => ({ version: 1, screen: NO_SCREEN, zone: null, reading: null });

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
  localStorage.removeItem(KEY);
}
