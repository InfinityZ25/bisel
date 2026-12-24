import { defineConfig, devices } from "@playwright/test";

/* Runs against the built site, so what's tested is what's published. BISEL_URL points it at a server that's already up. */
const running = process.env.BISEL_URL;
// GitHub's machines draw without a graphics card, where one click in Safari's engine can take seconds. SLOW=1 says the same of yours.
const slow = Boolean(process.env.CI || process.env.SLOW);

export default defineConfig({
  testDir: "e2e",
  // Two runs at once in the same folder would clear away each other's traces.
  outputDir: process.env.BISEL_RESULTS ?? "test-results",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "line",
  timeout: slow ? 90_000 : 20_000,
  expect: { timeout: slow ? 15_000 : 5_000 },
  use: { baseURL: running ?? "http://localhost:4174", trace: "retain-on-failure" },
  webServer: running ? undefined : { command: "npx vite preview --config site/vite.config.ts --port 4174 --strictPort", url: "http://localhost:4174/bisel/", reuseExistingServer: !process.env.CI },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] }, testIgnore: "pages.spec.ts" },
    { name: "firefox", use: { ...devices["Desktop Firefox"] }, testIgnore: "pages.spec.ts" },
  ],
});
