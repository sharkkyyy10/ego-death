import type { Library } from "./types.ts";

export const enLibrary: Library = {
  lines: [
    {
      over: [
        "{newArtists|new artist|new artists} in the months that count, and {topArtistPlays|play|plays} of {topArtist}. The expedition never left base camp.",
        "You carry a compass. It points at {topArtist}, and it has done so {topArtistPlays|time|times} this year.",
      ],
      under: [
        "{newArtists|new artist|new artists} after the settling-in period. You explore in your sleep and forget to mention it.",
        "You called yourself settled, then brought home {newArtists|new artist|new artists}.",
      ],
      match: "You know exactly how far you wander: {newArtists|new artist|new artists}.",
    },
    {
      over: [
        "Your ten biggest artists get {top10Percent}% of your time. The rest goes to strangers.",
        "You swore loyalty. {artists|artist|artists} heard you say it.",
      ],
      under: [
        "{top10Percent}% of your time goes to ten artists. That is not a habit, it is a lease.",
        "{topArtist} got {topArtistPlays|play|plays} and would like to know where this is going.",
      ],
      match: "Ten artists, {top10Percent}% of your time. Exactly as faithful as advertised.",
    },
    {
      over: [
        "{nightPercent}% of your listening happens between midnight and five. This owl goes to bed on time.",
        "Your busiest hour starts at {peakHour}. The night shift has never seen you.",
      ],
      under: [
        "You said you sleep. {nightPercent}% of your music plays between midnight and five.",
        "Between midnight and five: {nightPercent}% of your listening. The moon asked who you are.",
      ],
      match: "{nightPercent}% between midnight and five, and you knew it.",
    },
    {
      over: [
        "You skip {skipPercent}% of songs. The others get a fair trial.",
        "Skipped: {skipPercent}%. You finish songs. Your secret is out.",
      ],
      under: [
        "You skip {skipPercent}% of songs. They had intros. You had places to be.",
        "{skipPercent}% of songs never reach the end. They thought it was going well.",
      ],
      match: "{skipPercent}% skipped, as predicted. At least you warned them.",
    },
    {
      over: [
        "Your listening wanders across the whole clock. The ritual is not having one.",
        "Busiest hour: {peakHour}. All the other hours: also available.",
      ],
      under: [
        "You show up at {peakHour} as if it were an appointment. Nobody booked it but you.",
        "The neighbours could set a clock by you. It would say {peakHour}.",
      ],
      match: "Busiest hour {peakHour}. You know your own timetable.",
    },
    {
      over: [
        "Only {repeatPercent}% of plays are repeats within a day. You let songs go.",
        "You confessed to looping. The lab found {repeatPercent}% repeats and dropped the case.",
      ],
      under: [
        "{topTrack}: {topTrackPlays|play|plays}. The song has not complained yet.",
        "{repeatPercent}% of plays are repeats within a day. {topTrack} knows the way by itself.",
      ],
      match: "{topTrack}, {topTrackPlays|play|plays}. You knew, and you pressed play anyway.",
    },
    {
      over: [
        "{artists|artist|artists} in rotation, mostly as decoration. {topArtist} does the work.",
        "Many faces, one favourite: {topArtist}, {topArtistPlays|play|plays}.",
      ],
      under: [
        "{artists|artist|artists}, fairly shared. Nobody at the party knows which one you came with.",
        "You said you were one person. The guest list has {artists|artist|artists} on it.",
      ],
      match: "{artists|artist|artists}, spread just as you said.",
    },
    {
      over: [
        "{hoursPerDay} hours a day, all told. There is an off switch and you have been using it.",
        "You claimed to be always on. The meter reads {hoursPerDay} hours a day.",
      ],
      under: [
        "{hoursPerDay} hours a day. Silence has been trying to reach you.",
        "You said you unplug. The meter reads {hoursPerDay} hours a day.",
      ],
      match: "{hoursPerDay} hours a day, and no illusions about it.",
    },
  ],
  stillHigh: ["High, but not as high as you said.", "You have plenty of it. You also rounded up."],
  stillLow: ["Low, but not as low as you said.", "There is more of it than you admit. Not much, but more."],
  verdicts: {
    prefix: "Diagnosis: ",
    high: [
      "Acute Wandering",
      "Advanced Fan Club Membership",
      "Unlicensed Owl Behaviour",
      "Recurrent Intro Intolerance",
      "Stubborn Punctuality",
      "Chronic Comfort Looping",
      "Unresolved Plural Taste",
      "Missing Off Switch",
    ],
    low: [
      "Advanced Staying Put",
      "Fickle Fan Status",
      "Suspiciously Good Bedtime",
      "Excessive Song Finishing",
      "Total Timetable Collapse",
      "Repeat-Button Avoidance",
      "One-Flavour Palate",
      "Confirmed Use of the Off Switch",
    ],
    accurate: "Worryingly Accurate Self-Image",
  },
};
