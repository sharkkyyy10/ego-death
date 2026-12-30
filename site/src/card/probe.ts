import type { Tier } from "../api/client.ts";
import { faceData } from "./describe.ts";
import type { CardData } from "./face.ts";
import type { Look } from "./morph.ts";

type Pixels = Uint8Array | Uint8ClampedArray;

/** Uses the painter this browser gets on the card page. */
async function draw(makeLooks: (m: typeof import("./morph.ts")) => Look[]): Promise<Pixels[]> {
  const [{ makeCard }, { loadCardFonts }, m] = await Promise.all([
    import("./make.ts"),
    import("./face.ts"),
    import("./morph.ts"),
  ]);
  await loadCardFonts();
  const card = makeCard(315, 440, 630);
  try {
    return makeLooks(m).map((l) => {
      card.setLook(l);
      return card.pixels(0.3, -0.2);
    });
  } finally {
    card.dispose();
  }
}

function hash(pixels: Pixels): string {
  let a = 0x811c9dc5;
  for (let i = 0; i < pixels.length; i++) a = Math.imul(a ^ pixels[i], 0x01000193);
  return (a >>> 0).toString(16).padStart(8, "0");
}

const plain = (values: number[], tier: Tier | null = null): CardData => faceData(values, tier, "");

export async function cardHash(values: number[], tier: Tier | null = null): Promise<string> {
  const [p] = await draw(({ look }) => [look(plain(values, tier))]);
  return hash(p);
}

export async function morphHash(a: number[], b: number[], t: number): Promise<string> {
  const [p] = await draw(({ morph }) => [morph(plain(a), plain(b), t)]);
  return hash(p);
}

/** Mean difference per colour channel (0 to 255) between two moments of a morph. */
export async function morphStep(a: number[], b: number[], from: number, to: number): Promise<number> {
  const [p, q] = await draw(({ morph }) => [from, to].map((t) => morph(plain(a), plain(b), t)));
  let sum = 0;
  for (let i = 0; i < p.length; i++) sum += Math.abs(p[i] - q[i]);
  return sum / p.length;
}
