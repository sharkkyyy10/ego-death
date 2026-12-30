import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: "http://localhost:4321", locale: "en-GB", actionTimeout: 10_000 },
  webServer: {
    command: "npm run build && npm run preview",
    port: 4321,
    reuseExistingServer: !process.env.CI,
  },
  // WebKit needs libraries that only some Linux systems have. CI always runs it.
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    {
      name: "firefox",
      use: {
        ...devices["Desktop Firefox"],
        // Firefox refuses WebGL on machines without a graphics card, such as CI.
        launchOptions: { firefoxUserPrefs: { "webgl.force-enabled": true } },
      },
    },
    ...(process.env.CI || process.env.WEBKIT ? [{ name: "iphone", use: { ...devices["iPhone 15"] } }] : []),
  ],
});
