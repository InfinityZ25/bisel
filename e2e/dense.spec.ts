import { expect, test, type Locator, type Page } from "@playwright/test";

const open = async (page: Page, slug: string) => {
  await page.goto(`/bisel/components/${slug}/`);
  await page.locator("html[data-ready]").waitFor();
};
const demo = (page: Page, name: string) => page.locator(`[data-demo="${name}"]`);
/** A chart once it has drawn itself, in the middle of the page, and where its plot is. */
const chartOf = async (page: Page, name: string, which = 0) => {
  const chart = demo(page, name).getByRole("application").nth(which);
  await chart.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await expect(chart.locator("canvas").first()).toBeAttached();
  await expect(chart.locator(".bisel-label").first()).toBeAttached();
  await still(chart);
  // What the card is in lies exactly over the plot.
  const box = (await chart.locator(".bisel-plot-card").locator("xpath=..").boundingBox())!;
  /** What it says now. Those it has said before wait out of sight to be used again. */
  const says = (kind: string) => chart.locator(`.bisel-label[data-kind="${kind}"]`).filter({ visible: true });
  return { chart, says, card: chart.locator(".bisel-plot-card"), at: (x: number, y: number) => [box.x + box.width * x, box.y + box.height * y] as const };
};
/** Once nothing it says has moved for some frames. */
const still = (chart: Locator) =>
  chart.evaluate(async (element) => {
    const read = () => [...element.querySelectorAll<HTMLElement>(".bisel-label, [data-row]")].map((each) => `${each.textContent} ${each.style.transform}`).join();
    let last = read();
    let since = performance.now();
    const begun = since;
    for (let frames = 0; (frames < 8 || performance.now() - since < 200) && performance.now() - begun < 20_000; frames += 1) {
      await new Promise(requestAnimationFrame);
      const now = read();
      if (now !== last) [last, since, frames] = [now, performance.now(), 0];
    }
  });
const drag = async (page: Page, from: readonly [number, number], to: readonly [number, number], steps = 10) => {
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(...to, { steps });
  await page.mouse.up();
};
/** A real finger, which only Chromium can be given: down, along the way, and up again. `held` is how long it stays still first. */
const finger = async (page: Page, way: readonly (readonly [number, number])[], held = 0) => {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", at?: readonly [number, number]) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
  await send("touchStart", way[0]);
  if (held) await page.waitForTimeout(held);
  for (const [index, at] of way.slice(1).entries()) for (let step = 1; step <= 8; step += 1) await send("touchMove", [way[index][0] + ((at[0] - way[index][0]) * step) / 8, way[index][1] + ((at[1] - way[index][1]) * step) / 8]);
  await page.waitForTimeout(150);
  await send("touchMove", way.at(-1)!);
  await send("touchEnd");
  await cdp.detach();
};
const count = async (words: Locator) => Number((await words.innerText()).replace(/\D/g, ""));

