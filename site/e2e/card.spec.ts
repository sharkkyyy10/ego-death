import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { answer, loadDemo } from "./helpers.ts";

async function openCard(page: Page): Promise<void> {
  await answer(page);
  await loadDemo(page);
  await page.getByRole("link", { name: "Make my card" }).click();
  await expect(page.locator(".stage canvas")).toBeVisible();
}
const frames = (page: Page) => page.locator(".stage canvas").getAttribute("data-frames").then(Number);

type Hook = { egoDeath: { cardHash(values: number[], tier?: string): Promise<string> } };
const hash = (page: Page, values: number[], tier?: string) =>
  page.evaluate(([v, t]) => (window as unknown as Hook).egoDeath.cardHash(v, t), [values, tier] as const);

test("the shader compiles, draws and keeps moving", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await openCard(page);
  await expect(page.locator(".flat-card")).toHaveCount(0);
  const before = await frames(page);
  await expect.poll(() => frames(page)).toBeGreaterThan(before + 3);
  expect(errors).toEqual([]);
});

test("the same card is drawn identically and a different card is not", async ({ page }) => {
  await page.goto("/");
  const a = [8, 95, 89, 47, 44, 80, 30, 55];
  const one = await hash(page, a);
  expect(await hash(page, a)).toBe(one);
  expect(await hash(page, [...a.slice(0, 7), 56])).not.toBe(one);
  expect(await hash(page, a, "mythic")).not.toBe(one);
});

test("the image export is a 1080 x 1512 PNG with a picture in it", async ({ page }) => {
  await openCard(page);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save as image" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("ego-death-card.png");
  const png = readFileSync(await file.path());
  expect(png.subarray(1, 4).toString()).toBe("PNG");
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1512]);
  const colours = await page.evaluate(async (base64) => {
    const bitmap = await createImageBitmap(
      new Blob([Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0))], { type: "image/png" }),
    );
    const c = new OffscreenCanvas(108, 151).getContext("2d");
    if (!c) return 0;
    c.drawImage(bitmap, 0, 0, 108, 151);
    const { data } = c.getImageData(0, 0, 108, 151);
    const seen = new Set<number>();
    for (let i = 0; i < data.length; i += 4) seen.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
    return seen.size;
  }, png.toString("base64"));
  expect(colours).toBeGreaterThan(1000);
});

test("the loop export records a video", async ({ page }) => {
  await openCard(page);
  const loop = page.getByRole("button", { name: "Save as 6-second loop" });
  if (await page.evaluate(() => typeof MediaRecorder === "undefined")) {
    // WebKit on Linux can't record. The site must not offer what the browser can't do.
    await expect(page.getByRole("button", { name: "Save as image" })).toBeEnabled();
    await expect(loop).toHaveCount(0);
    return;
  }
  const download = page.waitForEvent("download", { timeout: 25_000 });
  await loop.click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^ego-death-card\.(mp4|webm)$/);
  expect(readFileSync(await file.path()).length).toBeGreaterThan(50_000);
});

test("reduced motion shows a still card", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openCard(page);
  await expect.poll(() => frames(page)).toBeGreaterThan(0);
  await page.waitForTimeout(300);
  const before = await frames(page);
  await page.mouse.move(300, 500);
  await page.waitForTimeout(500);
  expect(await frames(page)).toBe(before);
});

test("a card appears and can be saved even when its fonts don't load", async ({ page }) => {
  const broken: string[] = [];
  page.on("pageerror", (e) => broken.push(e.message));
  await page.route(/\.woff2?$/, (route) => route.abort());
  await openCard(page);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save as image" }).click();
  expect(await (await download).failure()).toBeNull();
  expect(broken).toEqual([]);
});
