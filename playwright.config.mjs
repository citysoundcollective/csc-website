import { defineConfig, devices } from "@playwright/test";

const PORT = 8788;
const LOCAL_URL = `http://localhost:${PORT}`;

// Set BASE_URL to test a deployed copy (a preview URL, or production) instead
// of starting a local server.
const BASE_URL = process.env.BASE_URL;

export default defineConfig({
  testDir: "tests",
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: BASE_URL ?? LOCAL_URL,
  },
  projects: [
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-safari", use: { ...devices["iPhone 14"] } },
  ],
  // wrangler serves public/ the way the deployed Worker does, so _headers,
  // _redirects and the 404 page are exercised. A plain static server ignores them.
  webServer: BASE_URL
    ? undefined
    : {
        command: `npx wrangler dev --port ${PORT}`,
        url: LOCAL_URL,
        reuseExistingServer: !process.env.CI,
        env: { WRANGLER_SEND_METRICS: "false" },
        timeout: 60_000,
      },
});
