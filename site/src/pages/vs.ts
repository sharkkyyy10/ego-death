import { battlePath, duel, parseFragment } from "../battle/battle.ts";
import { faceData } from "../card/describe.ts";
import type { Stage } from "../card/stage.ts";
import { tr } from "../i18n/index.ts";
import { h } from "../lib/dom.ts";
import type { Page } from "../router.ts";
import { dataValues, patch } from "../state.ts";
import { buckets, bucketValue } from "../traits/traits.ts";

export const vs: Page = (root) => {
  const t = tr();
  const { a, b } = parseFragment(location.hash);
  if (!a) {
    root.append(
      h("h1", {}, t.vs.h1),
      h("p", { class: "lead" }, t.vs.invalid),
      h("a", { class: "button", href: "/self" }, t.home.start),
    );
    return;
  }

  const stages: Stage[] = [];
  let gone = false;
  const show = (levels: number[]): { title: string; holder: HTMLElement } => {
    const d = { ...faceData(levels.map(bucketValue), null, t.vs.fromLink), numbers: levels };
    const holder = h("div", { class: "holder" });
    import("../card/stage.ts").then(async ({ createStage }) => {
      const stage = await createStage(d, t.card.alt(d.title, d.tierLabel), t.card.noWebgl);
      if (gone) return stage.dispose();
      stages.push(stage);
      holder.append(stage.element);
    });
    return { title: d.title, holder };
  };
  const cleanup = () => {
    gone = true;
    for (const s of stages) s.dispose();
  };

  const left = show(a);
  if (!b) {
    const mine = dataValues();
    root.append(
      h("h1", {}, t.vs.challenged),
      h(
        "div",
        { class: "columns" },
        left.holder,
        h(
          "section",
          {},
          h("p", { class: "lead" }, t.vs.challengeLead(left.title)),
          mine
            ? h("a", { class: "button", href: battlePath(a, buckets(mine)) }, t.vs.accept)
            : h(
                "a",
                { class: "button", href: "/self", onclick: () => patch({ rival: a.join("") }) },
                t.vs.makeMine,
              ),
        ),
      ),
    );
    return cleanup;
  }

  const right = show(b);
  const d = duel(a, b);
  const names = [t.vs.first, t.vs.second];
  const lead = d.score[0] >= d.score[1] ? 0 : 1;
  root.append(
    h("h1", { class: "headline" }, t.vs.outcomes[d.outcome](names[lead], names[1 - lead])),
    h(
      "p",
      { class: "lead" },
      t.vs.score(d.score[0], d.score[1]),
      a[d.widest] === b[d.widest] ? "" : ` ${t.vs.widest(t.traits[d.widest], a[d.widest], b[d.widest])}`,
    ),
    h("div", { class: "columns duel" }, left.holder, right.holder),
    h(
      "section",
      {},
      h(
        "table",
        {},
        h("caption", { class: "note" }, t.vs.caption),
        h(
          "thead",
          {},
          h(
            "tr",
            {},
            h("th", { scope: "col" }, t.vs.trait),
            h("th", { scope: "col" }, names[0]),
            h("th", { scope: "col" }, names[1]),
            h("th", { scope: "col" }, t.vs.takes),
          ),
        ),
        h(
          "tbody",
          {},
          ...t.traits.map((name, i) => {
            const w = d.winners[i];
            return h(
              "tr",
              {},
              h("th", { scope: "row" }, name),
              h("td", { class: w < 0 ? "win" : "" }, String(a[i])),
              h("td", { class: w > 0 ? "win" : "" }, String(b[i])),
              h("td", {}, w === 0 ? t.vs.tie : names[w < 0 ? 0 : 1]),
            );
          }),
        ),
      ),
      h("p", {}, h("a", { class: "button", href: "/self" }, t.vs.own)),
    ),
  );
  return cleanup;
};
