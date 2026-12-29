// Takes the pictures used by the README and the link preview, from the built site with the demo listener.
// Writes ../docs/media/*, public/og.png and public/favicon.svg. Run with: npm run build && npm run media
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { preview } from "vite";
import { outline } from "../src/ui/organism.ts";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const self = [85, 40, 20, 60, 75, 15, 80, 40];

const server = await preview({
  root: at(".."),
  preview: { port: 4329, strictPort: true },
  logLevel: "error",
});
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: "en-GB" });
await page.emulateMedia({ reducedMotion: "reduce" });
await page.goto("http://localhost:4329/self");
for (const [i, v] of self.entries()) await page.getByRole("slider").nth(i).fill(String(v));
await page.getByRole("button", { name: "Lock in my answers" }).click();
await page.getByRole("button", { name: "Demo: one year" }).click();
await page.getByRole("link", { name: "See my report" }).click();
await page.locator(".triangle, .bars").first().waitFor();
await page.screenshot({ path: at("../../docs/media/report.png") });
await page.getByRole("link", { name: "Make my card" }).click();
const download = page.waitForEvent("download");
await page.getByRole("button", { name: "Save as image" }).click();
const card = await (await download).path();

const foil = ["#7DE2FF", "#B79CFF", "#FF9AD5", "#FFD48A", "#B8F35A"]
  .map((c, i) => `<stop offset="${i / 4}" stop-color="${c}"/>`)
  .join("");
const said = outline(self, 28, 1, 48);
const data = outline([8, 95, 89, 47, 44, 80, 30, 55], 28, 1, 48);
writeFileSync(
  at("../public/favicon.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-32 -32 64 64"><title>Ego-Death</title><defs><linearGradient id="f" x1="0" y1="0" x2="1" y2="1">${foil}</linearGradient></defs><rect x="-32" y="-32" width="64" height="64" rx="12" fill="#07070A"/><path fill="url(#f)" fill-rule="evenodd" d="${said}${data}"/><path fill="none" stroke="#fff" stroke-width="2.5" d="${said}"/><path fill="none" stroke="#B8F35A" stroke-width="2.5" d="${data}"/></svg>\n`,
);

const base64 = (path: string) => readFileSync(path).toString("base64");
const font = (file: string) => `data:font/woff2;base64,${base64(at(`../node_modules/@fontsource/${file}`))}`;
const image = `data:image/png;base64,${base64(card)}`;
const sheet = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await sheet.setContent(`<style>
@font-face{font-family:D;src:url(${font("big-shoulders-display/files/big-shoulders-display-latin-900-normal.woff2")})}
@font-face{font-family:M;src:url(${font("jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2")})}
body{margin:0;background:#07070A;color:#ECEBF2;height:630px;display:flex;align-items:center;justify-content:space-between;padding:0 96px 0 72px;box-sizing:border-box}
h1{font:900 150px/.9 D;margin:0 0 28px}p{font:400 28px/1.45 M;margin:0;width:560px}img{height:610px}
</style><div><h1>Ego-Death</h1><p>Who you say you are vs who your data says you are.</p></div><img src="${image}">`);
await sheet.evaluate(() => document.fonts.ready);
await sheet.screenshot({ path: at("../public/og.png") });
await sheet.setViewportSize({ width: 540, height: 756 });
await sheet.setContent(
  `<style>body{margin:0;background:#07070A}img{width:540px}</style><img src="${image}">`,
);
await sheet.screenshot({ path: at("../../docs/media/card.png") });
await browser.close();
await server.close();
