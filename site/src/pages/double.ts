import {
  type Challenge,
  luck,
  MIN_ROUNDS,
  packChallenge,
  ROUNDS,
  type Round,
  unpackChallenge,
} from "../double/double.ts";
import { locale, tr } from "../i18n/index.ts";
import { h } from "../lib/dom.ts";
import { go, type Page } from "../router.ts";
import { patch, state } from "../state.ts";
import { copyLink } from "../ui/copy.ts";

/** True or false with equal chance, so that the position of an answer never gives it away. */
const coin = () => crypto.getRandomValues(new Uint8Array(1))[0] < 128;

function sentence(r: Round, swapped: boolean, friend: boolean): string {
  const t = tr().double;
  const [a, b] = swapped ? [r.b, r.a] : [r.a, r.b];
  const who = friend ? t.they : t.you;
  if (r.habit !== "hours") return who[r.habit](a, b);
  const [p, q] = r.parts ?? [0, 3];
  return who.hours(a, t.parts[p], b, t.parts[q]);
}

function proof(r: Round, zone: string): string {
  const t = tr().double.proof;
  const [x, y] = r.proof;
  const date = (ms: number) =>
    new Date(ms).toLocaleDateString(locale(), { dateStyle: "medium", timeZone: zone });
  if (r.habit === "first") return t.first(r.a, date(x), r.b, date(y));
  if (r.habit === "plays") return t.plays(r.a, x.toLocaleString(locale()), r.b, y.toLocaleString(locale()));
  if (r.habit === "hours") return t.hours(r.a, x, r.b, y, tr().double.parts[r.parts?.[0] ?? 0]);
  return t[r.habit](r.a, x, r.b, y);
}

/** Asks the questions one by one and hands over the number of right answers. */
function play(
  root: HTMLElement,
  rounds: Round[],
  zone: string,
  friend: boolean,
  done: (right: number) => void,
): void {
  const t = tr().double;
  let right = 0;
  const ask = (i: number) => {
    const r = rounds[i];
    const reply = h("div", { role: "status" });
    const options = (coin() ? [false, true] : [true, false]).map((swapped) => {
      const button = h("button", { type: "button", class: "option" }, sentence(r, swapped, friend));
      button.addEventListener("click", () => {
        if (!swapped) right++;
        for (const [k, b] of options.entries()) {
          b.disabled = true;
          b.classList.add(order[k] ? "false" : "true");
        }
        button.setAttribute("aria-pressed", "true");
        const next = h(
          "button",
          { type: "button", onclick: () => (i + 1 < rounds.length ? ask(i + 1) : done(right)) },
          i + 1 < rounds.length ? t.next : t.finish,
        );
        const heading = swapped ? (friend ? t.wrongThem : t.wrong) : t.right;
        reply.append(h("p", { class: "lead" }, heading), h("p", {}, proof(r, zone)), next);
        next.focus();
      });
      return Object.assign(button, { swapped });
    });
    const order = options.map((o) => o.swapped);
    const title = h("h2", { tabindex: -1 }, friend ? t.whichThem : t.which);
    root.replaceChildren(
      h("p", { class: "note" }, t.progress(i + 1, rounds.length)),
      title,
      h("div", { class: "options" }, ...options),
      reply,
    );
    if (i > 0) title.focus();
  };
  ask(0);
}

function odds(right: number, total: number): string {
  const p = luck(right, total);
  return tr().double.luck(
    p.toLocaleString(locale(), { style: "percent", maximumFractionDigits: p < 0.1 ? 1 : 0 }),
    right,
  );
}

function friendTest(root: HTMLElement, challenge: Challenge): void {
  const t = tr().double;
  const total = challenge.rounds.length;
  const body = h("div", { class: "narrow" });
  root.append(h("h1", {}, t.friendH1), h("p", { class: "lead" }, t.friendLead(total)), body);
  play(body, challenge.rounds, "UTC", true, (right) => {
    const { score } = challenge;
    const verdict = right > score ? t.better : right === score ? t.level : t.worse;
    body.replaceChildren(
      h("h2", {}, t.score(right, total)),
      h("p", { class: "lead", role: "status" }, verdict(right, score)),
      h("p", {}, odds(right, total)),
      h("a", { class: "button", href: "/self" }, tr().rate.own),
    );
  });
}

export const double: Page = (root) => {
  const t = tr().double;
  const packed = new URLSearchParams(location.hash.slice(1)).get("t");
  if (packed !== null) {
    const challenge = unpackChallenge(packed);
    if (challenge) return friendTest(root, challenge);
    root.append(
      h("h1", {}, t.friendH1),
      h("p", { class: "lead" }, t.broken),
      h("a", { class: "button", href: "/self" }, tr().rate.own),
    );
    return;
  }
  const { reading } = state();
  if (!reading) return go(state().self ? "/evidence" : "/self", true);
  const bank = reading.rounds ?? [];
  root.append(h("h1", {}, t.h1), h("p", { class: "lead" }, t.lead));
  if (bank.length < MIN_ROUNDS) {
    root.append(
      h("p", {}, reading.rounds ? t.tooFew : t.outdated),
      h("a", { class: "button", href: "/evidence" }, tr().report.swap),
    );
    return;
  }
  const body = h("div", { class: "narrow" });
  root.append(
    body,
    h("p", { class: "note" }, t.how),
    h("p", {}, h("a", { href: "/report" }, tr().card.back)),
  );

  const start = (from: number) => {
    const rounds = bank.slice(from, from + ROUNDS);
    play(body, rounds, reading.zone, false, (right) => {
      const total = rounds.length;
      patch({ double: { right, total } });
      const more = bank.length - (from + ROUNDS) >= MIN_ROUNDS;
      const verdict = right === total ? t.perfect : luck(right, total) < 0.15 ? t.good : t.poor;
      const again = h(
        "button",
        { type: "button", class: "plain-button", onclick: () => start(from + ROUNDS) },
        t.again,
      );
      body.replaceChildren(
        h("h2", {}, t.score(right, total)),
        h("p", { class: "lead", role: "status" }, verdict),
        h("p", {}, odds(right, total)),
        ...(more ? [h("p", {}, again)] : []),
        h("h2", {}, t.shareTitle),
        h("p", {}, t.shareLead),
        copyLink(t.link, `/double#t=${packChallenge({ rounds, score: right })}`),
      );
    });
  };
  start(0);
};
