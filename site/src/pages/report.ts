import { locale, tr } from "../i18n/index.ts";
import { h } from "../lib/dom.ts";
import { go, type Page } from "../router.ts";
import { dataValues, state } from "../state.ts";
import { gapBetween } from "../traits/gap.ts";
import { organism } from "../ui/organism.ts";

function bar(label: string, value: number, isData: boolean): HTMLElement {
  return h(
    "dd",
    {},
    h("span", {}, label),
    h("span", { class: isData ? "bar is-data" : "bar" }, h("i", { style: `width:${value}%` })),
    h("b", {}, String(value)),
  );
}

export const report: Page = (root) => {
  const { self, reading } = state();
  const data = dataValues();
  if (!self) return go("/self", true);
  if (!data || !reading) return go("/evidence", true);
  const t = tr();
  const year = reading.years[reading.years.length - 1];
  const gap = gapBetween(self, data);
  const w = gap.widest;
  const headline = t.report.headline(t.traits[w], self[w], data[w]);
  const figure = organism(t.traits);
  figure.update(self, data, headline);
  const date = (ms: number) =>
    new Date(ms).toLocaleDateString(locale(), { dateStyle: "medium", timeZone: reading.zone });

  root.append(
    h("h1", { class: "headline" }, headline),
    h(
      "div",
      { class: "columns" },
      h(
        "section",
        {},
        h("h2", {}, t.report.gapTitle),
        h(
          "dl",
          { class: "bars" },
          ...t.traits.map((name, i) =>
            h(
              "div",
              {},
              h("dt", {}, name),
              bar(t.report.said, self[i], false),
              bar(t.report.data, data[i], true),
            ),
          ),
        ),
        h("p", { class: "note" }, t.report.axis),
        h(
          "p",
          { class: "note" },
          t.report.source(date(year.from), date(year.to), year.metrics.plays.toLocaleString(locale())),
        ),
        year.metrics.days < 60 || year.metrics.plays < 200
          ? h("p", { class: "problem" }, t.report.thin)
          : null,
      ),
      h(
        "section",
        { class: "sticky" },
        h("figure", {}, figure.svg, h("figcaption", { class: "note" }, t.report.figure)),
        h("p", { class: "gap-index" }, `${gap.index} `, h("small", {}, t.report.points)),
        h("p", {}, t.report.gapIndex),
        h(
          "p",
          { class: "row" },
          h("a", { href: "/self" }, t.report.redo),
          h("a", { href: "/evidence" }, t.report.swap),
        ),
      ),
    ),
  );
};
