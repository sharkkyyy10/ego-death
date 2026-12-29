import { type History, HistoryBuilder } from "../traits/history.ts";

export type Format = "account" | "extended";
export type FileProblem = "not-json" | "not-history" | "no-music" | "too-large" | "bad-zip";

export interface FileReport {
  name: string;
  format: Format | null;
  plays: number;
  /** Rows without a track (podcasts, videos) or with unusable fields. */
  ignored: number;
  problem: FileProblem | null;
}

interface Sink {
  account: HistoryBuilder;
  extended: HistoryBuilder;
  extendedEnd: number;
}

const digits = (s: string, from: number, to: number): number => {
  let v = 0;
  for (let i = from; i < to; i++) {
    const d = s.charCodeAt(i) - 48;
    if (!(d >= 0 && d <= 9)) return Number.NaN;
    v = v * 10 + d;
  }
  return v;
};

/**
 * Reads "YYYY-MM-DD HH:MM" (account data) and "YYYY-MM-DDTHH:MM:SSZ" (extended history). Spotify documents
 * both as the UTC time at which the stream ended. Returns NaN for anything else.
 */
export function parseUtc(s: unknown): number {
  if (typeof s !== "string" || s.length < 16 || s[4] !== "-" || s[7] !== "-" || s[13] !== ":")
    return Number.NaN;
  const month = digits(s, 5, 7);
  const day = digits(s, 8, 10);
  const hour = digits(s, 11, 13);
  const minute = digits(s, 14, 16);
  const second = s.length >= 19 ? digits(s, 17, 19) : 0;
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 60)
    return Number.NaN;
  return Date.UTC(digits(s, 0, 4), month - 1, day, hour, minute, second);
}

type Row = Record<string, unknown>;

function readRows(rows: unknown[], format: Format, sink: Sink): number {
  const [time, artist, track, ms] =
    format === "account"
      ? ["endTime", "artistName", "trackName", "msPlayed"]
      : ["ts", "master_metadata_album_artist_name", "master_metadata_track_name", "ms_played"];
  let plays = 0;
  for (const row of rows as (Row | null)[]) {
    if (typeof row !== "object" || row === null) continue;
    const end = parseUtc(row[time]);
    const a = row[artist];
    const t = row[track];
    const played = row[ms];
    if (Number.isNaN(end) || typeof a !== "string" || typeof t !== "string" || !a || !t) continue;
    if (typeof played !== "number" || !(played >= 0 && played < 86_400_000)) continue;
    const skipped = typeof row.skipped === "boolean" ? (row.skipped ? 1 : 0) : -1;
    if (format === "extended" && end > sink.extendedEnd) sink.extendedEnd = end;
    sink[format].add(end, played, a, t, format === "account" ? -1 : skipped);
    plays++;
  }
  return plays;
}

function detect(rows: unknown[]): Format | null {
  const first = rows.find((r) => typeof r === "object" && r !== null) as Row | undefined;
  if (!first) return null;
  if ("endTime" in first && "msPlayed" in first) return "account";
  if ("ts" in first && "ms_played" in first) return "extended";
  return null;
}

/** Collects any number of export files, in either format, into one history. */
export class ExportReader {
  private sink: Sink = {
    account: new HistoryBuilder(),
    extended: new HistoryBuilder(),
    extendedEnd: Number.NEGATIVE_INFINITY,
  };
  readonly reports: FileReport[] = [];

  fail(name: string, problem: FileProblem): void {
    this.reports.push({ name, format: null, plays: 0, ignored: 0, problem });
  }

  addJson(name: string, text: string): void {
    let data: unknown;
    try {
      data = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
    } catch {
      this.fail(name, "not-json");
      return;
    }
    const format = Array.isArray(data) ? detect(data) : null;
    if (!Array.isArray(data) || !format) {
      this.fail(name, "not-history");
      return;
    }
    const plays = readRows(data, format, this.sink);
    this.reports.push({
      name,
      format,
      plays,
      ignored: data.length - plays,
      problem: plays === 0 ? "no-music" : null,
    });
  }

  /**
   * Merges what was read. The two formats describe the same plays with different precision, so where both
   * are present the account data only fills in the time after the extended history stops.
   */
  finish(): History {
    const { account, extended, extendedEnd } = this.sink;
    if (extended.size === 0) return account.finish();
    const rest = account.finish();
    for (let i = 0; i < rest.n; i++) {
      if (rest.end[i] <= extendedEnd) continue;
      extended.add(rest.end[i], rest.ms[i], rest.artists[rest.artist[i]], rest.tracks[rest.track[i]], -1);
    }
    return extended.finish();
  }
}
