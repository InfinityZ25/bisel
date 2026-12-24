import { expect, test, type Page } from "@playwright/test";

const open = async (page: Page, slug: string) => {
  await page.goto(`/bisel/components/${slug}/`);
  await page.locator("html[data-ready]").waitFor();
};
const demo = (page: Page, name: string) => page.locator(`[data-demo="${name}"]`);
const top = async (page: Page, selector: string) => Math.round((await page.locator(selector).boundingBox())!.y);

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
  // Read once each frame has been drawn: in the middle of one, the page hasn't put it back in its place yet.
  const edges = panel.evaluate(async (element) => {
    const seen: number[] = [];
    for (let frame = 0; frame < 45; frame += 1) {
      await new Promise((drawn) => requestAnimationFrame(() => setTimeout(drawn)));
      seen.push(Math.round(element.getBoundingClientRect().bottom));
    }
    return [...new Set(seen)];
  });
  await panel.getByRole("button", { name: /^Timber/ }).click();
  await expect.poll(async () => (await panel.boundingBox())!.height).toBeGreaterThan(height + 40);
  const [first, ...others] = await edges;
  for (const other of others) expect(Math.abs(other - first)).toBeLessThan(2);
});

test("a sheet rests half-way, opens to its full height and can be thrown away", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, "panel");
  await page.getByRole("button", { name: "Today’s round" }).click();
  const sheet = page.locator("dialog[open]");
  await expect.poll(() => top(page, "dialog[open]")).toBeGreaterThan(340);
  const half = await top(page, "dialog[open]");
  const pull = async (by: number, steps: number) => {
    const at = (await top(page, "dialog[open]")) + 12;
    await page.mouse.move(195, at);
    await page.mouse.down();
    await page.mouse.move(195, at + by, { steps });
    await page.mouse.up();
  };
  await pull(-260, 10);
  await expect.poll(() => top(page, "dialog[open]")).toBeLessThan(half - 250);
  await pull(90, 2);
  await pull(500, 6);
  await expect(sheet).toHaveCount(0);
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
