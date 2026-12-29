import { describe, expect, it } from "vitest";
import { en } from "../src/i18n/en.ts";
import { fr } from "../src/i18n/fr.ts";
import type { Lang } from "../src/i18n/index.ts";
import { lint, strings } from "../src/phrases/lint.ts";
import { comment, type Details, fill, LIBRARIES, verdict } from "../src/phrases/phrases.ts";

const d: Details = {
  artists: 56,
  newArtists: 4,
  topArtist: "Electric Lagoon",
  topArtistPlays: 2504,
  topTrack: "Slow Signal",
  topTrackPlays: 395,
  peakHour: "21:00",
  nightPercent: 36,
  skipPercent: 11,
  repeatPercent: 40,
  top10Percent: 63,
  hoursPerDay: "1.1",
};
const LANGS: Lang[] = ["en", "fr"];

describe("phrase library", () => {
  it.each(LANGS)("covers every trait and every situation in %s", (lang) => {
    const lib = LIBRARIES[lang];
    expect(lib.lines).toHaveLength(8);
    expect(lib.verdicts.high).toHaveLength(8);
    expect(lib.verdicts.low).toHaveLength(8);
    for (const text of strings(lib)) {
      expect(text.trim()).not.toBe("");
      expect(fill(text, d, lang)).not.toMatch(/[{}|]/);
    }
  });

  it("is deterministic", () => {
    for (const lang of LANGS) {
      for (let trait = 0; trait < 8; trait++) {
        const once = comment(trait, 80, 23, d, lang);
        for (let i = 0; i < 5; i++) expect(comment(trait, 80, 23, d, lang)).toBe(once);
      }
    }
  });

  it("offers a second variant when the first is already on the page", () => {
    expect(comment(0, 85, 8, d, "en", true)).not.toBe(comment(0, 85, 8, d, "en"));
  });

  it("uses every variant somewhere", () => {
    for (let trait = 0; trait < 8; trait++) {
      const seen = new Set<string>();
      for (let self = 0; self <= 100; self++) {
        for (let data = 0; data <= 100; data++) seen.add(comment(trait, self, data, d, "en"));
      }
      expect(seen.size).toBe(9);
    }
  });

  it("matches the tone to the numbers", () => {
    const lib = LIBRARIES.en;
    const filled = (list: readonly string[]) => list.map((x) => fill(x, d, "en"));
    expect(filled(lib.lines[0].over)).toContain(comment(0, 90, 8, d, "en"));
    expect(filled(lib.lines[0].under)).toContain(comment(0, 8, 90, d, "en"));
    expect(filled(lib.stillHigh)).toContain(comment(0, 100, 70, d, "en"));
    expect(filled(lib.stillLow)).toContain(comment(0, 5, 40, d, "en"));
    expect(comment(0, 50, 60, d, "en")).toBe(fill(lib.lines[0].match, d, "en"));
  });

  it("gets singular and plural right in both languages", () => {
    const n = (newArtists: number) => ({ ...d, newArtists });
    expect(fill("{newArtists|new artist|new artists}", n(0), "en")).toBe("0 new artists");
    expect(fill("{newArtists|new artist|new artists}", n(1), "en")).toBe("1 new artist");
    expect(fill("{newArtists|nouvel artiste|nouveaux artistes}", n(0), "fr")).toBe("0 nouvel artiste");
    expect(fill("{newArtists|nouvel artiste|nouveaux artistes}", n(2), "fr")).toBe("2 nouveaux artistes");
  });

  it("leaves names from the export untouched, even odd ones", () => {
    expect(fill("{topArtist}!", { ...d, topArtist: "{topTrack} $& <b>" }, "en")).toBe("{topTrack} $& <b>!");
  });

  it("labels the report from the widest gap", () => {
    expect(verdict(5, 40, 80, "en")).toBe("Diagnosis: Chronic Comfort Looping");
    expect(verdict(0, 40, 8, "en")).toBe("Diagnosis: Advanced Staying Put");
    expect(verdict(0, 5, 8, "fr")).toContain("justesse");
  });
});

describe("clinical vocabulary", () => {
  it("is absent from every phrase and every interface string", () => {
    const texts = [...LANGS.flatMap((l) => strings(LIBRARIES[l])), ...strings(en), ...strings(fr)];
    expect(texts.length).toBeGreaterThan(300);
    for (const lang of LANGS) {
      for (let i = 0; i < 8; i++) texts.push(verdict(i, 50, 90, lang), verdict(i, 50, 10, lang));
    }
    expect(texts.filter((t) => lint(t) !== null)).toEqual([]);
  });

  it("is caught when present, and 'diagnosis' passes only as the parody label", () => {
    expect(lint("You have a sleep disorder.")).toBe("disorder");
    expect(lint("Trouble obsessionnel")).not.toBeNull();
    expect(lint("Diagnosis: Chronic Comfort Looping")).toBeNull();
    expect(lint("Our diagnosis is clear.")).not.toBeNull();
    expect(lint("Diagnosis: a second diagnosis")).not.toBeNull();
  });
});
