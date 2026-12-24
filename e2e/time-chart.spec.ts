import { expect, test, type Locator, type Page } from "@playwright/test";

const DAY = 86_400_000;
const open = async (page: Page) => {
  await page.goto("/bisel/components/time-chart/");
  await page.locator("html[data-ready]").waitFor();
};
const demo = (page: Page, name: string) => page.locator(`[data-demo="${name}"]`);
/** The chart, once it has drawn itself: the scale beside it is then the one it found, and not the server's. */
const chartOf = async (page: Page, name: string, which = 0) => {
  const chart = demo(page, name).getByRole("application").nth(which);
  await chart.scrollIntoViewIfNeeded();
  await expect(chart.locator("canvas").first()).toBeAttached();
  await expect(chart.locator(".bisel-label").first()).toBeAttached();
  const box = (await chart.boundingBox())!;
  /** A place in the plot, by shares of it. */
  return { chart, at: (x: number, y: number) => [box.x + 50 + (box.width - 50) * x, box.y + (box.height - 38) * y] as const };
};
/** What's shown, once it has come to rest there: when nothing has moved for a while, and for some frames, however long those take here. */
const shown = async (within: Locator) => {
  await expect(within.locator(".bisel-strip[data-ready]")).toBeVisible();
  const [from, to] = await within.getByRole("slider").evaluateAll(async (grips) => {
    // What they say is said at rest. Where they stand goes along all the way.
    const read = () => grips.map((grip) => `${grip.getAttribute("aria-valuenow")} ${(grip as HTMLElement).style.transform}`).join();
    let last = read();
    let since = performance.now();
    for (let frames = 0; frames < 10 || performance.now() - since < 200; frames += 1) {
      await new Promise(requestAnimationFrame);
      const now = read();
      if (now !== last) [last, since, frames] = [now, performance.now(), 0];
    }
    return grips.map((grip) => Number(grip.getAttribute("aria-valuenow")));
  });
  return { from, to, days: (to - from) / DAY };
};
const cardOf = (chart: Locator) => chart.locator(".bisel-plot-card");
const press = async (page: Page, chart: Locator, ...keys: string[]) => {
  await chart.focus();
  for (const key of keys) await page.keyboard.press(key);
};

test("what's under the pointer is said beside it, and never under it", async ({ page }) => {
  await open(page);
  const { chart, at } = await chartOf(page, "River");
  const card = cardOf(chart);
  await expect(card).toBeHidden();
  for (const share of [0.02, 0.3, 0.55, 0.98]) {
    const [x, y] = at(share, 0.5);
    await page.mouse.move(x, y, { steps: 3 });
    await expect(card).toBeVisible();
    await expect(card).toContainText(/\d\.\d\d m/);
    await expect.poll(async () => {
      const box = (await card.boundingBox())!;
      return x < box.x || x > box.x + box.width || y < box.y || y > box.y + box.height;
    }).toBe(true);
  }
  await page.mouse.move(2, 2);
  await expect(card).toBeHidden();
});

test("dragging across everything measures it, and Escape puts it away", async ({ page }) => {
  await open(page);
  const { chart, at } = await chartOf(page, "River");
  await page.mouse.move(...at(0.3, 0.5));
  await page.mouse.down();
  await page.mouse.move(...at(0.6, 0.5), { steps: 8 });
  await page.mouse.up();
  const card = cardOf(chart);
  for (const word of ["Lowest", "Average", "Highest", "days"]) await expect(card).toContainText(word);
  expect((await shown(demo(page, "River"))).days).toBeGreaterThan(364);
  // The button that gets closer now gets closer to this.
  await demo(page, "River").getByRole("button", { name: "Get closer to this stretch" }).click();
  await expect.poll(async () => Math.round((await shown(demo(page, "River"))).days / 10)).toBe(11);
  await expect(card).toBeHidden();
  await page.mouse.move(...at(0.2, 0.5));
  await page.keyboard.down("Shift");
  await page.mouse.down();
  await page.mouse.move(...at(0.5, 0.5), { steps: 6 });
  await page.mouse.up();
  await page.keyboard.up("Shift");
  await expect(card).toContainText("Average");
  await page.mouse.move(2, 2);
  await press(page, chart, "Escape");
  await expect(card).toBeHidden();
});

