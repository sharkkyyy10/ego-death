import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { ExportReader, parseUtc } from "../src/parse/export.ts";
import { readFiles } from "../src/parse/files.ts";
import { localClock } from "../src/parse/localtime.ts";
import { readScreenTime } from "../src/parse/screen.ts";

const account = (endTime: string, artistName: string, trackName: string, msPlayed = 200_000) => ({
  endTime,
  artistName,
  trackName,
  msPlayed,
});
const extended = (ts: string, artist: string | null, track: string | null, more = {}) => ({
  ts,
  ms_played: 180_000,
  master_metadata_album_artist_name: artist,
  master_metadata_track_name: track,
  skipped: false,
  shuffle: false,
  reason_end: "trackdone",
  ...more,
});
const file = (name: string, rows: unknown) => ({ name, bytes: strToU8(JSON.stringify(rows)) });

describe("timestamps", () => {
  it("reads both formats as UTC", () => {
    expect(parseUtc("2026-03-01 23:59")).toBe(Date.UTC(2026, 2, 1, 23, 59));
    expect(parseUtc("2026-03-01T23:59:07Z")).toBe(Date.UTC(2026, 2, 1, 23, 59, 7));
  });

  it("rejects anything else", () => {
    for (const bad of [
      "",
      "yesterday",
      "2026-13-01 00:00",
      "2026/03/01 10:00",
      null,
      17,
      "2026-03-01 2x:00",
    ]) {
      expect(parseUtc(bad)).toBeNaN();
    }
  });
});

describe("export files", () => {
  it("reads account data", () => {
    const { history, reports } = readFiles([
      file("StreamingHistory_music_0.json", [
        account("2026-01-02 10:00", "B", "two"),
        account("2026-01-01 10:00", "A", "one", 1234),
      ]),
    ]);
    expect(reports).toEqual([
      { name: "StreamingHistory_music_0.json", format: "account", plays: 2, ignored: 0, problem: null },
    ]);
    expect([...history.ms]).toEqual([1234, 200_000]);
    expect(history.artists[history.artist[0]]).toBe("A");
    expect([...history.skipped]).toEqual([-1, -1]);
  });

  it("reads extended history, keeps the skip flag and ignores podcasts", () => {
    const { history, reports } = readFiles([
      file("Streaming_History_Audio_2025_1.json", [
        extended("2025-01-01T10:00:00Z", "A", "one", { skipped: true }),
        extended("2025-01-01T10:05:00Z", null, null),
        extended("2025-01-01T10:09:00Z", "A", "two", { skipped: null }),
      ]),
    ]);
    expect(reports[0]).toMatchObject({ format: "extended", plays: 2, ignored: 1 });
    expect([...history.skipped]).toEqual([1, -1]);
  });

  it("finds the music files inside a zip and leaves the rest alone", () => {
    const zip = zipSync({
      "Spotify Account Data/StreamingHistory_music_0.json": strToU8(
        JSON.stringify([account("2026-01-01 10:00", "A", "one")]),
      ),
      "Spotify Account Data/StreamingHistory_music_1.json": strToU8(
        JSON.stringify([account("2026-01-01 11:00", "A", "two")]),
      ),
      "Spotify Account Data/StreamingHistory_podcast_0.json": strToU8("[]"),
      "Spotify Account Data/Userdata.json": strToU8('{"email":"private"}'),
    });
    const { history, reports } = readFiles([{ name: "my_spotify_data.zip", bytes: zip }]);
    expect(history.n).toBe(2);
    expect(reports.map((r) => r.name)).toEqual([
      "StreamingHistory_music_0.json",
      "StreamingHistory_music_1.json",
    ]);
  });

  it("counts overlapping uploads once", () => {
    const rows = [account("2026-01-01 10:00", "A", "one"), account("2026-01-01 11:00", "A", "two")];
    expect(readFiles([file("a.json", rows), file("b.json", rows)]).history.n).toBe(2);
  });

  it("uses account data only after the extended history ends", () => {
    const { history } = readFiles([
      file("a.json", [account("2026-01-01 10:00", "A", "one"), account("2026-02-01 10:00", "B", "new")]),
      file("e.json", [extended("2026-01-01T10:00:30Z", "A", "one")]),
    ]);
    expect(history.n).toBe(2);
    expect(history.artists[history.artist[1]]).toBe("B");
  });

  it("reports bad files without giving up on good ones", () => {
    const { history, reports } = readFiles([
      { name: "broken.json", bytes: strToU8('[{"endTime":') },
      file("object.json", { a: 1 }),
      file("other.json", [{ query: "x" }]),
      file("empty.json", []),
      file("podcasts.json", [extended("2025-01-01T10:05:00Z", null, null)]),
      { name: "bad.zip", bytes: new Uint8Array([0x50, 0x4b, 3, 4, 9, 9, 9]) },
      { name: "none.zip", bytes: zipSync({ "Userdata.json": strToU8("{}") }) },
      file("good.json", [account("2026-01-01 10:00", "A", "one"), null, 7, account("nope", "A", "x")]),
      file("negative.json", [account("2026-01-01 12:00", "A", "x", -5)]),
    ]);
    expect(reports.map((r) => r.problem)).toEqual([
      "not-json",
      "not-history",
      "not-history",
      "not-history",
      "no-music",
      "bad-zip",
      "not-history",
      null,
      "no-music",
    ]);
    expect(reports[7]).toMatchObject({ plays: 1, ignored: 3 });
    expect(history.n).toBe(1);
  });

  it("accepts a byte order mark and an empty upload", () => {
    const reader = new ExportReader();
    reader.addJson("bom.json", `\ufeff${JSON.stringify([account("2026-01-01 10:00", "A", "one")])}`);
    expect(reader.reports[0].problem).toBeNull();
    expect(readFiles([]).history.n).toBe(0);
  });
});

describe("local time", () => {
  const hour = (zone: string, utc: number) => new Date(localClock(zone)(utc)).getUTCHours();

  it("follows the zone, including half hours", () => {
    const noon = Date.UTC(2026, 0, 15, 12);
    expect(hour("UTC", noon)).toBe(12);
    expect(hour("Europe/Paris", noon)).toBe(13);
    expect(new Date(localClock("Asia/Kolkata")(noon)).toISOString()).toContain("T17:30");
  });

  it("switches at the right minute when the clocks change", () => {
    const change = Date.UTC(2026, 2, 29, 1);
    expect(hour("Europe/Paris", change - 1)).toBe(1);
    expect(hour("Europe/Paris", change)).toBe(3);
  });

  it("agrees with Intl for every half hour of a year", () => {
    for (const zone of ["America/New_York", "Australia/Lord_Howe", "Pacific/Auckland"]) {
      const clock = localClock(zone);
      const f = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit" });
      for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2027, 0, 1); t += 1_800_000) {
        expect(new Date(clock(t)).toISOString().slice(11, 16)).toBe(f.format(t));
      }
    }
  });
});

describe("screen time", () => {
  it("accepts decimals with a comma, clamps, and drops nonsense", () => {
    expect(readScreenTime("4,5", "96.4", ["social", "social", "nope", "video"])).toEqual({
      hours: 4.5,
      pickups: 96,
      categories: ["social", "video"],
    });
    expect(readScreenTime("99", "-3", [])).toEqual({ hours: 24, pickups: null, categories: [] });
    expect(readScreenTime("", "", [])).toEqual({ hours: null, pickups: null, categories: [] });
  });
});
