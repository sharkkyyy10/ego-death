import { expect, type Page } from "@playwright/test";

/** Answers the self-assessment, setting the given sliders (0-based) and leaving the others at 50. */
export async function answer(page: Page, ratings: Record<number, number> = {}): Promise<void> {
  await page.goto("/self");
  for (const [i, v] of Object.entries(ratings)) await page.getByRole("slider").nth(Number(i)).fill(String(v));
  await page.getByRole("button", { name: "Lock in my answers" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Now the evidence");
}

export async function loadDemo(page: Page, name = "Demo: one year"): Promise<void> {
  await page.getByRole("button", { name }).click();
  await page.getByRole("link", { name: "See my report" }).click();
}
