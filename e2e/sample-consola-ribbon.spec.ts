import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { hold } from "./clock.js";

/** Straight into Ribbon, with Vera on the sofa. */
const open = async (page: Page, vera: object = {}) => {
  await page.addInitScript((save) => localStorage.getItem("bisel-consola") ?? localStorage.setItem("bisel-consola", save), JSON.stringify({ version: 1, started: true, who: "vera", jobs: [], players: { vera: { last: "home", ...vera } } }));
  // Before there's a page, or a picture asked for already would keep a pad waiting on a slow machine.
  await page.clock.install();
  await page.goto("/bisel/samples/consola/#ribbon");
  await page.locator("html[data-ready]").waitFor();
  // Before the light is there Enter is for nobody, nor is a pad's A.
  await expect(letter(page, "On the fridge")).toBeFocused();
};
const letter = (page: Page, name: string) => page.getByRole("button", { name: new RegExp(`^${name}`) });
const key = (page: Page, char: string) => page.locator(`[data-key="${char}"]`);
const over = (page: Page) => page.getByRole("dialog", { name: "That’s the letter" });
const kept = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("bisel-consola")!).players.vera);
const typed = (page: Page) => page.locator(".rib-line > [data-on]");
/** What's on the paper, with a new line where there is one. */
const onPaper = (page: Page) => page.locator(".rib-line").evaluateAll((lines) => lines.map((line) => [...line.children].filter((each) => !each.matches(".rib-turn")).map((each) => each.textContent).join("")).join("\n"));
/** As two hands do it: a capital takes both of them. */
const press = (page: Page, char: string) => page.keyboard.press(char === "\n" ? "Enter" : char === " " ? "Space" : char === "’" ? "'" : /[A-Z?]/.test(char) ? `Shift+${char}` : char);

test("a letter is typed, somebody is left behind, and it's kept", async ({ page }) => {
  await open(page);
  await hold(page);
  await page.keyboard.press("Enter");
  const text = await onPaper(page);
  // Somebody's first evening begins with the first of them.
  expect(text).toMatch(/^the cat/);
  await expect(key(page, "t")).toBeFocused();
  await expect(key(page, "t")).toHaveAttribute("data-next");
  await expect(page.locator(".rib-board")).toContainText("Teo does 14");
  // Five keys a second is sixty words a minute.
  for (const [at, char] of [...text].entries()) {
    if (at) await page.clock.fastForward(200);
    if (at === 20) {
      await expect(page.locator('[data-says="speed"]')).toHaveText("60");
      await expect(typed(page)).toHaveCount(20);
      await expect(page.locator("[data-next]")).toHaveCount(1);
    }
    await press(page, char);
  }
  await expect(over(page)).toContainText("60 words a minute, and that’s your best");
  await expect(over(page)).toContainText("Not one wrong key.");
  await expect(over(page)).toContainText("before Teo.");
  await expect(over(page).getByRole("listitem").filter({ hasText: "Vera" })).toContainText("60 a minute");
  const { songs, won } = await kept(page);
  expect(songs["ribbon/fridge"]).toBe(60);
  for (const trophy of ["sealed", "spotless", "sixty"]) expect(Object.keys(won)).toContain(trophy);
  await page.clock.resume();
  await over(page).getByRole("button", { name: "Letters" }).click();
  await expect(letter(page, "On the fridge")).toContainText("60 a minute");
  // Whoever is still quicker is next.
  await letter(page, "On the fridge").click();
  await expect(page.locator(".rib-board")).toContainText("Nan does 62");
});

