import { contribute, type Failure, fetchRarity, type Rarity, type Tier } from "../api/client.ts";
import { gem, MIN_CONTRIBUTORS } from "../api/rating.ts";
import { locale, tr } from "../i18n/index.ts";
import { h } from "../lib/dom.ts";
import { patch, state } from "../state.ts";

/** The gem to show for these digits, if a lookup has been made for them. */
export function knownGem(digits: string): Tier | null {
  const saved = state().rarity;
  return saved?.digits === digits ? gem(saved.result) : null;
}

/** Rarity lookup and opt-in contribution. Nothing is sent before a button is pressed. */
export function rarityPanel(levels: readonly number[], onChange: () => void): HTMLElement {
  const t = tr().card;
  const digits = levels.join("");
  const spaced = levels.join("\u00a0");
  const result = h("div", { role: "status" });
  const joined = h("div", { role: "status" });

  const number = (n: number) => n.toLocaleString(locale());
  const show = (r: Rarity) => {
    const tier = gem(r);
    result.replaceChildren(
      h("p", { class: "odds" }, tier ? `${t.tiers[tier]} · ${t.oneIn(number(r.oneIn))}` : t.unrated),
      h("p", {}, `${t.crowd(number(r.total), r.total)} ${tier ? "" : t.tooFew(MIN_CONTRIBUTORS)}`),
      h("p", { class: "note" }, t.odds),
    );
  };
  const failed = (where: HTMLElement, reason: Failure) =>
    where.replaceChildren(h("p", { class: "problem" }, t.failures[reason]));
  const keep = (r: Rarity) => {
    patch({ rarity: { digits, result: r } });
    show(r);
    onChange();
  };

  const check = h(
    "button",
    {
      type: "button",
      class: "plain-button",
      onclick: async () => {
        check.disabled = true;
        const r = await fetchRarity(levels);
        check.disabled = false;
        if (r.ok) keep(r.value);
        else failed(result, r.reason);
      },
    },
    t.check,
  );
  const saved = state().rarity;
  if (saved?.digits === digits) show(saved.result);

  const form = (): HTMLElement => {
    if (state().reading?.demo) return h("p", {}, t.demoOnly);
    if (state().contributed === digits) return h("p", {}, t.contributed);
    const button = h("button", { type: "submit", disabled: true }, t.contribute);
    const box = h("input", { type: "checkbox", onchange: () => (button.disabled = !box.checked) });
    const el = h(
      "form",
      {
        onsubmit: async (e) => {
          e.preventDefault();
          if (!box.checked) return;
          button.disabled = true;
          const r = await contribute(levels);
          if (r.ok) {
            patch({ contributed: digits });
            keep(r.value);
            el.replaceWith(form());
            joined.replaceChildren();
          } else {
            button.disabled = false;
            failed(joined, r.reason);
          }
        },
      },
      h("p", {}, t.contributeLead),
      h("label", { class: "check" }, box, h("span", {}, t.consent(spaced))),
      button,
    );
    return el;
  };

  return h(
    "div",
    {},
    h("section", {}, h("h2", {}, t.rarityTitle), h("p", {}, t.rarityLead(spaced)), h("p", {}, check), result),
    h("section", {}, h("h2", {}, t.contributeTitle), form(), joined),
  );
}
