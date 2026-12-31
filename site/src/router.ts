import { tr } from "./i18n/index.ts";

/** A page fills the given element and may return a function that releases what it started. */
// biome-ignore lint/suspicious/noConfusingVoidType: pages without cleanup simply return nothing
export type Page = (root: HTMLElement) => void | (() => void);

const pages = new Map<string, Page>();
let cleanup: (() => void) | null = null;
let main: HTMLElement;
let onRender: () => void = () => {};
const kept = new Map<string, unknown>();

export function route(path: string, page: Page): void {
  pages.set(path, page);
}

/**
 * Something that lasts as long as the visit to a page. A page that is drawn again, for example in another
 * language, finds it as it was. A new visit starts afresh.
 */
export function keep<T>(name: string, make: () => T): T {
  if (!kept.has(name)) kept.set(name, make());
  return kept.get(name) as T;
}

/** Draws the current page again. */
export function render(): void {
  cleanup?.();
  cleanup = null;
  const path = location.pathname.replace(/\/+$/, "") || "/";
  const page = pages.get(path) ?? pages.get("/");
  main.replaceChildren();
  main.dataset.page = path;
  document.title = `Ego-Death: ${tr().title}`;
  onRender();
  // A page that sends the visitor elsewhere returns nothing, and the other page's cleanup is already in place.
  const stop = page?.(main);
  if (stop) cleanup = stop;
}

function visit(): void {
  kept.clear();
  render();
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
}

export function go(path: string, replace = false): void {
  history[replace ? "replaceState" : "pushState"](null, "", path);
  visit();
}

export function startRouter(target: HTMLElement, hook: () => void): void {
  main = target;
  onRender = hook;
  window.addEventListener("popstate", visit);
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = (e.target as Element).closest?.("a");
    if (!link || link.origin !== location.origin || link.target || link.hasAttribute("download")) return;
    e.preventDefault();
    const href = link.getAttribute("href") ?? "";
    // Following it would replace the part of the address that some pages are made from.
    if (href.startsWith("#")) return document.getElementById(href.slice(1))?.focus();
    go(link.pathname + link.hash);
  });
  render();
}
