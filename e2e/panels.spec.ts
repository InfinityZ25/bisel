import { expect, test, type Locator, type Page } from "@playwright/test";

/*
 * What opens over the page: how it's opened and closed again, how it leaves,
 * and what happens when it's taken on the way. Gestures that have to land on
 * something moving are made inside the page, a frame at a time, so they do
 * however slow the machine is.
 */

const open = async (page: Page, slug: string) => {
  await page.goto(`/bisel/components/${slug}/`);
  await page.locator("html[data-ready]").waitFor();
  await page.evaluate(() => {
    const frames = async (count: number) => {
      for (let index = 0; index < count; index += 1) await new Promise(requestAnimationFrame);
    };
    // The mouse's own number, which a browser that has had other pages open may have counted on from: only that one can be captured.
    let mouse = 1;
    addEventListener("pointerdown", (event) => event.isTrusted && (mouse = event.pointerId), true);
    const hand = (type: string, x: number, y: number, on: Element = document.elementFromPoint(x, y)!) => on.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: mouse, button: type === "pointermove" ? -1 : 0, buttons: type === "pointerup" ? 0 : 1, pointerType: "mouse", bubbles: true, cancelable: true }));
    const atRest = async (element: Element) => {
      let [last, same] = ["", 0];
      while (same < 6) {
        await frames(1);
        const { x, y, width, height } = element.getBoundingClientRect();
        // Before it's drawn for the first time it stands still too.
        const now = element.getAnimations().length ? "" : [x, y, width, height].map((each) => each.toFixed(1)).join();
        same = now && now === last ? same + 1 : 0;
        last = now;
      }
    };
    Object.assign(window, { frames, hand, atRest });
  });
};
declare const frames: (count: number) => Promise<void>;
declare const hand: (type: string, x: number, y: number, on?: Element) => void;
declare const atRest: (element: Element) => Promise<void>;

const demo = (page: Page, name: string) => page.locator(`[data-demo="${name}"]`);
const boxOf = async (locator: Locator) => (await locator.boundingBox())!;

test("a popover's own button closes it again, and a press inside it doesn't", async ({ page }) => {
  await open(page, "popover");
  const button = demo(page, "Options").getByRole("button", { name: "View" });
  const panel = page.getByRole("dialog", { name: "View options" });
  await button.click();
  await expect(panel).toBeVisible();
  await panel.getByText("Order by").click();
  await panel.click({ position: { x: 4, y: 4 } });
  await panel.getByText("Show delivered").click();
  await expect(panel.getByRole("switch")).toBeChecked();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(panel).toBeHidden();
});

test("a navigation's panel stays when it's pressed", async ({ page }) => {
  await open(page, "nav-menu");
  const work = demo(page, "Site").getByRole("button", { name: "Work", exact: true });
  await work.click();
  await expect(page.getByRole("link", { name: /Doors/ })).toBeVisible();
  const face = page.locator(".bisel-nav-face");
  await face.click({ position: { x: 8, y: 8 } });
  await expect(work).toHaveAttribute("aria-expanded", "true");
  await page.mouse.click(5, 5);
  await expect(work).toHaveAttribute("aria-expanded", "false");
  await expect(face).toBeHidden();
});

