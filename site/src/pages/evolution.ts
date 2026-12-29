import { faceData } from "../card/describe.ts";
import { morph } from "../card/morph.ts";
import type { Stage } from "../card/stage.ts";
import { lang, tr } from "../i18n/index.ts";
import { h, motionOff } from "../lib/dom.ts";
import type { Reading } from "../parse/messages.ts";
import { driftLine } from "../phrases/drift.ts";
import { yearValues } from "../state.ts";
import { shifts, turn } from "../traits/drift.ts";
import { period } from "./period.ts";

export const MOONSHOT: boolean = __MOONSHOT__;

const PLAY_MS = 2600;

/** The card of every measured year, with a slider that morphs from one to the next. */
export function evolution(reading: Reading): { element: HTMLElement; stop(): void } {
  const t = tr();
  const values = yearValues();
  const periods = values.map((_, i) => period(reading, i));
  const cards = values.map((v, i) => faceData(v, null, periods[i]));
  const last = cards.length - 1;

  const holder = h("div", { class: "holder" });
  const verdict = h("p", { class: "lead" });
  const span = h("p", { class: "note" });
  const list = h("ul", { class: "shifts" });
  const input = h("input", {
    type: "range",
    id: "years",
    min: 0,
    max: last * 100,
    step: 1,
    value: last * 100,
  });

  let stage: Stage | null = null;
  let segment = -1;
  let frame = 0;
  let stopped = false;

  const paint = () => {
    const at = Number(input.value) / 100;
    const k = Math.min(last - 1, Math.floor(at));
    input.style.setProperty("--fill", `${(at / last) * 100}%`);
    input.setAttribute("aria-valuetext", periods[Math.round(at)]);
    stage?.show(morph(cards[k], cards[k + 1], at - k));
    if (k === segment) return;
    segment = k;
    const ranked = shifts(values[k], values[k + 1]);
    verdict.textContent = driftLine(turn(ranked), lang());
    span.textContent = t.card.aging.from(periods[k], periods[k + 1]);
    list.replaceChildren(
      ...ranked
        .slice(0, 3)
        .filter((s) => s.delta !== 0)
        .map((s) =>
          h(
            "li",
            { class: s.delta > 0 ? "up" : "down" },
            `${s.delta > 0 ? "+" : "−"}${Math.abs(s.delta)} ${t.traits[s.trait]}`,
          ),
        ),
    );
  };
  input.addEventListener("input", () => {
    cancelAnimationFrame(frame);
    paint();
  });

  const play = () => {
    cancelAnimationFrame(frame);
    const start = performance.now();
    const step = (now: number) => {
      const x = Math.min(1, Math.max(0, (now - start) / (PLAY_MS * last)));
      input.value = String(Math.round(x * x * (3 - 2 * x) * last * 100));
      paint();
      if (x < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };

  import("../card/stage.ts").then(async ({ createStage }) => {
    const d = cards[last];
    const made = await createStage(d, t.card.alt(d.title, t.card.aging.title), t.card.noWebgl);
    if (stopped) return made.dispose();
    stage = made;
    holder.append(made.element);
    paint();
  });
  paint();

  return {
    element: h(
      "section",
      { class: "aging" },
      h("h2", {}, t.card.aging.title),
      h("p", {}, t.card.aging.lead),
      h(
        "div",
        { class: "columns" },
        h("div", {}, holder),
        h(
          "div",
          {},
          verdict,
          h("h3", {}, t.card.aging.changes),
          list,
          span,
          h("label", { for: "years" }, t.card.aging.slider),
          input,
          h("div", { class: "slider-ends" }, h("span", {}, periods[0]), h("span", {}, periods[last])),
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