test.describe("heatmap", () => {
  test("a cell says what it is, along both edges and in words", async ({ page }) => {
    await open(page, "heatmap");
    const { card, at, says } = await chartOf(page, "Cohorts");
    await page.mouse.move(...at(0.1, 0.4), { steps: 3 });
    await expect(card).toBeVisible();
    await expect(card).toContainText(/\d+%/);
    // The row's name and the column's.
    await expect(says("mark")).toHaveCount(2);
    await page.mouse.move(2, 2);
    await expect(card).toBeHidden();
  });

  test("by likeness the rows find their own, and go back", async ({ page }) => {
    await open(page, "heatmap");
    const { chart, says } = await chartOf(page, "Meadows");
    const names = () => says("tick").evaluateAll((all) => all.map((each) => ({ text: each.textContent, top: each.getBoundingClientRect().top })).sort((one, other) => one.top - other.top).map(({ text }) => text));
    const before = await names();
    const orders = demo(page, "Meadows").getByRole("radiogroup").first();
    await orders.getByRole("radio", { name: "By likeness" }).click();
    await still(chart);
    const after = await names();
    expect(after).not.toEqual(before);
    await orders.getByRole("radio", { name: "As it came" }).click();
    await still(chart);
    expect(await names()).toEqual(before);
  });

  test("the arrows go from cell to cell, and it's said", async ({ page }) => {
    await open(page, "heatmap");
    const { chart, card } = await chartOf(page, "Cohorts");
    await chart.focus();
    await page.keyboard.press("ArrowRight");
    await expect(card).toBeVisible();
    const first = await card.innerText();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => card.innerText()).not.toBe(first);
    await expect(demo(page, "Cohorts").getByRole("status").first()).toContainText(/^Joined \d+ \w+ · Week \d+: /);
    await page.keyboard.press("Escape");
  });

  test("the average of six cells, with nothing but the keys", async ({ page }) => {
    await open(page, "heatmap");
    const { chart, card } = await chartOf(page, "Cohorts");
    const status = demo(page, "Cohorts").getByRole("status").first();
    await chart.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Home");
    const shares: number[] = [];
    const read = async () => {
      await expect(card).toContainText(/\d%/);
      const words = await card.innerText();
      shares.push(Number(/(\d+(?:\.\d+)?)%/.exec(words)![1]));
      return words;
    };
    let before = await read();
    // Three across and two down, one after the other, to know what they are.
    for (const key of ["ArrowRight", "ArrowRight", "ArrowDown", "ArrowLeft", "ArrowLeft"]) {
      await page.keyboard.press(key);
      await expect.poll(() => card.innerText()).not.toBe(before);
      before = await read();
    }
    await page.keyboard.press("ArrowUp");
    for (const key of ["Shift+ArrowRight", "Shift+ArrowRight", "Shift+ArrowDown"]) await page.keyboard.press(key);
    const average = shares.reduce((sum, each) => sum + each, 0) / 6;
    await expect(status).toContainText(/%/);
    await expect.poll(async () => Math.abs(Number(/(\d+(?:\.\d+)?)%/.exec(await status.innerText())?.[1]) - average)).toBeLessThan(1.1);
    await page.keyboard.press("Escape");
  });

  test("groups are apart, and a bracket picks one", async ({ page }) => {
    await open(page, "heatmap");
    const { chart } = await chartOf(page, "Meadows");
    const brackets = chart.getByRole("button", { name: /^Group \d/ });
    await demo(page, "Meadows").getByRole("radio", { name: "By likeness" }).first().click();
    await expect.poll(() => brackets.count()).toBeGreaterThan(3);
    await brackets.first().click();
    await expect(demo(page, "Meadows")).toContainText(/against \d+%/);
    // From one group to the next, and what's there is said.
    await chart.focus();
    await page.keyboard.press("PageDown");
    await expect(demo(page, "Meadows").getByRole("status").first()).not.toBeEmpty();
  });

  test("the scale shows a part, from its two grips", async ({ page }) => {
    await open(page, "heatmap");
    await chartOf(page, "Electricity");
    const low = demo(page, "Electricity").getByRole("slider", { name: "Shows from" });
    await expect(low).toHaveAttribute("aria-valuenow", "0");
    await low.focus();
    for (let step = 0; step < 4; step += 1) await page.keyboard.press("ArrowRight");
    await expect.poll(async () => Number(await low.getAttribute("aria-valuenow"))).toBeGreaterThan(2);
    await expect(low).toHaveAttribute("aria-valuetext", /kW/);
  });
});

