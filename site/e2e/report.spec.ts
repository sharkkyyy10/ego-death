import { expect, test } from "@playwright/test";
import demo from "../src/data/demo-profile.json" with { type: "json" };
import { answer, loadDemo } from "./helpers.ts";

test("the report headlines the widest gap", async ({ page }) => {
  await answer(page, { 0: 90 });
  await loadDemo(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    `You rated yourself 90 on Explorer. Your data says ${demo.values[0]}.`,
  );
});

test("data stays locked until the self-assessment is done", async ({ page }) => {
  await page.goto("/report");
  await expect(page).toHaveURL(/\/self$/);
  await page.goto("/evidence");
  await expect(page).toHaveURL(/\/self$/);
});

test("every report carries the satire seal and a specimen number, in both languages", async ({ page }) => {
  await answer(page, { 0: 90 });
  await loadDemo(page);
  await expect(page.getByRole("img", { name: "Seal: satire, not science" })).toBeVisible();
  await expect(page.locator(".sheet-top")).toContainText(/Specimen \d{4}-\d{4}/);
  await expect(page.locator(".remark")).toHaveCount(8);
  await expect(page.locator(".verdict")).toHaveText(/^Diagnosis: /);
  await page.getByRole("button", { name: "Français" }).click();
  await expect(page.locator(".verdict")).toHaveText(/^Diagnostic\u00a0: /);
  await expect(page.getByRole("img", { name: "Sceau : satire, pas de la science" })).toBeVisible();
});
