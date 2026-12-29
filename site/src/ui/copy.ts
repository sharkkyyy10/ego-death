import { tr } from "../i18n/index.ts";
import { h } from "../lib/dom.ts";

let serial = 0;

/** A read-only link with a copy button. */
export function copyLink(label: string, path: string): HTMLElement {
  const t = tr().copy;
  const id = `link-${++serial}`;
  const field = h("input", { type: "text", id, readonly: true, value: new URL(path, location.origin).href });
  field.addEventListener("focus", () => field.select());
  const button = h("button", { type: "button", class: "plain-button" }, t.copy);
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(field.value);
      button.textContent = t.copied;
    } catch {
      field.focus();
    }
  });
  return h(
    "div",
    { class: "field" },
    h("label", { for: id }, label),
    h("div", { class: "copy" }, field, button),
  );
}
