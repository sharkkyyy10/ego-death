import { expect, it } from "vitest";
import committed from "../../results/rarity.json" with { type: "json" };
import { FLAT, gem } from "../src/api/rating.ts";

const rate = (oneIn: number, total = 5000) => gem({ total, oneIn, tier: "mythic" });

it("does not rate a card before the crowd is large enough", () => {
  expect(rate(FLAT * 3, 99)).toBeNull();
  expect(rate(FLAT * 3, 100)).toBe("mythic");
});

it("rises with the odds against a card", () => {
  expect([0.5, 1, 1.2, 1.4, 2].map((k) => rate(FLAT * k))).toEqual([
    "common",
    "rare",
    "epic",
    "legendary",
    "mythic",
  ]);
});

it("separates cards that the server puts in a single tier", () => {
  const last = committed.table[committed.table.length - 1];
  expect(last.serverTiers.mythic).toBe(committed.cards);
  const { unrated, ...gems } = last.cardGems;
  expect(unrated).toBe(0);
  for (const n of Object.values(gems)) expect(n).toBeGreaterThan(0);
  expect(gems.common).toBe(Math.max(...Object.values(gems)));
});
