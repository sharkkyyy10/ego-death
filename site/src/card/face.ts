import type { Tier } from "../api/client.ts";
import { ART, H, W } from "./shader.ts";

/** Everything a card shows. Two cards with equal data are drawn pixel for pixel the same. */
export interface CardData {
  /** Trait values, 0 to 100. */
  values: number[];
  /** Printed instead of the values when only coarser numbers are known. */
  numbers?: readonly number[];
  labels: readonly string[];
  title: string;
  specimen: string;
  tier: Tier | null;
  tierLabel: string;
  period: string;
  satire: string;
}

export const GEMS: Record<Tier | "unrated", string> = {
  unrated: "#A5A4B3",
  common: "#ECEBF2",
  rare: "#7DE2FF",
  epic: "#B79CFF",
  legendary: "#FFD48A",
  mythic: "#FF9AD5",
};

const DISPLAY = '"Big Shoulders Display", "Arial Narrow", sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, monospace';

/** Waits for the fonts. A font that can't be loaded is replaced by a similar one; the card matters more. */
export async function loadCardFonts(): Promise<void> {
  await Promise.allSettled(
    [`900 58px ${DISPLAY}`, `700 24px ${DISPLAY}`, `400 17px ${MONO}`, `700 17px ${MONO}`].map((f) =>
      document.fonts.load(f, "Aé0"),
    ),
  );
}

/** Largest size, up to `size`, at which the text fits the width. */
function setFitting(
  c: CanvasRenderingContext2D,
  text: string,
  weight: number,
  size: number,
  width: number,
): void {
  c.font = `${weight} ${size}px ${DISPLAY}`;
  const wide = c.measureText(text).width;
  if (wide > width) c.font = `${weight} ${Math.floor((size * width) / wide)}px ${DISPLAY}`;
}

/** Draws text, gem and stat bars on a transparent sheet that the shader lays over the foil. */
export function drawFace(canvas: HTMLCanvasElement, d: CardData): void {
  const c = canvas.getContext("2d");
  if (!c) return;
  const scale = canvas.width / W;
  c.setTransform(scale, 0, 0, scale, 0, 0);
  c.clearRect(0, 0, W, H);
  const left = ART.x;
  const right = ART.x + ART.w;
  c.textBaseline = "alphabetic";

  c.fillStyle = "#FFFFFF";
  c.textAlign = "left";
  setFitting(c, d.title, 900, 62, ART.w);
  c.fillText(d.title, left, 94);

  const gem = GEMS[d.tier ?? "unrated"];
  c.font = `400 17px ${MONO}`;
  c.fillStyle = "#C9C8D6";
  c.fillText(d.specimen, left, 128);
  c.textAlign = "right";
  c.fillStyle = gem;
  c.font = `700 17px ${MONO}`;
  c.fillText(d.tierLabel, right, 128);
  const gx = right - c.measureText(d.tierLabel).width - 20;
  c.beginPath();
  c.moveTo(gx, 113);
  c.lineTo(gx + 9, 122);
  c.lineTo(gx, 131);
  c.lineTo(gx - 9, 122);
  c.closePath();
  if (d.tier) c.fill();
  else {
    c.strokeStyle = gem;
    c.lineWidth = 2;
    c.stroke();
  }

  const column = (ART.w - 32) / 2;
  d.values.forEach((value, i) => {
    const x = left + (i % 2) * (column + 32);
    const y = 626 + Math.floor(i / 2) * 50;
    c.fillStyle = "#ECEBF2";
    c.textAlign = "left";
    c.font = `700 24px ${DISPLAY}`;
    c.fillText(d.labels[i], x, y);
    c.textAlign = "right";
    c.font = `700 19px ${MONO}`;
    c.fillText(String(d.numbers?.[i] ?? Math.round(value)), x + column, y);
    c.fillStyle = "#2B2B36";
    c.fillRect(x, y + 9, column, 6);
    c.fillStyle = "#B8F35A";
    c.fillRect(x, y + 9, (column * value) / 100, 6);
  });

  c.font = `400 15px ${MONO}`;
  c.textAlign = "left";
  c.fillStyle = "#C9C8D6";
  c.fillText(d.period, left, 838);
  c.save();
  c.translate(right - 52, 829);
  c.rotate(-0.07);
  c.strokeStyle = "#B8F35A";
  c.lineWidth = 2;
  c.strokeRect(-50, -16, 100, 30);
  c.textAlign = "center";
  c.fillStyle = "#B8F35A";
  c.font = `900 24px ${DISPLAY}`;
  c.fillText(d.satire, 0, 8);
  c.restore();
}
