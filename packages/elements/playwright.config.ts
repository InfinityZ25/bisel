import { defineConfig, devices } from "@playwright/test";

/* Chromium starts anywhere. The other two are run in Playwright's own container: see CONTRIBUTING.md. */
export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.ts",
  globalSetup: "./tests/build.mjs",
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? undefined : 2,
  timeout: 20_000,
  expect: { timeout: 2_500 },
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: { viewport: { width: 1100, height: 1100 }, trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1100, height: 1100 } } },
    { name: "webkit", use: { ...devices["Desktop Safari"], viewport: { width: 1100, height: 1100 } } },
    { name: "firefox", use: { ...devices["Desktop Firefox"], viewport: { width: 1100, height: 1100 } } },
  ],
});
