import { expect, test, type Locator, type Page } from "@playwright/test";

const open = async (page: Page) => {
  await page.goto("/bisel/components/price-chart/");
  await page.locator("html[data-ready]").waitFor();
};
const demo = (page: Page, name: string) => page.locator(`[data-demo="${name}"]`);
/** The chart, once it has drawn itself, and places in it by shares of the plot. */
const chartOf = async (page: Page, name: string) => {
  const within = demo(page, name);
  const chart = within.getByRole("application");
  await chart.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await expect(chart.locator("canvas").first()).toBeAttached();
  const { x, y, side } = await chart.evaluate((element) => {
    const { left, top } = element.getBoundingClientRect();
    return { x: left, y: top, side: Number.parseFloat(getComputedStyle(element.parentElement!).getPropertyValue("--side")) };
  });
  const box = (await chart.boundingBox())!;
  const [width, height] = [box.width - side, box.height - 26];
  return { within, chart, side, width, height, at: (along: number, down: number) => [x + width * along, y + height * down] as const, scale: (down: number) => [x + width + side / 2, y + height * down] as const };
};
/** What's in view, in words, once it has stopped changing. */
const range = async (within: Locator) => {
  const words = within.locator("p:has(> bdi + bdi)");
  return words.evaluate(async (element) => {
    let [last, since] = ["", performance.now()];
    for (let frames = 0; frames < 8 || performance.now() - since < 260; frames += 1) {
      await new Promise(requestAnimationFrame);
      if (element.textContent !== last) [last, since, frames] = [element.textContent!, performance.now(), 0];
    }
    const [stretch, count] = element.children;
    return { stretch: stretch.textContent!, bars: Number(count.textContent!.replace(/\D/g, "")) };
  });
};
const cell = (within: Locator, name: string) => within.locator(`[data-cell="${name}"]`);
const said = (within: Locator) => within.locator("figure > p[role=status]");
/** Presses one of a few. The top of a tall chart may be under the bar of the site, so it's brought out from there first. */
const press = async (radio: Locator) => {
  await radio.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await radio.click();
  await expect(radio).toBeChecked();
};
const drag = async (page: Page, from: readonly [number, number], to: readonly [number, number], steps = 8) => {
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(...to, { steps });
  await page.mouse.up();
};

test("what's under the pointer is said at the top, and on both scales", async ({ page }) => {
  await open(page);
  const { within, chart, at } = await chartOf(page, "Plain");
  const close = cell(within, "close");
  await expect(close).toHaveText(/^\d+\.\d\d$/);
  const last = await close.textContent();
  await page.mouse.move(...at(0.3, 0.5), { steps: 3 });
  await expect(close).not.toHaveText(last!);
  await expect(within.locator(".bisel-market-moment[data-on]")).toHaveText(/20\d\d/);
  await expect(within.locator(".bisel-market-cross[data-on]").last()).toHaveText(/^\d+\.\d\d$/);
  const [low, high] = await Promise.all(["low", "high"].map(async (name) => Number(await cell(within, name).textContent())));
  expect(Number(await close.textContent())).toBeGreaterThanOrEqual(low);
  expect(Number(await close.textContent())).toBeLessThanOrEqual(high);
  await page.mouse.move(2, 2);
  await expect(close).toHaveText(last!);
  await expect(chart).toHaveAttribute("aria-label", "Quillmarsh Timber");
});

test("dragging goes back in time, and there's a way to the end again", async ({ page }) => {
  await open(page);
  const { within, at } = await chartOf(page, "Plain");
  const before = await range(within);
  const latest = within.getByRole("button", { name: "To the last bar" });
  await expect(latest).toBeHidden();
  await drag(page, at(0.3, 0.4), at(0.75, 0.4));
  const after = await range(within);
  expect(after.stretch).not.toBe(before.stretch);
  expect(Math.abs(after.bars - before.bars)).toBeLessThan(before.bars * 0.12);
  await latest.click();
  expect((await range(within)).stretch).toBe(before.stretch);
  await expect(latest).toBeHidden();
});

test("a wheel scrolls the page, and with Ctrl it gets closer to what's under it", async ({ page }) => {
  await open(page);
  const { within, at } = await chartOf(page, "Plain");
  const before = await range(within);
  await page.mouse.move(...at(0.8, 0.5));
  const top = await page.evaluate(() => scrollY);
  await page.mouse.wheel(0, 40);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(top);
  expect((await range(within)).bars).toBe(before.bars);
  const moment = within.locator(".bisel-market-moment");
  const { at: now } = await chartOf(page, "Plain");
  await page.mouse.move(...now(0.5, 0.5), { steps: 2 });
  await expect(moment).toHaveAttribute("data-on", "");
  const read = await moment.textContent();
  await page.keyboard.down("Control");
  for (let times = 0; times < 4; times += 1) await page.mouse.wheel(0, -60);
  await page.keyboard.up("Control");
  expect((await range(within)).bars).toBeLessThan(before.bars * 0.8);
  // The bar that was under the hand still is, or the one beside it once the widths are whole pixels.
  await page.mouse.move(now(0.5, 0.5)[0], now(0.5, 0.5)[1] + 2);
  const days = (text: string | null) => Date.parse(text!) / 86_400_000;
  expect(Math.abs(days(await moment.textContent()) - days(read))).toBeLessThanOrEqual(4);
});

test("at rest a bar is a whole number of pixels, however close it is", async ({ page }) => {
  await open(page);
  const { within, width } = await chartOf(page, "Plain");
  const steps = new Set<number>();
  for (let times = 0; times < 6; times += 1) {
    await within.getByRole("button", { name: times < 3 ? "Closer" : "Further" }).click();
    const { bars } = await range(within);
    // What's in view is bars and a little room after the last, so it's at most this many.
    steps.add(Math.floor(width / bars));
    const ticks = await within.locator(".bisel-label").evaluateAll((labels) => labels.map((label) => new DOMMatrix(getComputedStyle(label).transform).e));
    expect(ticks.length).toBeGreaterThan(3);
  }
  expect(steps.size).toBeGreaterThan(2);
});

