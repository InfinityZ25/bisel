import { expect, test, type Locator, type Page } from "@playwright/test";

const open = async (page: Page, slug: string) => {
  await page.goto(`/bisel/components/${slug}/`);
  await page.locator("html[data-ready]").waitFor();
};
const demo = (page: Page, name: string) => page.locator(`[data-demo="${name}"]`);
/** The chart, once it's awake and nothing in it moves any more. */
const chartOf = async (page: Page, name: string) => {
  const chart = demo(page, name).getByRole("application");
  await chart.scrollIntoViewIfNeeded();
  await expect(chart.locator("canvas").first()).toBeAttached();
  await settled(chart);
  return chart;
};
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
type Words = { key: string; text: string; kind: string; x: number; y: number; right: number; bottom: number };
/** Every name that can be read, and where in the chart it is. */
const wordsOf = async (chart: Locator): Promise<Words[]> => {
  await settled(chart);
  return chart.evaluate((root) => {
    const box = root.getBoundingClientRect();
    return [...root.querySelectorAll<HTMLElement>(".bisel-label:not([data-leave])")].filter((label) => label.offsetWidth > 0 && getComputedStyle(label).visibility === "visible").map((label) => {
      const at = label.getBoundingClientRect();
      return { key: label.dataset.key!, text: `${label.textContent}${label.dataset.after ? ` ${label.dataset.after}` : ""}`.replaceAll("\n", " "), kind: label.dataset.kind ?? "", x: at.x - box.x, y: at.y - box.y, right: at.right - box.x, bottom: at.bottom - box.y };
    });
  });
};
const clear = (words: Words[], size: { width: number; height: number }) => {
  for (const [index, one] of words.entries()) {
    expect(one.x, `${one.text} begins inside`).toBeGreaterThan(-9);
    expect(one.right, `${one.text} ends inside`).toBeLessThan(size.width + 9);
    for (const other of words.slice(index + 1)) expect(one.x >= other.right - 1.5 || other.x >= one.right - 1.5 || one.y >= other.bottom - 1.5 || other.y >= one.bottom - 1.5, `“${one.text}” and “${other.text}” are apart`).toBe(true);
  }
};
const press = async (page: Page, chart: Locator, ...keys: string[]) => {
  await chart.focus();
  for (const key of keys) await page.keyboard.press(key);
};
/** What the ruler over a Flame says, from the left. */
const ticksOf = async (chart: Locator) => (await wordsOf(chart)).filter(({ kind }) => kind === "tick").sort((one, other) => one.x - other.x).map(({ text }) => text);
const cardOf = (chart: Locator) => chart.locator(".bisel-plot-card");
const saidBy = (page: Page, name: string) => demo(page, name).locator("figure > [role=status]");
/** The bar of a place, a few pixels from its name: before it on the left of the chart, and after it everywhere else. */
const barOf = async (chart: Locator, name: string) => {
  const words = await wordsOf(chart);
  const word = words.find(({ text }) => text.startsWith(name))!;
  const box = (await chart.boundingBox())!;
  return { x: box.x + (word.x < box.width * 0.2 && word.right < box.width * 0.3 ? word.right + 12 : word.x - 11), y: box.y + (word.y + word.bottom) / 2 };
};

test("pointing at a place follows what goes through it, with its figures beside it and never under the pointer", async ({ page }) => {
  await open(page, "sankey");
  const chart = await chartOf(page, "Visits");
  const card = cardOf(chart);
  await expect(card).toBeHidden();
  const { x, y } = await barOf(chart, "The newsletter");
  await page.mouse.move(x, y, { steps: 4 });
  await expect(card).toBeVisible();
  await expect(card).toContainText("The newsletter");
  await expect(card).toContainText(/5,500.*17% of all/);
  await expect.poll(async () => {
    const box = (await card.boundingBox())!;
    return x < box.x || x > box.x + box.width || y < box.y || y > box.y + box.height;
  }).toBe(true);
  // Whoever goes round twice is counted twice, and that's no share of anything.
  for (const { text } of await wordsOf(chart)) expect(text).not.toMatch(/(10[1-9]|1[1-9]\d|[2-9]\d\d)%/);
  // What comes from somewhere else stands back.
  await expect(chart.locator('.bisel-label[data-kind~="off"]').first()).toBeAttached();
  await page.mouse.move(2, 2);
  await expect(card).toBeHidden();
});