test("closer in, it goes along with the hand, and gives and comes back at the end", async ({ page }) => {
  await open(page);
  const { at } = await chartOf(page, "River");
  const river = demo(page, "River");
  await river.getByRole("button", { name: "February flood" }).click();
  await expect.poll(async () => Math.round((await shown(river)).days)).toBe(10);
  const before = await shown(river);
  // Held still at the end of it, it stays where it was put.
  await page.mouse.move(...at(0.7, 0.5));
  await page.mouse.down();
  await page.mouse.move(...at(0.3, 0.5), { steps: 8 });
  await page.waitForTimeout(260);
  await page.mouse.up();
  const moved = await shown(river);
  expect(Math.abs((moved.from - before.from) / DAY / before.days - 0.4)).toBeLessThan(0.03);
  expect(moved.days).toBeCloseTo(before.days, 1);
  // Pulled past the first day there is, it comes back to it.
  await river.getByRole("slider").first().press("Home");
  await river.getByRole("slider").last().press("Home");
  const start = await shown(river);
  await page.mouse.move(...at(0.2, 0.5));
  await page.mouse.down();
  await page.mouse.move(...at(0.8, 0.5), { steps: 8 });
  await page.mouse.up();
  // The last of the way is too short for the strip to show.
  await expect.poll(async () => (await shown(river)).from).toBe(start.from);
});

test("the wheel scrolls the page, and with Ctrl it gets closer to what's under the pointer", async ({ page }) => {
  await open(page);
  const { chart, at } = await chartOf(page, "River");
  const river = demo(page, "River");
  await page.mouse.move(...at(0.75, 0.5));
  const whole = await shown(river);
  await page.mouse.wheel(0, 40);
  await expect(chart.locator(".bisel-plot-hint")).toHaveAttribute("data-open");
  await expect(chart.locator(".bisel-plot-hint")).toContainText(/Hold (Ctrl|⌘)/);
  expect(await shown(river)).toEqual(whole);
  const [x] = await chartOf(page, "River").then(({ at: now }) => now(0.75, 0.5));
  await page.mouse.move(x, (await chart.boundingBox())!.y + 100);
  const top = await page.evaluate(() => scrollY);
  await page.keyboard.down("Control");
  for (let step = 0; step < 6; step += 1) await page.mouse.wheel(0, -100);
  await page.keyboard.up("Control");
  const closer = await shown(river);
  expect(closer.days).toBeLessThan(120);
  expect((whole.from + 0.75 * (whole.to - whole.from) - closer.from) / (closer.to - closer.from)).toBeCloseTo(0.75, 1);
  expect(await page.evaluate(() => scrollY)).toBe(top);
});

test("everything can be read, measured and moved from the keyboard, and is said", async ({ page }) => {
  await open(page);
  const { chart } = await chartOf(page, "Compared");
  const compared = demo(page, "Compared");
  await expect(chart).toHaveAccessibleDescription(/Left and right/);
  const said = compared.getByRole("status").last();
  await press(page, chart, "End");
  await expect(cardOf(chart)).toBeVisible();
  await expect(said).toContainText(/2026.*(Walnut|Alder|Oak|Ash|Pine)/);
  const first = await said.textContent();
  await page.keyboard.press("ArrowDown");
  await expect(said).not.toHaveText(first!);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+PageDown");
  await expect(said).toContainText("Average");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await shown(compared)).days).toBeLessThan(800);
  await page.keyboard.press("0");
  await expect.poll(async () => (await shown(compared)).days).toBeGreaterThan(3500);
  await page.keyboard.press("+");
  await expect.poll(async () => (await shown(compared)).days).toBeLessThan(2500);
  // Which one it's reading can be kept.
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await expect(compared.locator("button[aria-pressed=true]:visible").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(chart.locator("button[aria-pressed=true]")).toHaveCount(0);
});

