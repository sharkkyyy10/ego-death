import { createCard, deleteCard, type NewCard, ownerView, type Result } from "../api/client.ts";
import { lang, locale, tr } from "../i18n/index.ts";
import { h } from "../lib/dom.ts";
import type { Mirror } from "../mirror/labels.ts";
import { mirrorLine } from "../phrases/mirror.ts";
import { patch, state } from "../state.ts";
import { copyLink } from "../ui/copy.ts";
import { triangle } from "../ui/triangle.ts";

export const MIN_RATERS = 3;
const WAITING_MS = 4000;
const SETTLED_MS = 30_000;

/** A card that has been asked for. If the page is drawn again meanwhile, it waits for the same one. */
let making: Promise<Result<NewCard>> | null = null;

export interface Panel {
  element: HTMLElement;
  stop(): void;
}

/**
 * Creates the link for friends, counts answers and fetches the averages. `onReveal` runs when the averages
 * appear or change.
 */
export function friendsPanel(onReveal: () => void): Panel {
  const t = tr().friends;
  const body = h("div", {});
  const message = h("p", { class: "problem", role: "alert" });
  const count = h("p", { role: "status", class: "count" });
  let timer = 0;
  let round = 0;
  let stopped = false;

  const paintCount = () => {
    const { n = 0, counted = 0 } = state().mirror ?? {};
    const text = counted > 0 ? t.revealed(n, counted, MIN_RATERS) : t.waiting(n, MIN_RATERS);
    if (count.textContent !== text) count.textContent = text;
  };

  const poll = async () => {
    window.clearTimeout(timer);
    const mine = ++round;
    const m = state().mirror;
    if (!m || stopped) return;
    if (!document.hidden) {
      const r = await ownerView(m.id, m.ownerKey);
      if (stopped || mine !== round || state().mirror?.id !== m.id) return;
      if (r.ok) {
        const changed = JSON.stringify(r.value.means) !== JSON.stringify(m.means);
        patch({ mirror: { ...m, n: r.value.n, counted: r.value.counted, means: r.value.means } });
        paintCount();
        if (changed) onReveal();
        // Showing the averages may have drawn the page again, with a new panel.
        if (stopped) return;
      } else if (r.reason === "gone") {
        patch({ mirror: null });
        message.textContent = t.expired;
        paint();
        return;
      }
    }
    timer = window.setTimeout(poll, (state().mirror?.n ?? 0) >= MIN_RATERS ? SETTLED_MS : WAITING_MS);
  };

  const paint = () => {
    const m = state().mirror;
    if (!m) {
      const button = h("button", { type: "button" }, t.create);
      const make = async () => {
        button.disabled = true;
        message.textContent = "";
        making ??= createCard().then((r) => {
          making = null;
          if (r.ok) patch({ mirror: { ...r.value, n: 0, counted: 0, means: null } });
          return r;
        });
        const r = await making;
        if (stopped) return;
        if (r.ok) {
          paint();
          poll();
        } else {
          button.disabled = false;
          message.textContent = tr().card.failures[r.reason];
        }
      };
      button.addEventListener("click", make);
      body.replaceChildren(h("p", {}, t.lead), button);
      if (making) make();
      return;
    }
    const until = new Date(m.expiresAt * 1000).toLocaleDateString(locale(), { dateStyle: "medium" });
    const remove = h("button", { type: "button", class: "quiet" }, t.remove);
    remove.addEventListener("click", async () => {
      remove.disabled = true;
      const r = await deleteCard(m.id, m.ownerKey);
      if (r.ok || r.reason === "gone") {
        const had = state().mirror?.means;
        patch({ mirror: null });
        window.clearTimeout(timer);
        if (stopped) return;
        paint();
        if (had) onReveal();
      } else {
        remove.disabled = false;
        message.textContent = tr().card.failures[r.reason];
      }
    });
    paintCount();
    body.replaceChildren(
      copyLink(t.link, `/rate#c=${m.id}`),
      count,
      h("p", { class: "note" }, t.expires(until), " ", remove),
    );
  };

  paint();
  poll();
  const wake = () => {
    if (!document.hidden) poll();
  };
  document.addEventListener("visibilitychange", wake);
  return {
    element: h("section", { class: "friends" }, h("h2", {}, t.title), body, message),
    stop() {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
    },
  };
}

/** Eight triangles, one per trait, with a label and a comment each. */
export function triangles(m: Mirror): HTMLElement {
  const t = tr();
  const names = { self: t.report.said, friends: t.friends.friends, data: t.friends.data };
  return h(
    "section",
    {},
    h("h2", {}, t.friends.chartTitle),
    h("p", {}, t.friends.chartLead),
    h(
      "ul",
      { class: "triangles" },
      ...m.views.map((v, i) => {
        const label = m.labels[i];
        const name = t.friends.labels[label];
        const text = `${t.traits[i]}: ${names.self} ${v.self}, ${names.friends} ${v.friends}, ${names.data} ${v.data}. ${name}.`;
        return h(
          "li",
          {},
          h("h3", {}, t.traits[i]),
          h("p", { class: `label is-${label}` }, name),
          triangle(v, label, names, text),
          h("p", {}, mirrorLine(i, label, v, lang())),
        );
      }),
    ),
    h("p", { class: "note" }, t.friends.scale),
  );
}
