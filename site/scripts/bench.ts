// Times the parser and the measurements on a ten-year history, and weighs the first download of the site.
// Needs a build in dist/. Writes ../results/bench.json. Run with: npm run build && npm run bench
import { readFileSync, writeFileSync } from "node:fs";
import { arch, cpus, platform } from "node:os";
import { gzipSync } from "node:zlib";
import { drawRounds } from "../src/double/double.ts";
import { type InputFile, readFiles } from "../src/parse/files.ts";
import { localClock } from "../src/parse/localtime.ts";
import { type Habits, synthesise } from "../src/synth/listener.ts";
import { dissolve } from "../src/traits/dissolve.ts";
import { measureYears } from "../src/traits/metrics.ts";

const RUNS = 7;
const DAYS = 3650;
const habits: Habits = {
  playsPerDay: 80,
  library: 200,
  skew: 2,
  novelty: 0.02,
  loop: 0.15,
  skip: 0.2,
  peakHour: 18,
  focus: 1.5,
  night: 0.1,
  screenHours: 4,
};
const history = synthesise({ seed: 1, start: Date.UTC(2016, 11, 1), periods: [{ days: DAYS, habits }] });

// Same fields as the extended export, split into files of about 16,000 plays as Spotify does.
const rows: string[] = [];
for (let i = 0; i < history.n; i++) {
  rows.push(
    JSON.stringify({
      ts: `${new Date(history.end[i]).toISOString().slice(0, 19)}Z`,
      platform: "android",
      ms_played: history.ms[i],
      conn_country: "FR",
      master_metadata_track_name: history.tracks[history.track[i]],
      master_metadata_album_artist_name: history.artists[history.artist[i]],
      master_metadata_album_album_name: "An Album",
      spotify_track_uri: "spotify:track:0000000000000000000000",
      episode_name: null,
      episode_show_name: null,
      reason_start: "trackdone",
      reason_end: history.skipped[i] ? "fwdbtn" : "trackdone",
      shuffle: false,
      skipped: history.skipped[i] === 1,
      offline: false,
      incognito_mode: false,
    }),
  );
}
const files: InputFile[] = [];
for (let i = 0; i < rows.length; i += 16_000) {
  const text = `[${rows.slice(i, i + 16_000).join(",")}]`;
  files.push({ name: `Streaming_History_Audio_${files.length}.json`, bytes: new TextEncoder().encode(text) });
}

function median(work: () => void): number {
  const times = Array.from({ length: RUNS }, () => {
    const start = performance.now();
    work();
    return performance.now() - start;
  });
  return Math.round(times.sort((a, b) => a - b)[Math.floor(RUNS / 2)]);
}

const { history: read } = readFiles(files);
const parseMs = median(() => void readFiles(files));
// A new clock each time, so that the time zone lookups are part of the measurement.
const measureMs = median(() => void measureYears(read, localClock("Europe/Paris")));

const doubleMs = median(() => void drawRounds(read, localClock("Europe/Paris")));
const dissolveMs = median(() => void dissolve(read, localClock("Europe/Paris")));

const dist = new URL("../dist/", import.meta.url);
const html = readFileSync(new URL("index.html", dist), "utf8");
const scripts = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)].map((m) => m[1]);
const initial = scripts.reduce((sum, s) => sum + gzipSync(readFileSync(new URL(s, dist))).length, 0);

const out = {
  command: "npm run build && npm run bench",
  machine: { cpu: cpus()[0].model, platform: platform(), arch: arch(), node: process.version },
  history: {
    years: DAYS / 365,
    plays: read.n,
    megabytes: Math.round(files.reduce((n, f) => n + f.bytes.length, 0) / 1e6),
  },
  runs: RUNS,
  medianMs: { parse: parseMs, measure: measureMs, double: doubleMs, dissolve: dissolveMs },
  initialJsKilobytesGzip: Math.round(initial / 100) / 10,
};
writeFileSync(new URL("../../results/bench.json", import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
console.log(out);