test("one of forty can be pointed at, picked and let go of", async ({ page }) => {
  await open(page);
  const { chart, at } = await chartOf(page, "Machines");
  const machines = demo(page, "Machines");
  await expect(machines).toContainText("40 lines");
  await expect(cardOf(chart)).toBeHidden();
  await expect.poll(async () => (await shown(machines)).days, { timeout: 15_000 }).toBeGreaterThan(60);
  await page.mouse.move(...at(0.5, 0.5), { steps: 3 });
  await expect(cardOf(chart)).toContainText(/above .+ below/);
  await page.mouse.down();
  await page.mouse.up();
  const kept = machines.getByRole("button", { name: /^Remove / });
  await expect(kept).toHaveCount(1);
  await machines.getByRole("combobox").fill("Band saw 4");
  await page.getByRole("option", { name: "Band saw 4" }).click();
  await expect(kept).toHaveCount(2);
  await machines.getByRole("button", { name: "Remove Band saw 4" }).click();
  await expect(kept).toHaveCount(1);
});

test("the strip goes there when it's pressed, and shows more or less by its ends", async ({ page }) => {
  await open(page);
  await chartOf(page, "River");
  const river = demo(page, "River");
  await river.locator(".bisel-strip").scrollIntoViewIfNeeded();
  const [from, to] = [river.getByRole("slider").first(), river.getByRole("slider").last()];
  const box = (await river.locator(".bisel-strip").boundingBox())!;
  const pull = async (grip: Locator, x: number) => {
    const it = (await grip.boundingBox())!;
    await page.mouse.move(it.x + it.width / 2, it.y + it.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * x, box.y + 20, { steps: 6 });
    await page.mouse.up();
  };
  await pull(to, 0.5);
  await pull(from, 0.25);
  const range = await shown(river);
  expect(Math.abs(range.days - 91)).toBeLessThan(4);
  await expect(from).toHaveAttribute("aria-valuetext", /Mar|Apr/);
  await page.mouse.click(box.x + box.width * 0.8, box.y + 20);
  const there = await shown(river);
  expect(there.days).toBeCloseTo(range.days, 0);
  expect(there.from).toBeGreaterThan(range.to);
  await from.press("ArrowRight");
  expect((await shown(river)).days).toBeLessThan(there.days);
});

test("two that are linked show and read the same moment", async ({ page }) => {
  await open(page);
  const rain = await chartOf(page, "RainAndRiver");
  const river = await chartOf(page, "RainAndRiver", 1);
  const [x, y] = (await chartOf(page, "RainAndRiver")).at(0.4, 0.5);
  await page.mouse.move(x, y, { steps: 3 });
  const both = [cardOf(rain.chart), cardOf(river.chart)];
  for (const card of both) await expect(card).toBeVisible();
  await expect(both[0]).toContainText("mm");
  await expect(both[1]).toContainText(/\d m/);
  const day = async (card: Locator) => (await card.textContent())!.match(/\d+ \w+|\w+ \d+/)![0];
  expect(await day(both[0])).toBe(await day(both[1]));
  // Their plots begin and end at the same places too, whatever stands beside each.
  const plots = await demo(page, "RainAndRiver").getByRole("application").evaluateAll((charts) => charts.map((chart) => {
    const { left, right } = chart.querySelector(".bisel-plot-card")!.parentElement!.getBoundingClientRect();
    return [left, right];
  }));
  expect(plots[0]).toEqual(plots[1]);
});

