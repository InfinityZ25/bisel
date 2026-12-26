import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { makePad } from "./pad.js";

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
const kept = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("bisel-apogee-trip") ?? "null") as { chapter: string; trips: number; wing: number; [more: string]: unknown } | null);
const wide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
/** Without anything to draw it with. Everything else about it is the same, and it's quicker. */
const blind = (page: Page) =>
  page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind === "webgl2" ? null : (get as (...all: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof get;
  });

/** Somebody who's been further than the Moon: she stands on Mars, and they know the way to one more. */
const been = (page: Page, more: object = {}) =>
  page.addInitScript((book) => {
    // Only to begin with. What they do from there on is theirs.
    if (!localStorage.getItem("bisel-apogee-trip")) localStorage.setItem("bisel-apogee-trip", JSON.stringify(book));
  }, { version: 1, chapter: "landed", world: 1, to: 1, known: 3, crystals: 30, made: { engine: 1, pack: 0, boots: 0, magnet: 0 }, trips: 1, flag: -34, stands: 3, wing: 3, parcel: true, ...more });
/** Too quick for a screen to have been drawn meanwhile, or nearly. */
const QUICK = { delay: 0 };
/** Walks over to the chair, by whichever key or stick it is, and stops there. */
const toChair = async (page: Page, go = () => page.keyboard.down("ArrowLeft"), stop = () => page.keyboard.up("ArrowLeft")) => {
  await expect(press(page)).not.toHaveAccessibleName("Nothing to do here", LONG);
  await go();
  await expect(press(page)).toHaveAccessibleName("Sit down and take the stick", LONG);
  await stop();
};
/** Where on the chart it is, or what in the drawers. */
const chosen = (page: Page) => page.locator(".aboard-chooser [aria-checked=true]");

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

