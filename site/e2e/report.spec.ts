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
