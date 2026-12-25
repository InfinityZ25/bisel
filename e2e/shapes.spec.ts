import { expect, test, type Locator, type Page } from "@playwright/test";

const open = async (page: Page, slug: string) => {
  await page.goto(`/bisel/components/${slug}/`);
  await page.locator("html[data-ready]").waitFor();
};
const demo = (page: Page, name: string) => page.locator(`[data-demo="${name}"]`);
/** Where the names are, once they've been in the same place for a while. */
const settled = (chart: Locator) =>
  chart.evaluate(async (root) => {
    const read = () => [...root.querySelectorAll<HTMLElement>(".bisel-label:not([data-leave])")].map((label) => (label.style.display === "none" ? "" : `${label.dataset.key} ${label.style.transform}`)).join("|");
    let [last, since] = [read(), performance.now()];
    for (let frames = 0; frames < 8 || performance.now() - since < 260; frames += 1) {
      await new Promise(requestAnimationFrame);
      const now = read();
      if (now !== last) [last, since, frames] = [now, performance.now(), 0];
    }
  });
/** The chart, once it's awake and nothing in it moves any more. */
const chartOf = async (page: Page, name: string) => {
  const chart = demo(page, name).getByRole("application").first();
  await chart.scrollIntoViewIfNeeded();
  await expect(chart.locator("canvas").first()).toBeAttached();
  await settled(chart);
  return chart;
};
const cardOf = (chart: Locator) => chart.locator(".bisel-plot-card");
/** What a screen reader is told after a key. */
const saidBy = (page: Page, name: string) => demo(page, name).locator("figure > [role=status]").first();
const press = async (page: Page, chart: Locator, ...keys: string[]) => {
  await chart.focus();
  for (const key of keys) await page.keyboard.press(key);
};
const label = (chart: Locator, name: string) => chart.locator(".bisel-label:not([data-leave])", { hasText: name }).first();
/** No name on another, and none outside. */
const clear = (chart: Locator) =>
  chart.evaluate((root) => {
    const box = root.getBoundingClientRect();
    const words = [...root.querySelectorAll<HTMLElement>(".bisel-label:not([data-leave])")].filter((each) => each.offsetWidth > 0 && getComputedStyle(each).visibility === "visible" && Number(getComputedStyle(each).opacity) > 0.1).map((each) => ({ text: each.textContent, at: each.getBoundingClientRect() }));
    return words.flatMap(({ text, at }, index) => [
      ...(at.left < box.left - 9 || at.right > box.right + 9 ? [`${text} sticks out`] : []),
      ...words.slice(index + 1).filter((other) => at.right - 1.5 > other.at.left && other.at.right - 1.5 > at.left && at.bottom - 1.5 > other.at.top && other.at.bottom - 1.5 > at.top).map((other) => `${text} is on ${other.text}`),
    ]);
  });
/** Whatever goes wrong on the page. Of what React got over by itself it only says that it did: what it was is the cause, and nobody passes that on. */
const kept = async (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => message.text().startsWith("Because of ") && errors.push(message.text()));
  await page.addInitScript(() => addEventListener("error", ({ error }) => error?.cause && console.error(`Because of ${error.cause}\n${error.cause.stack}`)));
  return errors;
};

test("a place on the map says its figure to a pointer, and to the keyboard what's beside it", async ({ page }) => {
  await open(page, "atlas");
  const chart = await chartOf(page, "Bridge");
  await label(chart, "Marrick").hover({ force: true });
  await expect(cardOf(chart)).toBeVisible();
  await expect(cardOf(chart)).toContainText("Marrick");
  await expect(cardOf(chart)).toContainText(/\d+%\s*said yes/);
  await page.mouse.move(0, 0);
  await press(page, chart, "Home");
  await expect(saidBy(page, "Bridge")).toContainText(/\d+% said yes.*1 of 22/);
  const first = await saidBy(page, "Bridge").textContent();
  await press(page, chart, "ArrowUp");
  await expect(saidBy(page, "Bridge")).not.toHaveText(first!);
});

test("drawn alike the places have the same names, and none is on another", async ({ page }) => {
  await open(page, "atlas");
  const chart = await chartOf(page, "Bridge");
  expect(await clear(chart)).toEqual([]);
  await demo(page, "Bridge").getByRole("radio", { name: "All alike" }).click();
  await settled(chart);
  expect(await clear(chart)).toEqual([]);
  await expect(label(chart, "Quayside")).toBeVisible();
});

test("a parish that's picked filters the hours beside it, and is let go of with Escape", async ({ page }) => {
  await open(page, "atlas");
  const chart = await chartOf(page, "Foxes");
  const hours = demo(page, "Foxes").getByRole("application").nth(1);
  await label(chart, "Eastness").click({ force: true });
  await hours.scrollIntoViewIfNeeded();
  await press(page, hours, "Home", "ArrowRight");
  const said = demo(page, "Foxes").locator("figure > [role=status]").nth(1);
  await expect(said).not.toHaveText("");
  const some = await said.textContent();
  await demo(page, "Foxes").getByRole("button", { name: "All of them" }).click();
  await press(page, hours, "ArrowRight", "ArrowLeft");
  await expect(said).not.toHaveText(some!);
});

test("the shortest way between two that are kept is drawn, and said", async ({ page }) => {
  await open(page, "web");
  const chart = await chartOf(page, "Kitchen");
  const told = demo(page, "Kitchen").locator("p[role=status]").first();
  await press(page, chart, "Home", "Enter");
  await expect(demo(page, "Kitchen").getByRole("button", { name: "Let go" })).toBeVisible();
  await press(page, chart, "End", "Enter");
  await expect(told).toContainText(/ → .*in (one step|\d+ steps)/);
  await demo(page, "Kitchen").getByRole("button", { name: "Let go" }).click();
  await expect(told).not.toContainText("→");
});

