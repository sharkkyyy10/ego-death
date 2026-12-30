import { faceData } from "../card/describe.ts";
import type { CardData } from "../card/face.ts";
import { look } from "../card/morph.ts";
import type { Stage } from "../card/stage.ts";
import { tr } from "../i18n/index.ts";
import { h } from "../lib/dom.ts";
import { go, type Page } from "../router.ts";
import { dataValues, state } from "../state.ts";
import { buckets } from "../traits/traits.ts";
import { challengePanel } from "./challenge.ts";
import { evolution, MOONSHOT } from "./evolution.ts";
import { period } from "./period.ts";
import { knownGem, rarityPanel } from "./rarity.ts";

/** Buttons that render the card into a file. The card code is only downloaded when it is needed. */
function downloads(current: () => CardData): HTMLElement {
  const t = tr().card;
  const status = h("p", { role: "status", class: "note" });
  const row = h("div", { class: "row" });
  const busy = async (button: HTMLButtonElement, note: string, work: () => Promise<void>) => {
    button.disabled = true;
    status.textContent = note;
    try {
      await work();
      status.textContent = "";
    } catch {
      status.textContent = t.exportFailed;
    }
    button.disabled = false;
  };
  const png = h(
    "button",
    {
      type: "button",
      onclick: () =>
        busy(png, t.drawing, async () => {
          const { cardPng, save } = await import("../card/export.ts");
          save(await cardPng(current()), "ego-death-card.png");
        }),
    },
    t.png,
  );
  row.append(png);
  import("../card/export.ts").then(({ cardLoop, save, videoType }) => {
    const type = videoType();
    if (!type) return;
    const loop = h(
      "button",
      {
        type: "button",
        class: "plain-button",
        onclick: () =>
          busy(loop, t.recording, async () => {
            save(await cardLoop(current(), type), `ego-death-card.${type.includes("mp4") ? "mp4" : "webm"}`);
          }),
      },
      t.loop,
    );
    row.append(loop);
  });
  return h("div", {}, row, status);
}

export const card: Page = (root) => {
  const data = dataValues();
  const { self, reading } = state();
  if (!self) return go("/self", true);
  if (!data || !reading) return go("/evidence", true);
  const t = tr().card;
  const levels = buckets(data);
  const digits = levels.join("");
  const when = period(reading, reading.years.length - 1);
  const current = () => faceData(data, knownGem(digits), when);

  let stage: Stage | null = null;
  let gone = false;
  const holder = h("div", { class: "holder" });
  import("../card/stage.ts").then(async ({ createStage }) => {
    const d = current();
    const made = await createStage(d, t.alt(d.title, d.tierLabel), t.noWebgl);
    if (gone) return made.dispose();
    stage = made;
    stage.show(look(current()));
    holder.append(made.element);
    if (made.askForTilt) {
      const ask = made.askForTilt;
      const button = h(
        "button",
        { type: "button", class: "plain-button", onclick: () => ask().then(() => button.remove()) },
        t.tilt,
      );
      holder.append(h("p", {}, button));
    }
  });

  root.append(
    h("h1", {}, t.h1),
    h(
      "div",
      { class: "columns" },
      h("section", { class: "sticky" }, holder, downloads(current)),
      h(
        "div",
        {},
        rarityPanel(levels, () => stage?.show(look(current()))),
        challengePanel(levels),
        h("p", {}, h("a", { href: "/report" }, t.back)),
      ),
    ),
  );
  const aging = MOONSHOT && reading.years.length > 1 ? evolution(reading) : null;
  if (aging) root.append(aging.element);
  root.append(
    h(
      "section",
      { class: "aging" },
      h("h2", {}, t.dissolve.title),
      h("p", {}, t.dissolve.teaser),
      h("a", { class: "button", href: "/dissolve" }, t.dissolve.start),
    ),
  );
  return () => {
    aging?.stop();
    gone = true;
    stage?.dispose();
  };
};
