import { radiusAt } from "../ui/organism.ts";
import { type CardData, drawFace } from "./face.ts";
import { type Look, look } from "./morph.ts";
import { ART, H, W } from "./shader.ts";

const TAU = 2 * Math.PI;
const RINGS = 11;
/** Bands per ring; enough for the colours to run into each other. */
const BANDS = 8;
const STEPS = 160;

const smooth = (lo: number, hi: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

/** The colour of a thin film seen head-on: the formula of the shader, for one thickness. */
export function film(nanometres: number, brightness = 1): string {
  const part = (wavelength: number) =>
    Math.round(255 * brightness * (0.5 - 0.5 * Math.cos((TAU * 2 * 1.45 * nanometres) / wavelength)));
  return `rgb(${part(650)} ${part(532)} ${part(450)})`;
}

/**
 * The card for browsers without WebGL. It has the shape, contour rings and film colours of the shader, but
 * no texture and no sparkle, and it can be used in the same places.
 */
export class FlatCard {
  readonly canvas = document.createElement("canvas");
  private face = document.createElement("canvas");
  private look: Look | null = null;

  constructor(width: number, height: number, faceWidth: number) {
    this.face.width = faceWidth;
    this.face.height = Math.round((faceWidth * H) / W);
    this.resize(width, height);
  }

  resize(width: number, height: number): void {
    this.canvas.width = width;
    this.canvas.height = height;
  }

  setCard(d: CardData): void {
    this.setLook(look(d));
  }

  setLook(l: Look): void {
    this.look = l;
    drawFace(this.face, l.data);
  }

  /** Tilt from -1 to 1 on both axes. */
  render(x: number, y: number): void {
    const c = this.canvas.getContext("2d");
    if (!c || !this.look) return;
    const { width, height } = this.canvas;
    const { foil, data } = this.look;
    const lean = 0.8 * x + 0.6 * y;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, width, height);
    // The same margin as the 3D card. Turning it away narrows it.
    const scale = Math.min(width / W, height / H) / 1.07;
    c.translate(width / 2, height / 2);
    c.scale(scale * Math.cos(0.42 * x), scale * Math.cos(0.42 * y));
    c.translate(-W / 2, -H / 2);

    // Film thickness grows with x + 0.7 y, as in the shader, from one corner to the opposite one.
    const far = W + 0.7 * H;
    const frame = c.createLinearGradient(0, 0, far / 1.49, (0.7 * far) / 1.49);
    for (let i = 0; i <= 24; i++) {
      frame.addColorStop(i / 24, film(415 + 0.32 * far * (i / 24) + 260 * lean, 0.55 + 0.45 * foil));
    }
    c.fillStyle = frame;
    c.beginPath();
    c.roundRect(0, 0, W, H, 30);
    c.fill();
    c.fillStyle = "#0B0B0F";
    c.beginPath();
    c.roundRect(14, 14, W - 28, H - 28, 18);
    c.fill();

    c.save();
    c.beginPath();
    c.roundRect(ART.x, ART.y, ART.w, ART.h, 8);
    c.clip();
    c.fillStyle = "#07070A";
    c.fillRect(ART.x, ART.y, ART.w, ART.h);
    c.translate(ART.x + ART.w / 2, ART.y + ART.h / 2);
    const reach = ART.h / 2 - 12;
    const trace = (size: number) => {
      c.beginPath();
      for (let i = 0; i < STEPS; i++) {
        const r = radiusAt(data.values, i / STEPS) * reach * size;
        const angle = (i / STEPS - 0.25) * TAU;
        c.lineTo(r * Math.cos(angle), r * Math.sin(angle));
      }
      c.closePath();
    };
    c.lineWidth = 1;
    for (let size = 1.2; size < 2.4; size += 0.2) {
      c.strokeStyle = film(415 + 260 * lean + 200 * size, 0.12 * smooth(2.4, 1, size) + 0.05);
      trace(size);
      c.stroke();
    }
    for (let i = RINGS * BANDS; i > 0; i--) {
      const g = i / (RINGS * BANDS);
      const ring = Math.abs(((g * RINGS) % 1) - 0.5) * 2;
      const relief = 0.2 + 0.8 * smooth(0.25, 0.85, ring);
      c.fillStyle = film(
        240 + 520 * g + 300 * lean,
        relief * (0.35 + 0.65 * smooth(0, 1, g)) * (0.62 + 0.38 * foil),
      );
      trace(g);
      c.fill();
    }
    c.fillStyle = "#B8F35A";
    trace(0.115);
    c.fill();
    c.strokeStyle = "#EDF2FF";
    c.lineWidth = 4;
    trace(1);
    c.stroke();
    c.restore();
    c.drawImage(this.face, 0, 0, W, H);
  }

  /** The pixels of a fresh frame. */
  pixels(x: number, y: number): Uint8ClampedArray {
    this.render(x, y);
    const c = this.canvas.getContext("2d");
    return c?.getImageData(0, 0, this.canvas.width, this.canvas.height).data ?? new Uint8ClampedArray();
  }

  dispose(): void {}
}
