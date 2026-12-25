import { expect, test, type Locator, type Page } from "@playwright/test";

const open = async (page: Page, slug: string) => {
  await page.goto(`/bisel/components/${slug}/`);
  await page.locator("html[data-ready]").waitFor();
};
const demo = (page: Page, name: string) => page.locator(`[data-demo="${name}"]`);
const top = async (locator: Locator) => Math.round((await locator.boundingBox())!.y);
/** Once it has stopped: it's drawn in the same place for some frames in a row. */
const atRest = (locator: Locator) => locator.evaluate(async (element) => {
  let [last, same] = ["", 0];
  while (same < 6) {
    await new Promise(requestAnimationFrame);
    const { x, y, width, height } = element.getBoundingClientRect();
    const now = [x, y, width, height].map((each) => each.toFixed(1)).join();
    same = now === last ? same + 1 : 0;
    last = now;
  }
});

test("a menu is chosen from in one go: press, drag to an entry, let go", async ({ page }) => {
  await open(page, "menu");
  const button = demo(page, "Actions").getByRole("button", { name: "Job actions" });
  await button.scrollIntoViewIfNeeded();
  await button.hover();
  await page.mouse.down();
  const entry = page.getByRole("menuitem", { name: "Duplicate" });
  await expect(entry).toBeVisible();
  const box = (await entry.boundingBox())!;
  await page.mouse.move(box.x + 40, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator(".bisel-toast", { hasText: "Job duplicated" })).toBeVisible();
  await expect(entry).toBeHidden();
});

test("a submenu opens and closes from the keyboard, and one Escape closes one menu", async ({ page }) => {
  await open(page, "menu");
  await demo(page, "Nested").getByRole("button").first().focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  const parent = page.getByRole("menuitem", { name: "Hand over to" });
  await expect(parent).toBeFocused();
  await page.keyboard.press("ArrowRight");
  const inside = page.getByRole("menu", { name: "Hand over to" });
  await expect(inside.locator(":focus")).toHaveCount(1);
  await page.keyboard.press("ArrowLeft");
  await expect(parent).toBeFocused();
  await expect(inside).toBeHidden();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await expect(inside).toBeHidden();
  await expect(parent).toBeFocused();
});

test("the tip goes along a row as one bubble", async ({ page }) => {
  await open(page, "tooltip");
  const row = demo(page, "Names");
  await row.scrollIntoViewIfNeeded();
  await row.getByRole("button", { name: "Undo" }).hover();
  await expect(page.getByRole("tooltip", { name: "Undo" })).toBeVisible();
  await row.getByRole("button", { name: "Copy the measurements" }).hover();
  const tip = page.getByRole("tooltip").filter({ hasText: "Copy the measurements", visible: true });
  await expect(tip).toBeVisible();
  await expect(page.locator(".bisel-floating[role=tooltip]:popover-open")).toHaveCount(1);
  // It arrives over the control it's about, as wide as its words.
  const button = (await row.getByRole("button", { name: "Copy the measurements" }).boundingBox())!;
  await expect.poll(async () => { const box = (await tip.boundingBox())!; return Math.abs(box.x + box.width / 2 - button.x - button.width / 2); }).toBeLessThan(2);
});

test("a popover over its button keeps its lower edge still while it grows", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 560 });
  await open(page, "popover");
  const button = page.getByRole("button", { name: "The table" });
  await button.evaluate((element) => element.scrollIntoView({ block: "end" }));
  await button.click();
  const panel = page.getByRole("dialog", { name: "The table" });
  await expect(panel).toHaveAttribute("data-side", "top");
  await panel.evaluate((element) => Promise.allSettled(element.getAnimations().map((each) => each.finished)));
  const height = (await panel.boundingBox())!.height;
  // Read at each new height, once the panel has been put back in its place: that is what's drawn.
  const seen = await panel.evaluateHandle((element) => {
    const edges = new Set<number>();
    new ResizeObserver(() => edges.add(Math.round(element.getBoundingClientRect().bottom))).observe(element);
    return edges;
  });
  await panel.getByRole("button", { name: /^Timber/ }).click();
  await expect.poll(async () => (await panel.boundingBox())!.height).toBeGreaterThan(height + 40);
  await atRest(panel);
  const [first, ...others] = await seen.evaluate((edges) => [...edges]);
  for (const other of others) expect(Math.abs(other - first)).toBeLessThan(2);
});

