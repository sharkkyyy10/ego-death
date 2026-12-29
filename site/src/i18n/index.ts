import { type Dict, en } from "./en.ts";
import { fr } from "./fr.ts";

export type Lang = "en" | "fr";
const KEY = "ego-death:lang";
const DICTS: Record<Lang, Dict> = { en, fr };
let current: Lang = "en";

export function initLang(): void {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    // Storage is blocked: fall back to the browser's language.
  }
  setLang(
    saved === "en" || saved === "fr" ? saved : navigator.language.startsWith("fr") ? "fr" : "en",
    false,
  );
}

export function setLang(lang: Lang, remember = true): void {
  current = lang;
  document.documentElement.lang = lang;
  if (!remember) return;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // Not remembered, but still applied.
  }
}

export const lang = (): Lang => current;
export const tr = (): Dict => DICTS[current];

/** Locale for dates and numbers: the browser's regional variant when it speaks the chosen language. */
export const locale = (): string => (navigator.language.startsWith(current) ? navigator.language : current);
