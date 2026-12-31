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
import { go, keep, type Page } from "../router.ts";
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

/** How far someone has come. It outlasts a change of language. */
interface Progress {
  /** Where these questions start in the list of all questions. */
  from: number;
  question: number;
  right: number;
  /** For each answer on screen: does it belong to the double? */
  order: boolean[];
  /** The answer that was pressed, if one was. */
  picked: number | null;
}

const shuffled = () => (coin() ? [false, true] : [true, false]);
const begin = (from = 0): Progress => ({ from, question: 0, right: 0, order: shuffled(), picked: null });

/** Asks the questions one by one and calls `done` after the last. */
function play(
  root: HTMLElement,
  rounds: Round[],
  zone: string,
  friend: boolean,
  at: Progress,
  done: () => void,
): void {
  const t = tr().double;
  const ask = () => {
    if (at.question >= rounds.length) return done();
    const r = rounds[at.question];
    const last = at.question + 1 === rounds.length;
    const reply = h("div", { role: "status" });
    const options = at.order.map((swapped, k) =>
      h(
        "button",
        {
          type: "button",
          class: "option",
          onclick: () => {
            if (at.picked !== null) return;
            at.picked = k;
            if (!swapped) at.right++;
            reveal(k).focus();
          },
        },
        sentence(r, swapped, friend),
      ),
    );
    const reveal = (picked: number): HTMLElement => {
      for (const [k, b] of options.entries()) {
        b.disabled = true;
        b.classList.add(at.order[k] ? "false" : "true");
      }
      options[picked].setAttribute("aria-pressed", "true");
      const next = h(
        "button",
        {
          type: "button",
          onclick: () => {
            Object.assign(at, { question: at.question + 1, order: shuffled(), picked: null });
            ask();
            root.querySelector("h2")?.focus();
          },
        },
        last ? t.finish : t.next,
      );
      const heading = at.order[picked] ? (friend ? t.wrongThem : t.wrong) : t.right;
      reply.append(h("p", { class: "lead" }, heading), h("p", {}, proof(r, zone)), next);
      return next;
    };
    root.replaceChildren(
      h("p", { class: "note" }, t.progress(at.question + 1, rounds.length)),
      h("h2", { tabindex: -1 }, friend ? t.whichThem : t.which),
      h("div", { class: "options" }, ...options),
      reply,
    );
    if (at.picked !== null) reveal(at.picked);
  };
  ask();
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
  const at = keep("progress", begin);
  play(body, challenge.rounds, "UTC", true, at, () => {
    const { score } = challenge;
    const { right } = at;
    const verdict = right > score ? t.better : right === score ? t.level : t.worse;
    body.replaceChildren(
      h("h2", { tabindex: -1 }, t.score(right, total)),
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

  const at = keep("progress", begin);
  const start = () => {
    const { from } = at;
    const rounds = bank.slice(from, from + ROUNDS);
    play(body, rounds, reading.zone, false, at, () => {
      const total = rounds.length;
      const { right } = at;
      patch({ double: { right, total } });
      const more = bank.length - (from + ROUNDS) >= MIN_ROUNDS;
      const verdict = right === total ? t.perfect : luck(right, total) < 0.15 ? t.good : t.poor;
      const again = h(
        "button",
        {
          type: "button",
          class: "plain-button",
          onclick: () => {
            Object.assign(at, begin(from + ROUNDS));
            start();
            body.querySelector("h2")?.focus();
          },
        },
        t.again,
      );
      body.replaceChildren(
        h("h2", { tabindex: -1 }, t.score(right, total)),
        h("p", { class: "lead", role: "status" }, verdict),
        h("p", {}, odds(right, total)),
        ...(more ? [h("p", {}, again)] : []),
        h("h2", {}, t.shareTitle),
        h("p", {}, t.shareLead),
        copyLink(t.link, `/double#t=${packChallenge({ rounds, score: right })}`),
      );
    });
  };
  start();
};
