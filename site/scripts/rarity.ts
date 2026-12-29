// Measures which tiers the rarity formula hands out once the invented crowd has contributed, by running the
// real worker. Writes ../results/rarity.json. Run with: npm run rarity
import { writeFileSync } from "node:fs";
import { createEdge } from "../dev/edge.ts";
import type { Rarity } from "../src/api/client.ts";
import { gem } from "../src/api/rating.ts";
import { quantile } from "../src/lib/stats.ts";
import { member } from "../src/synth/crowd.ts";
import { buckets, traitValues } from "../src/traits/traits.ts";

const SIZE = 1000;
const crowd = Array.from({ length: SIZE }, (_, i) => {
  const m = member(i);
  return buckets(traitValues(m.year.metrics, m.habits.screenHours));
});
const edge = createEdge();
const table: Record<string, unknown>[] = [];
let sent = 0;
for (const contributors of [0, 100, SIZE]) {
  for (; sent < contributors; sent++) {
    const body = JSON.stringify({ consent: true, buckets: crowd[sent] });
    const res = await edge.fetch("/api/contribute", { method: "POST", body, ip: `crowd-${sent}` });
    if (res.status !== 201) throw new Error(`contribution ${sent} failed`);
  }
  const tiers: Record<string, number> = { common: 0, rare: 0, epic: 0, legendary: 0, mythic: 0 };
  const gems: Record<string, number> = { unrated: 0, common: 0, rare: 0, epic: 0, legendary: 0, mythic: 0 };
  const odds: number[] = [];
  for (const b of crowd) {
    const r: Rarity = await (await edge.fetch(`/api/rarity?b=${b}`)).json();
    tiers[r.tier]++;
    gems[gem(r) ?? "unrated"]++;
    odds.push(r.oneIn);
  }
  odds.sort((a, b) => a - b);
  table.push({
    contributors,
    serverTiers: tiers,
    cardGems: gems,
    oneIn: { min: odds[0], median: Math.round(quantile(odds, 0.5)), max: odds[SIZE - 1] },
  });
}
const out = { command: "npm run rarity", cards: SIZE, table };
writeFileSync(new URL("../../results/rarity.json", import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
console.log(JSON.stringify(table, null, 1));