test("names and figures never touch, whatever the hour, lying down or standing up", async ({ page }) => {
  await open(page, "sankey");
  const chart = await chartOf(page, "Power");
  const slider = demo(page, "Power").getByRole("slider", { name: "Hour of the day" });
  test.slow();
  let now = 19;
  for (const width of [1280, 760, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await chart.scrollIntoViewIfNeeded();
    if (width < 500) await expect(chart).toHaveAttribute("data-upright");
    else await expect(chart).not.toHaveAttribute("data-upright");
    // Night, when there's no sun, and noon, when there's nearly nothing else.
    for (const hour of [19, 13, 3, 13]) {
      await slider.focus();
      for (; now !== hour; now += Math.sign(hour - now)) await page.keyboard.press(hour > now ? "ArrowRight" : "ArrowLeft");
      await expect(slider).toHaveValue(String(hour));
      const words = await wordsOf(chart);
      expect(words.length).toBeGreaterThan(6);
      clear(words, (await chart.boundingBox())!);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test("a press keeps it, another beside it is compared, and Escape lets go of them one by one", async ({ page }) => {
  await open(page, "sankey");
  const chart = await chartOf(page, "Power");
  const kept = demo(page, "Power").getByRole("button", { name: /^Remove/ });
  await expect(kept).toHaveCount(1);
  const wind = await barOf(chart, "Wind at sea");
  await page.mouse.click(wind.x, wind.y);
  await expect(kept).toHaveCount(2);
  await expect(kept.last()).toContainText("Wind at sea");
  // Two are kept, so their colours have to be two.
  const colours = await kept.locator(".bisel-flow-swatch").evaluateAll((all) => all.map((one) => getComputedStyle(one).backgroundColor));
  expect(new Set(colours).size).toBe(2);
  await page.mouse.move(2, 2);
  await press(page, chart, "Escape");
  await expect(kept).toHaveCount(1);
  await press(page, chart, "Escape");
  await expect(kept).toHaveCount(0);
});

test("the arrows go along it, and it says what each has and where it goes", async ({ page }) => {
  await open(page, "sankey");
  const chart = await chartOf(page, "Visits");
  const said = saidBy(page, "Visits");
  await press(page, chart, "Home");
  await expect(said).toContainText(/: .*\d.* of all/);
  await expect(said).toContainText("Goes to");
  const first = await said.textContent();
  const kept = demo(page, "Visits").getByRole("button", { name: /^Remove/ });
  // Onto the widest band that leaves it, through the others, and on to where that one ends.
  await press(page, chart, "ArrowRight");
  await expect(said).toContainText(/^A search → A plant: 9,400, 47% of A search, 44% of A plant/);
  await press(page, chart, "ArrowDown");
  await expect(said).toContainText(/^A search → .*% of A search/);
  await expect(said).not.toContainText("→ A plant");
  await press(page, chart, "Enter");
  await expect(said).toContainText(/^Kept\. A search → /);
  await expect(kept).toHaveCount(1);
  await press(page, chart, "Enter");
  await expect(said).toContainText(/^Let go\. A search → /);
  await expect(kept).toHaveCount(0);
  await press(page, chart, "ArrowRight");
  await expect(said).toContainText("Comes from");
  expect(await said.textContent()).not.toBe(first);
  await press(page, chart, "Enter");
  await expect(kept).toHaveCount(1);
  await press(page, chart, "Escape", "Escape");
  await expect(kept).toHaveCount(0);
  await page.keyboard.press("Tab");
  await expect(chart).not.toBeFocused();
});

test("the card never covers a name that's part of the answer", async ({ page }) => {
  test.slow();
  await open(page, "sankey");
  for (const [width, name] of [[1280, "Money"], [820, "Visits"]] as const) {
    await page.setViewportSize({ width, height: 1000 });
    const chart = await chartOf(page, name);
    const card = cardOf(chart);
    // What stops on the way is named while there's room for it, which depends on what's pointed at.
    for (const word of (await wordsOf(chart)).filter(({ kind }) => !kind.includes("leaves"))) {
      const box = (await chart.boundingBox())!;
      await page.mouse.move(box.x + word.x + 14, box.y + word.y + 8, { steps: 2 });
      await expect(card).toHaveCSS("opacity", "1");
      // It glides to where it stands, and is read there.
      await expect
        .poll(() => chart.evaluate((root) => {
          const over = root.querySelector(".bisel-plot-card")!.getBoundingClientRect();
          return [...root.querySelectorAll<HTMLElement>('.bisel-label:not([data-leave]):not([data-kind~="off"])')].filter((label) => {
            const at = label.getBoundingClientRect();
            return at.width > 0 && Math.min(at.right, over.right) - Math.max(at.x, over.x) > 3 && Math.min(at.bottom, over.bottom) - Math.max(at.y, over.y) > 3;
          }).map((label) => label.dataset.key);
        }), { message: `${name}, pointing at ${word.text}` })
        .toEqual([]);
    }
  }
});

test("on a phone the large ones are named, and a card that has no room between them can be read all the same", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "sankey");
  const chart = await chartOf(page, "Noon");
  const words = await wordsOf(chart);
  for (const name of ["Sun", "Wind at sea", "Gas", "Smelter", "Homes", "Factories", "Lost"]) expect(words.map(({ text }) => text).join("|"), name).toContain(name);
  // The chart fills the window under what stays at its top.
  await chart.evaluate((root) => scrollBy({ top: root.getBoundingClientRect().top - 130, behavior: "instant" }));
  const smelter = words.find(({ text }) => text.startsWith("Smelter"))!;
  const box = (await chart.boundingBox())!;
  await page.mouse.move(box.x + smelter.x + 30, box.y + smelter.y + 8, { steps: 2 });
  const card = cardOf(chart);
  await expect(card).toContainText("Cable from abroad");
  await expect
    .poll(() => card.evaluate((card) => {
      const { top, bottom, left, right } = card.getBoundingClientRect();
      // What's on top there, a few pixels in from its corners.
      const seen = [[left + 12, top + 6], [right - 12, top + 6], [left + 12, bottom - 6]].every(([x, y]) => !document.elementFromPoint(x, y)?.closest("header"));
      return seen && top >= 0 && bottom <= innerHeight;
    }))
    .toBe(true);
});

test("what's kept can be all there is, and Escape brings the rest back", async ({ page }) => {
  await open(page, "sankey");
  const chart = await chartOf(page, "Boards");
  const within = demo(page, "Boards");
  await expect(within.getByRole("button", { name: /^Remove Cold Wood / })).toBeVisible();
  await within.getByRole("button", { name: "Only this" }).click();
  const chip = within.getByRole("button", { name: /^Remove Only Cold Wood, / });
  await expect(chip).toBeVisible();
  // The one wood that's left has all the height, and those that have none of it are gone.
  await expect.poll(async () => (await wordsOf(chart)).some(({ text }) => text.startsWith("Hollow Wood"))).toBe(false);
  const words = await wordsOf(chart);
  expect(words.some(({ text }) => text.startsWith("Cold Wood"))).toBe(true);
  clear(words, (await chart.boundingBox())!);
  // And the figures are of that: the workshops that have some, whoever has the most first.
  await within.getByRole("button", { name: "Figures" }).click();
  await within.getByRole("button", { name: "Ends" }).click();
  const amounts = (await within.getByRole("row").locator("td:nth-child(2)").allTextContents()).map(Number.parseFloat);
  expect(amounts.length).toBeGreaterThan(8);
  expect(amounts).toEqual([...amounts].sort((one, other) => other - one));
  await press(page, chart, "Escape");
  await expect(chip).toHaveCount(0);
});

test("a finger that starts on it still moves the page, and one that has rested takes a place along", async ({ browser, browserName, baseURL }) => {
  test.skip(browserName !== "chromium", "only here can a test have a real finger");
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const finger = await context.newCDPSession(page);
  const swipe = async (x: number, y: number, by: { x?: number; y?: number }, rest = 0) => {
    await finger.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await page.waitForTimeout(rest);
    for (let step = 1; step <= 8; step += 1) {
      await finger.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + ((by.x ?? 0) * step) / 8, y: y + ((by.y ?? 0) * step) / 8 }] });
      await page.waitForTimeout(16);
    }
    await finger.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(400);
  };
  /** With a point of the chart in the middle of the screen, how far a swipe up from there takes the page. */
  const scrolled = async (chart: Locator, x: number, y: number, by = -180) => {
    const box = (await chart.boundingBox())!;
    await page.evaluate((away) => scrollBy({ top: away, behavior: "instant" }), box.y + y - 450);
    await page.waitForTimeout(150);
    const before = await page.evaluate(() => scrollY);
    const now = (await chart.boundingBox())!;
    await swipe(now.x + x, now.y + y, { y: by });
    return Math.abs((await page.evaluate(() => scrollY)) - before);
  };
  await open(page, "sankey");
  const chart = await chartOf(page, "Visits");
  await expect(chart).toHaveAttribute("data-upright");
  const back = demo(page, "Visits").getByRole("button", { name: "Put everything back" });
  const plant = (await wordsOf(chart)).find(({ key }) => key === "A plant")!;
  expect(await scrolled(chart, plant.x + 12, plant.y - 9), "from a bar").toBeGreaterThan(100);
  expect(await scrolled(chart, plant.x + 12, plant.y + 8), "from a name").toBeGreaterThan(100);
  expect(await scrolled(chart, plant.x + 30, plant.y - 50), "from a band").toBeGreaterThan(100);
  await expect(back).toHaveCount(0);
  // Held for a moment first, it's the place that goes, and the page that stays.
  const place = async () => (await wordsOf(chart)).find(({ key }) => key === "Care guides")!;
  const care = await place();
  const box = (await chart.boundingBox())!;
  await page.evaluate((away) => scrollBy({ top: away, behavior: "instant" }), box.y + care.y - 450);
  await page.waitForTimeout(150);
  const [before, at] = [await page.evaluate(() => scrollY), (await chart.boundingBox())!];
  await swipe(at.x + care.x + 12, at.y + care.y - 9, { x: -90, y: 6 }, 380);
  await expect(back).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(before);
  expect((await place()).x).toBeLessThan(care.x - 30);

  for (const [slug, name] of [["treemap", "Disk"], ["flame", "Opening"]] as const) {
    await open(page, slug);
    const other = await chartOf(page, name);
    expect(await scrolled(other, 120, 90), `${name}, from the middle of it`).toBeGreaterThan(100);
  }
  // The colours of a Treemap are dragged across, and a finger on its way down the page changes nothing there.
  await open(page, "treemap");
  await chartOf(page, "Disk");
  const colours = demo(page, "Disk").locator(".bisel-tiles-scale");
  const looked = demo(page, "Disk").getByRole("button", { name: /^Remove/ });
  expect(await scrolled(colours, 60, 10, -150)).toBeGreaterThan(80);
  await expect(looked).toHaveCount(0);
  const scale = (await colours.boundingBox())!;
  await swipe(scale.x + scale.width * 0.7, scale.y + 12, { x: scale.width * 0.3 });
  await expect(looked).toContainText(" of ");
  await context.close();
});

