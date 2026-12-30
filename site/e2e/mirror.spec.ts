import AxeBuilder from "@axe-core/playwright";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { answer, loadDemo } from "./helpers.ts";

const run = `${Date.now()}-${Math.random()}`;
test.use({ extraHTTPHeaders: { "cf-connecting-ip": `owner-${run}` } });

/** A friend with an own browser profile and address answers all sliders with one value. */
async function friend(browser: Browser, link: string, n: number, value: string): Promise<Page> {
  const context = await browser.newContext({
    locale: "en-GB",
    extraHTTPHeaders: { "cf-connecting-ip": `friend-${n}-${run}` },
  });
  const page = await context.newPage();
  await page.goto(link);
  const sliders = page.getByRole("slider");
  await expect(sliders).toHaveCount(8);
  for (let i = 0; i < 8; i++) await sliders.nth(i).fill(value);
  await page.getByRole("button", { name: "Send my answers" }).click();
  await expect(page.getByText("Thank you.")).toBeVisible();
  return page;
}

test("three friends unlock the third mirror", async ({ page, browser }) => {
  await answer(page, { 0: 90 });
  await loadDemo(page);
  await page.getByRole("button", { name: "Make a link for friends" }).click();
  const link = await page.getByLabel("Link for your friends").inputValue();
  expect(link).toMatch(/\/rate#c=[\w-]{16}$/);
  await expect(page.locator(".triangle")).toHaveCount(0);

  await Promise.all([friend(browser, link, 1, "85"), friend(browser, link, 2, "90")]);
  await expect(page.locator(".count")).toHaveText("2 of 3 answers. The averages appear at 3.");
  await expect(page.locator(".triangle")).toHaveCount(0);

  const last = await friend(browser, link, 3, "95");
  await expect(page.locator(".triangle")).toHaveCount(8, { timeout: 10_000 });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Explorer: you and your friends agree. Your data disagrees with all of you.",
  );
  // They answered 85, 90 and 95, and each answer was blurred by up to 15 before it was sent.
  const explorer = page.getByRole("img", {
    name: /^Explorer: You 90, Friends \d+, Data \d+\. Shared myth\.$/,
  });
  const shown = Number(/Friends (\d+)/.exec((await explorer.getAttribute("aria-label")) ?? "")?.[1]);
  expect(shown).toBeGreaterThanOrEqual(75);
  expect(shown).toBeLessThanOrEqual(100);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);

  // The same friend can't answer twice.
  await last.goto("/");
  await last.goto(link);
  await last.getByRole("button", { name: "Send my answers" }).click();
  await expect(last.getByText("already rated this card")).toBeVisible();

  await page.getByRole("button", { name: "Delete it and all answers now" }).click();
  await expect(page.locator(".triangle")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Make a link for friends" })).toBeVisible();
  await last.goto("/");
  await last.goto(link);
  await expect(last.getByText("This link has expired")).toBeVisible();
});

test("a broken friend link explains itself", async ({ page }) => {
  await page.goto("/rate#c=short");
  await expect(page.getByText("This link has expired, or part of it is missing.")).toBeVisible();
});