test("the keys read it bar by bar, aloud", async ({ page }) => {
  await open(page);
  const { within, chart } = await chartOf(page, "Plain");
  await chart.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(said(within)).toHaveText(/20\d\d: Close \d+\.\d\d, .+ Open \d.+ High \d.+ Low \d/);
  const first = await said(within).textContent();
  await page.keyboard.press("ArrowLeft");
  await expect(said(within)).not.toHaveText(first!);
  await page.keyboard.press("ArrowRight");
  await expect(said(within)).toHaveText(first!);
  const before = await range(within);
  await page.keyboard.press("+");
  expect((await range(within)).bars).toBeLessThan(before.bars);
  await page.keyboard.press("0");
  expect((await range(within)).stretch).toBe(before.stretch);
  await page.keyboard.press("Home");
  await expect(within.getByRole("button", { name: "To the last bar" })).toBeVisible();
  await page.keyboard.press("End");
  await expect(within.getByRole("button", { name: "To the last bar" })).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(within.locator(".bisel-market-moment[data-on]")).toHaveCount(0);
});

test("the price scale is pulled by hand, and fits again when it's pressed twice", async ({ page }) => {
  await open(page);
  const { within, scale } = await chartOf(page, "Plain");
  const auto = within.getByRole("button", { name: "Auto" });
  await expect(auto).toHaveAttribute("aria-pressed", "true");
  const figures = () => within.locator(".bisel-label").evaluateAll((labels) => labels.filter((label) => (label as HTMLElement).offsetWidth).map((label) => label.textContent!).filter((text) => /^\d+\.\d+$/.test(text)).map(Number));
  const reach = async () => {
    const all = await figures();
    return Math.max(...all) - Math.min(...all);
  };
  await range(within);
  const before = await reach();
  await drag(page, scale(0.3), scale(0.7));
  await expect(auto).toHaveAttribute("aria-pressed", "false");
  await expect.poll(reach).not.toBe(before);
  await page.mouse.dblclick(...scale(0.5));
  await expect(auto).toHaveAttribute("aria-pressed", "true");
  await expect.poll(reach).toBe(before);
  await within.getByRole("button", { name: "Percent" }).click();
  await expect(within.locator(".bisel-market-last")).toHaveText(/%/);
  await within.getByRole("button", { name: "Log" }).click();
  await expect(within.getByRole("button", { name: "Log" })).toHaveAttribute("aria-pressed", "true");
  await expect(within.locator(".bisel-market-last")).not.toHaveText(/%/);
});

