import { defineConfig } from "vite";
import { edgePlugin } from "./dev/edge.ts";

export default defineConfig({
  plugins: [edgePlugin()],
  // The evolution card is on by default because its checks pass; MOONSHOT=0 builds without it.
  define: { __MOONSHOT__: JSON.stringify((process.env.MOONSHOT ?? "1") === "1") },
  build: { target: "es2022", assetsInlineLimit: 0, sourcemap: false, chunkSizeWarningLimit: 600 },
  worker: { format: "es" },
});
