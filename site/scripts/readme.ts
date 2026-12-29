// Fills the marked parts of the README from the committed result files. Run with: npm run readme
import { readFileSync, writeFileSync } from "node:fs";
import { fillReadme } from "./readme-parts.ts";

const file = new URL("../../README.md", import.meta.url);
writeFileSync(file, fillReadme(readFileSync(file, "utf8")));