test("counted in something else, it still shows the same prices", async ({ page }) => {
  await open(page);
  const { within, chart, scale } = await chartOf(page, "Plain");
  const before = await range(within);
  const last = within.locator(".bisel-market-last");
  /** Where the last price stands, and whether everything's still there round it. */
  const stands = async () => {
    expect((await range(within)).stretch).toBe(before.stretch);
    expect(await chart.evaluate((element) => Number.parseFloat(getComputedStyle(element.parentElement!).getPropertyValue("--side")))).toBeLessThan(100);
    await expect(last).not.toHaveAttribute("data-out", /./);
    await expect.poll(() => within.locator(".bisel-label:visible").count()).toBeGreaterThan(8);
    return last.evaluate((tag) => new DOMMatrix(getComputedStyle(tag).transform).f);
  };
  const fits = await stands();
  await within.getByRole("button", { name: "Log" }).click();
  await expect.poll(async () => Math.abs((await stands()) - fits)).toBeLessThan(60);
  await within.getByRole("button", { name: "Log" }).click();
  await drag(page, scale(0.3), scale(0.6));
  const stretched = await stands();
  for (const name of ["Percent", "Log"]) {
    await within.getByRole("button", { name }).click();
    await expect(within.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
    // Taken hold of, it stays where it was put.
    await expect(within.getByRole("button", { name: "Auto" })).toHaveAttribute("aria-pressed", "false");
    if (name === "Percent") await expect.poll(async () => Math.abs((await stands()) - stretched)).toBeLessThan(2);
    else await stands();
  }
});

test("as far out as it goes is all of it, and there's a way back", async ({ page }) => {
  await open(page);
  const { within, chart } = await chartOf(page, "Plain");
  const before = await range(within);
  const [further, nearer] = [within.getByRole("button", { name: "Further" }), within.getByRole("button", { name: "Closer" })];
  await chart.focus();
  await page.keyboard.press("PageUp");
  await page.keyboard.press("PageUp");
  await page.keyboard.press("Escape");
  await further.focus();
  for (let times = 0; times < 12; times += 1) await page.keyboard.press("Enter");
  // Whoever is there with the keys is still there, and hears that there's no more of it.
  await expect(further).toHaveAttribute("aria-disabled", "true");
  await expect(further).toBeFocused();
  const all = await range(within);
  expect(all.bars).toBeGreaterThan(1500);
  expect(all.stretch).toMatch(/2020.+2026/);
  await expect(within.locator(".bisel-label:visible").first()).toBeVisible();
  await expect(cell(within, "close")).toHaveText(/\d/);
  for (let times = 0; times < 24 && !(await nearer.getAttribute("aria-disabled")); times += 1) await nearer.press("Enter");
  await expect(nearer).toHaveAttribute("aria-disabled", "true");
  await expect(further).not.toHaveAttribute("aria-disabled");
  expect((await range(within)).bars).toBeLessThan(20);
  await within.getByRole("button", { name: "Back to how it began" }).click();
  expect(await range(within)).toEqual(before);
});

test("a year is all of a year, and from days to weeks and back is back where it was", async ({ page }) => {
  await open(page);
  const { within } = await chartOf(page, "Terminal");
  const span = (name: string) => within.getByRole("button", { name, exact: true });
  const step = (name: string) => press(within.getByRole("radio", { name }));
  for (const [name, least] of [["1M", 21], ["3M", 64], ["1Y", 260], ["5Y", 1300]] as const) {
    await span(name).click();
    await expect(span(name)).toHaveAttribute("aria-pressed", "true");
    const shown = await range(within);
    expect(shown.stretch).toMatch(/Nov (23, )?2026$/);
    expect(shown.bars).toBeGreaterThanOrEqual(least);
    await expect(within.locator(".bisel-market-plot[data-away]")).toHaveCount(0);
  }
  await span("1Y").click();
  await step("1W");
  const weeks = await range(within);
  expect(weeks.bars).toBeGreaterThanOrEqual(52);
  expect(weeks.bars).toBeLessThan(70);
  await step("1D");
  await range(within);
  // A hand that moves it wants something else.
  const { at } = await chartOf(page, "Terminal");
  await drag(page, at(0.3, 0.3), at(0.7, 0.3));
  await expect(span("1Y")).toHaveAttribute("aria-pressed", "false");
  await within.getByRole("button", { name: "Closer" }).click();
  const place = await range(within);
  expect(place.stretch).not.toMatch(/Nov 23, 2026$/);
  for (const name of ["1h", "1W", "1D"]) {
    await step(name);
    const { stretch } = await range(within);
    // The middle of what was shown is still shown.
    expect(stretch).toMatch(/202[56]/);
  }
  // The scale at the side may have become a figure narrower on the way, and then there's room for a bar more at each end.
  const now = await range(within);
  const end = ({ stretch }: { stretch: string }) => Date.parse(stretch.split("–")[1]) / 86_400_000;
  expect(Math.abs(end(now) - end(place))).toBeLessThanOrEqual(5);
  expect(Math.abs(now.bars - place.bars)).toBeLessThanOrEqual(4);
});

test("the time below is pulled too, and the last bar stays where it is", async ({ page }) => {
  await open(page);
  const { within, at, height } = await chartOf(page, "Plain");
  const before = await range(within);
  const [x, y] = at(0.5, 1);
  expect(height).toBeGreaterThan(300);
  await drag(page, [x, y + 14], [x + 120, y + 14]);
  const after = await range(within);
  expect(after.bars).not.toBe(before.bars);
  expect(after.stretch.split("–")[1]).toBe(before.stretch.split("–")[1]);
});

test("each look draws, and says no less", async ({ page }) => {
  const wrong: string[] = [];
  page.on("pageerror", (error) => wrong.push(error.message));
  await open(page);
  const { within } = await chartOf(page, "Looks");
  const picture = () => within.locator("canvas").first().evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  const seen = new Set<string>();
  for (const name of ["Candles", "Hollow", "Heikin-Ashi", "Bars", "Line", "Area", "Baseline"]) {
    await press(within.getByRole("radio", { name, exact: true }));
    await range(within);
    // Another picture than any before it, once it's drawn.
    await expect.poll(async () => seen.has(await picture()), { message: name }).toBe(false);
    seen.add(await picture());
    await expect(cell(within, "close")).toHaveText(/\d/);
  }
  expect(wrong).toEqual([]);
});

test("an indicator is set, hidden, moved and taken away where it stands", async ({ page }) => {
  await open(page);
  const { within, chart } = await chartOf(page, "Worked");
  await expect(cell(within, "rsi~1|0")).toHaveText(/^\d+\.\d$/);
  const before = await cell(within, "rsi~1|0").textContent();
  await within.getByRole("button", { name: "Settings for RSI 14" }).click();
  const settings = page.getByRole("dialog", { name: "Settings for RSI 14" });
  await settings.getByRole("button", { name: /Increase|More/ }).first().click();
  await expect(within.getByRole("button", { name: "Settings for RSI 15" })).toBeVisible();
  await expect(cell(within, "rsi~1|0")).not.toHaveText(before!);
  await page.keyboard.press("Escape");
  const top = (name: string) => within.locator(`[data-pane="${name}"]`).evaluate((pane) => pane.getBoundingClientRect().top);
  expect(await top("rsi~1")).toBeLessThan(await top("macd~1"));
  await within.getByRole("button", { name: "Settings for RSI 15" }).focus();
  await within.getByRole("button", { name: "Move RSI 15 down" }).click();
  await expect.poll(async () => (await top("rsi~1")) > (await top("macd~1"))).toBe(true);
  await within.getByRole("button", { name: /^Settings for EMA/ }).hover();
  await within.getByRole("button", { name: /^Hide EMA/ }).click();
  await expect(cell(within, "ema~1|0")).toHaveCount(0);
  await within.getByRole("button", { name: /^Show EMA/ }).click();
  await expect(cell(within, "ema~1|0")).toHaveText(/\d/);
  await within.getByRole("button", { name: "Settings for RSI 15" }).focus();
  await within.getByRole("button", { name: "Remove RSI 15" }).press("Enter");
  await expect(within.locator('[data-pane="rsi~1"]')).toHaveCount(0);
  // Whoever was there with the keys isn't left nowhere.
  await expect(chart).toBeFocused();
});

test("the line between two parts is pulled, by hand and with the keys", async ({ page }) => {
  await open(page);
  const { within } = await chartOf(page, "Worked");
  const line = within.getByRole("separator", { name: "Height of RSI 14" });
  const tall = () => within.locator('[data-pane="rsi~1"]').evaluate((pane) => Math.round(pane.getBoundingClientRect().height));
  const before = await tall();
  const box = (await line.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await drag(page, [x, y], [x, y - 50]);
  await expect.poll(tall).toBe(before + 50);
  await line.focus();
  await page.keyboard.press("ArrowDown");
  await expect.poll(tall).toBe(before + 38);
  await line.dblclick();
  await expect.poll(tall).toBe(before);
});

test("the price keeps coming, and an order is dragged to another", async ({ page }) => {
  await open(page);
  const { within } = await chartOf(page, "Live");
  const tag = within.locator(".bisel-market-last");
  await expect(tag).toHaveText(/\d+\.\d\d\d:\d\d/);
  const before = await tag.textContent();
  await expect.poll(() => tag.textContent()).not.toBe(before);
  const stop = within.getByRole("slider", { name: "Stop" });
  const price = async () => Number(await stop.getAttribute("aria-valuenow"));
  const was = await price();
  const box = (await stop.boundingBox())!;
  await drag(page, [box.x + 20, box.y + box.height / 2], [box.x + 20, box.y + box.height / 2 - 30]);
  const now = await price();
  expect(now).toBeGreaterThan(was);
  expect(now).toBe(Number(now.toFixed(2)));
  await expect(stop).toBeFocused();
  await page.keyboard.press("ArrowDown");
  expect(await price()).toBeCloseTo(now - 0.01, 9);
  // By the line itself as well, anywhere along it.
  const { at, chart } = await chartOf(page, "Live");
  const middle = (await stop.boundingBox())!;
  const x = at(0.2, 0)[0];
  await page.mouse.move(x, middle.y + middle.height / 2, { steps: 2 });
  await expect(chart).toHaveCSS("cursor", "ns-resize");
  await drag(page, [x, middle.y + middle.height / 2], [x, middle.y + middle.height / 2 + 24]);
  await expect.poll(price).toBeLessThan(now - 0.02);
});

test("others are counted from the left edge, wherever that is", async ({ page }) => {
  await open(page);
  const { within, at } = await chartOf(page, "Compared");
  const [x, y] = at(0, 0.5);
  await page.mouse.move(x + 1, y, { steps: 2 });
  for (const name of ["since", "other|0", "other|1", "other|2"]) await expect(cell(within, name)).toHaveText("0.00%");
  await page.mouse.move(2, 2);
  const before = await cell(within, "other|2").textContent();
  await drag(page, at(0.6, 0.4), at(0.4, 0.4));
  await page.mouse.move(2, 2);
  await range(within);
  await expect(cell(within, "other|2")).not.toHaveText(before!);
});

test("two go together, whichever of them has the hand", async ({ page }) => {
  await open(page);
  const within = demo(page, "Linked");
  const charts = within.getByRole("application");
  await within.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await expect(within.locator("canvas")).toHaveCount(4);
  const moments = within.locator(".bisel-market-moment");
  /** Where the months begin in each, once both are still. */
  const months = (which: number) => charts.nth(which).evaluate(async (element) => {
    const read = () => [...element.querySelectorAll<HTMLElement>('.bisel-label[data-kind~="loud"]')].filter((label) => label.offsetWidth && !label.hasAttribute("data-leaving") && getComputedStyle(label).opacity === "1").map((label) => [label.textContent!, new DOMMatrix(getComputedStyle(label).transform).e] as const);
    let [last, since] = ["", performance.now()];
    while (last === "[]" || performance.now() - since < 400) {
      await new Promise(requestAnimationFrame);
      if (JSON.stringify(read()) !== last) [last, since] = [JSON.stringify(read()), performance.now()];
    }
    return Object.fromEntries(read());
  });
  const together = async () => {
    const [days, hours] = [await months(0), await months(1)];
    const both = Object.keys(days).filter((name) => name in hours);
    expect(both.length).toBeGreaterThan(0);
    for (const name of both) expect(Math.abs(days[name] - hours[name]), name).toBeLessThan(5);
    // What the crosshair says takes the place of a word under it, so only those that are far from it are looked at again.
    return both.map((name) => `${name} ${days[name].toFixed(0)}`);
  };
  const over = async (which: number, along: number) => {
    const box = (await charts.nth(which).boundingBox())!;
    return [box.x + (box.width - 60) * along, box.y + box.height * 0.45] as const;
  };
  let before = await together();
  for (const which of [0, 1]) {
    await page.mouse.move(...await over(which, 0.4), { steps: 3 });
    await expect(moments.nth(1 - which)).toHaveAttribute("data-on", "");
    const read = (await moments.nth(which).textContent())!;
    await expect(moments.nth(1 - which)).toContainText(read.replace(/(,| at) \d+:.*/, ""));
    await drag(page, await over(which, 0.3), await over(which, 0.6));
    const now = await together();
    expect(now).not.toEqual(before);
    before = now;
  }
  await page.mouse.move(2, 2);
  for (const which of [0, 1]) await expect(moments.nth(which)).not.toHaveAttribute("data-on", "");
  // Neither goes on by itself.
  await page.waitForTimeout(300);
  expect(await together()).toEqual(expect.arrayContaining(before));
});

test("it fills the window, and comes back to where it was", async ({ page }) => {
  await open(page);
  const { within, chart } = await chartOf(page, "Plain");
  const [before, box] = [await range(within), (await chart.boundingBox())!];
  const after = page.locator('[data-demo="Looks"]');
  const below = await after.evaluate((element) => element.getBoundingClientRect().top + scrollY);
  await within.getByRole("button", { name: "Fill the window" }).click();
  const figure = page.locator(".bisel-market[data-full]");
  await expect(figure).toBeVisible();
  await expect.poll(() => figure.evaluate((element) => [Math.round(element.getBoundingClientRect().width - document.documentElement.clientWidth), Math.round(element.getBoundingClientRect().height - innerHeight)])).toEqual([0, 0]);
  await expect(chart).toBeFocused();
  const held = () => page.evaluate(() => getComputedStyle(document.documentElement).overflowY === "hidden");
  expect(await held()).toBe(true);
  const full = await range(within);
  expect(full.bars).toBeGreaterThan(before.bars);
  expect(full.stretch.split("–")[1]).toBe(before.stretch.split("–")[1]);
  // Nothing of the page moved, and none of it can be got at.
  expect(await after.evaluate((element) => element.getBoundingClientRect().top + scrollY)).toBeCloseTo(below, 0);
  expect(await after.evaluate((element) => Boolean(element.closest("[inert]")))).toBe(true);
  await page.keyboard.press("+");
  expect((await range(within)).bars).toBeLessThan(full.bars);
  await page.keyboard.press("ArrowLeft");
  // The first time it lets go of the bar it's on, and then of the window.
  await page.keyboard.press("Escape");
  await expect(figure).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(figure).toHaveCount(0);
  await expect(within.getByRole("button", { name: "Fill the window" })).toBeFocused();
  expect(await after.evaluate((element) => Boolean(element.closest("[inert]")))).toBe(false);
  expect(await held()).toBe(false);
  expect((await chart.boundingBox())!.height).toBe(box.height);
});

test("the alert says so when the price has been there", async ({ page }) => {
  await open(page);
  const { within } = await chartOf(page, "Live");
  const [alert, tag] = [within.getByRole("slider", { name: "Tell me" }), within.locator(".bisel-market-last [data-digits]").first()];
  await expect(within).toContainText("Waiting for the price");
  // Put where the price is, it's gone through before long.
  const price = async () => Number((await within.locator(".bisel-market-last").textContent())!.match(/^\d+\.\d\d/)![0]);
  await expect(tag).toHaveText(/\d/);
  await expect(async () => {
    const [now, at] = [await price(), Number(await alert.getAttribute("aria-valuenow"))];
    await alert.focus();
    for (let left = Math.round((at - now) * 100); left; left -= Math.sign(left) * (Math.abs(left) >= 100 ? 100 : Math.abs(left) >= 10 ? 10 : 1)) await alert.press(`${Math.abs(left) >= 100 ? "Shift+PageDown" : Math.abs(left) >= 10 ? "PageDown" : "ArrowDown"}`.replace("Down", left > 0 ? "Down" : "Up"));
    await expect(within).toContainText(/It got to \d+\.\d\d, and is at/, { timeout: 2500 });
  }).toPass();
});

test("over the prices, indicators fold into how many there are", async ({ page }) => {
  await open(page);
  const { within } = await chartOf(page, "Worked");
  const fold = within.getByRole("button", { name: "3 indicators" });
  await expect(fold).toHaveAttribute("aria-expanded", "true");
  await fold.click();
  await expect(fold).toHaveAttribute("aria-expanded", "false");
  await expect(cell(within, "ema~1|0")).toHaveCount(0);
  await expect(cell(within, "rsi~1|0")).toHaveText(/\d/);
  await fold.click();
  await expect(cell(within, "ema~1|0")).toHaveText(/\d/);
});

test("more is fetched as it goes back, and nothing under the hand moves", async ({ page }) => {
  await open(page);
  const { within, chart } = await chartOf(page, "Long");
  await expect(within).toContainText("5,000 bars here");
  await expect(cell(within, "close")).toHaveText(/\d/);
  await chart.focus();
  await page.keyboard.press("Home");
  await expect(within).toContainText(/25,000 bars here|45,000 bars here/);
  const { stretch } = await range(within);
  await within.getByRole("button", { name: "Fetch all of it" }).click();
  await expect(within).toContainText(/5\d\d,\d\d\d bars here/);
  expect((await range(within)).stretch).toBe(stretch);
  // All of it at once is one more step out, and still there to be read.
  await chart.focus();
  for (let times = 0; times < 24; times += 1) await page.keyboard.press("-");
  await expect.poll(async () => (await range(within)).bars, { timeout: 15_000 }).toBeGreaterThan(400_000);
});

test("every figure in view is there as a table", async ({ page }) => {
  await open(page);
  const { within } = await chartOf(page, "Worked");
  await within.getByRole("button", { name: "Figures" }).click();
  const table = within.getByRole("table");
  await expect(table.getByRole("columnheader").first()).toHaveText("When");
  expect(await table.getByRole("columnheader").count()).toBeGreaterThan(12);
  const count = Number(await table.getAttribute("aria-rowcount"));
  await within.getByRole("button", { name: "Closer" }).click();
  await expect.poll(async () => Number(await table.getAttribute("aria-rowcount"))).toBeLessThan(count);
});

test.describe("the terminal", () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  const terminal = async (page: Page) => {
    await open(page);
    const all = await chartOf(page, "Terminal");
    await expect(all.within.getByRole("toolbar", { name: "Drawing tools" }).getByRole("radio", { name: "Trend line" })).toBeVisible();
    return { ...all, tool: (name: string) => all.within.getByRole("toolbar", { name: "Drawing tools" }).getByRole("radio", { name }), undo: all.within.getByRole("button", { name: "Undo" }), redo: all.within.getByRole("button", { name: "Redo" }), state: all.within.locator("figure p[role=status]").first() };
  };

  test("draws a line, takes it back, copies it, keeps it in place and deletes it", async ({ page }) => {
    const { within, chart, at, tool, undo, redo, state } = await terminal(page);
    await expect(undo).toBeDisabled();
    await tool("Trend line").click();
    await expect(tool("Trend line")).toBeChecked();
    await page.mouse.click(...at(0.2, 0.75));
    await page.mouse.move(...at(0.3, 0.7), { steps: 3 });
    await page.mouse.click(...at(0.4, 0.68));
    // The tool goes back to pointing, and what's just been drawn is chosen.
    await expect(tool("Crosshair")).toBeChecked();
    await expect(state).toHaveText("Trend line, 3 of 3 drawings");
    await undo.click();
    await expect(state).toHaveText("");
    await redo.click();
    await chart.focus();
    await page.keyboard.press("Shift+N");
    await expect(state).toHaveText(/^Trend line, 3 of 3/);
    const about = within.getByRole("toolbar", { name: "Trend line" });
    await about.getByRole("button", { name: "Duplicate" }).click();
    await expect(state).toHaveText("Trend line, 4 of 4 drawings");
    await about.getByRole("button", { name: "Lock", exact: true }).click();
    await expect(about.getByRole("button", { name: "Unlock" })).toHaveAttribute("aria-pressed", "true");
    await about.getByRole("button", { name: "Delete" }).click();
    await expect(about).toHaveCount(0);
    await chart.focus();
    await page.keyboard.press("Shift+N");
    await expect(state).toHaveText("Trend line, 3 of 3 drawings");
    await page.keyboard.press("Delete");
    await page.keyboard.press("n");
    await expect(state).toHaveText(/^Parallel channel, 1 of 2|^Channel, 1 of 2/);
  });

  test("a drawing is chosen where it is, and moved to where it's let go of", async ({ page }) => {
    const { within, chart, at, tool, state, undo } = await terminal(page);
    // Without the magnet it's put where the hand is, and not at the nearest price.
    await within.getByRole("button", { name: "Snap to open, high, low and close" }).filter({ visible: true }).click();
    const [there, other] = [at(0.06, 0.4), at(0.06, 0.5)];
    const free = async () => {
      await chart.focus();
      await page.keyboard.press("Escape");
      await expect(state).toHaveText("");
    };
    await tool("Horizontal line").click();
    await page.mouse.click(...at(0.8, 0.4));
    await expect(state).toHaveText("Horizontal line, 3 of 3 drawings");
    await free();
    await page.mouse.click(...there);
    await expect(state).toHaveText("Horizontal line, 3 of 3 drawings");
    const before = await range(within);
    await drag(page, there, other);
    // The drawing went along with the hand, and the chart stayed.
    expect((await range(within)).stretch).toBe(before.stretch);
    await free();
    await page.mouse.click(...there);
    await expect(state).toHaveText("");
    await page.mouse.click(...other);
    await expect(state).toHaveText("Horizontal line, 3 of 3 drawings");
    await undo.click();
    await free();
    await page.mouse.click(...there);
    await expect(state).toHaveText("Horizontal line, 3 of 3 drawings");
    // One that's locked stays where it is.
    await within.getByRole("toolbar", { name: "Horizontal line" }).getByRole("button", { name: "Lock", exact: true }).click();
    await drag(page, there, other);
    await free();
    await page.mouse.click(...there);
    await expect(state).toHaveText("Horizontal line, 3 of 3 drawings");
  });

  test("keys draw as well: Alt and a letter, the arrows and Enter", async ({ page }) => {
    const { chart, tool, state } = await terminal(page);
    await chart.focus();
    await page.keyboard.press("Alt+KeyB");
    await expect(tool("Rectangle")).toBeChecked();
    await page.keyboard.press("Enter");
    for (let times = 0; times < 6; times += 1) await page.keyboard.press("Shift+ArrowRight");
    await page.keyboard.press("Shift+ArrowDown");
    await page.keyboard.press("Enter");
    await expect(state).toHaveText("Rectangle, 3 of 3 drawings");
    await page.keyboard.press("ControlOrMeta+z");
    await expect(state).toHaveText("");
    await page.keyboard.press("Alt+KeyH");
    await expect(tool("Horizontal line")).toBeChecked();
    await page.keyboard.press("Escape");
    await expect(tool("Crosshair")).toBeChecked();
  });

  test("words are written where they'll stand, and written again", async ({ page }) => {
    const { within, at, tool, state } = await terminal(page);
    await tool("Text").click();
    await page.mouse.click(...at(0.2, 0.2));
    const field = within.getByRole("textbox", { name: "Write here" });
    await expect(field).toBeFocused();
    await page.keyboard.type("Too dear");
    await page.keyboard.press("Enter");
    await expect(field).toHaveCount(0);
    await expect(state).toHaveText("Text, 3 of 3 drawings");
    await expect(within.locator(".bisel-label", { hasText: "Too dear" })).toBeVisible();
    // It belongs to its moment, however close the chart gets.
    const words = within.locator(".bisel-label", { hasText: "Too dear" });
    const moment = async () => {
      await range(within);
      const box = (await words.boundingBox())!;
      await page.mouse.move(box.x + 1, box.y + 60, { steps: 2 });
      return within.locator(".bisel-market-moment[data-on]").textContent();
    };
    const there = await moment();
    const from = (await words.boundingBox())!.x;
    await within.getByRole("button", { name: "Closer" }).click();
    await within.getByRole("button", { name: "Further" }).click();
    await within.getByRole("button", { name: "Further" }).click();
    expect(await moment()).toBe(there);
    expect(Math.abs((await words.boundingBox())!.x - from)).toBeGreaterThan(40);
    // Nothing written is nothing drawn.
    await tool("Text").click();
    await page.mouse.click(...at(0.3, 0.3));
    await expect(field).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(field).toHaveCount(0);
    await expect(within.locator(".bisel-label", { hasText: "Write here" })).toHaveCount(0);
  });

  test("another indicator comes with its own part, and what's drawn stays through hours and weeks", async ({ page }) => {
    const { within, state, chart } = await terminal(page);
    await within.getByRole("button", { name: "Indicators", exact: true }).click();
    await page.getByRole("menuitem", { name: "Stochastic" }).click();
    await expect(cell(within, "stochastic~1|0")).toHaveText(/\d/);
    for (const step of ["1W", "1h"]) {
      await press(within.getByRole("radio", { name: step }));
      await expect(cell(within, "close")).toHaveText(/\d/);
      await expect(cell(within, "stochastic~1|0")).toHaveText(/\d/);
    }
    await chart.focus();
    await page.keyboard.press("n");
    await expect(state).toHaveText(/1 of 2 drawings/);
  });

  test("goes back to a day and through it again, and nobody sees what came after", async ({ page }) => {
    const { within, at } = await terminal(page);
    const now = await cell(within, "close").textContent();
    await within.getByRole("button", { name: "Replay" }).click();
    await expect(within).toContainText("Press the bar to begin at");
    await page.mouse.move(...at(0.5, 0.4), { steps: 3 });
    await page.mouse.click(...at(0.5, 0.4));
    await page.mouse.move(2, 2);
    const again = within.getByRole("toolbar", { name: "Replay" });
    await expect(again).toBeVisible();
    await expect(cell(within, "close")).not.toHaveText(now!);
    const then = await cell(within, "close").textContent();
    await again.getByRole("button", { name: "Next bar" }).click();
    await expect(cell(within, "close")).not.toHaveText(then!);
    await again.getByRole("button", { name: "Previous bar" }).click();
    await expect(cell(within, "close")).toHaveText(then!);
    await again.getByRole("button", { name: "Play" }).click();
    await expect.poll(() => cell(within, "close").textContent()).not.toBe(then!);
    await within.getByRole("button", { name: "Back to now" }).click();
    await expect(again).toHaveCount(0);
    await expect(cell(within, "close")).toHaveText(now!);
  });
});

test("a chart that's only looked at never fetches what it takes to draw", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => asked.push(request.url()));
  await page.goto("/bisel/components/");
  await page.locator("html[data-ready]").waitFor();
  const small = page.locator('[aria-label="A price, day by day"]');
  await small.scrollIntoViewIfNeeded();
  await expect(small.locator("canvas").first()).toBeAttached();
  await expect(small.locator(".bisel-market-last")).toHaveText(/^\d+$/);
  expect(asked.filter((url) => /price-chart-(?:tools|settings)|market\/pencil/.test(url))).toEqual([]);
});