test("a group opens where it stands, and closes again", async ({ page }) => {
  await open(page, "sankey");
  const chart = await chartOf(page, "Money");
  const group = chart.locator('[data-group="Getting about"]');
  await expect(group).toHaveAttribute("aria-expanded", "true");
  const parts = (await wordsOf(chart)).length;
  await group.click();
  await expect(group).toHaveAttribute("aria-expanded", "false");
  await expect.poll(async () => (await wordsOf(chart)).some(({ text }) => text.startsWith("Getting about"))).toBe(true);
  expect((await wordsOf(chart)).length).toBeLessThan(parts + 1);
  clear(await wordsOf(chart), (await chart.boundingBox())!);
  await group.focus();
  await page.keyboard.press("Enter");
  await expect(group).toHaveAttribute("aria-expanded", "true");
  await expect.poll(async () => (await wordsOf(chart)).length).toBe(parts);
});

test("on a phone, groups that stand close can be told apart by a finger", async ({ browser, browserName }) => {
  test.skip(browserName === "firefox", "it has no phones");
  const context = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await open(page, "sankey");
  const chart = await chartOf(page, "Money");
  await expect(chart).toHaveAttribute("data-upright", "");
  const found = await chart.evaluate((root) =>
    [...root.querySelectorAll<HTMLElement>("[data-group]")].map((button) => {
      const { x, y, width, height } = button.getBoundingClientRect();
      const [middle, down] = [x + width / 2, y + height / 2];
      const hits = [-9, 0, 9].map((off) => document.elementFromPoint(middle + off, down)?.closest<HTMLElement>("[data-group]")?.dataset.group);
      const over = document.elementFromPoint(middle, down - 20)?.closest<HTMLElement>("[data-group]")?.dataset.group;
      return { name: button.dataset.group!, middle, hits, over };
    }).sort((one, other) => one.middle - other.middle),
  );
  expect(found.length).toBeGreaterThan(4);
  for (const [index, { name, middle, hits, over }] of found.entries()) {
    expect([...hits, over], `all of ${name} is ${name}`).toEqual([name, name, name, name]);
    if (index) expect(middle - found[index - 1].middle, `${name} and the one before`).toBeGreaterThanOrEqual(23.9);
  }
  await context.close();
});