test.describe("distribution", () => {
  test("a bar says its share, and a stretch is counted", async ({ page }) => {
    await open(page, "distribution");
    const { chart, card, at, says } = await chartOf(page, "Marathon");
    await page.mouse.move(...at(0.4, 0.6), { steps: 3 });
    await expect(card).toContainText("%");
    await drag(page, at(0.3, 0.5), at(0.5, 0.5));
    await expect(says("note").filter({ hasText: /[\d,]+ of 11,340/ })).toHaveCount(1);
    await chart.focus();
    await page.keyboard.press("Escape");
    await expect(says("note").filter({ hasText: "of 11,340" })).toHaveCount(0);
  });

  test("the edge of a bar is a handle, for the hand and for the keys", async ({ page }) => {
    await open(page, "distribution");
    const { chart } = await chartOf(page, "Marathon");
    const pull = chart.getByRole("slider", { name: "How wide a bar is" });
    await expect(pull).toHaveAttribute("aria-valuetext", "0:15");
    await pull.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(pull).toHaveAttribute("aria-valuetext", "0:10");
    await page.keyboard.press("ArrowRight");
    await expect(pull).toHaveAttribute("aria-valuetext", "0:15");
    await still(chart);
    const box = (await pull.boundingBox())!;
    const [x, y] = [box.x + box.width - 2, box.y + box.height / 2];
    await drag(page, [x, y], [x + box.width * 1.1, y]);
    await expect(pull).toHaveAttribute("aria-valuetext", "0:30");
  });

  test("the figures of the scale are beside the bars on a phone too", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await open(page, "distribution");
    const { chart, at } = await chartOf(page, "Marathon");
    const scale = chart.locator(".bisel-label").filter({ hasText: /^\d+%$/ });
    await expect(scale.first()).toBeVisible();
    for (const box of await scale.evaluateAll((all) => all.map((each) => each.getBoundingClientRect().right))) expect(box).toBeLessThanOrEqual(at(0, 0)[0]);
    // Where there's no room for what a line says, there's no line. The middle one always is.
    await expect(chart.locator('.bisel-label[data-kind="strong"]').filter({ visible: true })).toHaveText(/^Half/);
  });

  test("bars, curves and boxes say the same of nine groups", async ({ page }) => {
    await open(page, "distribution");
    const { chart, says } = await chartOf(page, "Counters");
    const ends = () => says("end").allInnerTexts();
    const before = await ends();
    expect(before).toHaveLength(9);
    await demo(page, "Counters").getByRole("radio", { name: "Boxes" }).click();
    await still(chart);
    expect(await ends()).toEqual(before);
  });
});

test.describe("horizon", () => {
  test("pressing a row opens it in place, and pressing again shuts it", async ({ page }) => {
    await open(page, "horizon");
    const { chart, at } = await chartOf(page, "Hives");
    const rows = chart.locator("[data-row]");
    await expect(rows).toHaveCount(40);
    const height = async () => (await chart.boundingBox())!.height;
    const shut = await height();
    await page.mouse.click(...at(0.5, 0.5));
    await expect.poll(height).toBeGreaterThan(shut + 80);
    await still(chart);
    await expect(chart.locator('[data-row][aria-expanded="true"]')).toHaveCount(1);
    await demo(page, "Hives").getByRole("button", { name: "Close all" }).click();
    await expect.poll(height).toBe(shut);
  });

  test("an open row shows all of its highest peak", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 1100 });
    await open(page, "horizon");
    const { chart } = await chartOf(page, "River", 1);
    const row = chart.locator("[data-row]").filter({ hasText: "Saw mill" });
    await row.click();
    await expect(row).toHaveAttribute("aria-expanded", "true");
    await still(chart);
    /** How far the highest of the line is under the top of its row, in pixels. */
    const over = () => chart.evaluate((element) => {
      const canvas = element.querySelector("canvas")!;
      const [box, all] = [canvas.getBoundingClientRect(), element.getBoundingClientRect()];
      const context = canvas.getContext("2d")!;
      const ratio = canvas.width / box.width;
      const { data, width } = context.getImageData(0, 0, canvas.width, canvas.height);
      // The longest run of rows of pixels that have ink in them is the open one: the others have a line at most.
      const inked = Array.from({ length: canvas.height }, (_, y) => {
        for (let x = 0; x < width; x += 1) {
          const at = (y * width + x) * 4;
          if (data[at + 3] > 200 && data[at] + data[at + 1] + data[at + 2] < 140) return true;
        }
        return false;
      });
      const first = inked.findIndex((has, y) => has && inked.slice(y, y + 12).every(Boolean));
      const name = [...element.querySelectorAll('[data-row][aria-expanded="true"]')][0].getBoundingClientRect();
      return { peak: first / ratio + box.top - all.top, name: name.top - all.top };
    });
    const { peak, name } = await over();
    // Its name stands at the top of it.
    expect(peak - name).toBeGreaterThan(2);
    expect(peak - name).toBeLessThan(40);
  });

  test("the oddest come first, and one line goes through them all", async ({ page }) => {
    await open(page, "horizon");
    const { chart, card } = await chartOf(page, "Hives");
    const first = () => chart.locator("[data-row]").evaluateAll((all) => all.sort((one, other) => one.getBoundingClientRect().top - other.getBoundingClientRect().top)[0].textContent);
    const odd = await first();
    await demo(page, "Hives").getByRole("radio", { name: "As it came" }).click();
    await still(chart);
    expect(await first()).not.toBe(odd);
    // The buttons are under it, and the page may have moved to them.
    const { at } = await chartOf(page, "Hives");
    await page.mouse.move(...at(0.5, 0.4), { steps: 3 });
    await expect(card).toContainText("kg");
    const line = (await chart.locator(".bisel-horizon-line").boundingBox())!;
    expect(Math.abs(line.height - (at(0, 1)[1] - at(0, 0)[1]))).toBeLessThan(8);
    expect(Math.abs(line.x - at(0.5, 0)[0])).toBeLessThan(4);
  });

  test("a stretch that's drawn is what the figures are about, until a press", async ({ page }) => {
    await open(page, "horizon");
    const { chart, card, at, says } = await chartOf(page, "Hives");
    await expect(says("tick").filter({ hasText: "Latest" })).toHaveCount(1);
    await drag(page, at(0.3, 0.42), at(0.6, 0.42));
    await expect(says("mark").filter({ hasText: "Average" })).toHaveCount(1);
    await expect(card).toContainText("Average");
    await expect(card).toContainText("–");
    // It stays when the hand goes, so it can be read down the rows.
    await page.mouse.move(2, 2);
    await expect(card).toBeHidden();
    await expect(says("mark").filter({ hasText: "Average" })).toHaveCount(1);
    await page.mouse.click(...at(0.45, 0.42));
    await page.mouse.move(2, 2);
    await expect(says("tick").filter({ hasText: "Latest" })).toHaveCount(1);
    await expect(chart.locator('[data-row][aria-expanded="true"]')).toHaveCount(0);
  });

  test("the keys go through time and rows", async ({ page }) => {
    await open(page, "horizon");
    const { chart, card } = await chartOf(page, "Hives");
    await chart.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await expect(card).toBeVisible();
    const before = await card.innerText();
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => card.innerText()).not.toBe(before);
    await page.keyboard.press("Enter");
    await expect(chart.locator('[data-row][aria-expanded="true"]')).toHaveCount(1);
  });
});

