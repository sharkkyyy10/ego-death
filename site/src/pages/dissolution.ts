import { faceData } from "../card/describe.ts";
import { locale, tr } from "../i18n/index.ts";
import { h } from "../lib/dom.ts";
import { go, type Page } from "../router.ts";
import { state } from "../state.ts";
import { distance } from "../traits/dissolve.ts";
import { traitValues } from "../traits/traits.ts";
import { morphing } from "./morphing.ts";
import { period } from "./period.ts";

/** The card with its most important artists taken away one after the other. */
export const dissolution: Page = (root) => {
  const { self, reading, screen } = state();
  if (!self) return go("/self", true);
  if (!reading) return go("/evidence", true);
  const t = tr().card.dissolve;
  const losses = reading.losses ?? [];
  const back = h("p", {}, h("a", { href: "/card" }, t.back));
  if (losses.length === 0) {
    root.append(
      h("h1", {}, t.title),
      h("p", { class: "lead" }, reading.losses ? tr().double.tooFew : t.outdated),
      h("p", {}, h("a", { class: "button", href: "/evidence" }, tr().report.swap)),
      back,
    );
    return;
  }
  const when = period(reading, reading.years.length - 1);
  const values = [reading.years[reading.years.length - 1].metrics, ...losses.map((l) => l.metrics)].map((m) =>
    traitValues(m, screen.hours),
  );
  const cards = values.map((v) => faceData(v, null, when));
  const whole = values[0];
  const points = (x: number) => Math.round(x).toLocaleString(locale());
  /** The first card with another name. */
  const turned = cards.findIndex((c) => c.title !== cards[0].title);

  const verdict = h("p", { class: "lead" });
  const compare = h("p", {});
  const items = losses.map((l) =>
    h(
      "li",
      {},
      h("span", {}, l.artist),
      " ",
      h("small", {}, t.plays(l.plays.toLocaleString(locale()), l.plays)),
    ),
  );
  let shown = -1;

  const lead = turned > 0 ? t.lead(turned, cards[0].title) : t.stubborn(losses.length, cards[0].title);
  const view = morphing({
    id: "losses",
    alt: tr().card.alt(cards[0].title, t.title),
    cards,
    slider: t.slider,
    ends: [t.all, t.without(losses.length)],
    start: 0,
    value: (i) => (i === 0 ? t.all : t.without(i)),
    playMs: 900 * losses.length,
    aside: h(
      "div",
      {},
      h("div", { role: "status" }, verdict, compare),
      h("ol", { class: "losses" }, ...items),
      h("p", { class: "note" }, t.note),
    ),
    onMove(at) {
      const k = Math.round(at);
      if (k === shown) return;
      shown = k;
      for (const [i, li] of items.entries()) li.classList.toggle("gone", i < k);
      verdict.textContent =
        k === 0
          ? t.intact(cards[0].title)
          : cards[k].title === cards[0].title
            ? turned > 0 && k > turned
              ? t.returned(cards[0].title)
              : t.still(cards[0].title)
            : t.now(cards[k].title);
      compare.textContent =
        k === 0
          ? ""
          : t.moved(
              points(distance(whole, values[k])),
              points(distance(whole, traitValues(losses[k - 1].control, screen.hours))),
            );
    },
  });
  root.append(h("h1", {}, t.title), h("p", { class: "lead" }, lead), view.element, back);
  return view.stop;
};