test("a place goes where it's dragged and its bands with it, until everything's put back", async ({ page }) => {
  await open(page, "sankey");
  const chart = await chartOf(page, "Money");
  const top = async (name: string) => (await wordsOf(chart)).find(({ text }) => text.startsWith(name))!.y;
  const before = await top("Food");
  // By its button, which stands on its bar. It moves, and doesn't open.
  const from = await barOf(chart, "Food");
  const back = demo(page, "Money").getByRole("button", { name: "Put everything back" });
  await expect(back).toHaveCount(0);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 3, from.y + 60, { steps: 4 });
  await page.mouse.move(from.x + 3, from.y + 170, { steps: 6 });
  await page.mouse.up();
  await expect(back).toBeVisible();
  await expect(chart.locator('[data-group="Food"]')).toHaveAttribute("aria-expanded", "false");
  expect(Math.abs((await top("Food")) - before)).toBeGreaterThan(40);
  clear(await wordsOf(chart), (await chart.boundingBox())!);
  await back.click();
  await expect(back).toHaveCount(0);
  expect(Math.abs((await top("Food")) - before)).toBeLessThan(2);
});

test("a tile grows until it fills the frame, and there's a way back by the path and by Escape", async ({ page }) => {
  await page.clock.install();
  await open(page, "treemap");
  const chart = await chartOf(page, "Disk");
  const path = demo(page, "Disk").getByRole("group", { name: "Breadcrumbs" });
  await expect(path.getByRole("button")).toHaveCount(1);
  const [first] = (await wordsOf(chart)).filter(({ kind }) => kind.includes("head"));
  const box = (await chart.boundingBox())!;
  await page.mouse.click(box.x + first.x + 8, box.y + first.y + 8);
  await expect(path.getByRole("button")).toHaveCount(2);
  await expect(path.locator('[aria-current="true"]')).toContainText(first.text.split(" ")[0]);
  await expect(demo(page, "Disk").locator("[role=status]").first()).toContainText("fills it");
  // The breadcrumb has changed by the time Home arrives, but the canvas still shows the folder.
  await settled(chart);
  await page.clock.pauseAt(Date.now() + 60_000);
  await path.getByRole("button", { name: "Disk" }).click();
  await expect(path.getByRole("button")).toHaveCount(1);
  await press(page, chart, "Home", "Enter");
  await expect(path.getByRole("button")).toHaveCount(2);
  await page.clock.resume();
  await press(page, chart, "Escape");
  await expect(path.getByRole("button")).toHaveCount(1);
});