test("a sheet rests half-way, opens to its full height and can be thrown away", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, "panel");
  await page.getByRole("button", { name: "Today’s round" }).click();
  const sheet = page.locator("dialog[open]");
  await atRest(sheet);
  const half = await top(sheet);
  expect(half).toBeGreaterThan(340);
  // Taken where it is once it's still, and far enough to go there however slowly it was pulled.
  const pull = async (to: number, steps: number) => {
    await atRest(sheet);
    const from = await top(sheet);
    await page.mouse.move(195, from + 12);
    await page.mouse.down();
    await page.mouse.move(195, to + 12, { steps });
    await page.mouse.up();
  };
  await pull(half - 260, 10);
  await expect.poll(() => top(sheet)).toBeLessThan(half - 250);
  await pull(770, 6);
  await expect(sheet).toHaveCount(0);
});

test.describe("a sheet, with a finger on what's in it", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "Only Chromium can be told where the fingers are.");
  test.use({ viewport: { width: 390, height: 480 }, hasTouch: true, isMobile: true });
  const pull = async (page: Page, y: number, by: number) => {
    const hand = await page.context().newCDPSession(page);
    const send = (type: "touchStart" | "touchMove" | "touchEnd", at = 0) => hand.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: 195, y: at }] });
    await send("touchStart", y);
    for (let step = 1; step <= 10; step++) {
      await send("touchMove", y + (by * step) / 10);
      await page.evaluate(() => new Promise(requestAnimationFrame));
    }
    await send("touchEnd");
    await hand.detach();
  };

  test("goes down with it from the start of what's in it, and scrolls from anywhere else", async ({ page }) => {
    await open(page, "panel");
    await page.getByRole("button", { name: "Open job 0142" }).tap();
    const sheet = page.locator("dialog[open]");
    const body = sheet.locator("[data-panel-body]");
    await atRest(sheet);
    const rest = await top(sheet);
    // Up, it's the words that move.
    await pull(page, 380, -160);
    await expect.poll(() => body.evaluate((each) => each.scrollTop)).toBeGreaterThan(60);
    expect(await top(sheet)).toBe(rest);
    // Down again, they go back to their start and no further, however far the finger goes on.
    await pull(page, 240, 300);
    await expect.poll(() => body.evaluate((each) => each.scrollTop)).toBe(0);
    await expect(sheet).toHaveCount(1);
    await atRest(sheet);
    expect(await top(sheet)).toBe(rest);
    // From there it's the sheet.
    await pull(page, 240, 300);
    await expect(sheet).toHaveCount(0);
  });

  test("stays, where a slip would lose what was typed", async ({ page }) => {
    await open(page, "dialog");
    await page.getByRole("button", { name: "Rename", exact: true }).first().tap();
    const sheet = page.locator("dialog[open]");
    await atRest(sheet);
    const rest = await top(sheet);
    await pull(page, rest + 70, 250);
    await atRest(sheet);
    await expect(sheet).toHaveCount(1);
    expect(await top(sheet)).toBe(rest);
  });
});

test("toasts stand behind each other, spread under the pointer and can be thrown away", async ({ page }) => {
  await open(page, "toast");
  await page.getByRole("button", { name: "Come back from lunch" }).click();
  const shown = page.locator(".bisel-toast:not([data-leaving], [data-out])");
  const newest = page.locator(".bisel-toast", { hasText: "Café Tramuntana" });
  await expect(newest).toBeVisible();
  const heights = async () => (await shown.evaluateAll((all) => all.map((each) => each.getBoundingClientRect().top))).sort((a, b) => a - b);
  await expect.poll(async () => { const all = await heights(); return all.length === 3 && all[2] - all[0] < 30; }).toBe(true);
  await newest.hover();
  await expect.poll(async () => { const all = await heights(); return all[2] - all[0]; }).toBeGreaterThan(60);
  const box = (await newest.boundingBox())!;
  await page.mouse.move(box.x + 40, box.y + 14);
  await page.mouse.down();
  await page.mouse.move(box.x + 280, box.y + 14, { steps: 5 });
  await page.mouse.up();
  await expect(newest).toHaveCount(0);
  await expect(page.locator(".bisel-toast", { hasText: "Idris moved" })).toBeVisible();
});

