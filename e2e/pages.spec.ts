import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { entries, guides } from "../site/catalog.js";
import { samples } from "../site/samples.js";

const paths = ["/", "/themes", "/components", "/samples", ...samples.map((sample) => `/samples/${sample.slug}`), ...guides.map((guide) => guide.path), ...entries.map((entry) => `/components/${entry.slug}`)];

for (const path of paths) {
  test(`${path} is quiet, fits and passes axe`, async ({ page }) => {
    const noise: string[] = [];
    page.on("console", (message) => ["error", "warning"].includes(message.type()) && noise.push(message.text()));
    page.on("pageerror", (error) => noise.push(error.message));
    await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
    const response = await page.goto(`/bisel${path === "/" ? "" : path}/`);
    expect(response?.status()).toBe(200);
    await page.locator("html[data-ready]").waitFor();
    for (const width of [1280, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `wider than ${width}`).toBeLessThanOrEqual(0);
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    // Colours fade between light and dark. Halfway they're neither.
    await page.addStyleTag({ content: "*, ::before, ::after { transition: none !important }" });
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
      // Initials are a picture of someone, not a label to be read out.
      for (const each of violations) if (each.id === "label-content-name-mismatch") each.nodes = each.nodes.filter((node) => !node.target.join().includes("[aria-label=\"Account\"]"));
      expect(violations.filter((each) => each.nodes.length).map((each) => `${colorScheme} ${each.id}: ${each.nodes.slice(0, 3).map((node) => node.target.join(" ") + " " + (node.any[0]?.message ?? "")).join(" | ")}`)).toEqual([]);
    }
    expect(noise).toEqual([]);
  });
}

test("a page read days after it was built says how long ago as of now, and nothing is drawn twice", async ({ page }) => {
  const noise: string[] = [];
  page.on("pageerror", (error) => noise.push(error.message));
  await page.clock.setFixedTime(Date.now() + 5 * 86_400_000);
  for (const path of ["/", "/components/activity/"]) {
    await page.goto(`/bisel${path}`);
    await page.locator("html[data-ready]").waitFor();
    await expect(page.locator("time").filter({ hasText: "3 hours ago" }).first()).toBeAttached();
    await expect(page.locator("time").filter({ hasText: "3 days ago" }).first()).toBeAttached();
  }
  expect(noise).toEqual([]);
});

/** Two themes nobody would choose: everything at its largest, thickest and most tinted, and everything at its smallest and faintest. */
const awkward = { "the loudest": "40QRW-TTF37-PQ1W7", "the faintest": "4421D-VK1G0-6JJF0" };
for (const [name, code] of Object.entries(awkward)) {
  test(`${name} theme still fits and can be read`, async ({ page }) => {
    test.slow();
    await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
    await page.goto(`/bisel/themes/?theme=${code}`);
    await page.getByRole("button", { name: "Keep it" }).click();
    for (const path of ["/themes", "/components/form", "/components/table", "/components/stat", "/samples/money", "/samples/inbox"]) {
      await page.goto(`/bisel${path}/${path.startsWith("/samples") ? `?theme=${code}` : ""}`);
      await page.locator("html[data-ready]").waitFor();
      for (const width of [1280, 768, 320]) {
        await page.setViewportSize({ width, height: 800 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} is wider than ${width}`).toBeLessThanOrEqual(0);
      }
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.addStyleTag({ content: "*, ::before, ::after { transition: none !important }" });
      for (const colorScheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
        const { violations } = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
        expect(violations.flatMap((each) => each.nodes).map((node) => `${path} ${colorScheme} ${node.target.join(" ")} ${node.any[0]?.message}`)).toEqual([]);
      }
    }
  });
}
