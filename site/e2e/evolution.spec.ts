import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { answer, loadDemo } from "./helpers.ts";

interface Probe {
  cardHash(v: number[]): Promise<string>;
  morphHash(a: number[], b: number[], t: number): Promise<string>;
  morphStep(a: number[], b: number[], from: number, to: number): Promise<number>;
}

const A = [62, 60, 20, 30, 45, 40, 60, 55];
const B = [8, 95, 89, 47, 44, 80, 30, 55];

test("the morph starts and ends on the single-year cards, pixel for pixel", async ({ page }) => {
  await page.goto("/");
  const r = await page.evaluate(
    async ([a, b]) => {
      const p = (window as unknown as { egoDeath: Probe }).egoDeath;
      return {
        a: await p.cardHash(a),
        b: await p.cardHash(b),
        start: await p.morphHash(a, b, 0),
        middle: await p.morphHash(a, b, 0.5),
        end: await p.morphHash(a, b, 1),
        leaving: await p.morphStep(a, b, 0, 0.005),
        arriving: await p.morphStep(a, b, 0.995, 1),
        whole: await p.morphStep(a, b, 0, 1),
      };
    },
    [A, B],
  );
  expect(r.start).toBe(r.a);
  expect(r.end).toBe(r.b);
  expect(r.middle).not.toBe(r.a);
  expect(r.middle).not.toBe(r.b);
  // No jump on the first or last step: tiny next to the change over the whole morph.
  expect(r.leaving).toBeLessThan(r.whole / 5);
  expect(r.arriving).toBeLessThan(r.whole / 5);
});

test("two years of history unlock the aging card", async ({ page }) => {
  await answer(page);
  await loadDemo(page, "Demo: two years");
  await page.getByRole("link", { name: "Make my card" }).click();
  await expect(page.getByRole("heading", { name: "Your card ages" })).toBeVisible();
  await expect(page.locator(".shifts li")).toHaveCount(3);
  await expect(page.locator(".shifts li").first()).toHaveText(/^[+−]\d+ /);
  const years = page.getByLabel("Move through time");
  await years.fill("0");
  await expect(years).toHaveAttribute("aria-valuetext", "Dec 2024 – Nov 2025");
  await page.getByRole("button", { name: "Play" }).click();
  await expect(years).toHaveValue("100", { timeout: 8000 });
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
});

test("a single year has no aging card", async ({ page }) => {
  await answer(page);
  await loadDemo(page);
  await page.getByRole("link", { name: "Make my card" }).click();
  await expect(page.locator(".stage canvas")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your card ages" })).toHaveCount(0);
});