for (const [slug, opens, name, closes] of [["popover", "View", "View options", "Done"], ["dialog", "Care instructions", "Looking after oiled alder", "Done"], ["panel", "Open job 0142", "Alder dining table", "Close"]] as const) {
  test(`a ${slug} is seen leaving, out of reach, and then there's nothing of it`, async ({ page }) => {
    await open(page, slug);
    const height = () => page.evaluate(() => document.documentElement.scrollHeight);
    const before = await height();
    await page.locator("main").getByRole("button", { name: opens, exact: true }).click();
    const panel = page.getByRole("dialog", { name });
    await expect(panel).toBeVisible();
    const element = (await panel.elementHandle())!;
    await element.evaluate((panel) => atRest(panel));
    // Stopped half-way out as soon as it starts to leave, so there's time to look at it.
    await element.evaluate((panel) => new MutationObserver((_, observer) => {
      if (!panel.hasAttribute("data-leaving")) return;
      observer.disconnect();
      for (const animation of panel.getAnimations()) {
        animation.pause();
        animation.currentTime = 60;
      }
      panel.setAttribute("data-stopped", "");
    }).observe(panel, { attributes: true }));
    await panel.getByRole("button", { name: closes, exact: true }).last().click();
    await page.locator("[data-stopped]").waitFor({ state: "attached" });
    const seen = await element.evaluate((panel) => {
      const { x, y, width, height } = panel.getBoundingClientRect();
      panel.querySelector("button")!.focus();
      return { drawn: getComputedStyle(panel).display !== "none", moving: panel.getAnimations().length > 0, inert: (panel as HTMLElement).inert, pressed: panel.contains(document.elementFromPoint(x + width / 2, y + height / 2)), focused: panel.contains(document.activeElement) };
    });
    expect(seen).toEqual({ drawn: true, moving: true, inert: true, pressed: false, focused: false });
    expect(await height()).toBe(before);
    await element.evaluate((panel) => panel.getAnimations().forEach((animation) => animation.finish()));
    await expect.poll(() => element.evaluate((panel) => getComputedStyle(panel).display)).toBe("none");
    expect(await height()).toBe(before);
    // And it opens again.
    await page.locator("main").getByRole("button", { name: opens, exact: true }).click();
    await expect(page.getByRole("dialog", { name })).toBeVisible();
    await expect(page.getByRole("dialog", { name }).getByRole("button", { name: closes, exact: true }).last()).toBeEnabled();
  });
}

test("a sheet caught as it rises keeps its shade, and its handle turns it round", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, "panel");
  await page.getByRole("button", { name: "Today’s round" }).click();
  const sheet = page.locator("dialog[open]");
  const apart = await sheet.evaluate(async (element) => {
    let most = 0;
    const box = () => element.getBoundingClientRect();
    const look = async (count: number) => {
      for (let index = 0; index < count; index += 1) {
        await frames(1);
        const share = Math.max(0, Math.min(1, (innerHeight - box().top) / (innerHeight / 2)));
        most = Math.max(most, Math.abs(share - parseFloat(getComputedStyle(element, "::backdrop").opacity)));
      }
    };
    await look(3);
    // Only stopped for a moment, it goes on up.
    const [title, y] = [element.querySelector("h2")!, box().top + 60];
    hand("pointerdown", 60, y, title);
    await look(4);
    hand("pointerup", 60, y, title);
    await look(30);
    return most;
  });
  expect(apart).toBeLessThan(0.15);
  await sheet.evaluate((element) => atRest(element));
  const half = (await boxOf(sheet)).y;
  expect(half).toBeGreaterThan(340);
  await sheet.evaluate(async (element) => {
    const handle = element.querySelector<HTMLElement>("[data-sheet-grabber]")!;
    handle.click();
    await frames(3);
    handle.click();
    await atRest(element);
  });
  expect(Math.abs((await boxOf(sheet)).y - half)).toBeLessThan(2);
});

test("a question that failed is asked again without the last answer", async ({ page }) => {
  await open(page, "dialog");
  const button = demo(page, "WentWrong").getByRole("button", { name: "Send to the client…" });
  const dialog = page.getByRole("dialog", { name: /Send the quote/ });
  await button.click();
  await dialog.getByRole("button", { name: "Send it" }).click();
  await expect(dialog.getByRole("alert")).toContainText("mail server");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);
  await button.click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("mail server")).toHaveCount(0);
});

test("a menu's entries line up, also with ticks in the menu beside it", async ({ page }) => {
  await open(page, "menu");
  await demo(page, "Nested").getByRole("button").first().click();
  await expect(page.getByRole("menuitem", { name: "Edit" })).toBeVisible();
  // In one go: the menu is still growing as it opens, so a moment later each is somewhere else.
  const starts = await page.getByRole("menuitem", { name: /^(Edit|Hand over to|Duplicate)/ }).evaluateAll((entries) => entries.map((entry) => Math.round(entry.querySelector("svg")!.getBoundingClientRect().left)));
  expect(starts).toHaveLength(3);
  expect(new Set(starts).size).toBe(1);
});

