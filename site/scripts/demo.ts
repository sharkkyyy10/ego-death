// Writes public/samples/streaming-history-demo.json. Run with: npm run demo
import { writeFileSync } from "node:fs";
import { demoYear, toAccountJson } from "../src/synth/demo.ts";

const history = demoYear();
const file = new URL("../public/samples/streaming-history-demo.json", import.meta.url);
writeFileSync(file, toAccountJson(history));
console.log(`${history.n} plays, ${history.artists.length} artists`);
