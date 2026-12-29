import { expect, test, type Locator, type Page } from "@playwright/test";

import { hold } from "./clock.js";

const open = async (page: Page, path: string) => {
  await page.goto(`/bisel${path}/`);
  await page.locator("html[data-ready]").waitFor();
};
const demo = (page: Page, name: string) => page.locator(`[data-demo="${name}"]`);
const middle = async (locator: Locator) => {
  const box = (await locator.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

test("a calendar goes out to the months and back into another one", async ({ page }) => {
  await open(page, "/components/date-input");
  const month = demo(page, "Month");
  await month.getByRole("button", { name: "Next month" }).click();
  await expect(month.getByRole("button", { name: /March 2027/ })).toBeVisible();
  await month.getByRole("button", { name: /March 2027/ }).click();
  await month.getByRole("button", { name: /August 2027/ }).click();
  await month.getByRole("button", { name: /August 18, 2027/ }).click();
  await expect(month.getByRole("gridcell", { selected: true })).toHaveText("18");
  // The mark is a circle, right over its day.
  const mark = month.locator(".bisel-day-mark:not([data-hidden])");
  await expect.poll(async () => {
    const [at, day] = [await middle(mark), await middle(month.getByRole("gridcell", { selected: true }))];
    return Math.round(Math.abs(at.x - day.x) + Math.abs(at.y - day.y));
  }).toBe(0);
});

test("a range drawn across the days reaches the form", async ({ page }) => {
  await open(page, "/components/date-range");
  const input = demo(page, "Limits");
  await input.getByRole("button", { name: "Open calendar" }).click();
  const panel = input.getByRole("dialog");
  const day = (name: RegExp) => panel.getByRole("button", { name });
  await expect(day(/February 2, 2027/)).toBeVisible();
  const [from, to] = [await middle(day(/February 2, 2027/)), await middle(day(/February 12, 2027/))];
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await page.mouse.up();
  await expect(input.locator("input[name=closed-from]")).toHaveValue("2027-02-02");
  await expect(input.locator("input[name=closed-to]")).toHaveValue("2027-02-12");
});

test("a splitter's handle stays under the pointer, shuts and is remembered", async ({ page }) => {
  await open(page, "/components/splitter");
  const list = demo(page, "List");
  const handle = list.getByRole("separator");
  const from = await middle(handle);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y, { steps: 4 });
  await expect.poll(async () => Math.round((await middle(handle)).x - from.x)).toBe(40);
  const edge = (await list.locator(".bisel-splitter").boundingBox())!.x;
  await page.mouse.move(edge + 20, from.y, { steps: 4 });
  await page.mouse.up();
  await expect(handle).toHaveAttribute("aria-valuenow", "0");
  // What's in a shut pane can't be reached.
  await expect(list.locator("[data-pane]").first()).toHaveJSProperty("inert", true);
  await page.reload();
  await expect(handle).toHaveAttribute("aria-valuenow", "0");
  await handle.press("Enter");
  await expect(handle).toHaveAttribute("aria-valuenow", "34");
});

test("tools without room go into the menu and still work there", async ({ page }) => {
  await open(page, "/components/toolbar");
  const bar = demo(page, "Narrow").getByRole("toolbar");
  await expect(bar.locator("[data-away]", { has: page.getByRole("button", { name: "Undo" }) })).toHaveJSProperty("inert", true);
  await bar.getByRole("button", { name: "More" }).click();
  await page.getByRole("menuitemcheckbox", { name: "List", exact: true }).click();
  await bar.getByRole("button", { name: "More" }).click();
  await expect(page.getByRole("menuitemcheckbox", { name: "List", exact: true })).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  await bar.getByRole("button", { name: "Bold" }).focus();
  await page.keyboard.press("End");
  await expect(bar.getByRole("button", { name: "More" })).toBeFocused();
});

test("a navigation's panel waits for a pointer on its way there, and opens from the keyboard", async ({ page }) => {
  await page.clock.install();
  await open(page, "/components/nav-menu");
  const nav = demo(page, "Site").getByRole("navigation");
  const [work, timber] = [nav.getByRole("button", { name: "Work", exact: true }), nav.getByRole("button", { name: "Timber" })];
  const [from, over] = [(await work.boundingBox())!, (await timber.boundingBox())!];
  await work.hover();
  await expect(work).toHaveAttribute("aria-expanded", "true");
  await expect(nav.getByRole("link", { name: /Doors/ })).toBeVisible();
  // Down to the panel, across a corner of the next entry. The clock stands still, or a slow machine would be resting there.
  await hold(page);
  await page.mouse.move(from.x + from.width - 6, from.y + 14);
  await page.mouse.move(over.x + 50, over.y + 90, { steps: 8 });
  await page.clock.runFor(500);
  await expect(work).toHaveAttribute("aria-expanded", "true");
  // The same way, and stopping on that entry.
  await page.mouse.move(from.x + from.width - 6, from.y + 14);
  await page.mouse.move(over.x + 12, over.y + 24, { steps: 4 });
  await expect(work).toHaveAttribute("aria-expanded", "true");
  await page.clock.runFor(150);
  await expect(timber).toHaveAttribute("aria-expanded", "true");
  await page.clock.resume();
  await timber.hover();
  await expect(timber).toHaveAttribute("aria-expanded", "true");
  await page.mouse.move(5, 5);
  await expect(timber).toHaveAttribute("aria-expanded", "false");
  await timber.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(nav.getByRole("link", { name: /Oak/ })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(timber).toBeFocused();
});

test("the contents mark what is being read", async ({ page }) => {
  await open(page, "/components/contents");
  const guide = demo(page, "Guide");
  await guide.getByRole("link", { name: "Dovetails" }).click();
  await expect(guide.locator("[aria-current]")).toHaveText("Dovetails");
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test("light turns to dark from its button, and the page is itself again after", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await open(page, "/components/page-header");
  await demo(page, "Appearance").getByRole("radio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "dark");
  await expect(page.locator("html[data-bisel-spreading]")).toHaveCount(0);
});

test("what somebody chose wins over a page that says it's light and dark", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await open(page, "/components/page-header");
  // As a new project from Vite has it, in no layer.
  await page.addStyleTag({ content: ":root { color-scheme: light dark }" });
  for (const [name, scheme] of [["Light", "light"], ["Dark", "dark"], ["Light", "light"]] as const) {
    await demo(page, "Appearance").getByRole("radio", { name }).click();
    await expect(page.locator("html")).toHaveCSS("color-scheme", scheme);
  }
});

test("an event is under its day's number, also in a week without bars", async ({ page }) => {
  await open(page, "/components/event-calendar");
  const month = demo(page, "Month");
  const day = (await month.locator("time[datetime='2027-02-05']").first().boundingBox())!;
  const event = (await month.getByText("Measure", { exact: true }).first().boundingBox())!;
  expect(event.y).toBeGreaterThanOrEqual(day.y + day.height);
});
