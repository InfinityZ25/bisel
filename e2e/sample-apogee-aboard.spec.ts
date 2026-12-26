import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const [PHONE, DESK] = [{ width: 390, height: 844 }, { width: 1280, height: 800 }];
/** For what the trip itself takes, on a machine that draws it without a graphics card. */
const LONG = { timeout: 60_000 };
/* The address says where in it to begin: "#aboard/down". */
const open = async (page: Page, part = "", size = DESK) => {
  await page.setViewportSize(size);
  await page.goto(`/bisel/samples/apogee/#aboard${part && `/${part}`}`);
  await page.locator("html[data-ready]").waitFor();
  await expect(page.locator(".aboard .apogee-say")).toBeVisible(LONG);
};
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
/** The one button, whatever it does from here. */
const press = (page: Page) => page.locator(".aboard-press button");
const place = (page: Page) => page.locator(".aboard h1");
const says = (page: Page) => page.locator(".aboard .apogee-say");
/** What the first of the two figures says. */
const figure = (page: Page, which = 0) => page.locator(".aboard-dials b").nth(which).textContent().then(Number);
const kept = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("bisel-apogee-trip") ?? "null") as { chapter: string; trips: number; wing: number } | null);
const wide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
/** Without anything to draw it with. Everything else about it is the same, and it's quicker. */
const blind = (page: Page) =>
  page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind === "webgl2" ? null : (get as (...all: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof get;
  });

test("from the world to the Moon with the keyboard, and it's found again where it was left", async ({ page }) => {
  test.slow();
  await open(page, "burn");
  await expect(place(page)).toBeFocused();
  await expect(press(page)).toHaveAccessibleName("Engine. Hold it down");
  await page.keyboard.down("Space");
  await expect(press(page)).toHaveAttribute("aria-pressed", "true");
  await expect(button(page, "Faster")).toBeVisible(LONG);
  await page.keyboard.up("Space");
  await button(page, "Faster").click();
  await expect(button(page, "Faster")).toHaveAttribute("aria-pressed", "true");
  await expect(place(page)).toContainText("Round the Moon", LONG);
  // The Moon's under her, and the chair's where it goes on from.
  await page.goto("/bisel/samples/apogee/#hangar");
  await page.getByRole("link", { name: "Back aboard" }).click();
  await expect(place(page)).toContainText("Round the Moon", LONG);
  expect((await kept(page))!.chapter).toBe("above");
  await button(page, "Back to launch control").click();
  await expect(page.locator(".aboard")).toHaveCount(0);
  await expect(page.locator("#bisel-main")).toBeFocused();
});

test("she comes down as the button says, held by a hand or by a press that can't hold", async ({ page }) => {
  test.slow();
  await blind(page);
  await open(page, "down");
  await expect.poll(() => figure(page), LONG).toBeGreaterThan(8);
  const box = (await press(page).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(press(page)).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => figure(page), LONG).toBeLessThan(5);
  await page.mouse.up();
  await expect(press(page)).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => figure(page, 1), LONG).toBeLessThan(45);
  // What a screen reader sends is a click and nothing else. Then it stays down until there's another.
  await press(page).evaluate((element: HTMLElement) => element.click());
  await expect(press(page)).toHaveAttribute("aria-pressed", "true");
  await expect(place(page)).toContainText("On the Moon", LONG);
  // And the hand's off it once it's something else.
  await expect(press(page)).toHaveAttribute("aria-pressed", "false");
  await expect(press(page)).not.toHaveAccessibleName(/Engine/);
});

test("whoever's stuck is shown, and has it back at a touch", async ({ page }) => {
  await blind(page);
  await open(page, "outside", PHONE);
  await expect(page.getByText("This browser can’t draw it.")).toBeVisible();
  await button(page, "Show me").click();
  await expect(button(page, "My turn")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(async () => (await kept(page))?.wing ?? 0, LONG).toBeGreaterThan(0);
  await page.keyboard.press("ArrowLeft");
  await expect(button(page, "Show me")).toHaveAttribute("aria-pressed", "false");
  // Each arm of the stick is a button too.
  await expect.poll(() => figure(page, 1), LONG).toBeLessThan(0.6);
  await page.getByRole("group", { name: "Which way" }).getByRole("button", { name: "Up" }).focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => figure(page, 1), LONG).toBeGreaterThan(0.6);
});

test("a finger on the picture is followed, and so is one that comes down on an arm of the stick", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Only one browser lets a test put a finger down and leave it there");
  test.slow();
  await blind(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true });
  await open(page, "outside", PHONE);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", ...points: { x: number; y: number }[]) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
  await touch("touchStart", { x: 340, y: 200 });
  await expect.poll(() => figure(page, 1), LONG).toBeGreaterThan(1.5);
  await touch("touchEnd");
  await expect.poll(() => figure(page, 1), LONG).toBeLessThan(0.6);
  const stick = (await page.locator(".aboard-stick").boundingBox())!;
  const middle = stick.y + stick.height / 2;
  await touch("touchStart", { x: stick.x + 20, y: middle });
  await touch("touchMove", { x: stick.x + 6, y: middle });
  await expect.poll(() => figure(page, 1), LONG).toBeGreaterThan(1.5);
  await expect(page.locator(".aboard-knob")).toHaveCSS("transform", /-26, 0\)/);
  await touch("touchEnd");
  await expect(page.locator(".aboard-knob")).toHaveCSS("transform", /, 0, 0\)/);
});

