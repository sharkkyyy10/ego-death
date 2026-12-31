import { cardInfo, rateCard } from "../api/client.ts";
import { tr } from "../i18n/index.ts";
import { h } from "../lib/dom.ts";
import { blur } from "../mirror/noise.ts";
import { keep, type Page } from "../router.ts";
import { slider } from "../ui/slider.ts";

/** One visit to the page. It outlasts a change of language, even while an answer is on its way. */
interface Visit {
  ratings: number[];
  step: "loading" | "form" | "sending" | "over";
  /** The closing words when it is over, or what went wrong with the last attempt to send. */
  words: () => string;
  /** Draws the current step, or does nothing once the page has been left. */
  draw: () => void;
}

/** Opened by friends from a shared link. Needs no account and knows nothing about the owner. */
export const rate: Page = (root) => {
  const id = new URLSearchParams(location.hash.slice(1)).get("c") ?? "";
  const first = () => ({
    ratings: new Array<number>(8).fill(50),
    step: "loading" as const,
    words: () => "",
    draw: () => {},
  });
  const visit = keep<Visit>("rating", first);
  const move = (step: Visit["step"], words: Visit["words"] = () => "") => {
    visit.step = step;
    visit.words = words;
    visit.draw();
  };

  const send = async () => {
    move("sending");
    const r = await rateCard(id, blur(visit.ratings));
    if (r.ok) move("over", () => tr().rate.thanks);
    else if (r.reason === "conflict") move("over", () => tr().rate.already);
    else if (r.reason === "gone") move("over", () => tr().rate.missing);
    else {
      const { reason } = r;
      move("form", () => tr().card.failures[reason]);
    }
  };

  const problem = h("p", { class: "problem", role: "alert" });
  const button = h("button", { type: "submit" }, tr().rate.send);
  const form = () => {
    const t = tr();
    return h(
      "form",
      {
        class: "sliders narrow",
        onsubmit: (e) => {
          e.preventDefault();
          if (visit.step === "form") send();
        },
      },
      ...t.rate.questions.map((question, i) =>
        slider({
          label: question,
          value: visit.ratings[i],
          low: t.self.low,
          high: t.self.high,
          onInput: (v) => {
            visit.ratings[i] = v;
          },
        }),
      ),
      h("p", { class: "note" }, t.rate.privacy),
      problem,
      h("div", {}, button),
    );
  };

  visit.draw = () => {
    const t = tr();
    const title = h("h1", {}, t.rate.h1);
    if (visit.step === "loading") return root.replaceChildren(title);
    if (visit.step === "over")
      return root.replaceChildren(
        title,
        h("p", { class: "lead", role: "status" }, visit.words()),
        h("a", { class: "button", href: "/self" }, t.rate.own),
      );
    // The sliders stay in place while an answer is sent, so that nothing jumps.
    if (!button.isConnected) root.replaceChildren(title, h("p", { class: "lead" }, t.rate.lead), form());
    button.disabled = visit.step === "sending";
    problem.textContent = visit.words();
  };

  visit.draw();
  if (visit.step === "loading") {
    if (!/^[A-Za-z0-9_-]{16}$/.test(id)) move("over", () => tr().rate.missing);
    else
      cardInfo(id).then((r) => {
        // Drawn twice while loading, the page has asked twice.
        if (visit.step !== "loading") return;
        if (r.ok) return r.value.open ? move("form") : move("over", () => tr().rate.full);
        const { reason } = r;
        move("over", () => (reason === "gone" ? tr().rate.missing : tr().card.failures[reason]));
      });
  }
  return () => {
    visit.draw = () => {};
  };
};
