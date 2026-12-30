import type { History } from "../traits/history.ts";
import { DAY, type Habits, synthesise } from "./listener.ts";

const LAST_DAY = Date.UTC(2026, 10, 30);

/** This year's demo listener: up late, playing the same few records again and again. */
const NOW: Habits = {
  playsPerDay: 19,
  library: 46,
  skew: 3.6,
  novelty: 0.0012,
  loop: 0.31,
  skip: 0.17,
  peakHour: 21.5,
  focus: 1.7,
  night: 0.27,
  screenHours: 5.5,
  quirks: true,
};

/** The same person one year earlier: more curious, and asleep at a reasonable hour. */
const BEFORE: Habits = {
  ...NOW,
  skew: 2.1,
  novelty: 0.021,
  loop: 0.12,
  peakHour: 18,
  night: 0.01,
  skip: 0.08,
};

export function demoYear(): History {
  return synthesise({ seed: 20_261, start: LAST_DAY - 364 * DAY, periods: [{ days: 365, habits: NOW }] });
}

export function demoTwoYears(): History {
  return synthesise({
    seed: 20_262,
    start: LAST_DAY - 729 * DAY,
    periods: [
      { days: 365, habits: BEFORE },
      { days: 365, habits: NOW },
    ],
  });
}

/** Writes a history in the shape of the account-data export (minute resolution, no skip flag). */
export function toAccountJson(h: History): string {
  const rows: string[] = [];
  for (let i = 0; i < h.n; i++) {
    rows.push(
      JSON.stringify({
        endTime: new Date(h.end[i]).toISOString().slice(0, 16).replace("T", " "),
        artistName: h.artists[h.artist[i]],
        trackName: h.tracks[h.track[i]],
        msPlayed: h.ms[i],
      }),
    );
  }
  return `[\n${rows.join(",\n")}\n]\n`;
}