test("a tile's name is there whole or not at all, and never over another", async ({ page }) => {
  for (const [slug, name] of [["treemap", "Disk"], ["treemap", "Exchange"]] as const) {
    await open(page, slug);
    const chart = await chartOf(page, name);
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await chart.scrollIntoViewIfNeeded();
      const words = await wordsOf(chart);
      expect(words.length).toBeGreaterThan(5);
      // Over its parts a name may be cut short, or nobody would know whose they are.
      expect(words.filter(({ text, kind }) => text.includes("…") && !kind.includes("head"))).toEqual([]);
      clear(words, (await chart.boundingBox())!);
    }
  }
});

test("some of the colours can be looked at alone, and it says how much that is", async ({ page }) => {
  await open(page, "treemap");
  const chart = await chartOf(page, "Disk");
  const within = demo(page, "Disk");
  const looked = within.getByRole("button", { name: /^Remove/ });
  const colours = within.locator(".bisel-tiles-scale");
  const scale = (await colours.boundingBox())!;
  const top = (await chart.boundingBox())!.y;
  // From two years on.
  await page.mouse.move(scale.x + scale.width * (16.5 / 24), scale.y + 10);
  await page.mouse.down();
  await page.mouse.move(scale.x + scale.width - 1, scale.y + 10, { steps: 5 });
  await page.mouse.up();
  await expect(looked).toHaveAccessibleName("Remove 2 years or more");
  await expect(looked).toContainText("183.5 GB of 460.1 GB");
  expect((await chart.boundingBox())!.y, "nothing moved for it").toBe(top);
  await within.getByRole("button", { name: "Figures" }).click();
  await expect(within.getByRole("row").nth(1)).toContainText(/Old laptop\.img.*Virtual machines.*41\.8 GB.*3\.1 years/);
  await expect(within.getByRole("row")).not.toHaveCount(0);
  // By its edge, with the keys: three years or more.
  const from = within.getByRole("slider", { name: "Not opened for: Shows from" });
  await from.focus();
  for (let step = 0; step < 4; step += 1) await page.keyboard.press("ArrowRight");
  await expect(looked).toHaveAccessibleName("Remove 2.5 years or more");
  await expect(from).toHaveAttribute("aria-valuetext", "2.5 years");
  await page.keyboard.press("Escape");
  await expect(looked).toHaveCount(0);
  // One column by pressing it, and it's let go of in the chart as well.
  await colours.click({ position: { x: scale.width * (3.5 / 24), y: 10 } });
  await expect(looked).toHaveAccessibleName(/^Remove \d+ months – \d+ months$/);
  await press(page, chart, "Escape");
  await expect(looked).toHaveCount(0);
});

