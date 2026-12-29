import { expect, test } from "@playwright/test";
import { strToU8, zipSync } from "fflate";
import { answer } from "./helpers.ts";

test("the demo is read in the browser", async ({ page }) => {
  await answer(page);
  await expect(page.getByRole("link", { name: "See my report" })).toBeHidden();
  await page.getByRole("button", { name: "Demo: one year" }).click();
  await expect(page.getByRole("status")).toContainText("plays, from 1 Dec 2025 to 30 Nov 2026");
});

test("a zip upload works and a broken file gets a clear message", async ({ page }) => {
  await answer(page);
  const rows = [{ endTime: "2026-01-01 10:00", artistName: "A", trackName: "one", msPlayed: 1000 }];
  const zip = zipSync({ "data/StreamingHistory_music_0.json": strToU8(JSON.stringify(rows)) });
  const input = page.locator("#export");
  await input.setInputFiles({ name: "my.zip", mimeType: "application/zip", buffer: Buffer.from(zip) });
  await expect(page.getByRole("status")).toContainText("1 plays");
  await input.setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from("{") });
  await expect(page.getByRole("status")).toContainText("bad.json: not a valid JSON file.");
});

test("changing the time zone measures the chosen file again", async ({ page }) => {
  await answer(page);
  const rows = [{ endTime: "2026-01-01 23:30", artistName: "A", trackName: "one", msPlayed: 1000 }];
  await page.getByLabel("Time zone").selectOption("UTC");
  await page.locator("#export").setInputFiles({
    name: "a.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(rows)),
  });
  await expect(page.getByRole("status").first()).toContainText("from 1 Jan 2026");
  await page.getByLabel("Time zone").selectOption("Europe/Paris");
  await expect(page.getByRole("status").first()).toContainText("from 2 Jan 2026");
});

test("a failed demo download is reported", async ({ page }) => {
  await answer(page);
  await page.route("**/samples/*.json", (r) => r.abort());
  await page.getByRole("button", { name: "Demo: one year" }).click();
  await expect(page.getByRole("status").first()).toContainText("can't be reached");
});

test("the site works when the browser blocks storage", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    });
  });
  await answer(page);
  await page.getByRole("button", { name: "Demo: one year" }).click();
  await page.getByRole("link", { name: "See my report" }).click();
  await expect(page.locator(".verdict")).toBeVisible();
});

test("screen time survives a reload", async ({ page }) => {
  await answer(page);
  await page.getByLabel("Daily average, in hours").fill("5.5");
  await page.getByLabel("Category 1").selectOption("video");
  await page.reload();
  await expect(page.getByLabel("Daily average, in hours")).toHaveValue("5.5");
  await expect(page.getByLabel("Category 1")).toHaveValue("video");
});
