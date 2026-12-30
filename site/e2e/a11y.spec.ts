import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { answer, loadDemo } from "./helpers.ts";

async function audit(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(extra, "horizontal overflow").toBeLessThanOrEqual(0);
}

for (const path of ["/", "/self", "/how", "/limits", "/privacy", "/vs#a=09844835&b=90145275"]) {
  test(`${path} is accessible at phone width`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto(path);
    await audit(page);
  });
}

test("the whole flow is accessible at phone width, in French too", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await answer(page);
  await audit(page);
  await loadDemo(page);
  await audit(page);
  await page.getByRole("link", { name: "Meet my double" }).click();
  await audit(page);
  await page.locator(".option").first().click();
  await audit(page);
  await page.goto("/report");
  await page.getByRole("link", { name: "Make my card" }).click();
  await expect(page.locator(".stage canvas")).toBeVisible();
  await audit(page);
  await page.getByRole("link", { name: "Dissolve my card" }).click();
  await expect(page.locator(".stage canvas")).toBeVisible();
  await audit(page);
  await page.goto("/card");
  await page.getByRole("button", { name: "Français" }).click();
  await expect(page.locator(".stage canvas")).toBeVisible();
  await audit(page);
});

test("deleting everything also removes the card friends could rate", async ({ page }) => {
  await answer(page);
  await page.getByRole("button", { name: "Make a link for friends" }).click();
  const link = await page.getByLabel("Link for your friends").inputValue();
  await page.goto("/privacy");
  await page.getByRole("button", { name: "Delete everything stored here" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto(link);
  await expect(page.getByText("This link has expired")).toBeVisible();
});

test("deleting stored data empties the browser storage", async ({ page }) => {
  await answer(page);
  await page.goto("/privacy");
  await page.getByRole("button", { name: "Delete everything stored here" }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(await page.evaluate(() => localStorage.getItem("ego-death:session"))).toBeNull();
});