test("live figures come in at the end, and don't pull along who has gone back", async ({ page }) => {
  await open(page);
  await chartOf(page, "Live");
  const live = demo(page, "Live");
  const before = await shown(live);
  await live.getByRole("button", { name: "Start" }).click();
  const end = async () => Number(await live.getByRole("slider").last().getAttribute("aria-valuemax"));
  await expect.poll(async () => Number(await live.getByRole("slider").last().getAttribute("aria-valuenow"))).toBeGreaterThan(before.to + 1000);
  await live.getByRole("button", { name: "Stop" }).click();
  const after = await shown(live);
  expect((after.to - after.from) / (before.to - before.from)).toBeCloseTo(1, 1);
  await live.getByRole("slider").first().press("Home");
  await live.getByRole("slider").last().press("ArrowLeft");
  const back = await shown(live);
  await live.getByRole("button", { name: "Start" }).click();
  await page.waitForTimeout(1200);
  await live.getByRole("button", { name: "Stop" }).click();
  const [now] = [await shown(live), await end()];
  expect([now.from, now.to]).toEqual([back.from, back.to]);
});

test("the figures are all there as a table, of what's shown", async ({ page }) => {
  await open(page);
  await chartOf(page, "Compared");
  const compared = demo(page, "Compared");
  await compared.getByRole("button", { name: "Figures" }).click();
  const table = compared.getByRole("table");
  await expect(table.getByRole("columnheader")).toHaveCount(6);
  const count = Number(await table.getAttribute("aria-rowcount"));
  expect(count).toBeGreaterThan(400);
  expect(await table.getByRole("row").count()).toBeLessThan(60);
  await compared.getByRole("button", { name: "Closer" }).click();
  await expect.poll(async () => Number(await table.getAttribute("aria-rowcount"))).toBeLessThan(count * 0.6);
});

test("no two words along the axes or over the lines touch, however close it is", async ({ page }) => {
  await open(page);
  const { chart } = await chartOf(page, "River");
  const river = demo(page, "River");
  for (const place of ["The year", "February flood", "One storm", "One hour"]) {
    await river.getByRole("button", { name: place }).click();
    await shown(river);
    await expect.poll(() => chart.locator(".bisel-label").evaluateAll((labels) => {
      const boxes = labels.filter((label) => (label as HTMLElement).offsetWidth && !label.hasAttribute("data-leave")).map((label) => ({ text: label.textContent, box: label.getBoundingClientRect() }));
      return boxes.flatMap((one, index) => boxes.slice(index + 1).filter(({ box }) => box.left < one.box.right && box.right > one.box.left && box.top < one.box.bottom - 2 && box.bottom - 2 > one.box.top).map((other) => `${one.text} / ${other.text}`));
    }), { message: place }).toEqual([]);
  }
});

test.describe("on a phone", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 720 } });
  test("nothing is wider than the page, and nothing is lost", async ({ page }) => {
    await page.goto("/bisel/components/time-chart/");
    await page.locator("html[data-ready]").waitFor();
    for (const name of ["River", "Machines", "RainAndRiver", "Compared", "Live"]) await chartOf(page, name);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    // A card cuts off what's too wide for it, so that says little.
    const cut = await page.locator(".bisel-chart button:visible").evaluateAll((buttons) => buttons.filter((button) => button.getBoundingClientRect().right > button.closest("[data-demo]")!.getBoundingClientRect().right - 16).map((button) => button.getAttribute("aria-label") ?? button.textContent));
    expect(cut).toEqual([]);
    await expect(demo(page, "Compared").getByRole("button", { name: "Walnut" }).filter({ visible: true })).toHaveCount(1);
  });
});

