import { tr } from "./i18n/index.ts";

/** A page fills the given element and may return a function that releases what it started. */
// biome-ignore lint/suspicious/noConfusingVoidType: pages without cleanup simply return nothing
export type Page = (root: HTMLElement) => void | (() => void);

const pages = new Map<string, Page>();
let cleanup: (() => void) | null = null;
let main: HTMLElement;
let onRender: () => void = () => {};

export function route(path: string, page: Page): void {
  pages.set(path, page);
}

export function render(focus = false): void {
  cleanup?.();
  cleanup = null;
  const path = location.pathname.replace(/\/+$/, "") || "/";
  const page = pages.get(path) ?? pages.get("/");
  main.replaceChildren();
  main.dataset.page = path;
  document.title = `Ego-Death: ${tr().title}`;
  onRender();
  cleanup = page?.(main) ?? null;
  if (focus) {
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
}

export function go(path: string, replace = false): void {
  history[replace ? "replaceState" : "pushState"](null, "", path);
  render(true);
}

export function startRouter(target: HTMLElement, hook: () => void): void {
  main = target;
  onRender = hook;
  window.addEventListener("popstate", () => render(true));
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = (e.target as Element).closest?.("a");
    if (!link || link.origin !== location.origin || link.target || link.hasAttribute("download")) return;
    if (link.getAttribute("href")?.startsWith("#")) return;
    e.preventDefault();
    go(link.pathname + link.hash);
  });
  render();
}