test("a wrong key prints nothing, and it waits for the right one", async ({ page }) => {
  await open(page);
  await letter(page, "To next door").click();
  const text = await onPaper(page);
  expect(text[0]).toBe("D");
  await expect(page.locator("[data-shift][data-next]")).toHaveCount(2);
  // One hand isn't enough for a capital.
  await page.keyboard.press("d");
  await expect(typed(page)).toHaveCount(0);
  await expect(page.locator(".rib-line > [data-slip]")).toHaveCount(1);
  await expect(page.locator(".rib").getByRole("status")).toHaveText("Not that one. D.");
  await page.keyboard.down("Shift");
  await expect(page.locator("[data-shift][data-down]")).toHaveCount(2);
  await page.keyboard.down("D");
  await expect(key(page, "d")).toHaveAttribute("data-down");
  await page.keyboard.up("D");
  await page.keyboard.up("Shift");
  await expect(page.locator(".rib [data-down]")).toHaveCount(0);
  await expect(typed(page)).toHaveCount(1);
  await expect(page.locator(".rib").getByRole("status")).toHaveText(text.split("\n")[0]);
  // Held down it's still one letter, and a shortcut isn't any.
  await page.keyboard.down("e");
  await page.keyboard.down("e");
  await page.keyboard.up("e");
  await expect(typed(page)).toHaveCount(2);
  await expect(page.locator(".rib-line > [data-slip]")).toHaveCount(1);
  await page.keyboard.press("Alt+a");
  await expect(typed(page)).toHaveCount(2);
  // The first line ends with a new line, and the second with a space.
  const [first, second] = text.split("\n");
  for (const char of `${first.slice(2)}\n${second} `) await press(page, char);
  await expect(typed(page)).toHaveCount(first.length + second.length + 2);
  await expect(page.locator(".rib").getByRole("status")).toHaveText(text.split("\n")[2]);
});

test("time waits as well, for whoever has to answer the door", async ({ page }) => {
  await open(page);
  await hold(page);
  await page.keyboard.press("Enter");
  const text = await onPaper(page);
  for (const char of text.slice(0, 11)) {
    await press(page, char);
    await page.clock.fastForward(200);
  }
  await expect(page.locator('[data-says="speed"]')).toHaveText("60");
  await page.clock.fastForward(60_000);
  await press(page, text[11]);
  // Two seconds are all that counts of a minute: twelve keys in four of them.
  await expect(page.locator('[data-says="speed"]')).toHaveText("33");
});

test("whoever takes longer than the other is told so, and it's their best all the same", async ({ page }) => {
  await open(page);
  await hold(page);
  await page.keyboard.press("Enter");
  await expect(page.locator(".rib-board")).toContainText("Teo does 14");
  for (const [at, char] of [...(await onPaper(page))].entries()) {
    if (at) await page.clock.fastForward(1500);
    await press(page, char);
  }
  await expect(over(page)).toContainText("8 words a minute, and that’s your best");
  await expect(over(page)).toContainText("Teo was done before you.");
});

test("whoever is still typing at the end hasn't chosen anything by that", async ({ page }) => {
  await open(page, { songs: { "ribbon/fridge": 900 }, played: { ribbon: { times: 1, last: 0 } } });
  await hold(page);
  await page.keyboard.press("Enter");
  const text = await onPaper(page);
  // The second evening it's the second letter.
  expect(text).toMatch(/^we are out of milk/);
  // Past everybody it's yourself, and the first try isn't as good.
  await expect(page.locator(".rib-board")).toContainText("You, at your best: 900");
  for (const [at, char] of [...text].entries()) {
    if (at) await page.clock.fastForward(100);
    await press(page, char);
  }
  await expect(page.locator(":focus")).toHaveText("Another");
  await page.keyboard.press("Space");
  await page.keyboard.press("Enter");
  await page.clock.fastForward(100);
  await expect(over(page)).toContainText("Your best is still 900.");
  expect((await kept(page)).songs["ribbon/fridge"]).toBe(900);
  await page.clock.fastForward(900);
  await page.keyboard.press("Enter");
  await expect(over(page)).toHaveCount(0);
  expect(await onPaper(page)).not.toBe(text);
  await expect(typed(page)).toHaveCount(0);
});