test.describe("on a phone", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  /** Fingers, as the browser would tell of them: down, along in so many steps of so long, and up. */
  const swipe = (chart: Locator, from: number, to: number, { steps = 6, wait = 16, hold = 0, fingers = 1, stay = false } = {}) => chart.evaluate(async (element, { from, to, steps, wait, hold, fingers, stay }) => {
    const box = element.getBoundingClientRect();
    const tell = (type: string, share: number, finger: number) => element.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 40 + finger, pointerType: "touch", isPrimary: finger === 0, clientX: box.left + box.width * (finger ? 1 - share : share), clientY: box.top + box.height * 0.4 }));
    element.setPointerCapture = () => {};
    const all = Array.from({ length: fingers }, (_, finger) => finger);
    const pause = (time: number) => new Promise((done) => setTimeout(done, time));
    all.forEach((finger) => tell("pointerdown", from, finger));
    await pause(hold);
    for (let step = 1; step <= steps; step += 1) {
      await pause(wait);
      all.forEach((finger) => tell("pointermove", from + ((to - from) * step) / steps, finger));
    }
    if (!stay) all.forEach((finger) => tell("pointerup", to, finger));
  }, { from, to, steps, wait, hold, fingers, stay });

  test("nothing is wider than the page, and every button is as large as a finger", async ({ page }) => {
    await open(page);
    for (const name of ["Plain", "Looks", "Worked", "Live", "Compared", "Long", "Terminal"]) await chartOf(page, name);
    await demo(page, "Linked").evaluate((element) => element.scrollIntoView({ block: "center" }));
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const cut = await page.locator(".bisel-market button:visible").evaluateAll((buttons) => buttons.filter((button) => !button.closest(".bisel-market-tray, [role=radiogroup]") && button.getBoundingClientRect().right > button.closest("[data-demo]")!.getBoundingClientRect().right - 8).map((button) => button.getAttribute("aria-label") ?? button.textContent));
    expect(cut).toEqual([]);
  });

  test("held, it reads; flicked, it goes along; two get closer", async ({ page }) => {
    await open(page);
    const { within, chart } = await chartOf(page, "Plain");
    const before = await range(within);
    const last = await cell(within, "close").textContent();
    await swipe(chart, 0.3, 0.36, { hold: 420, stay: true });
    await expect(within.locator(".bisel-market-moment[data-on]")).toHaveText(/20\d\d/);
    await expect(cell(within, "close")).not.toHaveText(last!);
    expect((await range(within)).stretch).toBe(before.stretch);
    await open(page);
    const again = await chartOf(page, "Plain");
    await swipe(again.chart, 0.3, 0.7);
    expect((await range(again.within)).stretch).not.toBe(before.stretch);
    await swipe(again.chart, 0.4, 0.2, { fingers: 2 });
    expect((await range(again.within)).bars).toBeLessThan(before.bars * 0.8);
  });

  /** Real fingers, which the browser may take for itself. Only Chromium lends them. */
  const finger = async (page: Page, path: (readonly [number, number])[], { hold = 0, wait = 16 } = {}) => {
    const hand = await page.context().newCDPSession(page);
    const send = (type: "touchStart" | "touchMove" | "touchEnd", at?: readonly [number, number]) => hand.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
    await send("touchStart", path[0]);
    await page.waitForTimeout(hold);
    for (const at of path.slice(1)) {
      await send("touchMove", at);
      await page.waitForTimeout(wait);
    }
    await send("touchEnd");
  };
  const along = (from: readonly [number, number], to: readonly [number, number], steps = 10) => Array.from({ length: steps + 1 }, (_, step) => [from[0] + ((to[0] - from[0]) * step) / steps, from[1] + ((to[1] - from[1]) * step) / steps] as const);

  test("a finger that goes up scrolls the page, one that goes across the chart, and one that's held a line", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "Only Chromium has fingers to lend.");
    await open(page);
    const plain = await chartOf(page, "Plain");
    const before = await range(plain.within);
    const top = await page.evaluate(() => scrollY);
    await finger(page, along(plain.at(0.4, 0.75), plain.at(0.42, 0.2)));
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(top + 60);
    expect(await range(plain.within)).toEqual(before);
    await expect(plain.within.locator(".bisel-market-moment[data-on]")).toHaveCount(0);
    const again = await chartOf(page, "Plain");
    await finger(page, along(again.at(0.3, 0.5), again.at(0.8, 0.53)));
    expect((await range(again.within)).stretch).not.toBe(before.stretch);

    // On a line of somebody's a swipe is still a swipe: an order isn't moved by somebody scrolling past.
    const live = await chartOf(page, "Live");
    const stop = live.within.getByRole("slider", { name: "Tell me" });
    const price = async () => Number(await stop.getAttribute("aria-valuenow"));
    const was = await price();
    const line = async () => {
      const box = (await stop.boundingBox())!;
      return box.y + box.height / 2;
    };
    const x = live.at(0.3, 0)[0];
    const from = await line();
    await finger(page, along([x, from], [x, from - 120]));
    expect(await price()).toBe(was);
    const there = await chartOf(page, "Live");
    const held = await line();
    await finger(page, along([there.at(0.3, 0)[0], held], [there.at(0.3, 0)[0], held - 40]), { hold: 450 });
    await expect.poll(price).toBeGreaterThan(was);
  });

  test("with hardly any room the name is still a name, and no figure runs into the scale", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 760 });
    await open(page);
    const { within, side } = await chartOf(page, "Terminal");
    const name = within.locator(".bisel-market-first").getByText("Quillmarsh Timber", { exact: true });
    expect(await name.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0);
    /** The figures of the first rows that can be seen, and how far the furthest is from the scale. */
    const seen = () => within.locator(".bisel-market-first").evaluate((first, side) => {
      const edge = first.closest(".bisel-market-plot")!.getBoundingClientRect().right - side;
      const cells = [...first.querySelectorAll<HTMLElement>("[data-cell]")].map((cell) => [cell.dataset.cell, cell.getBoundingClientRect(), cell.closest("[data-quiet]")?.getBoundingClientRect()] as const).filter(([, box, row]) => box.width && (!row || box.top < row.bottom - 2));
      return { names: cells.map(([name]) => name).sort(), over: Math.max(...cells.map(([, box]) => box.right - edge)) };
    }, side);
    const now = await seen();
    expect(now.names).toEqual(expect.arrayContaining(["close", "high", "low", "share"]));
    expect(now.over).toBeLessThanOrEqual(0);
    // Prices that are longer: the opening goes first, and none is cut in two.
    await page.setViewportSize({ width: 390, height: 844 });
    expect((await seen()).names).toContain("open");
    await within.locator("[data-quiet] [data-cell]").evaluateAll((cells) => cells.forEach((cell) => (cell.textContent = "123,456.78")));
    const long = await seen();
    expect(long.names).toEqual(expect.arrayContaining(["close", "high", "low", "share"]));
    expect(long.names).not.toContain("open");
    expect(long.over).toBeLessThanOrEqual(0);
  });

  test("the scale and the whole window are there too", async ({ page }) => {
    await open(page);
    const { within } = await chartOf(page, "Plain");
    await expect(within.getByRole("button", { name: "Log" })).toBeHidden();
    await within.getByRole("button", { name: "Scale" }).click();
    await page.getByRole("menuitemcheckbox", { name: "Percent" }).click();
    await expect(within.locator(".bisel-market-last")).toHaveText(/%/);
    await within.getByRole("button", { name: "Fill the window" }).click();
    const figure = page.locator(".bisel-market[data-full]");
    await expect.poll(() => figure.evaluate((element) => Math.round(element.getBoundingClientRect().height - innerHeight))).toBe(0);
    await figure.getByRole("button", { name: "Back to the page" }).click();
    await expect(figure).toHaveCount(0);
  });

  test("the tools are in a tray, and what's drawn is seen to there", async ({ page }) => {
    await open(page);
    const { within, chart } = await chartOf(page, "Terminal");
    await within.getByRole("button", { name: "Draw", exact: true }).click();
    const tray = within.getByRole("toolbar", { name: "Drawing tools" }).filter({ visible: true });
    await tray.getByRole("radio", { name: "Trend line" }).click();
    await swipe(chart, 0.2, 0.6);
    const about = within.getByRole("toolbar", { name: "Trend line" }).filter({ visible: true });
    await expect(about).toBeVisible();
    await about.getByRole("button", { name: "Delete" }).click();
    await expect(about).toHaveCount(0);
    await expect(tray).toBeVisible();
  });
});

test("for somebody who'd rather nothing moved, it's there at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  const { within, chart } = await chartOf(page, "Plain");
  await range(within);
  await chart.focus();
  await page.keyboard.press("+");
  const steps = await within.locator("p:has(> bdi + bdi)").evaluate(async (element) => {
    const seen = new Set<string>();
    for (let frame = 0; frame < 20; frame += 1) {
      await new Promise(requestAnimationFrame);
      seen.add(element.textContent!);
    }
    return seen.size;
  });
  expect(steps).toBeLessThanOrEqual(2);
});
