import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { gzipSync } from "node:zlib";

import { entries } from "../site/catalog.js";
import { guides } from "../site/guides.js";
import { samples } from "../site/samples.js";

const paths = ["/", "/themes", "/components", "/samples", ...samples.map((sample) => `/samples/${sample.slug}`), ...guides.map((guide) => guide.path), ...entries.map((entry) => `/components/${entry.slug}`)];

/** What stays while the page scrolls, with much in it that has no layer of its own. Safari would draw all of that again in every frame. */
const drawnAgain = () =>
  document.documentElement.scrollHeight < innerHeight + 200 ? [] : [...document.querySelectorAll<HTMLElement>("body *")].flatMap((bar) => {
    if (!/sticky|fixed/.test(getComputedStyle(bar).position) || !bar.checkVisibility({ visibilityProperty: true })) return [];
    // In something that scrolls by itself it's that which has to be looked at.
    for (let at = bar.parentElement; at && at !== document.body; at = at.parentElement) if (/auto|scroll/.test(getComputedStyle(at).overflowY)) return [];
    const loose = (element: Element): number => {
      const { transform, willChange, overflowY, overflowX, display } = getComputedStyle(element);
      if (display === "none" || transform !== "none" || /transform/.test(willChange) || /auto|scroll/.test(overflowY + overflowX)) return 0;
      return 1 + [...element.children].reduce((sum, each) => sum + loose(each), 0);
    };
    const many = [...bar.children].reduce((sum, each) => sum + loose(each), 0);
    return /auto|scroll/.test(getComputedStyle(bar).overflowY) || many < 8 ? [] : [`${bar.tagName.toLowerCase()} ${bar.className}: ${many}`];
  });

for (const path of paths) {
  test(`${path} is quiet, fits and passes axe`, async ({ page }) => {
    const noise: string[] = [];
    // A browser without a graphics card talks to itself about what it's drawing.
    page.on("console", (message) => ["error", "warning"].includes(message.type()) && !message.text().includes("GL Driver Message") && noise.push(message.text()));
    page.on("pageerror", (error) => noise.push(error.message));
    await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
    const response = await page.goto(`/bisel${path === "/" ? "" : path}/`);
    expect(response?.status()).toBe(200);
    await page.locator("html[data-ready]").waitFor();
    for (const width of [1280, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `wider than ${width}`).toBeLessThanOrEqual(0);
      if (width === 1280 || width === 390) expect(await page.evaluate(drawnAgain), `stays, and isn’t layered, at ${width}`).toEqual([]);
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

test("the front page brings little script, and the rest as it's read", async ({ page }) => {
  const noise: string[] = [];
  page.on("console", (message) => ["error", "warning"].includes(message.type()) && !message.text().includes("GL Driver Message") && noise.push(message.text()));
  page.on("pageerror", (error) => noise.push(error.message));
  const scripts: Promise<number>[] = [];
  page.on("response", (response) => response.request().resourceType() === "script" && scripts.push(response.body().then((body) => gzipSync(body).length)));
  const weight = async () => (await Promise.all(scripts)).reduce((sum, each) => sum + each, 0) / 1000;
  await page.goto("/bisel/", { waitUntil: "networkidle" });
  // React is 69 of them, and the class checker the tests are built with some 18. It knows where every part is, so each new one adds the names of its files: Atlas, Web, Overlaps, Spans and Miasma took it from 178.
  expect(await weight()).toBeLessThan(179);

  await page.getByRole("button", { name: "Job actions" }).scrollIntoViewIfNeeded();
  await page.waitForLoadState("networkidle");
  // The part has its script, and so do the toasts, which nobody had asked for yet.
  await expect(async () => {
    await page.getByRole("button", { name: "Job actions" }).click();
    await expect(page.getByRole("menuitem", { name: "Duplicate" })).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.getByRole("menuitem", { name: "Duplicate" }).click();
  await expect(page.getByRole("region", { name: "Notifications" }).getByText("Duplicated")).toBeVisible();

  for (const name of ["Made to be handled", "A lot of data, and all of it there", "And it has a loud side", "Pick one colour, and the rest follows", "Whole things, made of it", "One style, written down"]) {
    await page.getByRole("heading", { name }).scrollIntoViewIfNeeded();
    await page.waitForLoadState("networkidle");
  }
  const hue = () => page.evaluate(() => document.documentElement.style.getPropertyValue("--bisel-hue"));
  const before = await hue();
  // On a busy computer it's in view a while before it does anything.
  await expect(async () => {
    await page.locator("section[aria-labelledby=themes]").getByRole("button", { name: "Shuffle" }).click();
    await expect.poll(hue, { timeout: 500 }).not.toBe(before);
  }).toPass();
  // In the middle of all that, another language: what's still asleep wakes up, and nothing goes missing.
  await page.getByRole("radio", { name: "Español" }).click();
  await expect(page.locator("[data-demo=board] h4").first()).toBeVisible();
  expect(noise).toEqual([]);
});

test("a page read days after it was built says how long ago as of now, and nothing is drawn twice", async ({ page }) => {
  const noise: string[] = [];
  page.on("pageerror", (error) => noise.push(error.message));
  await page.clock.setFixedTime(Date.now() + 5 * 86_400_000);
  for (const path of ["/", "/components/activity/"]) {
    await page.goto(`/bisel${path}`);
    await page.locator("html[data-ready]").waitFor();
    await page.locator("time").first().scrollIntoViewIfNeeded();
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
