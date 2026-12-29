import { locale } from "../i18n/index.ts";
import type { Reading } from "../parse/messages.ts";

/** "Dec 2025 – Nov 2026" for one of the measured years. */
export function period(reading: Reading, year: number): string {
  const month = (ms: number) =>
    new Date(ms).toLocaleDateString(locale(), { month: "short", year: "numeric", timeZone: reading.zone });
  const { from, to } = reading.years[year];
  return `${month(from)} – ${month(to)}`;
}
