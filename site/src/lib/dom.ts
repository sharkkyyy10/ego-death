type Child = Node | string | null | undefined | false;
type Attrs = Record<string, string | number | boolean | null | undefined | ((e: Event) => void)>;

/** French keeps a space before some punctuation; make it unbreakable so the mark never starts a line. */
function typeset(text: string): string {
  if (document.documentElement.lang !== "fr") return text;
  return text.replace(/ ([%:;?!»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
}

function apply(el: Element, attrs: Attrs, children: Child[]): void {
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (typeof value === "function") el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? "" : String(value));
  }
  for (const child of children) if (child) el.append(typeof child === "string" ? typeset(child) : child);
}

/** Creates an HTML element. `on*` attributes are listeners; text always goes in as text, never as markup. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  apply(el, attrs, children);
  return el;
}

export function s<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: Child[]
): SVGElementTagNameMap[K] {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  apply(el, attrs, children);
  return el;
}

export function motionOff(): boolean {
  return document.documentElement.dataset.motion === "off";
}
