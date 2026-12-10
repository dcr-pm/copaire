import { defineConfig, devices } from "@playwright/test";

/**
 * Browser tests for the main flows. They need the app running against a local Supabase
 * with guest sign-in on; see the "Browser tests" job in .github/workflows/checks.yml.
 * Run on your computer: npm run local:start, npm run local:env, then npm run e2e.
 */
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000",
    trace: "retain-on-failure",
    ...devices["Pixel 7"],
    // Mobile first: the screen size the app is designed for.
    viewport: { width: 380, height: 800 },
    launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
  },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "npm run build && npm run start -- -p 3000",
        url: "http://127.0.0.1:3000",
        timeout: 240_000,
        reuseExistingServer: true,
        env: { ALLOW_GUEST_SIGN_IN: "true" },
      },
});