test("the way out is the letters, and then the shelf", async ({ page }) => {
  await open(page);
  await letter(page, "To the office").click();
  await press(page, "T");
  await expect(typed(page)).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(letter(page, "To the office")).toBeFocused();
  await expect(typed(page)).toHaveCount(0);
  await page.keyboard.press("Enter");
  // A key on the way out is for that, and not for the paper.
  await page.getByRole("button", { name: "Back to the letters" }).focus();
  await page.keyboard.press("Enter");
  await expect(letter(page, "To the office")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator(".con-shelf [aria-current]")).toBeVisible();
});

test("it's laid out as the keyboard under the hands is", async ({ page }) => {
  await page.addInitScript(() => {
    const rows = [["QWERTYUIOP", "azertyuiop"], ["ASDFGHJKL", "qsdfghjkl"], ["ZXCVBN", "wxcvbn"]];
    const map = new Map<string, string>(rows.flatMap(([codes, letters]) => [...codes].map((code, at) => [`Key${code}`, letters[at]] as const)));
    map.set("Semicolon", "m").set("KeyM", ",");
    Object.defineProperty(navigator, "keyboard", { value: { getLayoutMap: async () => map } });
  });
  await open(page);
  await page.keyboard.press("Enter");
  await expect(page.locator(".rib-row").first().locator("[data-key]").first()).toHaveAttribute("data-key", "a");
  await expect(page.locator(".rib-row").nth(1)).toHaveText("QSDFGHJKLM");
  const text = await onPaper(page);
  for (const char of text.slice(0, 5)) await press(page, char);
  await expect(typed(page)).toHaveCount(5);
});

