import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { answer, loadDemo } from "./helpers.ts";

test.beforeEach(({ page }) =>
  page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      ...rest: unknown[]
    ) {
      return kind.startsWith("webgl") ? null : original.call(this, kind as "2d", ...(rest as []));
    } as typeof original;
  }),
);

/** Distinct colours in the art window of a picture. */
const colours = (page: Page, source: string) =>
  page.evaluate(async (src) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const c = Object.assign(document.createElement("canvas"), { width: img.width, height: img.height });
    const g = c.getContext("2d") as CanvasRenderingContext2D;
    g.drawImage(img, 0, 0);
    const box = [0.15, 0.22, 0.7, 0.4].map((v, i) => Math.round(v * (i % 2 ? img.height : img.width)));
    const { data } = g.getImageData(box[0], box[1], box[2], box[3]);
    const seen = new Set<number>();
    for (let i = 0; i < data.length; i += 4) seen.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
    return { width: img.width, height: img.height, count: seen.size };
  }, source);

test("without WebGL the card still has its picture and can be saved", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  await answer(page);
  await loadDemo(page);
  await page.getByRole("link", { name: "Make my card" }).click();
  const canvas = page.locator(".stage canvas");
  await expect(canvas).toBeVisible();
  await expect(page.getByText("This browser has no 3D graphics")).toBeVisible();
  await expect.poll(async () => Number(await canvas.getAttribute("data-frames"))).toBeGreaterThan(2);
  const shown = await canvas.evaluate((c) => (c as HTMLCanvasElement).toDataURL());
  expect((await colours(page, shown)).count).toBeGreaterThan(500);

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save as image" }).click();
  const png = readFileSync(await (await download).path()).toString("base64");
  const saved = await colours(page, `data:image/png;base64,${png}`);
  expect(saved).toMatchObject({ width: 1080, height: 1512 });
  expect(saved.count).toBeGreaterThan(500);
  expect(problems).toEqual([]);
});

test("without WebGL the card still dissolves", async ({ page }) => {
  await answer(page);
  await loadDemo(page);
  await page.goto("/dissolve");
  const canvas = page.locator(".stage canvas");
  await expect(canvas).toBeVisible();
  const picture = () => canvas.evaluate((c) => (c as HTMLCanvasElement).toDataURL());
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(canvas).toBeVisible();
  const before = await picture();
  await page.getByLabel("Take artists away").fill("800");
  expect(await picture()).not.toBe(before);
});

test("without WebGL equal cards are equal, and a morph starts and ends on them", async ({ page }) => {
  await page.goto("/");
  const r = await page.evaluate(async () => {
    interface Probe {
      cardHash(v: number[]): Promise<string>;
      morphHash(a: number[], b: number[], t: number): Promise<string>;
      morphStep(a: number[], b: number[], from: number, to: number): Promise<number>;
    }
    const p = (window as unknown as { egoDeath: Probe }).egoDeath;
    const a = [62, 60, 20, 30, 45, 40, 60, 55];
    const b = [8, 95, 89, 47, 44, 80, 30, 55];
    return {
      a: [await p.cardHash(a), await p.cardHash(a), await p.morphHash(a, b, 0)],
      b: [await p.cardHash(b), await p.morphHash(a, b, 1)],
      leaving: await p.morphStep(a, b, 0, 0.005),
      whole: await p.morphStep(a, b, 0, 1),
    };
  });
  expect(new Set(r.a).size).toBe(1);
  expect(new Set(r.b).size).toBe(1);
  expect(r.a[0]).not.toBe(r.b[0]);
  expect(r.leaving).toBeLessThan(r.whole / 5);
});