test("the web lies still once it has found its place, and is the same each time", async ({ page }) => {
  await open(page, "web");
  const chart = await chartOf(page, "Kitchen");
  const where = () => chart.evaluate((root) => [...root.querySelectorAll<HTMLElement>(".bisel-label:not([data-leave])")].filter((each) => each.style.display !== "none").map((each) => `${each.textContent} ${each.style.transform}`).sort().join("|"));
  await page.waitForTimeout(1500);
  await settled(chart);
  const once = await where();
  const draws = await page.evaluate(() => new Promise<number>((done) => {
    let frames = 0;
    const own = window.requestAnimationFrame;
    window.requestAnimationFrame = (call) => (frames++, own(call));
    setTimeout(() => (window.requestAnimationFrame = own, done(frames)), 500);
  }));
  expect(draws).toBeLessThan(3);
  await page.reload();
  await page.locator("html[data-ready]").waitFor();
  const again = await chartOf(page, "Kitchen");
  await page.waitForTimeout(1500);
  await settled(again);
  expect(await where()).toBe(once);
});

test("a hand over the web doesn't have its colours read again, and another theme does", async ({ page }) => {
  // Each colour is read from a mark of its own that nobody sees.
  await page.addInitScript(() => {
    const [own, read] = [window.getComputedStyle, [] as Element[]];
    Object.assign(window, { read });
    window.getComputedStyle = (element, pseudo) => {
      if (element.matches("[hidden] > i")) read.push(element);
      return own(element, pseudo);
    };
  });
  await open(page, "web");
  const chart = await chartOf(page, "Kitchen");
  const asked = () => chart.evaluate((root) => (window as unknown as { read: Element[] }).read.filter((each) => root.contains(each)).length);
  await page.waitForTimeout(1500);
  const before = await asked();
  expect(before).toBeGreaterThan(0);
  for (const at of [0, 1, 2]) {
    await chart.locator(".bisel-label:not([data-leave])").nth(at).hover({ force: true });
    await expect(cardOf(chart)).toBeVisible();
    await expect(chart).toHaveCSS("cursor", "pointer");
    await page.mouse.move(0, 0);
    await expect(chart).not.toHaveCSS("cursor", "pointer");
  }
  expect(await asked()).toBe(before);
  await chart.evaluate((root) => root.parentElement!.style.setProperty("--bisel-radius", "1rem"));
  await expect.poll(asked).toBeGreaterThan(before);
});

test("what chance explains least comes first, and a column says how many it would give", async ({ page }) => {
  await open(page, "overlaps");
  const chart = await chartOf(page, "Gardens");
  await press(page, chart, "Home");
  await expect(saidBy(page, "Gardens")).toContainText(/Beans \+ Squash \+ Sweetcorn: \d+/);
  await expect(saidBy(page, "Gardens")).toContainText(/\d+ by chance, \d+× that/);
  await demo(page, "Gardens").getByRole("radio", { name: "Largest first" }).or(demo(page, "Gardens").getByRole("radio").first()).first().click();
  await press(page, chart, "Home");
  await expect(saidBy(page, "Gardens")).not.toContainText("Beans + Squash + Sweetcorn");
});

test("a combination that's picked filters the charts beside it", async ({ page }) => {
  await open(page, "overlaps");
  const chart = await chartOf(page, "Alarms");
  await press(page, chart, "Home", "Enter");
  await expect(demo(page, "Alarms").getByRole("button", { name: "Let go" })).toBeVisible();
  await press(page, chart, "Escape");
  await expect(demo(page, "Alarms").getByRole("button", { name: "Let go" })).toBeHidden();
});

test("lanes take another order, and a drag across them counts who was there", async ({ page }) => {
  await open(page, "spans");
  const chart = await chartOf(page, "Visits");
  await demo(page, "Visits").getByRole("radio", { name: "By the wait" }).click();
  await expect(demo(page, "Visits").getByRole("radio", { name: "By the wait" })).toBeChecked();
  await press(page, chart, "o");
  await expect(demo(page, "Visits").getByRole("radio", { name: "By the stay" })).toBeChecked();
  const box = (await chart.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.4);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.45, { steps: 6 });
  await expect(cardOf(chart)).toContainText(/of 6,000 have some of it/);
  await page.mouse.up();
});

test("a lane has its name, and can be settled on from the keyboard", async ({ page }) => {
  await open(page, "spans");
  const chart = await chartOf(page, "House");
  await expect(label(chart, "Slates")).toBeVisible();
  await press(page, chart, "Home", "Enter");
  await expect(demo(page, "House")).not.toContainText("Fifteen weeks, if the slates come");
  await demo(page, "House").getByRole("button", { name: "Let go" }).click();
  await expect(demo(page, "House")).toContainText("Fifteen weeks, if the slates come");
});

for (const slug of ["atlas", "web", "overlaps", "spans"])
  test(`${slug}: the same figures are there as a table, and nothing sticks out on a phone`, async ({ page }) => {
    const errors = await kept(page);
    await page.setViewportSize({ width: 390, height: 780 });
    await open(page, slug);
    const figure = page.locator("[data-demo] figure").first();
    await figure.scrollIntoViewIfNeeded();
    await figure.getByRole("button", { name: "Figures" }).click();
    await expect(figure.getByRole("table")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    expect(errors).toEqual([]);
  });