test.describe("with a finger", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  /** Fingers, as the browser would tell of them: down, along in so many steps of so long, and up. */
  const swipe = (chart: Locator, from: number, to: number, { steps = 6, wait = 16, hold = 0, fingers = 1 } = {}) => chart.evaluate(async (element, { from, to, steps, wait, hold, fingers }) => {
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
    all.forEach((finger) => tell("pointerup", to, finger));
  }, { from, to, steps, wait, hold, fingers });

  test("held, it reads; flicked, it goes along; two get closer", async ({ page }) => {
    await open(page);
    const { chart } = await chartOf(page, "River");
    const river = demo(page, "River");
    const whole = await shown(river);
    await swipe(chart, 0.4, 0.25, { fingers: 2 });
    const closer = await shown(river);
    expect(closer.days / whole.days).toBeCloseTo(0.4, 1);
    // About the middle of the two, and nowhere else.
    expect((closer.from + closer.to - whole.from - whole.to) / 2 / DAY).toBeCloseTo(0, 0);
    await swipe(chart, 0.4, 0.2);
    const flicked = await shown(river);
    // Further than the finger went: it was thrown.
    expect(flicked.from).toBeGreaterThan(closer.from + (closer.to - closer.from) * 0.3);
    expect(flicked.days).toBeCloseTo(closer.days, 0);
    await swipe(chart, 0.7, 0.4, { hold: 240 });
    expect((await shown(river)).from).toBe(flicked.from);
    await expect(cardOf(chart)).toBeVisible();
    // Where a finger reads, the card stands clear of it along the top.
    await expect(async () => {
      const [card, box] = [(await cardOf(chart).boundingBox())!, (await chart.boundingBox())!];
      expect(card.y + card.height).toBeLessThan(box.y + box.height * 0.4);
    }).toPass();
  });
});

test("with less motion it's simply there", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await chartOf(page, "River");
  const river = demo(page, "River");
  await river.getByRole("button", { name: "February flood" }).click();
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const [from, to] = await river.getByRole("slider").evaluateAll((grips) => grips.map((grip) => Number(grip.getAttribute("aria-valuenow"))));
  expect(Math.round((to - from) / DAY)).toBe(10);
});

test("at rest it asks for nothing", async ({ page }) => {
  await open(page);
  await chartOf(page, "River");
  await shown(demo(page, "River"));
  await page.waitForTimeout(600);
  const asked = await page.evaluate(async () => {
    const real = window.requestAnimationFrame;
    let count = 0;
    window.requestAnimationFrame = (each) => ((count += 1), real(each));
    await new Promise((done) => setTimeout(done, 700));
    window.requestAnimationFrame = real;
    return count;
  });
  expect(asked).toBe(0);
});

test("before there's any script, the scales are there", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  const response = await page.goto("/bisel/components/time-chart/");
  test.skip((await response!.text()).includes("/@vite/client"), "a server for development sends an empty page");
  const chart = demo(page, "Compared").getByRole("application");
  expect(await chart.locator(".bisel-label").count()).toBeGreaterThan(5);
  // And each name is by the end of its line already, inside the page.
  const names = await chart.locator("[data-name]:visible").evaluateAll((all) => all.map((name) => name.getBoundingClientRect()).map(({ top, right }) => ({ top, right })).sort((one, other) => one.top - other.top));
  expect(names).toHaveLength(5);
  names.forEach(({ top, right }, index) => {
    if (index) expect(top - names[index - 1].top).toBeGreaterThan(23.5);
    expect(right).toBeLessThan(page.viewportSize()!.width);
  });
  await context.close();
});

test("a chart further down is drawn before anybody gets to it", async ({ page }) => {
  await open(page);
  const last = page.locator("[data-demo] canvas").last();
  await expect(last).toBeAttached();
  await expect(last).not.toBeInViewport();
  /** Whether each chart that's out of view has anything on it. */
  const marked = () =>
    page.locator("[data-demo] [role=application]").evaluateAll((charts) =>
      charts.filter((chart) => chart.getBoundingClientRect().top > innerHeight + 100).map((chart) => {
        const { width, height } = chart.querySelector("canvas")!;
        const copy = new OffscreenCanvas(width, height).getContext("2d")!;
        copy.drawImage(chart.querySelector("canvas")!, 0, 0);
        return copy.getImageData(0, 0, width, height).data.some((value) => value > 0);
      }));
  await expect.poll(async () => { const all = await marked(); return all.length > 1 && all.every(Boolean); }).toBe(true);
});