test("a pad walks over the keys and presses them", async ({ page }) => {
  await page.addInitScript(() => {
    const pad = { connected: true, index: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    Object.assign(window, { pad });
    navigator.getGamepads = () => [pad] as unknown as Gamepad[];
  });
  await open(page);
  await hold(page);
  await page.evaluate(() => dispatchEvent(new Event("gamepadconnected")));
  const tap = async (button: number) => {
    for (const value of [1, 0]) {
      await page.evaluate(([button, value]) => void Object.assign((window as unknown as { pad: { buttons: object[] } }).pad.buttons[button], { pressed: value > 0.5, value }), [button, value] as const);
      // Long enough to have been looked at, and too short to have been held.
      await page.clock.runFor(40);
    }
  };
  await tap(0);
  const text = await onPaper(page);
  await expect(key(page, text[0])).toBeFocused();
  await tap(0);
  await expect(typed(page)).toHaveCount(1);
  // "the": from T to H it's down and to the right.
  expect(text.slice(0, 2)).toBe("th");
  await tap(13);
  await tap(15);
  await expect(key(page, "h")).toBeFocused();
  await tap(0);
  await expect(typed(page)).toHaveCount(2);
  await expect(page.locator(".rib [data-down]")).toHaveCount(0);
  await tap(1);
  await expect(letter(page, "On the fridge")).toBeFocused();
});

test.describe("with fingers", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  for (const [how, size] of [["upright", { width: 390, height: 844 }], ["lying down", { width: 844, height: 390 }], ["on the smallest there is", { width: 320, height: 568 }], ["on a tablet", { width: 820, height: 1180 }]] as const)
    test(`it has keys of its own, and a capital takes one of them, ${how}`, async ({ page }) => {
      await page.setViewportSize(size);
      await open(page);
      await letter(page, "To next door").tap();
      const text = await onPaper(page);
      await expect(page.locator(".rib")).toHaveAttribute("data-phase", "going");
      // It comes nearer first.
      await page.locator(".rib-stand").evaluate((stand) => Promise.all(stand.getAnimations().map((each) => each.finished)));
      const places = await page.locator(".rib-keys [data-key]").evaluateAll((keys) => keys.map((each) => {
        const { left, top, right, bottom } = each.getBoundingClientRect();
        const there = document.elementFromPoint((left + right) / 2, (top + bottom) / 2)?.closest<HTMLElement>("[data-key]");
        return { key: (each as HTMLElement).dataset.key!, free: there === each, left, top, right, bottom };
      }));
      expect(places).toHaveLength(31);
      for (const { key, free, left, top, right, bottom } of places) {
        expect(bottom - top, key).toBeGreaterThanOrEqual(43.9);
        // Ten side by side are as wide as those of any phone.
        expect(right - left, key).toBeGreaterThanOrEqual(Math.min(43.9, size.width / 10.8));
        expect(left, key).toBeGreaterThanOrEqual(0);
        expect(right, key).toBeLessThanOrEqual(size.width);
        expect(bottom, key).toBeLessThanOrEqual(size.height);
        expect(free, `something lies over ${key}`).toBe(true);
      }
      for (const char of text.slice(0, 8)) await key(page, char === "\n" ? " " : char.toLowerCase()).tap();
      await expect(typed(page)).toHaveCount(8);
      await expect(page.locator(".rib-line > [data-slip]")).toHaveCount(0);
      await expect(page.locator(".rib [data-down]")).toHaveCount(0);
      // What comes next is seen, and so is what's under it.
      const now = (await page.locator(".rib-now").boundingBox())!;
      const board = (await page.locator(".rib-board").boundingBox())!;
      expect(now.x >= board.x + board.width || now.y >= board.y + board.height).toBe(true);
      expect(now.y).toBeGreaterThan(0);
      expect(now.y + now.height).toBeLessThan((await page.locator(".rib-keys").boundingBox())!.y);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
});

test("nothing is heard until it's asked for, and at rest it does nothing", async ({ page }) => {
  await page.addInitScript(() => {
    const Own = window.AudioContext;
    Object.assign(window, { made: 0 });
    window.AudioContext = class extends Own {
      constructor(...rest: ConstructorParameters<typeof AudioContext>) {
        super(...rest);
        (window as unknown as { made: number }).made++;
      }
    };
  });
  await open(page);
  const pictures = () => page.evaluate(async () => {
    const own = window.requestAnimationFrame;
    let asked = 0;
    window.requestAnimationFrame = (then) => (asked++, own(then));
    await new Promise((done) => setTimeout(done, 600));
    window.requestAnimationFrame = own;
    return asked;
  });
  await expect.poll(pictures).toBeLessThan(3);
  await page.keyboard.press("Enter");
  const text = await onPaper(page);
  for (const char of text.slice(0, 6)) await press(page, char);
  await expect(typed(page)).toHaveCount(6);
  // While it's typed on as well: what moves by itself is moved by the browser, and stops by itself.
  await expect.poll(pictures).toBeLessThan(3);
  await expect.poll(() => page.evaluate(() => document.querySelector(".rib")!.getAnimations({ subtree: true }).filter(({ playState }) => playState === "running").length)).toBe(0);
  expect(await page.evaluate(() => (window as unknown as { made: number }).made)).toBe(0);
});

test("with less motion the paper is where it should be, and nothing flies", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await page.keyboard.press("Enter");
  const text = await onPaper(page);
  for (const char of text.slice(0, text.indexOf("\n") + 3)) await press(page, char);
  // The next letter is where all of them strike.
  await expect.poll(async () => {
    const [now, next] = await Promise.all([page.locator(".rib-now").boundingBox(), page.locator(".rib-line > :not([data-on])").first().boundingBox()]);
    return Math.abs(now!.x + now!.width / 2 - next!.x - next!.width / 2) + Math.abs(now!.y + now!.height / 2 - next!.y - next!.height / 2);
  }).toBeLessThan(4);
  expect(await page.evaluate(() => document.querySelector(".rib-hammers")!.getAnimations({ subtree: true }).length)).toBe(0);
});

test("it's readable, by day and by night", async ({ page }) => {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("about:blank");
    await open(page);
    const check = async () => expect((await new AxeBuilder({ page }).include(".rib").analyze()).violations.map(({ id, nodes }) => `${id}: ${nodes[0].html.slice(0, 120)}`)).toEqual([]);
    await check();
    await page.keyboard.press("Enter");
    const text = await onPaper(page);
    for (const char of text.slice(0, 9)) await press(page, char);
    await check();
    for (const char of text.slice(9)) await press(page, char);
    await expect(over(page)).toBeVisible();
    await check();
  }
});