test("a toast tapped on its way back goes on home", async ({ page }) => {
  await open(page, "toast");
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  const face = page.locator(".bisel-toast-face");
  const { home, away, back } = await face.evaluate(async (element) => {
    await atRest(element);
    const left = () => element.getBoundingClientRect().left;
    const home = left();
    const [x, y] = [home + 30, element.getBoundingClientRect().top + 14];
    hand("pointerdown", x, y);
    for (let index = 1; index <= 5; index += 1) {
      hand("pointermove", x + index * 10, y, element);
      await frames(1);
    }
    // Held a while, so it isn't thrown.
    await new Promise((later) => setTimeout(later, 150));
    hand("pointerup", x + 50, y, element);
    await frames(2);
    const away = left() - home;
    hand("pointerdown", x + 20, y);
    await frames(2);
    hand("pointerup", x + 20, y, element);
    await atRest(element);
    return { home, away, back: left() };
  });
  expect(away).toBeGreaterThan(5);
  expect(back).toBeCloseTo(home, 0);
  await expect(face).toHaveCSS("opacity", "1");
});

test("the first toast is said, and closing them from the keyboard gives the focus back", async ({ page }) => {
  await open(page, "toast");
  const said = page.locator("body > [aria-live=polite]");
  await expect(said).toHaveCount(1);
  await said.evaluate((element) => new MutationObserver((changes) => changes.forEach(({ addedNodes }) => addedNodes.forEach((node) => (document.body.dataset.said = `${document.body.dataset.said ?? ""}${node.textContent};`)))).observe(element, { childList: true }));
  const button = page.getByRole("button", { name: "Archive", exact: true });
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("body")).toHaveAttribute("data-said", "Ash bench archived. Undo;");
  await page.keyboard.press("Enter");
  const toasts = page.locator(".bisel-toast:not([data-leaving])");
  await expect(toasts).toHaveCount(2);
  await toasts.last().getByRole("button", { name: "Close" }).focus();
  await page.keyboard.press("Enter");
  await expect(toasts).toHaveCount(1);
  await expect(toasts.getByRole("button", { name: "Close" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(toasts).toHaveCount(0);
  await expect(button).toBeFocused();
});

test("a picture is thrown while it's still going back from close up, and caught past the first without a jump", async ({ page }) => {
  await open(page, "lightbox");
  await demo(page, "Pictures").getByRole("button").first().click();
  const view = page.getByRole("dialog", { name: "Photographs of the work" });
  const jumped = await view.evaluate(async (element) => {
    const plate = element.querySelector('[data-plate="0"]')!;
    const left = () => plate.getBoundingClientRect().left;
    await atRest(plate);
    const [x, y] = [innerWidth / 2, innerHeight / 2];
    hand("pointerdown", x, y, plate);
    hand("pointermove", x + 10, y, plate);
    hand("pointermove", x + 300, y, plate);
    await new Promise((later) => setTimeout(later, 150));
    hand("pointerup", x + 300, y, plate);
    await frames(3);
    hand("pointerdown", x, y, plate);
    const caught = left();
    hand("pointermove", x + 1, y, plate);
    await frames(1);
    const jumped = Math.abs(left() - caught);
    hand("pointerup", x + 1, y, plate);
    await atRest(plate);
    const twice = () => ["pointerdown", "pointerup", "pointerdown", "pointerup"].forEach((type) => hand(type, x, y, plate));
    twice();
    await atRest(plate);
    twice();
    await frames(2);
    hand("pointerdown", x, y, plate);
    for (let index = 1; index <= 6; index += 1) {
      hand("pointermove", x, y + index * 50, plate);
      await frames(1);
    }
    hand("pointerup", x, y + 300, plate);
    return jumped;
  });
  expect(jumped).toBeLessThan(3);
  await expect(view).toBeHidden();
});
