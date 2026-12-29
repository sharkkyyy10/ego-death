import type { Tier } from "../api/client.ts";
import { tr } from "../i18n/index.ts";
import { buckets } from "../traits/traits.ts";
import type { CardData } from "./face.ts";

/** Indices of the strongest and second-strongest trait; earlier traits win ties. */
export function topTwo(values: readonly number[]): [number, number] {
  const order = values.map((_, i) => i).sort((a, b) => values[b] - values[a] || a - b);
  return [order[0], order[1]];
}

export function specimen(values: readonly number[]): string {
  const d = buckets(values).join("");
  return `${d.slice(0, 4)}-${d.slice(4)}`;
}

/** Puts words on a set of trait values, in the current language. */
export function faceData(values: number[], tier: Tier | null, period: string): CardData {
  const t = tr();
  const [first, second] = topTwo(values);
  return {
    values,
    labels: t.traits,
    title: t.card.title(t.traits[first], t.card.adjectives[second]),
    specimen: t.report.specimen(specimen(values)),
    tier,
    tierLabel: tier ? t.card.tiers[tier] : t.card.unrated,
    period,
    satire: t.seal.word,
  };
}
