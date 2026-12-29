import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("home loads without console errors or failed requests", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("requestfailed", (r) => problems.push(r.url()));
  page.on("response", (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
  await page.goto("/", { waitUntil: "networkidle" });
  expect(problems).toEqual([]);
  await expect(page).toHaveTitle(/^Ego-Death/);
});

test("the figure follows the slider", async ({ page }) => {
  await page.goto("/");
  const gap = page.locator(".org-gap");
  const before = await gap.getAttribute("d");
  await page.getByRole("slider").fill("5");
  await expect(page.locator(".readout")).toContainText("You say 5.");
  expect(await gap.getAttribute("d")).not.toBe(before);
});

test("no serious accessibility violations on the home page", async ({ page }) => {
  await page.goto("/");
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
});

test("reduced motion switches autoplaying animation off", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-motion", "off");
});

test("the language switch translates the page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Français" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pour qui vous prenez-vous ?");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
});

for (const width of [360, 1280]) {
  test(`nothing overflows at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(extra).toBeLessThanOrEqual(0);
  });
}

for (const [what, pattern] of [
  ["the main script", /\/assets\/index-[^/]+\.js$/],
  ["the card code", /\/assets\/stage-[^/]+\.js$/],
] as const) {
  test(`recovers when ${what} is missing right after a deploy`, async ({ page }) => {
    let failures = 0;
    await page.route(pattern, (route) =>
      failures++ < 2
        ? route.fulfill({ contentType: "text/html", body: "<!doctype html>" })
        : route.continue(),
    );
    await page.goto("/vs#a=09844835&b=90145275");
    await expect(page.locator(".stage canvas")).toHaveCount(2, { timeout: 15_000 });
    expect(failures).toBeGreaterThan(2);
  });
}
