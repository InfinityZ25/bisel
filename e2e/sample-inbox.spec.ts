import { expect, test, type Page } from "@playwright/test";

const open = async (page: Page) => {
  await page.goto("/bisel/samples/inbox/");
  await page.locator("html[data-ready]").waitFor();
};
const row = (page: Page, id: string) => page.locator(`[data-list] [data-row="${id}"]:not([data-leaving])`);
const link = (page: Page, id: string) => row(page, id).locator("[data-open]");
/** What an undo has to bring back exactly. */
const place = (page: Page) => page.evaluate(() => ({
  address: location.hash,
  focus: document.activeElement?.getAttribute("aria-label"),
  scroll: Math.round(document.querySelector("[data-list]")!.scrollTop),
  picked: [...document.querySelectorAll<HTMLElement>("[data-list] [data-picked]")].map((element) => element.dataset.row),
  rows: [...document.querySelectorAll<HTMLElement>("[data-list] [data-row]:not([data-leaving])")].map((element) => element.dataset.row),
}));
const press = async (page: Page, ...keys: string[]) => {
  for (const key of keys) await page.keyboard.press(key);
};

test("from the keyboard three go to the archive, and undo brings back the rows, the selection, the scroll and the focus", async ({ page }) => {
  await open(page);
  await expect(link(page, "knot")).toHaveAttribute("aria-current", "true");
  await press(page, ...Array<string>(12).fill("j"));
  await expect(link(page, "twice")).toBeFocused();
  await press(page, "x", "Shift+J", "Shift+J");
  await expect(page.locator("[data-list] [data-picked]")).toHaveCount(3);
  // The focus follows a frame after the key, and the list with it.
  await expect(link(page, "stools")).toBeFocused();
  const before = await place(page);
  expect(before.scroll).toBeGreaterThan(0);
  await press(page, "e");
  await expect(row(page, "stools")).toHaveCount(0);
  await expect(link(page, "hinges")).toBeFocused();
  await expect(page.getByRole("link", { name: /^Archive/ })).toContainText("9");
  // Somewhere else by now.
  await press(page, "j", "j", "z");
  await expect.poll(() => place(page)).toEqual(before);
  await press(page, "Escape");
  await expect(page.locator("[data-list] [data-picked]")).toHaveCount(0);
});

test("a conversation dropped on a name is theirs, and Escape on the way lets it go", async ({ page }) => {
  await open(page);
  const [from, to] = [(await row(page, "bibliotheque").boundingBox())!, (await page.locator('[data-takes="idris"]').boundingBox())!];
  const carry = async () => {
    await page.mouse.move(from.x + 180, from.y + 30);
    await page.mouse.down();
    await page.mouse.move(to.x + 90, to.y + to.height / 2, { steps: 12 });
    await expect(page.getByText("Give to Idris")).toBeVisible();
  };
  await carry();
  await press(page, "Escape");
  await page.mouse.up();
  await expect(page.getByText("Give to Idris")).toHaveCount(0);
  await expect(page.locator("[data-toast]").getByText("Given to Idris: Hélène")).toHaveCount(0);
  await carry();
  await page.mouse.up();
  await expect(page.locator("[data-toast]").getByText("Given to Idris: Hélène")).toBeVisible();
  await expect(page.locator('[data-takes="idris"]')).toContainText("6");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator('[data-takes="idris"]')).toContainText("5");
});

test("a slash finds a saved reply, a sent letter can be taken back, and then it goes", async ({ page }) => {
  await open(page);
  await press(page, "r");
  const words = page.getByRole("textbox", { name: "Reply to Pilar Soto" });
  await expect(words).toBeFocused();
  await page.keyboard.type("Hello Pilar,\n\n/deliv");
  await expect(page.getByRole("option")).toHaveText([/^Delivery day/]);
  await press(page, "Enter");
  await expect(words).toHaveValue(/^Hello Pilar,\n\nWe deliver on Thursdays/);
  // Another conversation and back: the words are where they were left.
  await press(page, "Escape", "j");
  await expect(page.getByRole("heading", { level: 2, name: "Where is our bookcase?" })).toBeVisible();
  await press(page, "k", "r");
  await expect(words).toHaveValue(/We deliver on Thursdays/);
  await press(page, "ControlOrMeta+Enter");
  await expect(page.getByText("Sending to Pilar…")).toBeVisible();
  await press(page, "z");
  await expect(words).toHaveValue(/We deliver on Thursdays/);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.locator("[data-letter]").filter({ hasText: "We deliver on Thursdays" })).toBeVisible({ timeout: 8000 });
  await expect(page.getByRole("button", { name: "Reply to Pilar" })).toBeVisible();
});

test("who goes on to write before the list has caught up keeps the focus", async ({ page }) => {
  await open(page);
  /** The keys one after another, and the next frame only once they've all been pressed. A slow machine does that by itself. */
  const beforeAFrame = (...keys: string[]) =>
    page.evaluate(async (keys) => {
      const frame = window.requestAnimationFrame;
      const held: FrameRequestCallback[] = [];
      window.requestAnimationFrame = (run) => -held.push(run);
      for (const key of keys) {
        document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
        await new Promise((done) => setTimeout(done, 100));
      }
      window.requestAnimationFrame = frame;
      held.forEach((run) => frame(run));
      for (let count = 0; count < 3; count++) await new Promise(frame);
    }, keys);
  // The row only follows a key, and the page has to have seen a real one.
  await press(page, "j");
  await expect(page.getByRole("heading", { level: 2, name: "Where is our bookcase?" })).toBeVisible();
  await beforeAFrame("k", "r");
  await expect(page.getByRole("textbox", { name: "Reply to Pilar Soto" })).toBeFocused();
  await expect(link(page, "knot")).toHaveAttribute("aria-current", "true");
  await press(page, "Escape");
  await expect(link(page, "knot")).toBeFocused();
  await beforeAFrame("j", "/");
  await expect(page.getByRole("searchbox", { name: "Search this folder" })).toBeFocused();
});

test("a search marks what it found, says where there's more, and lets go of what it hides", async ({ page }) => {
  await open(page);
  await press(page, "x", "/");
  await page.keyboard.type("boards");
  await expect(page.locator("[data-list] [data-row] mark").first()).toHaveText("boards");
  await expect(page.getByRole("button", { name: "1 more in Archive" })).toBeVisible();
  await press(page, "Enter");
  await expect(page.locator("[data-list] [data-row] [data-open]").first()).toBeFocused();
  await press(page, "/");
  await page.keyboard.type("zebra");
  await expect(page.getByText(/^Nothing in Inbox with/)).toBeVisible();
  await expect(page.getByRole("group", { name: /selected/ })).toHaveCount(0);
});

test("on a phone a conversation comes over the list, and a finger takes it back", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await open(page);
  await link(page, "puerta").click();
  const title = page.getByRole("heading", { level: 2, name: "La puerta del jardín" });
  await expect(title).toBeInViewport({ ratio: 1 });
  await expect(page).toHaveURL(/#inbox\/puerta$/);
  await page.waitForTimeout(600);
  await page.locator("[data-letters]").evaluate(async (element) => {
    const fire = (type: string, x: number) => element.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: x, clientY: 400, buttons: type === "pointerup" ? 0 : 1 }));
    fire("pointerdown", 6);
    for (let x = 26; x <= 300; x += 25) {
      fire("pointermove", x);
      await new Promise(requestAnimationFrame);
    }
    fire("pointerup", 300);
  });
  await expect(title).not.toBeInViewport();
  await expect(link(page, "puerta")).toBeInViewport();
  await expect(page).not.toHaveURL(/puerta/);
});
