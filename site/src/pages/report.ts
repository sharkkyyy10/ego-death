import { lang, locale, tr } from "../i18n/index.ts";
import { h } from "../lib/dom.ts";
import { compare } from "../mirror/labels.ts";
import { mirrorLine } from "../phrases/mirror.ts";
import { comment, details, verdict } from "../phrases/phrases.ts";
import { go, type Page, render } from "../router.ts";
import { dataValues, state } from "../state.ts";
import { gapBetween } from "../traits/gap.ts";
import { buckets } from "../traits/traits.ts";
import { organism } from "../ui/organism.ts";
import { seal } from "../ui/seal.ts";
import { friendsPanel, triangles } from "./mirror.ts";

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
  const gapLine = t.report.headline(t.traits[w], self[w], data[w]);
  const means = state().mirror?.means;
  const mirror = means ? compare(self, means, data) : null;
  // With three points of view, the headline is the widest disagreement among all of them.
  const headline = mirror
    ? t.friends.headlines[mirror.labels[mirror.widest]](t.traits[mirror.widest])
    : gapLine;
  const top = mirror ? mirror.widest : w;
  const figure = organism(t.traits);
  figure.update(self, data, gapLine);
  const date = (ms: number) =>
    new Date(ms).toLocaleDateString(locale(), { dateStyle: "medium", timeZone: reading.zone });

  const { screen } = state();
  const known = details(year.facts, year.metrics.listenHoursPerDay + (screen.hours ?? 0), lang());
  const remarks = t.traits.map((_, i) => comment(i, self[i], data[i], known, lang(), i === w));
  const digits = buckets(data).join("");
  const apps = screen.categories.map((c) => t.evidence.categories[c]).join(", ");

  root.append(
    h(
      "header",
      { class: "sheet" },
      h(
        "p",
        { class: "sheet-top" },
        h("span", {}, t.report.lab),
        h("span", {}, t.report.specimen(`${digits.slice(0, 4)}-${digits.slice(4)}`)),
        h("span", {}, `${date(year.from)} – ${date(year.to)}`),
      ),
      h("h1", { class: "headline" }, headline),
      h(
        "p",
        { class: "lead" },
        mirror
          ? mirrorLine(mirror.widest, mirror.labels[mirror.widest], mirror.views[mirror.widest], lang())
          : comment(w, self[w], data[w], known, lang()),
      ),
      h("p", { class: "verdict" }, verdict(top, gap.index, data[top], lang())),
      seal(),
    ),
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
              h("dd", { class: "remark" }, remarks[i]),
            ),
          ),
        ),
        screen.pickups === null ? null : h("p", {}, t.report.pickups(screen.pickups)),
        apps ? h("p", {}, t.report.apps(apps)) : null,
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
        h("p", { class: "row" }, h("a", { href: "/card", class: "button" }, t.report.card)),
        h(
          "p",
          { class: "row" },
          h("a", { href: "/self" }, t.report.redo),
          h("a", { href: "/evidence" }, t.report.swap),
        ),
      ),
    ),
  );
  if (mirror) root.append(triangles(mirror));
  const { double } = state();
  root.append(
    h(
      "section",
      { class: "friends" },
      h("h2", {}, t.double.teaser),
      h("p", {}, double ? t.double.last(double.right, double.total) : t.double.lead),
      h("a", { class: "button", href: "/double" }, double ? t.double.retry : t.double.start),
    ),
  );
  const friends = friendsPanel(() => render());
  root.append(friends.element);
  return friends.stop;
};
