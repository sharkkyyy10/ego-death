import { expect, type Page, test } from "@playwright/test";
import { answer, loadDemo } from "./helpers.ts";

/** Answers every question, right or wrong as wanted. The true sentence is the one that names `truths[i]` first. */
async function playAll(page: Page, wanted: (i: number) => boolean, truths: string[]): Promise<void> {
  for (const [i, artist] of truths.entries()) {
    await expect(page.getByText(`Question ${i + 1} of ${truths.length}`)).toBeVisible();
    const options = page.locator(".option");
    await expect(options).toHaveCount(2);
    const real = (await options.allInnerTexts()).findIndex((text) => isFirst(text, artist));
    await options.nth(wanted(i) ? real : 1 - real).click();
    await expect(page.locator(".option.true")).toHaveCount(1);
    await expect(page.getByRole("status")).toContainText(wanted(i) ? "Correct." : "double.");
    await page.getByRole("button", { name: /Next question|See the result/ }).click();
  }
}

const isFirst = (sentence: string, artist: string) =>
  new RegExp(`^(You play |You skip |You put |They play |They skip |They put )?${artist}`).test(sentence);

const truths = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    JSON.parse(localStorage.getItem("ego-death:session") ?? "{}")
      .reading.rounds.slice(0, 8)
      .map((r: { a: string }) => r.a),
  );

test("you against your double, then a friend against you", async ({ page, browser }) => {
  await answer(page);
  await loadDemo(page);
  await page.getByRole("link", { name: "Meet my double" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Which one is you?");
  const right = await truths(page);
  await playAll(page, (i) => i < 5, right);
  await expect(page.getByRole("heading", { name: "5 out of 8" })).toBeVisible();
  await expect(page.getByText("Someone flipping a coin gets 5 or more right 36% of the time.")).toBeVisible();
  const link = await page.getByLabel("Link to your test").inputValue();
  expect(new URL(link).search).toBe("");

  const context = await browser.newContext({ locale: "en-GB" });
  const friend = await context.newPage();
  const sent: string[] = [];
  friend.on("request", (r) => sent.push(r.url() + (r.postData() ?? "")));
  await friend.goto(link);
  await expect(friend.getByRole("heading", { level: 1 })).toHaveText("Do you know them better than they do?");
  await playAll(friend, () => true, right);
  await expect(friend.getByText("You know them better than they do.")).toBeVisible();
  expect(sent.filter((s) => s.includes("#t=") || s.includes("/api/"))).toEqual([]);
  await context.close();

  await page.goto("/report");
  await expect(page.getByText("5 times out of 8")).toBeVisible();
});

test("a hostile challenge link shows its text and runs nothing", async ({ page }) => {
  const evil = '<img src=x onerror="window.pwned=1">';
  const rows = new Array(5).fill([2, evil, "B", 40, 10]);
  const pack = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");
  await page.goto(`/double#t=${pack([3, rows])}`);
  await expect(page.locator(".option").first()).toContainText("<img src=x");
  expect(await page.evaluate(() => (window as { pwned?: number }).pwned)).toBeUndefined();
  await page.goto("/");
  await page.goto(`/double#t=${pack([99, rows])}`);
  await expect(page.getByText("This link is damaged.")).toBeVisible();
});

test("without a history the double sends you to the start", async ({ page }) => {
  await page.goto("/double");
  await expect(page).toHaveURL(/\/self$/);
});

test("results saved before the double existed ask for the history again", async ({ page }) => {
  await answer(page);
  await loadDemo(page);
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("ego-death:session") ?? "{}");
    delete s.reading.rounds;
    delete s.reading.losses;
    localStorage.setItem("ego-death:session", JSON.stringify(s));
  });
  await page.goto("/double");
  await expect(page.getByText("Load it again to meet them.")).toBeVisible();
  await page.goto("/dissolve");
  await expect(page.getByText("This history was read before cards could dissolve.")).toBeVisible();
});

test("the card dissolves as artists are taken away", async ({ page }) => {
  await answer(page);
  await loadDemo(page);
  await page.getByRole("link", { name: "Make my card" }).click();
  await page.getByRole("link", { name: "Dissolve my card" }).click();
  await expect(page.locator(".stage canvas")).toBeVisible();
  await expect(page.getByText(/^Take away (one|\d) artists? and you stop being The .+\.$/)).toBeVisible();
  await expect(page.locator(".gone")).toHaveCount(0);
  const slider = page.getByLabel("Take artists away");
  await slider.fill("100");
  await expect(page.getByText("Still The Nocturnal Loyalist.")).toBeVisible();
  await slider.fill("200");
  await expect(page.getByText(/^Now you are The /)).toBeVisible();
  await slider.fill("800");
  await expect(page.locator(".gone")).toHaveCount(8);
  await expect(page.getByText("And back to The Nocturnal Loyalist.")).toBeVisible();
  const moved = await page.getByText(/Your traits moved/).innerText();
  const [aimed, random] = [...moved.matchAll(/\d+/g)].map(Number);
  expect(aimed).toBeGreaterThan(random);
});
