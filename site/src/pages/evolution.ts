import { faceData } from "../card/describe.ts";
import { lang, tr } from "../i18n/index.ts";
import { h } from "../lib/dom.ts";
import type { Reading } from "../parse/messages.ts";
import { driftLine } from "../phrases/drift.ts";
import { yearValues } from "../state.ts";
import { shifts, turn } from "../traits/drift.ts";
import { morphing } from "./morphing.ts";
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
  const verdict = h("p", { class: "lead" });
  const span = h("p", { class: "note" });
  const list = h("ul", { class: "shifts" });
  let segment = -1;

  return morphing({
    id: "years",
    title: t.card.aging.title,
    lead: t.card.aging.lead,
    alt: t.card.alt(cards[last].title, t.card.aging.title),
    cards,
    slider: t.card.aging.slider,
    ends: [periods[0], periods[last]],
    start: last,
    value: (i) => periods[i],
    playMs: PLAY_MS * last,
    aside: h("div", {}, verdict, h("h3", {}, t.card.aging.changes), list, span),
    onMove(at) {
      const k = Math.min(last - 1, Math.floor(at));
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
    },
  });
}
