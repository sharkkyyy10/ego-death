import { h, motionOff } from "../lib/dom.ts";
import { REST } from "./export.ts";
import { type CardData, drawFace, loadCardFonts } from "./face.ts";
import { type Look, look } from "./morph.ts";
import { CardRenderer } from "./renderer.ts";
import { H, W } from "./shader.ts";

export interface Stage {
  element: HTMLElement;
  show(l: Look): void;
  dispose(): void;
  /** Set on phones that ask before sharing their orientation. */
  askForTilt: (() => Promise<void>) | null;
}

type AskingOrientation = { requestPermission?: () => Promise<"granted" | "denied"> };

/** A live card that follows the pointer or the phone. With reduced motion it is a still picture. */
export async function createStage(first: CardData, label: string, noWebgl: string): Promise<Stage> {
  await loadCardFonts();
  let card: CardRenderer;
  try {
    card = new CardRenderer(W, H, W * 2);
  } catch {
    // No WebGL: show the printed side without foil.
    const flat = h("canvas", {
      width: W * 2,
      height: H * 2,
      class: "flat-card",
      role: "img",
      "aria-label": label,
    });
    drawFace(flat, first);
    return {
      element: h("div", { class: "stage" }, flat, h("p", { class: "note" }, noWebgl)),
      show: (l) => drawFace(flat, l.data),
      dispose: () => {},
      askForTilt: null,
    };
  }
  const { canvas } = card;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", label);
  const element = h("div", { class: "stage" }, canvas);
  card.setLook(look(first));

  const still = motionOff();
  const at = { ...REST };
  let target: { x: number; y: number } | null = null;
  let frame = 0;
  let drawn = 0;
  let visible = true;
  const draw = (x: number, y: number) => {
    card.render(x, y);
    canvas.dataset.frames = String(++drawn);
  };
  const tick = (now: number) => {
    // Untouched, the card sways slowly; otherwise it eases towards the pointer or phone.
    const goal = target ?? { x: 0.45 * Math.cos(now / 1900), y: 0.3 * Math.sin(now / 2600) };
    at.x += (goal.x - at.x) * 0.09;
    at.y += (goal.y - at.y) * 0.09;
    draw(at.x, at.y);
    frame = requestAnimationFrame(tick);
  };
  const play = () => {
    cancelAnimationFrame(frame);
    if (still) draw(REST.x, REST.y);
    else if (visible) frame = requestAnimationFrame(tick);
  };

  const sizes = new ResizeObserver(() => {
    const ratio = Math.min(2, devicePixelRatio);
    const width = Math.round(element.clientWidth * ratio);
    if (width === 0) return;
    card.resize(width, Math.round((width * H) / W));
    play();
  });
  sizes.observe(element);
  const sight = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    play();
  });
  sight.observe(element);

  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  if (!still) {
    element.addEventListener("pointermove", (e) => {
      const r = element.getBoundingClientRect();
      target = {
        x: clamp(((e.clientX - r.left) / r.width) * 2 - 1),
        y: clamp(((e.clientY - r.top) / r.height) * 2 - 1),
      };
    });
    element.addEventListener("pointerleave", () => {
      target = null;
    });
  }

  // Phones: tilt is measured from the position in which the phone is first held.
  let origin: { beta: number; gamma: number } | null = null;
  const onTilt = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return;
    origin ??= { beta: e.beta, gamma: e.gamma };
    target = { x: clamp((e.gamma - origin.gamma) / 28), y: clamp((e.beta - origin.beta) / 28) };
  };
  const listen = () => window.addEventListener("deviceorientation", onTilt);
  const asks = (globalThis.DeviceOrientationEvent as AskingOrientation | undefined)?.requestPermission;
  if (!still && !asks) listen();

  return {
    element,
    show(l) {
      card.setLook(l);
      if (still) draw(REST.x, REST.y);
    },
    dispose() {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      sight.disconnect();
      window.removeEventListener("deviceorientation", onTilt);
      card.dispose();
    },
    askForTilt:
      !still && asks && matchMedia("(pointer: coarse)").matches
        ? async () => {
            if ((await asks.call(DeviceOrientationEvent)) === "granted") listen();
          }
        : null,
  };
}
