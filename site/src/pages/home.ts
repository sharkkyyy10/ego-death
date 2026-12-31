import profile from "../data/demo-profile.json" with { type: "json" };
import { tr } from "../i18n/index.ts";
import { h } from "../lib/dom.ts";
import { keep, type Page } from "../router.ts";
import { organism } from "../ui/organism.ts";
import { slider } from "../ui/slider.ts";

const DEMO: readonly number[] = profile.values;

export const home: Page = (root) => {
  const t = tr();
  const guess = keep("guess", () => [80, ...DEMO.slice(1)]);
  const figure = organism(t.traits);
  const readout = h("p", { class: "readout", "aria-live": "polite" });
  const paint = () => {
    const text = t.home.readout(guess[0], DEMO[0]);
    readout.textContent = text;
    figure.update(guess, DEMO, text);
  };
  paint();
  root.append(
    h(
      "section",
      { class: "hero" },
      h(
        "div",
        { class: "hero-text" },
        h("h1", {}, t.home.h1),
        h("p", { class: "lead" }, t.home.lead),
        h("p", {}, h("a", { class: "button", href: "/self" }, t.home.start)),
      ),
      h(
        "figure",
        { class: "hero-figure" },
        figure.svg,
        h(
          "figcaption",
          {},
          slider({
            label: t.home.slider,
            value: guess[0],
            onInput: (v) => {
              guess[0] = v;
              paint();
            },
          }),
          readout,
          h("p", { class: "note" }, t.home.figureNote),
        ),
      ),
    ),
    h(
      "section",
      {},
      h("h2", {}, t.home.mirrorsTitle),
      h(
        "dl",
        { class: "mirrors" },
        ...t.home.mirrors.map(([name, text]) => h("div", {}, h("dt", {}, name), h("dd", {}, text))),
      ),
      h("p", {}, t.home.mirrorsNote),
    ),
    h(
      "section",
      { id: "prior-art" },
      h("h2", {}, t.home.priorTitle),
      h("p", {}, t.home.prior),
      h(
        "ul",
        { class: "plain" },
        ...t.home.priorItems.map(([name, url, text]) =>
          h("li", {}, h("a", { href: url, rel: "noopener" }, name), ` ${text}`),
        ),
      ),
    ),
  );
};
