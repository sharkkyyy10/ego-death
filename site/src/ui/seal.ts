import { tr } from "../i18n/index.ts";
import { s } from "../lib/dom.ts";

let serial = 0;

/** The stamp that marks every report and card as a joke. */
export function seal(): SVGSVGElement {
  const t = tr().seal;
  const id = `seal-${++serial}`;
  return s(
    "svg",
    { viewBox: "-60 -60 120 120", class: "seal", role: "img", "aria-label": t.label },
    s("defs", {}, s("path", { id, d: "M0 43A43 43 0 1 1 .01 43" })),
    s("circle", { r: 57 }),
    s("circle", { r: 36 }),
    s("text", { class: "seal-ring" }, s("textPath", { href: `#${id}`, textLength: 262 }, t.ring)),
    s("text", { class: "seal-word", y: 7, "text-anchor": "middle" }, t.word),
  );
}
