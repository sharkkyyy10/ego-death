import { expect, type Page, test } from "@playwright/test";
import { answer, loadDemo } from "./helpers.ts";

// What a visitor has typed, chosen or been given must survive everything except their own wish to delete it.
test.use({
  extraHTTPHeaders: { "cf-connecting-ip": `keeping-${Date.now()}-${Math.random()}` },
});

const french = (page: Page) => page.getByRole("button", { name: "Français" }).click();
const file = (name: string, endTime: string) => ({
  name,
  mimeType: "application/json",
  buffer: Buffer.from(JSON.stringify([{ endTime, artistName: "A", trackName: "one", msPlayed: 1000 }])),
});

async function friendLink(page: Page): Promise<string> {
  await page.getByRole("button", { name: "Make a link for friends" }).click();
  return page.getByLabel("Link for your friends").inputValue();
}

test("the skip link moves the focus and nothing else", async ({ page }) => {
  await page.goto("/self");
  await page.getByRole("slider").first().fill("90");
  await page.locator(".skip").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  await expect(page.getByRole("slider").first()).toHaveValue("90");

  await page.goto("/vs#a=09844835&b=90145275");
  await page.locator(".skip").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  await expect(page).toHaveURL(/#a=09844835&b=90145275$/);
});

test("switching the language keeps the self-assessment", async ({ page }) => {
  await page.goto("/self");
  await page.getByRole("slider").nth(2).fill("77");
  await french(page);
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Who do you think you are?");
  await expect(page.getByRole("slider").nth(2)).toHaveValue("77");
  // A new visit starts from what was saved, not from what was abandoned.
  await page.locator(".brand").click();
  await page.goBack();
  await expect(page.getByRole("slider").nth(2)).toHaveValue("50");
});

test("switching the language keeps a friend's answers, and the thanks", async ({ page, browser }) => {
  await answer(page);
  const link = await friendLink(page);
  const context = await browser.newContext({ locale: "en-GB" });
  const friend = await context.newPage();
  await friend.goto(link);
  await friend.getByRole("slider").nth(3).fill("12");
  await french(friend);
  await expect(friend.getByRole("slider").nth(3)).toHaveValue("12");
  await friend.locator("form button").click();
  await expect(friend.getByText("Merci")).toBeVisible();
  await friend.getByRole("button", { name: "English" }).click();
  await expect(friend.getByText("Thank you.")).toBeVisible();
  await expect(friend.getByRole("slider")).toHaveCount(0);
  await context.close();
});

test("switching the language keeps the place among the questions", async ({ page }) => {
  await answer(page);
  await loadDemo(page);
  await page.getByRole("link", { name: "Meet my double" }).click();
  await page.locator(".option").first().click();
  await page.getByRole("button", { name: "Next question" }).click();
  await page.locator(".option").first().click();
  const wasTrue = await page
    .locator(".option")
    .first()
    .evaluate((o) => o.classList.contains("true"));
  await french(page);
  await expect(page.getByText("Question 2 sur 8")).toBeVisible();
  // The answer that was given stays given, and stays where it was.
  await expect(page.locator(".option").first()).toBeDisabled();
  await expect(page.locator(".option").first()).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".option").first()).toHaveClass(wasTrue ? /true/ : /false/);
  for (let i = 2; i <= 8; i++) {
    await page.locator(".narrow [role=status] button").click();
    if (i < 8) await page.locator(".option").first().click();
  }
  const result = await page.locator(".narrow h2").first().innerText();
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.locator(".narrow h2").first()).toContainText(/\d/);
  expect((await page.locator(".narrow h2").first().innerText()).match(/\d+/g)).toEqual(result.match(/\d+/g));
});

test("switching the language keeps the chosen file", async ({ page }) => {
  await answer(page);
  await page.getByLabel("Time zone").selectOption("UTC");
  await page.locator("#export").setInputFiles(file("a.json", "2026-01-01 23:30"));
  await expect(page.getByRole("status").first()).toContainText("1 Jan 2026");
  await french(page);
  await page.locator("#zone").selectOption("Europe/Paris");
  await expect(page.getByRole("status").first()).toContainText("2 janv. 2026");
});

test("two open tabs don't undo each other's changes", async ({ page, context }) => {
  await answer(page);
  const other = await context.newPage();
  await other.goto("/evidence");
  const link = await friendLink(page);
  await other.getByLabel("Daily average, in hours").fill("4");
  await page.reload();
  await expect(page.getByLabel("Link for your friends")).toHaveValue(link);
  await expect(page.getByLabel("Daily average, in hours")).toHaveValue("4");

  await page.goto("/privacy");
  await page.getByRole("button", { name: "Delete everything stored here" }).click();
  await expect(page).toHaveURL(/\/$/);
  await other.getByLabel("Daily average, in hours").fill("5");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("ego-death:session") ?? "{}"));
  expect([saved.self, saved.mirror]).toEqual([null, null]);
});

