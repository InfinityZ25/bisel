import { defineConfig, devices } from "@playwright/test";

/* Runs against the built site, so what's tested is what's published. BISEL_URL points it at a server that's already up. */
const running = process.env.BISEL_URL;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "line",
  // GitHub's machines draw without a graphics card, where one click in Safari's engine can take seconds.
  timeout: process.env.CI ? 90_000 : 20_000,
  expect: { timeout: process.env.CI ? 15_000 : 5_000 },
  use: { baseURL: running ?? "http://localhost:4174", trace: "retain-on-failure" },
  webServer: running ? undefined : { command: "npx vite preview --config site/vite.config.ts --port 4174 --strictPort", url: "http://localhost:4174/bisel/", reuseExistingServer: !process.env.CI },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] }, testIgnore: "pages.spec.ts" },
  ],
});