test.describe("scatter", () => {
  /** Two hundred thousand of them are made once the page is there. */
  const homes = async (page: Page) => {
    await open(page, "scatter");
    await expect(demo(page, "Homes")).toContainText("A straight line explains", { timeout: 15_000 });
    return chartOf(page, "Homes");
  };
  // The pointer card can still hold the same count after it has faded. The table keeps the selection.
  const said = (page: Page) => demo(page, "Homes").getByRole("columnheader", { name: /^[\d,]+ of 200,000$/ });

  test("the nearest of two hundred thousand has a name", async ({ page }) => {
    const { card, at } = await homes(page);
    await page.mouse.move(...at(0.4, 0.68), { steps: 3 });
    await expect(card).toContainText("Asking price");
    await expect(card).toContainText(/\d+ \w+ \w+/);
  });

  test("what's drawn round has something in common, and Escape lets it go", async ({ page }) => {
    const { chart, at } = await homes(page);
    await page.mouse.move(...at(0.2, 0.55));
    await page.mouse.down();
    for (const [x, y] of [[0.4, 0.2], [0.6, 0.05], [0.6, 0.2], [0.35, 0.55], [0.2, 0.6]]) await page.mouse.move(...at(x, y), { steps: 6 });
    await page.mouse.up();
    await expect(said(page)).toBeVisible();
    await expect(demo(page, "Homes")).toContainText("Sees the sea: yes");
    await chart.focus();
    await page.keyboard.press("Escape");
    await expect(said(page)).toHaveCount(0);
  });

  test("those further out are counted, and a press away", async ({ page }) => {
    const { chart, says } = await homes(page);
    const further = chart.getByRole("button", { name: "267 over 280 m²" });
    await expect(says("tick").filter({ hasText: "300 m²" })).toHaveCount(0);
    await further.click();
    await expect(further).toHaveCount(0);
    await expect(says("tick").filter({ hasText: "300 m²" })).toHaveCount(1);
    // Back to where it began, and from there to all there is.
    const whole = demo(page, "Homes").getByRole("button", { name: "Show all of it" });
    await whole.click();
    await expect(further).toHaveCount(1);
    await whole.click();
    await expect(further).toHaveCount(0);
    await expect(chart.getByRole("button", { name: /over €/ })).toHaveCount(0);
  });

  test("round nothing at all is nobody, and changes nothing", async ({ page }) => {
    const { at } = await homes(page);
    const [x, y] = at(0.35, 0.65);
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (const [dx, dy] of [[5, 0], [5, 5], [0, 5]]) await page.mouse.move(x + dx, y + dy, { steps: 3 });
    await page.mouse.up();
    await expect(said(page).filter({ visible: true })).toHaveCount(0);
    // Where there's nobody.
    await page.mouse.move(...at(0.02, 0.02));
    await page.mouse.down();
    for (const [x, y] of [[0.12, 0.02], [0.12, 0.2], [0.02, 0.2]]) await page.mouse.move(...at(x, y), { steps: 6 });
    await expect(demo(page, "Homes")).not.toContainText("Nothing sets them apart");
    await expect(demo(page, "Homes")).toContainText("None of them are in there");
    await page.mouse.up();
    await expect(said(page).filter({ visible: true })).toHaveCount(0);
    await expect(demo(page, "Homes")).toContainText("Drag across some of them");
  });

  test.describe("under a finger", () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 640 } });

    test("the page is scrolled over it, and it's drawn round once the finger has held still", async ({ page, browserName }) => {
      test.skip(browserName !== "chromium", "only Chromium can be given a real finger");
      const { at } = await homes(page);
      const scrolled = () => page.evaluate(() => scrollY);
      const swipe = async () => {
        await chartOf(page, "Homes");
        const before = await scrolled();
        await finger(page, [at(0.5, 0.7), at(0.48, 0.2)]);
        await expect.poll(scrolled).toBeGreaterThan(before + 90);
        await expect(said(page)).toHaveCount(0);
      };
      await swipe();
      // And with the lasso in hand as well.
      await demo(page, "Homes").getByRole("radio", { name: /round|lasso/i }).click();
      await swipe();
      await chartOf(page, "Homes");
      const before = await scrolled();
      await finger(page, [at(0.3, 0.6), at(0.4, 0.2), at(0.7, 0.1), at(0.6, 0.5)], 420);
      await expect(said(page)).toBeVisible();
      expect(Math.abs((await scrolled()) - before)).toBeLessThan(3);
    });
  });

  test("a box is a box whatever the tool, and is taken by an edge", async ({ page }) => {
    const { at } = await homes(page);
    await page.keyboard.down("Shift");
    await drag(page, at(0.3, 0.3), at(0.6, 0.8));
    await page.keyboard.up("Shift");
    const before = await count(said(page));
    expect(before).toBeGreaterThan(1000);
    await drag(page, at(0.6, 0.55), at(0.8, 0.55));
    await expect.poll(() => count(said(page))).toBeGreaterThan(before);
  });

  test("a kind that's pressed is the only one left", async ({ page }) => {
    await open(page, "scatter");
    const { chart, card, at } = await chartOf(page, "Apples");
    const kind = demo(page, "Apples").locator("button[aria-pressed]").first();
    const name = await kind.innerText();
    await kind.click();
    await expect(demo(page, "Apples").getByRole("button", { pressed: true })).toHaveCount(1);
    await page.mouse.move(...at(0.5, 0.5), { steps: 3 });
    await expect(card).toBeVisible();
    await expect(card).toContainText(name.trim());
    await expect(chart).toBeVisible();
  });
});

