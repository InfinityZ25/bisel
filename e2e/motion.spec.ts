import { expect, test, type Page } from "@playwright/test";

const open = async (page: Page, path: string) => {
  await page.goto(`/bisel${path.replace(/(?=#|$)/, "/")}`.replace("//", "/"));
  await page.locator("html[data-ready]").waitFor();
};
const demo = (page: Page, name: string) => page.locator(`[data-demo="${name}"]`);

test("a card in the hand stays under the pointer on a page that has scrolled", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await open(page, "");
  const board = demo(page, "board");
  await board.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
  const card = board.locator("[data-card]", { hasText: "Alder dining table" });
  const from = (await card.boundingBox())!;
  await page.mouse.move(from.x + 60, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(from.x + 160, from.y + 110, { steps: 6 });
  const held = page.locator(".bisel-card-ghost");
  await expect.poll(async () => Math.round((await held.boundingBox())!.x - from.x)).toBe(100);
  await expect.poll(async () => Math.round((await held.boundingBox())!.y - from.y)).toBe(100);
  // What it can go to says so; where it came from keeps its place.
  await expect(board.locator('[data-column="delivered"]')).toHaveAttribute("data-takes", "true");
  await expect(board.locator('[data-column="delivered"]').getByText("Drop here")).toBeVisible();
  await expect(board.locator('[data-column="quoted"]')).not.toHaveAttribute("data-takes", "true");
  await expect(card).toHaveAttribute("data-dragging", "true");
  const shop = (await board.locator('[data-column="shop"]').boundingBox())!;
  await page.mouse.move(shop.x + 80, shop.y + 300, { steps: 6 });
  await expect(board.locator('[data-column="shop"]')).toHaveAttribute("data-over", "true");
  await page.keyboard.press("Escape");
  await expect(held).toHaveCount(0);
  await expect(board.locator('[data-column="quoted"]').getByText("Alder dining table")).toBeVisible();
  await page.mouse.up();
});

test("a right click on a card opens its menu there", async ({ page }) => {
  await open(page, "/components/board");
  const card = demo(page, "Jobs").locator("[data-card]", { hasText: "Window seat" });
  const box = (await card.boundingBox())!;
  await page.mouse.click(box.x + 40, box.y + 60, { button: "right" });
  const menu = page.getByRole("menu", { name: "Actions: Window seat" });
  await expect(menu).toBeVisible();
  const at = (await menu.boundingBox())!;
  expect(Math.abs(at.x - box.x - 40)).toBeLessThan(6);
  await menu.getByRole("menuitem", { name: "Delivered" }).click();
  await expect(demo(page, "Jobs").locator('[data-column="delivered"]').getByText("Window seat")).toBeVisible();
});

test("on an ordered board a card lands between two others", async ({ page }) => {
  await open(page, "/components/board");
  const board = demo(page, "Ordered");
  await board.scrollIntoViewIfNeeded();
  const from = (await board.locator("[data-card]", { hasText: "Alder dining table" }).boundingBox())!;
  const below = (await board.locator("[data-card]", { hasText: "Walnut writing desk" }).boundingBox())!;
  await page.mouse.move(from.x + 40, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(below.x + 40, below.y + 12, { steps: 12 });
  await page.mouse.up();
  await expect(board.locator('[data-column="shop"] [data-card] h4')).toHaveText(["Oak bookcase", "Alder dining table", "Walnut writing desk"]);
});

test("a slider goes where it's pressed, follows the hand and answers the keys", async ({ page }) => {
  await open(page, "/components/slider");
  const slider = demo(page, "Basic").getByRole("slider");
  await slider.scrollIntoViewIfNeeded();
  const box = (await slider.boundingBox())!;
  const at = (share: number) => box.x + 10 + (box.width - 20) * share;
  await page.mouse.move(at(0.5), box.y + 12);
  await page.mouse.move(at(0.8), box.y + 12);
  await page.mouse.down();
  await expect(slider).toHaveValue("72");
  await page.mouse.move(at(0.2), box.y + 40, { steps: 5 });
  await expect(slider).toHaveValue("18");
  await page.mouse.move(at(-0.4), box.y + 12, { steps: 5 });
  await expect(slider).toHaveValue("0");
  await page.mouse.up();
  await expect(slider).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("PageUp");
  expect(Number(await slider.inputValue())).toBeGreaterThan(5);
  await page.keyboard.press("End");
  await expect(slider).toHaveValue("90");
  // The thumb is drawn where the value is, with nothing left over from the pull past the end.
  const thumb = demo(page, "Basic").locator(".bisel-slider-thumb");
  await expect.poll(async () => Math.round((await thumb.boundingBox())!.x + 10 - at(1))).toBe(0);
});

test("the two ends of a range meet but never cross", async ({ page }) => {
  await open(page, "/components/slider");
  const range = demo(page, "Range");
  await range.scrollIntoViewIfNeeded();
  const [low, high] = [range.getByRole("slider", { name: "Price: from" }), range.getByRole("slider", { name: "Price: to" })];
  const thumb = (await range.locator(".bisel-slider-thumb").first().boundingBox())!;
  await page.mouse.move(thumb.x + 10, thumb.y + 10);
  await page.mouse.down();
  await page.mouse.move(thumb.x + 400, thumb.y + 10, { steps: 8 });
  await page.mouse.up();
  await expect(low).toHaveValue("3200");
  await expect(high).toHaveValue("3400");
});

test("a ticker reads as its number while the digits turn", async ({ page }) => {
  await open(page, "/components/ticker");
  const figure = demo(page, "Basic").locator(".bisel-ticker").first();
  await page.getByRole("button", { name: "Get paid" }).click();
  await expect(figure.locator(".sr-only")).toHaveText("$3,153.25");
  await expect.poll(() => figure.locator(".bisel-digit-strip").evaluateAll((strips) => strips.map((strip) => strip.textContent).join(""))).toBe("315325");
});

test("what's revealed makes room and then isn't there", async ({ page }) => {
  await open(page, "/components/reveal");
  const card = demo(page, "Basic");
  await card.getByRole("switch").click();
  await expect(card.getByRole("textbox")).toBeVisible();
  await card.getByRole("switch").click();
  await expect(card.getByRole("textbox")).toHaveCount(0);
});