test("one answer closes as another opens, and what's around them keeps still", async ({ page }) => {
  await open(page, "disclosure");
  const answers = demo(page, "Several").locator("details");
  await expect(answers.nth(0)).toHaveAttribute("open", "");
  await answers.nth(1).locator("summary").click();
  await expect(answers.nth(1)).toHaveAttribute("open", "");
  await expect(answers.nth(0)).not.toHaveAttribute("open", "");
  // The browser's own grouping is back, so find-in-page and scripts still work.
  expect(await answers.evaluateAll((all) => all.map((each) => each.getAttribute("name")))).toEqual(["questions", "questions", "questions"]);
  // Pressed again half-way, it turns round.
  await answers.nth(1).locator("summary").click();
  await answers.nth(1).locator("summary").click();
  await expect(answers.nth(1)).toHaveAttribute("open", "");
  await expect(answers.nth(1)).not.toHaveAttribute("data-moving", /.*/);
  expect(await answers.nth(1).evaluate((each) => (each as HTMLElement).style.height)).toBe("");
});

test("folding the sidebar leaves its icons exactly where they are", async ({ page }) => {
  await open(page, "app-shell");
  const frame = demo(page, "Frame");
  await frame.scrollIntoViewIfNeeded();
  const places = () => frame.locator("nav a svg").evaluateAll((all) => all.slice(0, 6).map((icon) => { const box = icon.getBoundingClientRect(); return [Math.round(box.x), Math.round(box.y)]; }));
  const before = await places();
  await frame.getByRole("button", { name: "Hide menu" }).click();
  await expect(frame.locator(".bisel-shell")).toHaveAttribute("data-sidebar", "collapsed");
  expect(await places()).toEqual(before);
  await expect.poll(async () => (await frame.getByRole("complementary").or(frame.locator("nav").first()).first().boundingBox())!.width).toBeLessThan(80);
  expect(await places()).toEqual(before);
  await frame.getByRole("link", { name: "Quotes" }).hover();
  await expect(page.getByRole("tooltip", { name: "Quotes" })).toBeVisible();
});

test("the floating bar takes a new shape, says so once, and keeps the focus", async ({ page }) => {
  await open(page, "floating-bar");
  const bar = demo(page, "Shapes").locator(".bisel-floating-bar-face");
  const news = demo(page, "Shapes").getByRole("status");
  const width = async () => Math.round((await bar.boundingBox())!.width);
  const small = await width();
  await demo(page, "Shapes").getByText("Call", { exact: true }).click();
  await expect.poll(width).toBeGreaterThan(small + 150);
  await expect(news).toHaveText("Pilar Soto About the alder table");
  await demo(page, "Shapes").getByText("Nothing", { exact: true }).click();
  await expect(bar).toHaveCSS("opacity", "0");
  await expect(bar).toHaveAttribute("inert", "");

  await demo(page, "Hours").getByRole("button", { name: /^Start/ }).focus();
  await page.keyboard.press("Enter");
  await expect(demo(page, "Hours").getByRole("button", { name: "Pause" })).toBeFocused();
});

test("the page is held still for as long as something covers it, and not a moment longer", async ({ page }) => {
  await open(page, "dialog");
  const held = () => page.evaluate(() => getComputedStyle(document.documentElement).overflowY === "hidden");
  const opener = page.locator("[data-demo]").first().getByRole("button").first();
  expect(await held()).toBe(false);
  await opener.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await held()).toBe(true);
  // Its own search opens over it, and closed again it leaves the first one there.
  await page.keyboard.press("ControlOrMeta+k");
  await expect(page.getByRole("dialog")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(1);
  expect(await held()).toBe(true);
  // Closed by whatever isn't us, a form in it or the browser.
  await page.getByRole("dialog").evaluate((element: HTMLDialogElement) => element.close());
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect.poll(held).toBe(false);
});

test("the page behind a dialog stays where it is, with no scrollbar to make room for", async ({ page }) => {
  await open(page, "dialog");
  const title = page.getByRole("heading", { level: 1 });
  const before = await title.evaluate((element) => element.getBoundingClientRect().width);
  await page.locator("[data-demo]").first().getByRole("button").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  // Playwright's browsers hide their scrollbars, as a page that's too short has none.
  expect(await title.evaluate((element) => element.getBoundingClientRect().width)).toBe(before);
});
