import { type Dict, en } from "./en.ts";
import { fr } from "./fr.ts";

export type Lang = "en" | "fr";
const KEY = "ego-death:lang";
const DICTS: Record<Lang, Dict> = { en, fr };
let current: Lang = "en";

export function initLang(): void {
  const saved = localStorage.getItem(KEY);
  setLang(
    saved === "en" || saved === "fr" ? saved : navigator.language.startsWith("fr") ? "fr" : "en",
    false,
  );
}

export function setLang(lang: Lang, remember = true): void {
  current = lang;
  document.documentElement.lang = lang;
  if (remember) localStorage.setItem(KEY, lang);
}

export const lang = (): Lang => current;
export const tr = (): Dict => DICTS[current];
