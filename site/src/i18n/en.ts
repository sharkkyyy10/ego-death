export const en = {
  langName: "English",
  title: "Who you say you are vs who your data says you are",
  skip: "Skip to content",
  nav: { how: "How it works", limits: "Limits", privacy: "Privacy", main: "Main" },
  otherLang: "Français",
  footer: "Ego-Death is satire. It measures listening habits, not people.",
  source: "Source code",
  traits: [
    "Explorer",
    "Loyalist",
    "Night Owl",
    "Restless",
    "Ritualist",
    "Comfort Looper",
    "Shapeshifter",
    "Always On",
  ],
  home: {
    h1: "Who do you think you are?",
    lead: "Rate yourself on eight traits. Then let your listening history answer the same questions. Ego-Death shows the gap between the two.",
    start: "Rate myself",
    figureTitle: "Try it on a stranger",
    figureNote:
      "White is your guess. Green is what the demo listener's year of plays says. The filled area is the gap.",
    slider: "How much of an explorer is the demo listener?",
    readout: (say: number, data: number) =>
      `You say ${say}. The data says ${data}. ${Math.abs(say - data) <= 5 ? "Good guess." : `You are ${Math.abs(say - data)} points out.`}`,
    mirrorsTitle: "Three mirrors",
    mirrors: [
      ["You", "Eight sliders, answered before you see any data."],
      [
        "Your friends",
        "A link they open without an account. You see averages once three of them have answered.",
      ],
      ["Your data", "Your Spotify export, read inside this browser tab. It is never uploaded."],
    ],
    mirrorsNote: "The headline is wherever the three disagree the most.",
    priorTitle: "What it builds on",
    prior:
      "Ego-Death is not a new technique. It builds on the work below, and what it adds is the combination: yourself, your friends and your behaviour, measured on the same eight traits.",
    priorItems: [
      [
        "Spotify Wrapped",
        "https://www.spotify.com/wrapped/",
        "and its many clones show you your listening data.",
      ],
      [
        "Portrait by Happily",
        "https://portrait.happily.ai/",
        "compares how you see yourself with how others see you.",
      ],
      [
        "Kevan Davis's Johari Window",
        "https://kevan.org/johari",
        "has done the same online for years, with adjectives.",
      ],
      [
        "Johari Window on Product Hunt",
        "https://www.producthunt.com/products/johari-window",
        "is one of several recent apps on that idea.",
      ],
    ],
  },
};
export type Dict = typeof en;