test("a tile says where it is, and how much of the change was its own", async ({ page }) => {
  await open(page, "treemap");
  const chart = await chartOf(page, "Exchange");
  const within = demo(page, "Exchange");
  await expect(within.getByRole("group", { name: "Breadcrumbs" })).toContainText("Everything$1,438bn+0.2%");
  const tile = (await wordsOf(chart)).find(({ text }) => text.startsWith("Northlight"))!;
  const box = (await chart.boundingBox())!;
  await page.mouse.move(box.x + tile.x + 30, box.y + tile.y + 40, { steps: 3 });
  await expect(cardOf(chart)).toContainText(/^EnergyNorthlight\$71\.1bn5% of all35% of EnergySince the morningNorthlight−2\.4%−\$1\.8bnEnergy−2\.1%−\$4\.4bnEverything\+0\.2%\+\$3bn$/);
  // Whose doing it was, the most first.
  await within.getByRole("button", { name: "Figures" }).click();
  await within.getByRole("button", { name: "One by one" }).click();
  await within.getByRole("columnheader", { name: "±" }).getByRole("button").click();
  await expect(within.getByRole("row").nth(1)).toContainText(/^PapercraneSoftware.*\+\$3\.4bn$/);
  await expect(within.getByRole("columnheader", { name: "±" })).toHaveAttribute("aria-sort", "descending");
});

test("the arrows go from tile to tile, and it says how large each is and what its colour means", async ({ page }) => {
  await open(page, "treemap");
  const chart = await chartOf(page, "Exchange");
  const said = saidBy(page, "Exchange");
  await press(page, chart, "Home");
  await expect(said).toContainText(/\$.* of all, Since the morning [+−]?\d.*%, [+−]\$/);
  const first = await said.textContent();
  await press(page, chart, "ArrowRight");
  await expect.poll(() => said.textContent()).not.toBe(first);
});

test("a call fills the width, and pressing it again goes back", async ({ page }) => {
  await open(page, "flame");
  const chart = await chartOf(page, "Request");
  const box = (await chart.boundingBox())!;
  const words = () => ticksOf(chart);
  const whole = await words();
  expect(whole[0]).toBe("0 ms");
  await page.mouse.click(box.x + box.width * 0.4, box.y + 22 + 30);
  await expect.poll(async () => (await words())[0]).not.toBe("0 ms");
  await page.waitForTimeout(500);
  await page.mouse.click(box.x + box.width * 0.4, box.y + 22 + 30);
  await expect.poll(words).toEqual(whole);
});

test("looking for a name says how much it comes to, and Enter goes from one to the next", async ({ page }) => {
  await open(page, "flame");
  const chart = await chartOf(page, "Opening");
  const box = demo(page, "Opening").getByRole("searchbox");
  const found = demo(page, "Opening").locator("figure > div [role=status]").first();
  // It begins with one that's looked for. Without it there's all of it to measure by.
  await expect(box).toHaveValue("readDate");
  await box.fill("");
  await expect(found).toContainText("73,633 calls");
  await box.fill("readdate");
  await expect(found).toContainText(/^21,934 calls, 184 ms, 35%$/);
  await box.press("Enter");
  const said = saidBy(page, "Opening");
  await expect(said).toContainText(/^readDate: .*Everywhere together: 35%/);
  const first = await said.textContent();
  await box.press("Enter");
  await expect.poll(() => said.textContent()).not.toBe(first);
  await expect(cardOf(chart)).toBeVisible();
  await box.fill("nothing of the sort");
  await expect(found).not.toContainText("calls");
  await box.press("Escape");
  await expect(box).toHaveValue("");
});

