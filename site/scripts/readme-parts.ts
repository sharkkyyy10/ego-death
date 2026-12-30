import bench from "../../results/bench.json" with { type: "json" };
import rarity from "../../results/rarity.json" with { type: "json" };
import validation from "../../results/validation.json" with { type: "json" };
import { en } from "../src/i18n/en.ts";
import { TRAITS } from "../src/traits/traits.ts";

const n = (x: number) => x.toLocaleString("en-GB");
const last = rarity.table[rarity.table.length - 1];

const PARTS: Record<string, string> = {
  validation: `\n| Trait | Recovered | Half-years agree |\n|---|---|---|\n${TRAITS.map(
    (t, i) =>
      `| ${en.traits[i]} | ${validation.recovery[t].toFixed(2)} | ${validation.halfYearAgreement[t].toFixed(2)} |`,
  ).join("\n")}\n`,
  bench: `A ${bench.history.years}-year history of ${n(bench.history.plays)} plays (${bench.history.megabytes} MB of JSON) is parsed in ${n(bench.medianMs.parse)} ms and measured in ${bench.medianMs.measure} ms. Building your double takes ${bench.medianMs.double} ms and dissolving you ${bench.medianMs.dissolve} ms. Medians of ${bench.runs} runs in Node on an ${bench.machine.cpu.replace(/\(R\)|\(TM\)|\d+th Gen /g, "").trim()}. The first page needs ${bench.initialJsKilobytesGzip} kB of gzipped JavaScript.`,
  rarity: `with ${n(last.contributors)} simulated contributors, ${n(last.serverTiers.mythic)} of ${n(rarity.cards)} cards came out "mythic".`,
};

export function fillReadme(text: string): string {
  let out = text;
  for (const [name, body] of Object.entries(PARTS)) {
    const marked = new RegExp(`(<!-- ${name} -->)[\\s\\S]*?(<!-- /${name} -->)`);
    if (!marked.test(out)) throw new Error(`README marker ${name} missing`);
    out = out.replace(marked, (_, open: string, close: string) => open + body + close);
  }
  return out;
}
