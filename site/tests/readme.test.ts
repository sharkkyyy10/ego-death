import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { fillReadme } from "../scripts/readme-parts.ts";

it("the README shows exactly the committed results", () => {
  const readme = readFileSync(new URL("../../README.md", import.meta.url), "utf8");
  expect(readme).toBe(fillReadme(readme));
});