test("the same calls are added up where they were made, and by name in the table", async ({ page }) => {
  await open(page, "flame");
  const chart = await chartOf(page, "Opening");
  const within = demo(page, "Opening");
  await within.getByRole("radio", { name: "Added up" }).click({ force: true });
  await settled(chart);
  // Two layouts have become one, and it's among the first.
  await press(page, chart, "Home");
  await expect(saidBy(page, "Opening")).toContainText(/^layout: 106 ms/);
  await within.getByRole("button", { name: "Figures" }).click();
  await expect(within.getByRole("row").nth(1)).toContainText("matchPattern");
  await expect(within.getByRole("row").nth(2)).toContainText("21,934");
  // Pointing at a name lights every call of it, and pressing it looks for it.
  await within.getByRole("button", { name: "readDate" }).click();
  await expect(within.getByRole("searchbox")).toHaveValue("readDate");
});

test("who calls it stands over it, and any of those can be in the middle", async ({ page }) => {
  await open(page, "flame");
  const chart = await chartOf(page, "Callers");
  const within = demo(page, "Callers");
  const found = within.locator("figure > div [role=status]").first();
  const said = saidBy(page, "Callers");
  await expect(found).toHaveText("readDate21,934 calls, 184 ms, 35%");
  await press(page, chart, "ArrowUp");
  await expect(said).toContainText(/^readDate: 184 ms, 35% of all/);
  await press(page, chart, "ArrowUp");
  await expect(said).toContainText(/^isSameDay: Calls readDate 14,360 times, 121 ms, 65% of readDate/);
  await press(page, chart, "ArrowDown", "ArrowDown");
  await expect(said).toContainText(/^matchPattern: 114 ms, 62% of readDate/);
  await within.getByRole("button", { name: "Figures" }).click();
  await expect(within.getByRole("row").nth(1)).toHaveText("isSameDay121 ms65%14,360");
  await within.getByRole("button", { name: "It calls" }).click();
  await expect(within.getByRole("row").nth(1)).toContainText("matchPattern");
  // Whoever is pressed is in the middle, and Escape goes back to who was there.
  await press(page, chart, "ArrowUp", "ArrowUp", "Enter");
  await expect(found).toContainText(/^isSameDay7,180 calls/);
  await press(page, chart, "Escape");
  await expect(found).toContainText(/^readDate/);
  // And from any other way of looking at it.
  await within.getByRole("radio", { name: "In order" }).click({ force: true });
  await settled(chart);
  await press(page, chart, "Home", "c");
  await expect(within.getByRole("radio", { name: "Who calls it" })).toBeChecked();
  await expect(found).toContainText(/^start1 call/);
});

test("the table is sorted by the head that's pressed, and the key comes to all of what's shown", async ({ page }) => {
  await open(page, "flame");
  const chart = await chartOf(page, "Request");
  const within = demo(page, "Request");
  await within.getByRole("button", { name: "Figures" }).click();
  const names = () => within.getByRole("rowheader").allTextContents();
  await expect.poll(async () => (await names())[0]).toBe("scanShelves");
  await within.getByRole("columnheader", { name: "With what it calls" }).getByRole("button").click();
  await expect.poll(async () => (await names()).slice(0, 2)).toEqual(["GET /books/418", "findBook"]);
  await within.getByRole("columnheader", { name: "Call", exact: true }).getByRole("button").click();
  await expect.poll(names).toEqual([...(await names())].sort((one, other) => one.localeCompare(other)));
  const key = async () => (await within.locator("figure bdi").allTextContents()).filter((text) => /^\d[\d.]*%$/.test(text)).map(Number.parseFloat);
  const whole = await key();
  expect(whole.reduce((sum, each) => sum + each, 0)).toBeCloseTo(100, -0.4);
  // Of the page being written, nothing went on the shelves.
  const box = (await chart.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.88, box.y + 22 + 30);
  await expect.poll(key).not.toEqual(whole);
  expect((await key()).reduce((sum, each) => sum + each, 0)).toBeCloseTo(100, -0.4);
});

