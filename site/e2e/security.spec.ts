import { expect, test } from "@playwright/test";
import { answer } from "./helpers.ts";

test("the script that reads the history has no way to reach a network", async ({ page }) => {
  await answer(page);
  const started = page.waitForEvent("worker");
  await page.getByRole("button", { name: "Demo: one year" }).click();
  const reader = await started;
  await expect(page.getByRole("status").first()).toContainText("plays, from");
  const attempts = await reader.evaluate(async () => {
    const same = await fetch("/api/health").then(
      () => "sent",
      () => "blocked",
    );
    const other = await fetch("https://example.com/", { mode: "no-cors" }).then(
      () => "sent",
      () => "blocked",
    );
    const socket = await new Promise((done) => {
      try {
        const ws = new WebSocket("wss://example.com/");
        ws.onopen = () => done("sent");
        ws.onerror = () => done("blocked");
      } catch {
        done("blocked");
      }
    });
    return { same, other, socket };
  });
  expect(attempts).toEqual({ same: "blocked", other: "blocked", socket: "blocked" });
});

test("the page can't turn text into markup or into a script", async ({ page }) => {
  await page.goto("/");
  const attempts = await page.evaluate(() => {
    const attempt = (work: () => void) => {
      try {
        work();
        return "allowed";
      } catch {
        return "refused";
      }
    };
    return {
      markup: attempt(() => {
        document.createElement("div").innerHTML = "<b>x</b>";
      }),
      worker: attempt(() => new Worker("/boot.js")),
      policy: attempt(() =>
        (
          window as unknown as { trustedTypes: { createPolicy(n: string, r: object): void } }
        ).trustedTypes.createPolicy("other", {}),
      ),
    };
  });
  expect(attempts).toEqual({ markup: "refused", worker: "refused", policy: "refused" });
});

test("no page raises a policy violation or an error", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  await answer(page);
  await page.getByRole("button", { name: "Demo: two years" }).click();
  await page.getByRole("link", { name: "See my report" }).click();
  await expect(page.locator(".verdict")).toBeVisible();
  await page.getByRole("link", { name: "Make my card" }).click();
  await expect(page.locator(".stage canvas")).toHaveCount(2);
  const saved = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save as image" }).click();
  expect(await (await saved).failure()).toBeNull();
  for (const path of ["/double", "/dissolve", "/how", "/limits", "/privacy", "/"]) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
  }
  expect(problems).toEqual([]);
});
