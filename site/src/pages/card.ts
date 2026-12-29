import { tr } from "../i18n/index.ts";
import { h } from "../lib/dom.ts";
import { go, type Page } from "../router.ts";
import { dataValues, state } from "../state.ts";
import { buckets } from "../traits/traits.ts";
import { rarityPanel } from "./rarity.ts";

export const card: Page = (root) => {
  const data = dataValues();
  if (!state().self) return go("/self", true);
  if (!data) return go("/evidence", true);
  const t = tr().card;
  root.append(
    h("h1", {}, t.h1),
    rarityPanel(buckets(data), () => {}),
    h("p", {}, h("a", { href: "/report" }, t.back)),
  );
};
