// Draws public/og.png (1200x630) and public/favicon.svg from the same outline code the site uses.
// Run with: node scripts/og.ts
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { outline } from "../src/ui/organism.ts";

const self = [80, 40, 35, 60, 70, 25, 75, 45];
const data = [20, 82, 90, 50, 38, 85, 30, 55];
const foil = ["#7DE2FF", "#B79CFF", "#FF9AD5", "#FFD48A", "#B8F35A"]
  .map((c, i) => `<stop offset="${i / 4}" stop-color="${c}"/>`)
  .join("");
const shape = (size: number, stroke: number, steps = 192) =>
  `<defs><linearGradient id="f" x1="0" y1="0" x2="1" y2="1">${foil}</linearGradient></defs>` +
  `<path fill="url(#f)" fill-rule="evenodd" d="${outline(self, size, 1, steps)}${outline(data, size, 1, steps)}"/>` +
  `<path fill="none" stroke="#fff" stroke-width="${stroke}" d="${outline(self, size, 1, steps)}"/>` +
  `<path fill="none" stroke="#B8F35A" stroke-width="${stroke}" d="${outline(data, size, 1, steps)}"/>`;

const pub = new URL("../public/", import.meta.url);
writeFileSync(
  new URL("favicon.svg", pub),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-32 -32 64 64"><title>Ego-Death</title><rect x="-32" y="-32" width="64" height="64" rx="12" fill="#07070A"/>${shape(28, 2.5, 48)}</svg>\n`,
);
const font = (file: string) =>
  `data:font/woff2;base64,${readFileSync(new URL(`../node_modules/@fontsource/${file}`, import.meta.url)).toString("base64")}`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<style>
@font-face{font-family:D;src:url(${font("big-shoulders-display/files/big-shoulders-display-latin-900-normal.woff2")})}
@font-face{font-family:M;src:url(${font("jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2")})}
body{margin:0;background:#07070A;color:#ECEBF2;width:1200px;height:630px;display:flex;align-items:center}
div{padding-left:72px;width:560px}h1{font:900 136px/.9 D;margin:0 0 28px}p{font:400 27px/1.45 M;margin:0}svg{width:540px;height:540px}
</style><div><h1>Ego-Death</h1><p>Who you say you are vs who your data says you are.</p></div>
<svg viewBox="-160 -160 320 320">${shape(150, 3)}</svg>`);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: new URL("og.png", pub).pathname.replaceAll("%20", " ") });
await browser.close();
