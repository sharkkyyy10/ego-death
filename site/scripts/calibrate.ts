// Builds the reference curves from an invented crowd and checks the traits against the habits it was given.
// Writes src/data/reference.json, src/data/demo-profile.json and ../results/validation.json.
// Run with: npm run calibrate
import { readFileSync, writeFileSync } from "node:fs";
import { spearman } from "../src/lib/stats.ts";
import { readFiles } from "../src/parse/files.ts";
import { calibrate, type Member, member } from "../src/synth/crowd.ts";
import { measureYears } from "../src/traits/metrics.ts";
import { TRAITS, traitValues } from "../src/traits/traits.ts";

const SIZE = 1000;
const write = (path: string, data: unknown) =>
  writeFileSync(new URL(path, import.meta.url), `${JSON.stringify(data, null, 1)}\n`);
const round = (x: number) => Number(x.toFixed(3));

const crowd = Array.from({ length: SIZE }, (_, i) => member(i));
const curves = calibrate(crowd);
write("../src/data/reference.json", { listeners: SIZE, curves });

const values = crowd.map((m) => traitValues(m.year.metrics, m.habits.screenHours, curves));
const column = (rows: number[][], k: number) => rows.map((r) => r[k]);
const planted: ((m: Member) => number)[] = [
  (m) => m.habits.novelty,
  (m) => m.habits.skew,
  (m) => m.habits.night,
  (m) => m.habits.skip,
  (m) => m.habits.focus,
  (m) => m.habits.loop,
  (m) => -m.habits.skew,
  (m) => m.habits.screenHours,
];
// Screen time is one fixed number per listener, so including it would make the halves agree by construction.
const half = (i: 0 | 1) => crowd.map((m) => traitValues(m.halves[i].metrics, null, curves));
const [first, second] = [half(0), half(1)];
const name = <T>(f: (k: number) => T) => Object.fromEntries(TRAITS.map((t, k) => [t, f(k)]));

write("../../results/validation.json", {
  command: "npm run calibrate",
  listeners: SIZE,
  plays: crowd.reduce((n, m) => n + m.year.metrics.plays, 0),
  recovery: name((k) => round(spearman(column(values, k), crowd.map(planted[k])))),
  halfYearAgreement: name((k) => round(spearman(column(first, k), column(second, k)))),
  correlations: name((k) => TRAITS.map((_, j) => round(spearman(column(values, k), column(values, j))))),
});

const bytes = new Uint8Array(
  readFileSync(new URL("../public/samples/streaming-history-demo.json", import.meta.url)),
);
const [year] = measureYears(readFiles([{ name: "demo.json", bytes }]).history, (t) => t);
write("../src/data/demo-profile.json", { values: traitValues(year.metrics, null, curves) });
console.log(year.facts, traitValues(year.metrics, null, curves));
