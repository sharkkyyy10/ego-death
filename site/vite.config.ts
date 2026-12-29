import { defineConfig } from "vite";
import { edgePlugin } from "./dev/edge.ts";

// frame-ancestors is ignored (with a console error) inside a <meta> policy, so the preview server sends it
// as a real header. The rest of the policy lives in the <meta> tag of index.html.
const FRAME_HEADERS = {
  "Content-Security-Policy": "frame-ancestors 'none'",
  "X-Frame-Options": "DENY",
};

export default defineConfig({
  plugins: [edgePlugin()],
  // The evolution card is on by default because its checks pass; MOONSHOT=0 builds without it.
  define: { __MOONSHOT__: JSON.stringify((process.env.MOONSHOT ?? "1") === "1") },
  build: { target: "es2022", assetsInlineLimit: 0, sourcemap: false, chunkSizeWarningLimit: 600 },
  worker: { format: "es" },
  preview: { headers: FRAME_HEADERS },
});
