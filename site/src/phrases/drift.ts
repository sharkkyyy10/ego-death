import type { Lang } from "../i18n/index.ts";
import type { Turn } from "../traits/drift.ts";

interface DriftLines {
  steady: string;
  hours: string;
  up: readonly string[];
  down: readonly string[];
}

export const DRIFT_LINES: Record<Lang, DriftLines> = {
  en: {
    steady: "A whole year passed and your card didn't notice.",
    hours: "You didn't change your taste. You changed your hours.",
    up: [
      "You left the house. Musically.",
      "You met everyone, and went back to the same ten.",
      "Your bedtime handed in its notice.",
      "Same songs, shorter visits.",
      "You found a routine and it found you.",
      "One song got in and never left.",
      "You stopped picking favourites.",
      "There used to be silences.",
    ],
    down: [
      "You've stopped looking. Maybe you found it.",
      "The old favourites would like a word.",
      "You discovered mornings.",
      "You started letting songs finish.",
      "Your schedule has left the building.",
      "You broke the loop.",
      "A crowd became a shortlist.",
      "You found the off switch.",
    ],
  },
  fr: {
    steady: "Une année entière est passée, et votre carte n'a rien remarqué.",
    hours: "Vous n'avez pas changé de goûts. Vous avez changé d'horaires.",
    up: [
      "Vous êtes sorti de chez vous. Musicalement.",
      "Vous avez rencontré tout le monde, puis retrouvé les dix mêmes.",
      "Votre heure de coucher a démissionné.",
      "Les mêmes morceaux, des visites plus courtes.",
      "Vous avez trouvé une routine, et elle vous a trouvé.",
      "Un morceau est entré et n'est jamais reparti.",
      "Vous avez cessé d'avoir des chouchous.",
      "Avant, il y avait des silences.",
    ],
    down: [
      "Vous avez arrêté de chercher. Vous avez peut-être trouvé.",
      "Vos anciens favoris aimeraient vous parler.",
      "Vous avez découvert le matin.",
      "Vous laissez enfin les morceaux se terminer.",
      "Votre emploi du temps a quitté le bâtiment.",
      "Vous avez cassé la boucle.",
      "Une foule est devenue une courte liste.",
      "Vous avez trouvé le bouton d'arrêt.",
    ],
  },
};

export function driftLine(t: Turn, lang: Lang): string {
  const lines = DRIFT_LINES[lang];
  return t.kind === "trait" ? lines[t.up ? "up" : "down"][t.trait] : lines[t.kind];
}