test("the chart goes from world to world, by a key, a finger or a press, and further once there's an engine for it", async ({ page }) => {
  test.slow();
  await blind(page);
  await been(page);
  await open(page);
  await expect(place(page)).toContainText("On Mars");
  // What's in the drawers is chosen in the same way.
  await expect(press(page)).toHaveAccessibleName("Open the drawers and make something", LONG);
  await page.keyboard.press("Space", { delay: 80 });
  await expect(page.getByRole("radiogroup", { name: "What to make" }).getByRole("radio")).toHaveText(["Pack", "Boots", "Magnet"]);
  // A press that comes as they open is the one that opened them.
  await page.waitForTimeout(500);
  await page.keyboard.press("Space", { delay: 80 });
  await expect.poll(async () => (await kept(page))!.made, LONG).toMatchObject({ pack: 1 });
  await button(page, "Close").click();
  await toChair(page);
  await page.keyboard.press("Space", { delay: 80 });
  const chart = page.getByRole("radiogroup", { name: "Where to" });
  await expect(chart).toBeVisible(LONG);
  await expect(chart.getByRole("radio")).toHaveText(["Home", "The Moon", "Mars", "Europa", "?"]);
  await expect(chosen(page)).toHaveText("Europa");
  await expect(press(page)).toHaveAccessibleName("Make it out of crystals");
  await page.keyboard.press("ArrowLeft", { delay: 80 });
  await expect(chosen(page)).toHaveText("Mars");
  await chart.getByRole("radio", { name: "Home" }).click();
  await expect(chosen(page)).toHaveText("Home");
  await expect(chosen(page)).toHaveAttribute("tabindex", "0");
  // On the picture itself it's drawn along.
  const pane = (await page.locator(".aboard-window").boundingBox())!;
  await page.mouse.move(pane.x + pane.width * 0.7, pane.y + pane.height / 2);
  await page.mouse.down();
  await page.mouse.move(pane.x + pane.width * 0.7 - 140, pane.y + pane.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(chosen(page)).toHaveText("Mars");
  // And a press on what stands at the side brings that.
  await page.mouse.click(pane.x + pane.width * 0.85, pane.y + pane.height / 2);
  await expect(chosen(page)).toHaveText("Europa");
  await page.keyboard.press("Escape");
  await expect(chart).toHaveCount(0);
  await toChair(page);
  await page.keyboard.press("Space", { delay: 80 });
  await expect(chosen(page)).toHaveText("Europa", LONG);
  // A bigger engine first, and then off.
  await page.keyboard.press("Space", { delay: 80 });
  await expect(press(page)).toHaveAccessibleName("Go there", LONG);
  await page.waitForTimeout(400);
  await page.keyboard.press("Space", { delay: 80 });
  await expect(place(page)).toContainText("To Europa", LONG);
  await page.keyboard.down("Space");
  await expect.poll(() => kept(page), LONG).toMatchObject({ chapter: "between", world: 1, to: 2, known: 3, made: { engine: 2 } });
  await page.keyboard.up("Space");
});

test("a press that's quicker than the screen counts, and the space bar presses whatever button it's on", async ({ page }) => {
  await blind(page);
  await been(page);
  await open(page);
  await expect(press(page)).toHaveAccessibleName("Open the drawers and make something", LONG);
  const drawers = page.getByRole("radiogroup", { name: "What to make" });
  await page.keyboard.press("Space", QUICK);
  await expect(drawers).toBeVisible();
  await expect(chosen(page)).toHaveText("Pack");
  // A key that was held since before they opened hasn't chosen anything yet.
  await page.waitForTimeout(300);
  await page.keyboard.press("ArrowRight", QUICK);
  await expect(chosen(page)).toHaveText("Boots");
  await button(page, "Close").focus();
  await page.keyboard.press("Space", QUICK);
  await expect(drawers).toHaveCount(0);
  await button(page, "Show me").focus();
  await page.keyboard.press("Space", QUICK);
  await expect(button(page, "My turn")).toHaveAttribute("aria-pressed", "true");
  // And it was only that one.
  await page.keyboard.press("Space", QUICK);
  await expect(button(page, "Show me")).toHaveAttribute("aria-pressed", "false");
  await expect(drawers).toHaveCount(0);
});

test("on a screen that's slow each press is one of its own", async ({ page }) => {
  await blind(page);
  await been(page);
  // Two pictures a second, and all that's pressed falls between them.
  await page.addInitScript(() => {
    window.requestAnimationFrame = (draw) => setTimeout(() => draw(performance.now()), 500) as unknown as number;
    window.cancelAnimationFrame = (which) => clearTimeout(which);
  });
  await open(page);
  await expect(press(page)).toHaveAccessibleName("Open the drawers and make something", LONG);
  await page.keyboard.press("Space", QUICK);
  await expect(chosen(page)).toHaveText("Pack");
  // Pressed again as soon as it's said what the last one did: nobody has looked since.
  await page.keyboard.press("ArrowRight", QUICK);
  await expect(chosen(page)).toHaveText("Boots");
  await page.keyboard.press("ArrowRight", QUICK);
  await expect(chosen(page)).toHaveText("Magnet");
  await page.keyboard.press("Space", QUICK);
  await expect.poll(async () => (await kept(page))!.made).toMatchObject({ magnet: 1 });
  await page.keyboard.press("Space", QUICK);
  await expect.poll(async () => (await kept(page))!.made).toMatchObject({ magnet: 2 });
});

test("a pad flies her, chooses, and shakes in the hand", async ({ page }) => {
  test.slow();
  await blind(page);
  await been(page);
  const pad = await makePad(page);
  await open(page);
  await pad.plug();
  await expect(place(page)).toContainText("On Mars");
  // The knob goes along with the stick, and so do they.
  await pad.lean(-1, 0);
  await expect(page.locator(".aboard-knob")).toHaveCSS("transform", /-26, 0\)/);
  await pad.lean(0, 0);
  await expect(page.locator(".aboard-knob")).toHaveCSS("transform", /, 0, 0\)/);
  await expect(page.locator(".aboard-press-key")).toHaveText("A");
  await expect(button(page, "Show me")).toContainText("X");
  await pad.press("x");
  await expect(button(page, "My turn")).toBeVisible();
  await pad.press("x");
  await page.evaluate(() => (location.hash = "aboard/mars/landed"));
  await toChair(page, () => pad.lean(-1, 0), () => pad.lean(0, 0));
  await pad.press("a");
  await expect(chosen(page)).toHaveText("Europa", LONG);
  await pad.press("l");
  await expect(chosen(page)).toHaveText("Mars");
  await pad.press("left");
  await expect(chosen(page)).toHaveText("The Moon");
  await pad.press("b");
  await expect(page.locator(".aboard-chooser")).toHaveCount(0);
  // Its engine burns for as long as the button's down.
  await page.evaluate(() => (location.hash = "aboard/mars/down"));
  await expect(press(page)).toHaveAccessibleName(/Engine/, LONG);
  const before = await pad.shook();
  await pad.down("a");
  await expect(press(page)).toHaveAttribute("aria-pressed", "true");
  await expect.poll(pad.shook).toBeGreaterThan(before);
  await pad.up("a");
  await expect(press(page)).toHaveAttribute("aria-pressed", "false");
  // What's behind the menu, and back out of it.
  await pad.press("menu");
  await expect(page.getByRole("dialog", { name: "How it feels" })).toBeVisible();
  await pad.press("b");
  await expect(page.getByRole("dialog", { name: "How it feels" })).toBeHidden();
  // A mouse on it, and it says what's written on the keyboard again: nothing.
  await page.mouse.move(300, 300);
  await page.mouse.move(320, 320);
  await expect(page.locator(".aboard-press-key")).toHaveCount(0);
  await pad.press("view");
  await expect(page.locator(".aboard")).toHaveCount(0);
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
  await been(page);
  for (const part of ["outside", "across", "down", "moon", "chart", "sea"]) {
    await open(page, part === "chart" ? "mars/landed" : part, PHONE);
    if (part === "chart") {
      await toChair(page);
      await page.keyboard.press("Space", { delay: 80 });
      await expect(chosen(page)).toBeVisible(LONG);
    }
    if (part === "sea") await expect(button(page, "Go again")).toBeVisible(LONG);
    for (const [width, height] of [[320, 568], [360, 740], [390, 664], [568, 320], [667, 375], [844, 390], [768, 1024], [1024, 700], [1280, 640], [2560, 1300]]) {
      await page.setViewportSize({ width, height });
      const at = `${part} at ${width}x${height}`;
      await expect.poll(() => wide(page), { message: at }).toBeLessThanOrEqual(0);
      const said = page.locator(part === "sea" ? ".aboard-again" : ".aboard-stick, .aboard-press button, .aboard .apogee-say, .aboard .apogee-why, .aboard-helps, .aboard-dials, .aboard-chooser [aria-checked=true]");
      for (const it of await said.all()) await expect(it, at).toBeInViewport({ ratio: 0.99 });
      await expect.poll(() => page.evaluate(() => {
        const wrong: string[] = [];
        const boxes = [...document.querySelectorAll<HTMLElement>(".aboard .apogee-top button, .aboard .apogee-island button, .aboard-stick, .aboard-press button, .aboard .apogee-say, .aboard-helps, .aboard-dials, .aboard-chooser, .aboard-board")].filter((it) => it.checkVisibility({ visibilityProperty: true })).map((it) => [it.getAttribute("aria-label") ?? it.className, it.getBoundingClientRect()] as const).filter(([, box]) => box.width);
        boxes.forEach(([name, a], index) => boxes.slice(index + 1).forEach(([other, b]) => {
          if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) wrong.push(`${name} on ${other}`);
        }));
        for (const it of document.querySelectorAll<HTMLElement>(".aboard-helps button, .aboard-again button, .bisel-power-sign, .aboard .apogee-say, .aboard .apogee-why")) if (it.scrollWidth > it.clientWidth + 1 && it.clientWidth) wrong.push(`${it.className} is cut short`);
        return wrong;
      }), { message: at }).toEqual([]);
    }
  }
});

