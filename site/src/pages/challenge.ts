import { battlePath, parseRival } from "../battle/battle.ts";
import { tr } from "../i18n/index.ts";
import { h } from "../lib/dom.ts";
import { go, keep } from "../router.ts";
import { state } from "../state.ts";
import { copyLink } from "../ui/copy.ts";

/** The part of the card page that starts battles. */
export function challengePanel(levels: readonly number[]): HTMLElement {
  const t = tr().challenge;
  const rival = parseRival(state().rival ?? "");
  const typed = keep("rival", () => ({ link: "" }));
  const field = h("input", { type: "text", id: "rival", autocomplete: "off", value: typed.link });
  field.addEventListener("input", () => {
    typed.link = field.value;
  });
  const error = h("p", { class: "problem", role: "alert" });
  return h(
    "section",
    {},
    h("h2", {}, t.title),
    rival ? h("p", {}, `${t.waiting} `, h("a", { href: battlePath(rival, levels) }, t.answer)) : null,
    h("p", {}, t.lead),
    copyLink(t.link, battlePath(levels)),
    h(
      "form",
      {
        onsubmit: (e) => {
          e.preventDefault();
          const other = parseRival(field.value);
          if (other) go(battlePath(levels, other));
          else error.textContent = t.unreadable;
        },
      },
      h(
        "div",
        { class: "field" },
        h("label", { for: "rival" }, t.paste),
        h("div", { class: "copy" }, field, h("button", { type: "submit", class: "plain-button" }, t.fight)),
      ),
      error,
    ),
  );
}
