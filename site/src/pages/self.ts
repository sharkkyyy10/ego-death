import { tr } from "../i18n/index.ts";
import { h } from "../lib/dom.ts";
import { go, keep, type Page } from "../router.ts";
import { patch, state } from "../state.ts";
import { organism } from "../ui/organism.ts";
import { slider } from "../ui/slider.ts";

export const self: Page = (root) => {
  const t = tr();
  const values = keep("ratings", () => [...(state().self ?? new Array<number>(8).fill(50))]);
  const figure = organism(t.traits);
  const paint = () => figure.update(values, null, t.self.figure);
  paint();
  root.append(
    h("h1", {}, t.self.h1),
    h("p", { class: "lead" }, t.self.lead),
    h(
      "div",
      { class: "columns" },
      h(
        "section",
        { class: "sliders" },
        ...t.self.questions.map((question, i) =>
          slider({
            label: question,
            value: values[i],
            low: t.self.low,
            high: t.self.high,
            onInput: (v) => {
              values[i] = v;
              paint();
            },
          }),
        ),
        h(
          "div",
          {},
          h(
            "button",
            {
              type: "button",
              onclick: () => {
                patch({ self: values });
                go(state().reading ? "/report" : "/evidence");
              },
            },
            t.self.next,
          ),
        ),
      ),
      h("figure", { class: "sticky" }, figure.svg, h("figcaption", { class: "note" }, t.self.figure)),
    ),
  );
};
