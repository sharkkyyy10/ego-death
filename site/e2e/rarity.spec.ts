import { expect, type Page, test } from "@playwright/test";
import { answer, loadDemo } from "./helpers.ts";

/** Records every request that carries data to the server. */
function watch(page: Page): string[] {
  const sent: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET" || r.url().includes("/api/"))
      sent.push(`${r.method()} ${new URL(r.url()).pathname}`);
  });
  return sent;
}

/** Uploads the sample as if it were one's own export. */
async function upload(page: Page): Promise<void> {
  await page.locator("#export").setInputFiles("public/samples/streaming-history-demo.json");
  await page.getByRole("link", { name: "See my report" }).click();
  await page.getByRole("link", { name: "Make my card" }).click();
}

test("without opting in, nothing is posted and rarity is only looked up on request", async ({ page }) => {
  const sent = watch(page);
  await answer(page);
  await upload(page);
  await expect(page.getByRole("button", { name: "Contribute" })).toBeDisabled();
  expect(sent).toEqual([]);
  await page.getByRole("button", { name: "Check rarity" }).click();
  await expect(page.getByText(/Based on [\d,]+ contributor/)).toBeVisible();
  expect(sent).toEqual(["GET /api/rarity"]);
});

test.describe("opting in", () => {
  test.use({ extraHTTPHeaders: { "cf-connecting-ip": `test-${Date.now()}-${Math.random()}` } });

  test("sends exactly the eight numbers on the checkbox", async ({ page }) => {
    await answer(page);
    await upload(page);
    const label = page.getByRole("checkbox");
    const shown = (await page.locator("label.check").innerText()).match(/\d(?:\s\d){7}/)?.[0];
    await label.check();
    const request = page.waitForRequest((r) => r.method() === "POST");
    await page.getByRole("button", { name: "Contribute" }).click();
    expect((await request).postDataJSON()).toEqual({
      consent: true,
      buckets: shown?.split(/\s/).map(Number),
    });
    await expect(page.getByText("Added. Thank you for being counted.")).toBeVisible();
  });
});

test("an invented listener cannot contribute", async ({ page }) => {
  await answer(page);
  await loadDemo(page);
  await page.getByRole("link", { name: "Make my card" }).click();
  await expect(page.getByText("belongs to an invented listener")).toBeVisible();
  await expect(page.getByRole("button", { name: "Contribute" })).toHaveCount(0);
});
