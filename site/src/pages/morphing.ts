import type { CardData } from "../card/face.ts";
import { morph } from "../card/morph.ts";
import type { Stage } from "../card/stage.ts";
import { tr } from "../i18n/index.ts";
import { h, motionOff } from "../lib/dom.ts";

export interface Morphing {
  /** Used for the ids of the controls. */
  id: string;
  title?: string;
  lead?: string;
  /** Description of the picture. */
  alt: string;
  /** At least two cards. The slider morphs from each one to the next. */
  cards: CardData[];
  slider: string;
  ends: [string, string];
  /** Where the slider starts, as an index into `cards`. */
  start: number;
  /** What the slider reads out when the card nearest to it is `i`. */
  value(i: number): string;
  /** The text beside the card. */
  aside: HTMLElement;
  /** Runs when the slider moves, with its position as a fraction of an index. */
  onMove(at: number): void;
  /** Length of a full playback, in milliseconds. */
  playMs: number;
}

/** A card that changes under a slider, with a button that plays the change. */
export function morphing(o: Morphing): { element: HTMLElement; stop(): void } {
  const t = tr();
  const last = o.cards.length - 1;
  const holder = h("div", { class: "holder" });
  const input = h("input", {
    type: "range",
    id: o.id,
    min: 0,
    max: last * 100,
    step: 1,
    value: o.start * 100,
  });
  let stage: Stage | null = null;
  let frame = 0;
  let stopped = false;

  const paint = () => {
    const at = Number(input.value) / 100;
    const k = Math.min(last - 1, Math.floor(at));
    input.style.setProperty("--fill", `${(at / last) * 100}%`);
    input.setAttribute("aria-valuetext", o.value(Math.round(at)));
    stage?.show(morph(o.cards[k], o.cards[k + 1], at - k));
    o.onMove(at);
  };
  input.addEventListener("input", () => {
    cancelAnimationFrame(frame);
    paint();
  });

  const play = () => {
    cancelAnimationFrame(frame);
    const start = performance.now();
    const step = (now: number) => {
      const x = Math.min(1, Math.max(0, (now - start) / o.playMs));
      input.value = String(Math.round(x * x * (3 - 2 * x) * last * 100));
      paint();
      if (x < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };

  import("../card/stage.ts").then(async ({ createStage }) => {
    const made = await createStage(o.cards[o.start], o.alt, t.card.noWebgl);
    if (stopped) return made.dispose();
    stage = made;
    holder.append(made.element);
    paint();
  });
  paint();

  return {
    element: h(
      "section",
      { class: o.title ? "aging" : null },
      o.title ? h("h2", {}, o.title) : null,
      o.lead ? h("p", {}, o.lead) : null,
      h(
        "div",
        { class: "columns" },
        h("div", {}, holder),
        h(
          "div",
          {},
          o.aside,
          h("label", { for: o.id }, o.slider),
          input,
          h("div", { class: "slider-ends" }, h("span", {}, o.ends[0]), h("span", {}, o.ends[1])),
          motionOff()
            ? null
            : h(
                "p",
                {},
                h("button", { type: "button", class: "plain-button", onclick: play }, t.card.aging.play),
              ),
        ),
      ),
    ),
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      stage?.dispose();
    },
  };
}