test("deleting everything leaves nothing, and says so when the server can't be reached", async ({ page }) => {
  await answer(page);
  const link = await friendLink(page);
  await french(page);
  await page.getByRole("button", { name: "English" }).click();
  await page.goto("/privacy");
  await page.route("**/api/cards/*", (r) => (r.request().method() === "DELETE" ? r.abort() : r.continue()));
  const button = page.getByRole("button", { name: "Delete everything stored here" });
  await button.click();
  await expect(page.getByRole("alert")).toContainText("your friends' card");
  const left = await page.evaluate(() => JSON.parse(localStorage.getItem("ego-death:session") ?? "{}"));
  expect(left.self).toBeNull();
  expect(link).toContain(left.mirror.id);

  await page.unroute("**/api/cards/*");
  await button.click();
  await expect(page).toHaveURL(/\/$/);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  await page.goto(link);
  await expect(page.getByText("This link has expired")).toBeVisible();
});

test("a missing reader is not blamed on the files", async ({ page }) => {
  await answer(page);
  await page.route(/\/assets\/worker-[^/]+\.js$/, (r) => r.fulfill({ status: 404, body: "" }));
  await page.locator("#export").setInputFiles(file("a.json", "2026-01-01 23:30"));
  await expect(page.getByRole("status").first()).toContainText("Reload the page");
});

test("deleting a card doesn't disturb the page opened next", async ({ page }) => {
  await answer(page);
  await loadDemo(page);
  const link = await friendLink(page);
  await page.evaluate(() => {
    const key = "ego-death:session";
    const s = JSON.parse(localStorage.getItem(key) ?? "{}");
    s.mirror.means = [1, 2, 3, 4, 5, 6, 7, 8];
    localStorage.setItem(key, JSON.stringify(s));
  });
  let release = () => {};
  const held = new Promise<void>((done) => {
    release = done;
  });
  await page.route(`**/api/cards/${link.split("=")[1]}`, async (r) => {
    if (r.request().method() !== "DELETE") return r.abort();
    await held;
    await r.continue();
  });
  await page.reload();
  await page.getByRole("button", { name: "Delete it and all answers now" }).click();
  await page.getByRole("link", { name: "Change my answers" }).click();
  await page.getByRole("slider").first().fill("33");
  const heading = await page.locator("h1").elementHandle();
  const answered = page.waitForResponse((r) => r.request().method() === "DELETE");
  release();
  await answered;
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("ego-death:session") ?? "{}").mirror))
    .toBeNull();
  // Same element: the page was not drawn again.
  expect(await heading?.evaluate((el) => el.isConnected)).toBe(true);
});

test("the language button keeps the keyboard focus", async ({ page }) => {
  await page.goto("/how");
  await page.getByRole("button", { name: "Français" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "English" })).toBeFocused();
});

test("a card is asked about once at a time, and not at all after its page is left", async ({ page }) => {
  await answer(page);
  await friendLink(page);
  // Without a history the report sends the visitor on to the evidence.
  await page.goto("/report");
  await expect(page).toHaveURL(/\/evidence$/);
  await expect(page.locator(".count")).toBeVisible();
  let asked = 0;
  page.on("request", (r) => r.url().includes("/api/cards/") && asked++);
  await page.evaluate(() => {
    for (let i = 0; i < 5; i++) document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(1000);
  asked = 0;
  await page.waitForTimeout(5000);
  expect(asked).toBeGreaterThan(0);
  expect(asked).toBeLessThanOrEqual(2);
  await page.locator(".brand").click();
  await page.waitForTimeout(500);
  asked = 0;
  await page.waitForTimeout(5000);
  expect(asked).toBe(0);
});

test("while waiting for the export, the card keeps counting and can be deleted", async ({ page }) => {
  await answer(page);
  let n = 3;
  await page.route("**/api/cards/*", (r) =>
    r.request().method() === "GET"
      ? r.fulfill({ json: { id: "x", n: n++, minRaters: 3, counted: 3, means: [1, 2, 3, 4, 5, 6, 7, 8] } })
      : r.continue(),
  );
  await page.clock.install();
  await friendLink(page);
  await expect(page.locator(".count")).toContainText("3");
  const first = await page.locator(".count").innerText();
  await page.clock.runFor(31_000);
  await expect(page.locator(".count")).not.toHaveText(first);
  await page.getByRole("button", { name: "Delete it and all answers now" }).click();
  await expect(page.getByRole("button", { name: "Make a link for friends" })).toBeVisible();
});
