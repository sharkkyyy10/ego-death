import type { Dict } from "./en.ts";

export const fr: Dict = {
  langName: "Français",
  title: "Qui vous dites être, et qui vos données disent que vous êtes",
  skip: "Aller au contenu",
  nav: { how: "Fonctionnement", limits: "Limites", privacy: "Vie privée", main: "Principale" },
  otherLang: "English",
  footer: "Ego-Death est une satire. Le site mesure des habitudes d'écoute, pas des personnes.",
  source: "Code source",
  traits: [
    "Explorateur",
    "Fidèle",
    "Oiseau de nuit",
    "Zappeur",
    "Ritualiste",
    "Rejoueur",
    "Caméléon",
    "Jamais débranché",
  ],
  home: {
    h1: "Pour qui vous prenez-vous ?",
    lead: "Notez-vous sur huit traits. Votre historique d'écoute répond ensuite aux mêmes questions. Ego-Death montre l'écart entre les deux.",
    start: "Me noter",
    figureTitle: "Essayez sur quelqu'un d'autre",
    figureNote:
      "En blanc, votre estimation. En vert, ce que dit l'année d'écoute de l'auditeur de démonstration. La surface colorée est l'écart.",
    slider: "À quel point l'auditeur de démonstration est-il explorateur ?",
    readout: (say, data) =>
      `Vous dites ${say}. Les données disent ${data}. ${Math.abs(say - data) <= 5 ? "Bien vu." : `Vous êtes à ${Math.abs(say - data)} points.`}`,
    mirrorsTitle: "Trois miroirs",
    mirrors: [
      ["Vous", "Huit curseurs, réglés avant de voir la moindre donnée."],
      [
        "Vos amis",
        "Un lien qui s'ouvre sans compte. Vous voyez les moyennes dès que trois d'entre eux ont répondu.",
      ],
      ["Vos données", "Votre export Spotify, lu dans cet onglet. Il n'est jamais envoyé."],
    ],
    mirrorsNote: "Le titre du rapport, c'est l'endroit où les trois se contredisent le plus.",
    priorTitle: "Ce qui existait déjà",
    prior:
      "Ego-Death n'invente pas de technique. Il s'appuie sur les travaux ci-dessous. Son apport est la combinaison : vous, vos amis et votre comportement, mesurés sur les huit mêmes traits.",
    priorItems: [
      [
        "Spotify Wrapped",
        "https://www.spotify.com/wrapped/",
        "et ses nombreux clones vous montrent vos données d'écoute.",
      ],
      [
        "Portrait by Happily",
        "https://portrait.happily.ai/",
        "compare votre regard sur vous-même à celui des autres.",
      ],
      [
        "La fenêtre de Johari de Kevan Davis",
        "https://kevan.org/johari",
        "le fait en ligne depuis des années, avec des adjectifs.",
      ],
      [
        "Johari Window sur Product Hunt",
        "https://www.producthunt.com/products/johari-window",
        "fait partie des applications récentes sur cette idée.",
      ],
    ],
  },
};
