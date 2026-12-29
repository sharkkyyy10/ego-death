import type { Tier } from "../api/client.ts";
import { hash32 } from "../lib/rng.ts";
import type { CardData } from "./face.ts";

/** What the shader needs on top of the printed face. */
export interface Look {
  data: CardData;
  /** The texture noise blends from seed A to seed B; blending the seed itself would flicker. */
  seedA: number;
  seedB: number;
  mix: number;
  foil: number;
}

const FOIL: Record<Tier | "unrated", number> = {
  unrated: 0.55,
  common: 0.55,
  rare: 0.7,
  epic: 0.8,
  legendary: 0.9,
  mythic: 1,
};

/** The look of a single card. Equal specimens get equal texture. */
export function look(data: CardData): Look {
  const seed = hash32(data.specimen) / 4294967296;
  return { data, seedA: seed, seedB: seed, mix: 0, foil: FOIL[data.tier ?? "unrated"] };
}

/**
 * The card part-way between two years. At t = 0 and t = 1 this is exactly the look of the single cards, so
 * nothing jumps when the morph ends. The printed words change over at the midpoint.
 */
export function morph(from: CardData, to: CardData, t: number): Look {
  const a = look(from);
  const b = look(to);
  if (t <= 0) return a;
  if (t >= 1) return b;
  const lerp = (x: number, y: number) => x * (1 - t) + y * t;
  return {
    data: { ...(t < 0.5 ? from : to), values: from.values.map((v, i) => lerp(v, to.values[i])) },
    seedA: a.seedA,
    seedB: b.seedA,
    mix: t,
    foil: lerp(a.foil, b.foil),
  };
}
