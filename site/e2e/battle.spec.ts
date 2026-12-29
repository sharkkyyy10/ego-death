import { expect, test } from "@playwright/test";
import { answer, loadDemo } from "./helpers.ts";

test("a battle renders from the fragment and sends nothing", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await page.goto("/vs#a=09844835&b=90145275");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A draw. Nobody learned anything.");
  await expect(page.locator("tbody tr")).toHaveCount(8);
  await expect(page.locator(".stage canvas")).toHaveCount(2);
  expect(requests.filter((u) => u.includes("09844835") || u.includes("/api/"))).toEqual([]);
});

test("a challenge is remembered until the challenged visitor has a card", async ({ page }) => {
  await page.goto("/vs#a=90145275");
  await page.getByRole("link", { name: "Make my card" }).click();
  await expect(page).toHaveURL(/\/self$/);
  await answer(page);
  await loadDemo(page);
  await page.getByRole("link", { name: "Make my card" }).click();
  await page.getByRole("link", { name: "See the battle" }).click();
  await expect(page).toHaveURL(/\/vs#a=90145275&b=\d{8}$/);
  await expect(page.locator("tbody tr")).toHaveCount(8);
});

test("a link without a card says so", async ({ page }) => {
  await page.goto("/vs#a=12");
  await expect(page.getByText("This link has no card in it.")).toBeVisible();
});