test.describe("all of them together", () => {
  const railway = async (page: Page, [width, height] = [1440, 1300]) => {
    await page.setViewportSize({ width, height });
    await open(page, "crossfilter");
    const all = demo(page, "Railway");
    await all.scrollIntoViewIfNeeded();
    await expect(all.getByRole("application")).toHaveCount(6, { timeout: 30_000 });
    // The first of the figures is how many journeys there are left.
    const left = all.getByText("Journeys", { exact: true }).locator("xpath=following-sibling::p[1]");
    await expect(left).toHaveText("250,000");
    return { all, left };
  };

  test("a stretch drawn on one is a filter of the others, while it's being drawn", async ({ page }) => {
    const { all, left } = await railway(page);
    const { at } = await chartOf(page, "Railway", 0);
    await page.mouse.move(...at(0.3, 0.5));
    await page.mouse.down();
    await page.mouse.move(...at(0.5, 0.5), { steps: 8 });
    // The hand is still down.
    await expect.poll(() => count(left)).toBeLessThan(80_000);
    const half = await count(left);
    await page.mouse.move(...at(0.8, 0.5), { steps: 8 });
    await expect.poll(() => count(left)).toBeGreaterThan(half + 40_000);
    await page.mouse.up();
    // Two charts at once let through what both of them do.
    const wide = await count(left);
    const { at: late } = await chartOf(page, "Railway", 2);
    await drag(page, late(0.5, 0.5), late(0.999, 0.5));
    await expect.poll(() => count(left)).toBeLessThan(wide / 4);
    await all.getByRole("button", { name: "Lift all" }).click();
    await expect(left).toHaveText("250,000");
  });

  test("the figure of a row is about the stretch that's picked", async ({ page }) => {
    // The figures at the ends of the rows are drawn, so what's written is listened to.
    await page.addInitScript(() => {
      const said: string[] = [];
      Object.assign(window, { said });
      const own = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (...given) {
        said.push(given[0]);
        return own.apply(this, given);
      };
    });
    const { all } = await railway(page);
    const written = () => page.evaluate(() => (window as unknown as { said: string[] }).said);
    expect(await written()).not.toContain("23.0 min");
    await all.getByRole("button", { name: "Storm week" }).click();
    await expect.poll(written).toEqual(expect.arrayContaining(["23.0 min", "23.2 min", "20.6 min"]));
  });

  test("what there's more of is said, and is a filter to add", async ({ page }) => {
    const { all, left } = await railway(page);
    await all.getByRole("button", { name: "No seats" }).click();
    const more = all.getByRole("button", { name: /^3 Loom [\d.]+×$/ });
    await expect(more).toBeVisible();
    const before = await count(left);
    await more.click();
    await expect.poll(() => count(left)).toBeLessThan(before * 0.6);
    await expect(all.getByRole("button", { name: "Remove 3 Loom" })).toBeVisible();
    // What's filtered is no news any more.
    await expect(more).toHaveCount(0);
  });

  test("the key says what the darkest is, and goes along with the hand", async ({ page }) => {
    const { all } = await railway(page);
    await expect(all).toContainText("8 min late or more");
    await all.getByRole("button", { name: "Line 7 before June" }).click();
    await all.getByRole("radio", { name: /^Fit/ }).click();
    await expect(all).toContainText("12 min late or more");
    // What's drawn by hand is fitted once the hand lets go, and not while it's drawing.
    const { at: far } = await chartOf(page, "Railway", 5);
    await page.mouse.move(...far(0.6, 0.5));
    await page.mouse.down();
    await page.mouse.move(...far(0.999, 0.5), { steps: 6 });
    await expect(all.getByRole("button", { name: "Lift all" })).toBeVisible();
    await expect(all).toContainText("12 min late or more");
    await page.mouse.up();
    await expect(all).not.toContainText("12 min late or more");
    await all.getByRole("radio", { name: "Same scale" }).click();
    await expect(all).toContainText("8 min late or more");
    const mark = all.locator("[aria-hidden] > span[hidden], [aria-hidden] > span[style*='left']").first();
    await expect(mark).toBeHidden();
    const { at } = await chartOf(page, "Railway", 1);
    await page.mouse.move(...at(17.5 / 24, 0.5), { steps: 3 });
    await expect(mark).toBeVisible();
  });

  test("full screen, all six end on one line and nothing has to be scrolled", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "the others have no full screen without a window");
    for (const [width, height] of [[1280, 720], [1440, 900], [1920, 1080]] as const) {
      const { all } = await railway(page, [width, height]);
      await all.getByRole("button", { name: "Full screen" }).click();
      await expect(all.getByRole("button", { name: "Leave full screen" })).toBeVisible();
      const sizes = async () => all.locator(":scope > div").evaluate((element) => {
        const ends = [...element.querySelectorAll('[role="application"]')].map((each) => element.getBoundingClientRect().bottom - each.getBoundingClientRect().bottom);
        return { over: element.scrollHeight - element.clientHeight, ends: ends.filter((end) => end < 60) };
      });
      await expect.poll(async () => (await sizes()).ends.length, `${width}x${height}`).toBe(4);
      const { over, ends } = await sizes();
      expect(over).toBe(0);
      for (const end of ends) {
        expect(end).toBeGreaterThanOrEqual(16);
        expect(end).toBeLessThanOrEqual(24);
      }
      await page.evaluate(() => document.exitFullscreen());
    }
  });

  test("a question is a few filters, and each can be lifted", async ({ page }) => {
    const { all, left } = await railway(page);
    const ask = all.getByRole("button", { name: "Weekday evenings" });
    await ask.click();
    await expect(ask).toHaveAttribute("aria-pressed", "true");
    const both = await count(left);
    expect(both).toBeLessThan(80_000);
    await all.getByRole("button", { name: "Remove 16:00 to 18:59" }).click();
    await expect.poll(() => count(left)).toBeGreaterThan(both * 2);
    await expect(ask).toHaveAttribute("aria-pressed", "false");
  });

  test.describe("under a finger", () => {
    test.use({ hasTouch: true });

    test("up and down is the page's, and sideways a filter", async ({ page, browserName }) => {
      test.skip(browserName !== "chromium", "only Chromium can be given a real finger");
      const { all, left } = await railway(page, [390, 844]);
      const cdp = await page.context().newCDPSession(page);
      const go = async (from: readonly [number, number], by: readonly [number, number]) => {
        const finger = (type: "touchStart" | "touchMove" | "touchEnd", share = 0) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: from[0] + by[0] * share, y: from[1] + by[1] * share }] });
        await finger("touchStart");
        for (let step = 1; step <= 10; step += 1) await finger("touchMove", step / 10);
        // Held a moment before it's lifted, so the page isn't thrown and stays where it is.
        await page.waitForTimeout(150);
        await finger("touchMove", 1);
        await finger("touchEnd");
      };
      // The year, the week, how late they were and the points: whichever the finger lands on.
      for (const which of [0, 1, 2, 4]) {
        const { at } = await chartOf(page, "Railway", which);
        const before = await page.evaluate(() => scrollY);
        await go(at(0.4, 0.7), [-6, -160]);
        await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before + 90);
        await expect(left).toHaveText("250,000");
        const { at: now, chart } = await chartOf(page, "Railway", which);
        const stands = async () => (await chart.boundingBox())!.y;
        const there = await stands();
        await go(now(0.3, 0.45), [120, 14]);
        await expect.poll(() => count(left)).toBeLessThan(230_000);
        expect(Math.abs((await stands()) - there)).toBeLessThan(3);
        // One is lifted by itself, and several at once.
        await all.getByRole("button", { name: /^(Remove|Lift all)/ }).last().click();
        await expect(left).toHaveText("250,000");
      }
    });
  });
});

test("held still, nothing is drawn", async ({ page }) => {
  for (const [slug, name] of [["horizon", "Hives"], ["scatter", "Apples"], ["distribution", "Counters"], ["heatmap", "Meadows"]]) {
    await open(page, slug);
    await chartOf(page, name);
    await page.waitForTimeout(700);
    const asked = await page.evaluate(async () => {
      const own = window.requestAnimationFrame;
      let asked = 0;
      window.requestAnimationFrame = (work) => {
        asked += 1;
        return own(work);
      };
      await new Promise((done) => setTimeout(done, 700));
      window.requestAnimationFrame = own;
      return asked;
    });
    expect(asked, slug).toBe(0);
  }
});

test("on a phone and with little room nothing hangs over the side", async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 800 });
    for (const slug of ["heatmap", "scatter", "horizon", "distribution", "crossfilter"]) {
      await open(page, slug);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${slug} at ${width}`).toBeLessThanOrEqual(0);
    }
  }
});