test("held still it doesn't shake", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "burn");
  await page.keyboard.down("Space");
  await page.waitForTimeout(900);
  expect(await page.locator(".aboard").evaluate((stage) => [getComputedStyle(stage).transform, stage.getAnimations().length])).toEqual(["none", 0]);
  await page.keyboard.up("Space");
});

test("all of it can be read", async ({ page }) => {
  test.slow();
  const noise: string[] = [];
  page.on("pageerror", ({ message }) => noise.push(message));
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
  // The words are the same without the picture behind them, and each part begins that anew: without a graphics card it takes longer than all the rest.
  await blind(page);
  await been(page);
  await open(page);
  await page.addStyleTag({ content: "*, ::before, ::after { transition: none !important; animation: none !important }" });
  for (const part of ["landed", "chart", "aboard", "down", "moon", "mars", "star-3", "sea"]) {
    if (part === "chart") {
      await toChair(page);
      await page.keyboard.press("Space");
      await expect(chosen(page)).toHaveText("Europa", LONG);
    } else await page.evaluate((to) => (location.hash = `aboard/${to === "landed" ? "mars/landed" : to}`), part);
    if (part === "sea") await expect(button(page, "Go again")).toBeVisible(LONG);
    await page.waitForTimeout(500);
    const { violations } = await new AxeBuilder({ page }).disableRules("document-title").analyze();
    expect(violations.map(({ id, nodes }) => `${part} ${id}: ${nodes.slice(0, 3).map(({ target, any }) => `${target.join(" ")} ${any[0]?.message ?? ""}`).join(" | ")}`)).toEqual([]);
  }
  expect(noise).toEqual([]);
});