test("home, with what there is to show for it, and then again or another", async ({ page }) => {
  await blind(page);
  await open(page, "sea", PHONE);
  await expect(says(page)).toHaveText("You’ve been to the Moon.", LONG);
  await expect(says(page)).toBeFocused();
  await button(page, "Go again").click();
  await expect(place(page)).toContainText("Round the world");
  await page.reload();
  await expect(place(page)).toContainText("At sea", LONG);
  await button(page, "Launch another rocket").click(LONG);
  await expect(page.getByRole("heading", { level: 1, name: "The hangar" })).toBeVisible();
});

test("left alone it stops, and waits", async ({ page }) => {
  await blind(page);
  await page.clock.install();
  await page.setViewportSize(DESK);
  await page.goto("/bisel/samples/apogee/#aboard");
  await expect(async () => {
    await page.clock.runFor(200);
    await expect(says(page)).toBeVisible({ timeout: 200 });
  }).toPass(LONG);
  await page.clock.runFor(47_000);
  await expect(says(page)).toHaveText("She’ll wait for you.");
  await page.evaluate(() => {
    const ask = window.requestAnimationFrame;
    Object.assign(window, { asked: 0 });
    window.requestAnimationFrame = (what) => ((window as unknown as { asked: number }).asked++, ask(what));
  });
  await page.clock.runFor(3000);
  expect(await page.evaluate(() => (window as unknown as { asked: number }).asked)).toBeLessThan(3);
  await page.keyboard.press("ArrowRight");
  await page.clock.runFor(400);
  await expect(says(page)).not.toHaveText("She’ll wait for you.");
});

test("it fits wherever it's opened, with a thumb's room for each hand and every word whole", async ({ page }) => {
  test.slow();
  await blind(page);
  for (const part of ["outside", "across", "down", "moon", "sea"]) {
    await open(page, part, PHONE);
    if (part === "sea") await expect(button(page, "Go again")).toBeVisible(LONG);
    for (const [width, height] of [[320, 568], [360, 740], [390, 664], [568, 320], [667, 375], [844, 390], [768, 1024], [1024, 700], [1280, 640], [2560, 1300]]) {
      await page.setViewportSize({ width, height });
      const at = `${part} at ${width}x${height}`;
      await expect.poll(() => wide(page), { message: at }).toBeLessThanOrEqual(0);
      const said = page.locator(part === "sea" ? ".aboard-again" : ".aboard-stick, .aboard-press button, .aboard .apogee-say, .aboard .apogee-why, .aboard-helps, .aboard-dials");
      for (const it of await said.all()) await expect(it, at).toBeInViewport({ ratio: 0.99 });
      await expect.poll(() => page.evaluate(() => {
        const wrong: string[] = [];
        const boxes = [...document.querySelectorAll<HTMLElement>(".aboard .apogee-top button, .aboard .apogee-island button, .aboard-stick, .aboard-press button, .aboard .apogee-say, .aboard-helps, .aboard-dials")].filter((it) => it.checkVisibility({ visibilityProperty: true })).map((it) => [it.getAttribute("aria-label") ?? it.className, it.getBoundingClientRect()] as const).filter(([, box]) => box.width);
        boxes.forEach(([name, a], index) => boxes.slice(index + 1).forEach(([other, b]) => {
          if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) wrong.push(`${name} on ${other}`);
        }));
        for (const it of document.querySelectorAll<HTMLElement>(".aboard-helps button, .aboard-again button, .bisel-power-sign, .aboard .apogee-say, .aboard .apogee-why")) if (it.scrollWidth > it.clientWidth + 1 && it.clientWidth) wrong.push(`${it.className} is cut short`);
        return wrong;
      }), { message: at }).toEqual([]);
    }
  }
});

test("held still it doesn't shake, and all of it can be read", async ({ page }) => {
  test.slow();
  const noise: string[] = [];
  page.on("pageerror", ({ message }) => noise.push(message));
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
  await open(page, "burn");
  await page.keyboard.down("Space");
  await page.waitForTimeout(900);
  expect(await page.locator(".aboard").evaluate((stage) => [getComputedStyle(stage).transform, stage.getAnimations().length])).toEqual(["none", 0]);
  await page.keyboard.up("Space");
  await page.addStyleTag({ content: "*, ::before, ::after { transition: none !important; animation: none !important }" });
  for (const part of ["aboard", "down", "moon", "sea"]) {
    await page.evaluate((to) => (location.hash = `aboard/${to}`), part);
    if (part === "sea") await expect(button(page, "Go again")).toBeVisible(LONG);
    await page.waitForTimeout(500);
    const { violations } = await new AxeBuilder({ page }).disableRules("document-title").analyze();
    expect(violations.map(({ id, nodes }) => `${part} ${id}: ${nodes.slice(0, 3).map(({ target, any }) => `${target.join(" ")} ${any[0]?.message ?? ""}`).join(" | ")}`)).toEqual([]);
  }
  expect(noise).toEqual([]);
});
