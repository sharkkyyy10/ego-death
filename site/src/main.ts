import "@fontsource/big-shoulders-display/latin-900.css";
import "@fontsource/big-shoulders-display/latin-700.css";
import "@fontsource/jetbrains-mono/latin-400.css";
import "@fontsource/jetbrains-mono/latin-700.css";
import "./style.css";
import { cardHash, morphHash, morphStep } from "./card/probe.ts";
import { initLang, lang, setLang, tr } from "./i18n/index.ts";
import { h } from "./lib/dom.ts";
import { card } from "./pages/card.ts";
import { dissolution } from "./pages/dissolution.ts";
import { double } from "./pages/double.ts";
import { evidence } from "./pages/evidence.ts";
import { home } from "./pages/home.ts";
import { how, limits, privacy } from "./pages/info.ts";
import { rate } from "./pages/rate.ts";
import { report } from "./pages/report.ts";
import { self } from "./pages/self.ts";
import { vs } from "./pages/vs.ts";
import { render, route, startRouter } from "./router.ts";

const REPO = "https://github.com/sharkkyyy10/ego-death";

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const syncMotion = () => {
  document.documentElement.dataset.motion = reduced.matches ? "off" : "on";
};
reduced.addEventListener("change", syncMotion);
syncMotion();
initLang();

const header = h("header", { class: "site" });
const footer = h("footer", { class: "site" });
const main = h("main", { id: "main", tabindex: -1 });
const skip = h("a", { href: "#main", class: "skip" });

function chrome(): void {
  const t = tr();
  const other = lang() === "en" ? "fr" : "en";
  const link = (href: string, text: string) =>
    h("a", { href, "aria-current": location.pathname === href ? "page" : null }, text);
  skip.textContent = t.skip;
  header.replaceChildren(
    h("a", { href: "/", class: "brand" }, "Ego-Death"),
    h(
      "nav",
      { "aria-label": t.nav.main },
      link("/how", t.nav.how),
      link("/limits", t.nav.limits),
      link("/privacy", t.nav.privacy),
      h(
        "button",
        {
          type: "button",
          class: "quiet",
          lang: other,
          onclick: () => {
            setLang(other);
            render();
            // The button was drawn again as well.
            header.querySelector("button")?.focus();
          },
        },
        t.otherLang,
      ),
    ),
  );
  footer.replaceChildren(h("p", {}, t.footer), h("p", {}, h("a", { href: REPO }, t.source)));
}

route("/", home);
route("/self", self);
route("/evidence", evidence);
route("/report", report);
route("/card", card);
route("/vs", vs);
route("/rate", rate);
route("/double", double);
route("/dissolve", dissolution);
route("/how", how);
route("/limits", limits);
route("/privacy", privacy);
document.body.append(skip, header, main, footer);
startRouter(main, chrome);

// Lets tests (and the curious) compare rendered cards by the hash of their pixels.
Object.assign(window, { egoDeath: { cardHash, morphHash, morphStep } });