test("the arrows go to what called it and to what it called, and Escape goes back a step", async ({ page }) => {
  await open(page, "flame");
  const chart = await chartOf(page, "Request");
  const said = saidBy(page, "Request");
  await press(page, chart, "ArrowRight");
  await expect(said).toContainText("GET /books/418: 212 ms, 100% of all");
  await press(page, chart, "ArrowDown");
  await expect(said).toContainText("findBook: 138 ms");
  await press(page, chart, "ArrowRight");
  await expect(said).toContainText("writePage");
  await press(page, chart, "ArrowUp");
  await expect(said).toContainText("GET /books/418");
  await press(page, chart, "ArrowDown", "Enter");
  const ticks = async () => (await ticksOf(chart))[0];
  await expect.poll(ticks).not.toBe("0 ms");
  await press(page, chart, "Escape");
  await expect.poll(ticks).toBe("0 ms");
});

test("nothing is drawn while nobody does anything, and with less motion everything's there at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [slug, name] of [["sankey", "Power"], ["treemap", "Disk"], ["flame", "Opening"]] as const) {
    await open(page, slug);
    const chart = await chartOf(page, name);
    const asked = await page.evaluate(async () => {
      const real = window.requestAnimationFrame;
      let count = 0;
      window.requestAnimationFrame = (call) => {
        count += 1;
        return real(call);
      };
      await new Promise((resolve) => setTimeout(resolve, 700));
      window.requestAnimationFrame = real;
      return count;
    });
    expect(asked, `${name} at rest`).toBe(0);
    if (name !== "Disk") continue;
    // It's where it's going in the next frame or two, and not on its way there.
    await press(page, chart, "Home", "Enter");
    const steps = await chart.evaluate(async (root) => {
      const seen = new Set<string>();
      for (let frame = 0; frame < 24; frame += 1) {
        await new Promise(requestAnimationFrame);
        seen.add([...root.querySelectorAll<HTMLElement>(".bisel-label:not([data-leave])")].map((label) => label.style.transform).join());
      }
      return seen.size;
    });
    expect(steps).toBeLessThanOrEqual(2);
  }
});

test("read from the right, it begins there, and nothing runs into anything", async ({ page }) => {
  for (const [slug, name] of [["sankey", "Power"], ["treemap", "Exchange"], ["flame", "Request"]] as const) {
    await page.setViewportSize({ width: 1280, height: 900 });
    await open(page, slug);
    await page.evaluate(() => document.documentElement.setAttribute("dir", "rtl"));
    // It looks which way it's read when it's given its size.
    await page.setViewportSize({ width: 1100, height: 900 });
    const chart = await chartOf(page, name);
    const { width } = (await chart.boundingBox())!;
    await expect.poll(async () => (await wordsOf(chart)).filter(({ text }) => /^(Gas|0 ms|Papercrane)/.test(text)).map(({ right }) => right > width * 0.8), { message: name }).toEqual([true]);
    clear(await wordsOf(chart), (await chart.boundingBox())!);
    expect(await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - innerWidth))).toBe(0);
  }
});

test("in colours somebody has chosen, there's still a picture and every word of it", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "it has no such colours");
  await page.emulateMedia({ forcedColors: "active" });
  for (const [slug, name] of [["sankey", "Money"], ["treemap", "Disk"], ["flame", "Callers"]] as const) {
    await open(page, slug);
    const chart = await chartOf(page, name);
    const seen = await chart.locator("canvas").first().evaluate((canvas: HTMLCanvasElement) => {
      const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
      const colors = new Set<number>();
      let painted = 0;
      for (let at = 0; at < data.length; at += 4 * 7) {
        if (data[at + 3] < 40) continue;
        painted += 1;
        colors.add((data[at] >> 4) * 256 + (data[at + 1] >> 4) * 16 + (data[at + 2] >> 4));
      }
      return { colors: colors.size, painted: painted / (data.length / 28) };
    });
    expect(seen.painted, `${name} is painted`).toBeGreaterThan(0.1);
    expect(seen.colors, `${name} has more than one colour`).toBeGreaterThan(2);
    expect((await wordsOf(chart)).length).toBeGreaterThan(3);
  }
});
