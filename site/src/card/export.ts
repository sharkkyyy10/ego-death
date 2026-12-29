import type { CardData } from "./face.ts";
import { CardRenderer } from "./renderer.ts";

export const EXPORT_W = 1080;
export const EXPORT_H = 1512;
export const LOOP_MS = 6000;
/** The angle at which still cards are shown. */
export const REST = { x: 0.34, y: -0.2 };

/** Renders on an opaque background; `paint` draws the card at a tilt. */
function sheet(d: CardData) {
  const renderer = new CardRenderer(EXPORT_W, EXPORT_H, EXPORT_W);
  renderer.setCard(d);
  const canvas = document.createElement("canvas");
  canvas.width = EXPORT_W;
  canvas.height = EXPORT_H;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("no 2D canvas");
  const paint = (x: number, y: number) => {
    renderer.render(x, y);
    c.fillStyle = "#07070A";
    c.fillRect(0, 0, EXPORT_W, EXPORT_H);
    c.drawImage(renderer.canvas, 0, 0);
  };
  return { canvas, paint, dispose: () => renderer.dispose() };
}

export async function cardPng(d: CardData): Promise<Blob> {
  const s = sheet(d);
  try {
    s.paint(REST.x, REST.y);
    return await new Promise((resolve, reject) =>
      s.canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("empty image"))), "image/png"),
    );
  } finally {
    s.dispose();
  }
}

const VIDEO_TYPES = ["video/mp4;codecs=avc1.640028", "video/mp4", "video/webm;codecs=vp9", "video/webm"];

export function videoType(): string | null {
  if (typeof MediaRecorder === "undefined" || !HTMLCanvasElement.prototype.captureStream) return null;
  return VIDEO_TYPES.find((t) => MediaRecorder.isTypeSupported(t)) ?? null;
}

/** Records one full circle of tilt, so the last frame leads back into the first. */
export async function cardLoop(d: CardData, type: string): Promise<Blob> {
  const s = sheet(d);
  try {
    s.paint(1, 0);
    const recorder = new MediaRecorder(s.canvas.captureStream(30), {
      mimeType: type,
      videoBitsPerSecond: 12e6,
    });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    const stopped = new Promise((resolve, reject) => {
      recorder.onstop = resolve;
      recorder.onerror = () => reject(new Error("recording failed"));
    });
    recorder.start();
    const start = performance.now();
    await new Promise<void>((resolve) => {
      const frame = () => {
        const t = (performance.now() - start) / LOOP_MS;
        if (t >= 1) return resolve();
        s.paint(0.8 * Math.cos(t * 2 * Math.PI), 0.6 * Math.sin(t * 2 * Math.PI));
        requestAnimationFrame(frame);
      };
      frame();
    });
    recorder.stop();
    await stopped;
    return new Blob(chunks, { type: type.split(";")[0] });
  } finally {
    s.dispose();
  }
}

export function save(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
