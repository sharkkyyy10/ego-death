import validation from "../../../results/validation.json" with { type: "json" };
import { deleteCard } from "../api/client.ts";
import { locale, tr } from "../i18n/index.ts";
import { h } from "../lib/dom.ts";
import { go, type Page } from "../router.ts";
import { forget, state } from "../state.ts";
import { TRAITS } from "../traits/traits.ts";

const REPO = "https://github.com/sharkkyyy10/ego-death";

const section = (title: string, ...body: (Node | string)[]) =>
  h("section", {}, h("h2", {}, title), ...body.map((b) => (typeof b === "string" ? h("p", {}, b) : b)));

export const how: Page = (root) => {
  const t = tr().how;
  const names = tr().traits;
  root.append(
    h("h1", {}, t.h1),
    h("p", { class: "lead" }, t.lead),
    section(
      t.traitsTitle,
      t.traitsLead,
      h(
        "dl",
        { class: "formulas" },
        ...t.formulas.map((text, i) => h("div", {}, h("dt", {}, names[i]), h("dd", {}, text))),
      ),
    ),
    section(t.scaleTitle, ...t.scale),
    section(
      t.cardTitle,
      ...t.card,
      h("p", {}, h("a", { href: `${REPO}/blob/main/docs/TRAITS.md`, rel: "noopener" }, t.docs)),
    ),
    section(t.extrasTitle, ...t.extras),
  );
};

export const limits: Page = (root) => {
  const t = tr().limits;
  const names = tr().traits;
  const two = (x: number) =>
    x.toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  root.append(
    h("h1", {}, t.h1),
    h("p", { class: "lead" }, t.lead),
    h("section", {}, h("ul", { class: "steps" }, ...t.points.map((p) => h("li", {}, p)))),
    section(
      t.checkTitle,
      ...t.check,
      h(
        "table",
        {},
        h("caption", { class: "note" }, t.caption(validation.listeners.toLocaleString(locale()))),
        h("thead", {}, h("tr", {}, ...t.columns.map((c) => h("th", { scope: "col" }, c)))),
        h(
          "tbody",
          {},
          ...TRAITS.map((key, i) =>
            h(
              "tr",
              {},
              h("th", { scope: "row" }, names[i]),
              h("td", {}, two(validation.recovery[key])),
              h("td", {}, two(validation.halfYearAgreement[key])),
            ),
          ),
        ),
      ),
    ),
  );
};

export const privacy: Page = (root) => {
  const t = tr().privacy;
  const problem = h("p", { class: "problem", role: "alert" });
  const button = h("button", { type: "button", class: "plain-button" }, t.forget);
  button.addEventListener("click", async () => {
    button.disabled = true;
    const { mirror } = state();
    const r = mirror && (await deleteCard(mirror.id, mirror.ownerKey));
    button.disabled = false;
    if (mirror && r?.ok === false && r.reason === "offline") {
      // Only this key can delete the friends' card, so it has to stay until the server answers.
      forget({ mirror });
      const until = new Date(mirror.expiresAt * 1000).toLocaleDateString(locale(), { dateStyle: "medium" });
      problem.textContent = t.cardLeft(until);
      return;
    }
    forget();
    go("/");
  });
  root.append(
    h("h1", {}, t.h1),
    h("p", { class: "lead" }, t.lead),
    section(t.deviceTitle, ...t.device, button, problem),
    section(
      t.sentTitle,
      t.sentLead,
      h(
        "dl",
        { class: "formulas" },
        ...t.sent.map(([name, text]) => h("div", {}, h("dt", {}, name), h("dd", {}, text))),
      ),
    ),
    section(t.hashTitle, ...t.hash),
  );
};
