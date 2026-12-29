import type { Lang } from "../i18n/index.ts";
import { hash32 } from "../lib/rng.ts";
import type { Facts } from "../traits/metrics.ts";
import { enLibrary } from "./en.ts";
import { frLibrary } from "./fr.ts";
import type { Library } from "./types.ts";

export const LIBRARIES: Record<Lang, Library> = { en: enLibrary, fr: frLibrary };

/** Self and data within this many points count as agreement. */
export const CLOSE = 10;

export type Details = Omit<Facts, "hours" | "peakHour"> & { peakHour: string; hoursPerDay: string };

export function details(facts: Facts, hoursPerDay: number, lang: Lang): Details {
  const { hours: _, peakHour, ...rest } = facts;
  return {
    ...rest,
    peakHour: lang === "fr" ? `${peakHour} h` : `${String(peakHour).padStart(2, "0")}:00`,
    hoursPerDay: hoursPerDay.toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  };
}

/** Fills {name} with a detail, and {name|one|many} with a number followed by the right noun. */
export function fill(template: string, d: Details, lang: Lang): string {
  return template.replace(
    /\{(\w+)(?:\|([^|}]*)\|([^|}]*))?\}/g,
    (_, key: string, one?: string, many?: string) => {
      const value = d[key as keyof Details];
      if (value === undefined) throw new Error(`unknown detail ${key}`);
      if (one === undefined || typeof value !== "number") return String(value);
      const single = lang === "fr" ? value < 2 : value === 1;
      return `${value.toLocaleString(lang)} ${single ? one : many}`;
    },
  );
}

/**
 * The comment on one trait. The same inputs always give the same sentence; `second` asks for the other variant,
 * for places where the first has already been shown.
 */
export function comment(
  trait: number,
  self: number,
  data: number,
  d: Details,
  lang: Lang,
  second = false,
): string {
  const lib = LIBRARIES[lang];
  const lines = lib.lines[trait];
  if (Math.abs(data - self) <= CLOSE) return fill(lines.match, d, lang);
  const pair =
    data < self ? (data < 50 ? lines.over : lib.stillHigh) : data >= 50 ? lines.under : lib.stillLow;
  const pick = (hash32(`${trait}|${self}|${data}`) + (second ? 1 : 0)) % 2;
  return fill(pair[pick], d, lang);
}

/** The parody label at the bottom of the report. */
export function verdict(widest: number, gapIndex: number, data: number, lang: Lang): string {
  const v = LIBRARIES[lang].verdicts;
  if (gapIndex <= CLOSE) return v.prefix + v.accurate;
  return v.prefix + (data >= 50 ? v.high : v.low)[widest];
}
