export const CATEGORIES = [
  "social",
  "video",
  "messages",
  "games",
  "music",
  "reading",
  "work",
  "shopping",
  "other",
] as const;
export type Category = (typeof CATEGORIES)[number];

/** Screen time is typed in by hand: phones offer no public export of it. */
export interface ScreenTime {
  hours: number | null;
  pickups: number | null;
  categories: Category[];
}

export const NO_SCREEN: ScreenTime = { hours: null, pickups: null, categories: [] };

function bounded(text: string, max: number): number | null {
  const clean = text.trim().replace(",", ".");
  if (clean === "") return null;
  const v = Number(clean);
  return Number.isFinite(v) && v >= 0 ? Math.min(max, v) : null;
}

/** Turns raw form values into a valid record: out-of-range numbers are clamped, duplicates dropped. */
export function readScreenTime(hours: string, pickups: string, categories: string[]): ScreenTime {
  const n = bounded(pickups, 2000);
  const known = categories.filter((c): c is Category => (CATEGORIES as readonly string[]).includes(c));
  return {
    hours: bounded(hours, 24),
    pickups: n === null ? null : Math.round(n),
    categories: [...new Set(known)].slice(0, 3),
  };
}
