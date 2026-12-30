import { cardInfo, rateCard } from "../api/client.ts";
import { tr } from "../i18n/index.ts";
import { h } from "../lib/dom.ts";
import { blur } from "../mirror/noise.ts";
import type { Page } from "../router.ts";
import { slider } from "../ui/slider.ts";

/** Opened by friends from a shared link. Needs no account and knows nothing about the owner. */
export const rate: Page = (root) => {
  const t = tr();
  const id = new URLSearchParams(location.hash.slice(1)).get("c") ?? "";
  let gone = false;
  const say = (text: string) =>
    root.replaceChildren(
      h("h1", {}, t.rate.h1),
      h("p", { class: "lead", role: "status" }, text),
      h("a", { class: "button", href: "/self" }, t.rate.own),
    );

  const form = () => {
    const ratings = new Array<number>(8).fill(50);
    const problem = h("p", { class: "problem", role: "alert" });
    const send = h("button", { type: "submit" }, t.rate.send);
    root.replaceChildren(
      h("h1", {}, t.rate.h1),
      h("p", { class: "lead" }, t.rate.lead),
      h(
        "form",
        {
          class: "sliders narrow",
          onsubmit: async (e) => {
            e.preventDefault();
            send.disabled = true;
            const r = await rateCard(id, blur(ratings));
            if (gone) return;
            if (r.ok) say(t.rate.thanks);
            else if (r.reason === "conflict") say(t.rate.already);
            else if (r.reason === "gone") say(t.rate.missing);
            else {
              send.disabled = false;
              problem.textContent = t.card.failures[r.reason];
            }
          },
        },
        ...t.rate.questions.map((question, i) =>
          slider({
            label: question,
            value: 50,
            low: t.self.low,
            high: t.self.high,
            onInput: (v) => {
              ratings[i] = v;
            },
          }),
        ),
        h("p", { class: "note" }, t.rate.privacy),
        problem,
        h("div", {}, send),
      ),
    );
  };

  if (!/^[A-Za-z0-9_-]{16}$/.test(id)) {
    say(t.rate.missing);
    return;
  }
  root.append(h("h1", {}, t.rate.h1));
  cardInfo(id).then((r) => {
    if (gone) return;
    if (r.ok) r.value.open ? form() : say(t.rate.full);
    else say(r.reason === "gone" ? t.rate.missing : t.card.failures[r.reason]);
  });
  return () => {
    gone = true;
  };
};
