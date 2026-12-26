import { expect, test, type Page } from "@playwright/test";

import { hold } from "./clock.js";
import { go, open, road, stage } from "./hairpin.js";

const SHAPES = "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)";
type Pads = { pads: (Gamepad | null)[]; plug: (index: number, id: string, mapping: string) => void; pull: (index: number) => void; shook: number[] };
/** Controllers that nobody has touched yet. */
const withPads = (page: Page) => page.addInitScript(() => {
  const own = window as unknown as Pads;
  Object.assign(own, { pads: [], shook: [] });
  navigator.getGamepads = () => own.pads;
  own.plug = (index, id, mapping) => {
    own.pads[index] = { connected: true, index, id, mapping, timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), vibrationActuator: { playEffect: async () => void own.shook.push(index) } } as unknown as Gamepad;
    dispatchEvent(new Event("gamepadconnected"));
  };
  own.pull = (index) => {
    own.pads[index] = null;
    dispatchEvent(new Event("gamepaddisconnected"));
  };
});
const plug = (page: Page, index: number, id = SHAPES, mapping = "standard") => page.evaluate(([index, id, mapping]) => (window as unknown as Pads).plug(index, id, mapping), [index, id, mapping] as const);
const set = async (page: Page, index: number, button: number, value: number) => {
  await page.evaluate(([index, button, value]) => void Object.assign((window as unknown as Pads).pads[index]!.buttons[button], { pressed: value > 0.5, value }), [index, button, value] as const);
  await go(page, 0.2);
};
const press = async (page: Page, index: number, button: number) => {
  await set(page, index, button, 1);
  await set(page, index, button, 0);
};
const lean = (page: Page, index: number, x: number) => page.evaluate(([index, x]) => void ((window as unknown as Pads).pads[index]!.axes as number[]).splice(0, 1, x), [index, x] as const);
const together = (page: Page) => page.getByRole("radio", { name: "Together" });
const sofa = (page: Page) => page.getByRole("list", { name: "Who’s playing" });
const pane = (page: Page, index: number) => page.locator(`[data-pane="${index}"]`);
const speed = async (page: Page, index: number) => Number(await pane(page, index).locator('[data-says="speed"]').textContent());

test("a controller with shapes on it is welcomed, and told by its shapes", async ({ page }) => {
  await withPads(page);
  await open(page);
  await hold(page);
  await plug(page, 0);
  await expect(page.locator(".con-island")).toContainText("Controller connected");
  await expect(page.locator(".con-island")).toContainText("Cross chooses, and Circle goes back");
  await press(page, 0, 13);
  await expect(page.locator(".hai-top kbd")).toHaveText("Circle");
  await expect(page.locator(".hai-top kbd svg")).toBeVisible();
  // It drives, and the keys on the machine say what's on it.
  await road(page, "Lantern Way").focus();
  await press(page, 0, 0);
  await expect(stage(page)).toBeFocused();
  await expect(page.locator('[data-key="push"] kbd')).toHaveText("Cross");
  await expect(page.locator('[data-key="brake"] kbd')).toHaveText("L2");
  // The button for the menu stops it, and once more goes on.
  await go(page, 3);
  await press(page, 0, 9);
  await expect(page.getByRole("dialog", { name: "Stopped" })).toBeVisible();
  await press(page, 0, 9);
  await expect(page.getByRole("dialog", { name: "Stopped" })).toHaveCount(0);
  // Its battery is empty, and nothing goes on without it.
  await page.evaluate(() => (window as unknown as Pads).pull(0));
  await expect(page.getByRole("dialog", { name: "Stopped" })).toContainText("The controller has gone");
});

test("one the browser doesn't know has its keys where they are all the same", async ({ page }) => {
  await withPads(page);
  await open(page);
  await hold(page);
  await plug(page, 0, "054c-0ce6-DualSense Wireless Controller", "");
  await page.evaluate(() => void ((window as unknown as Pads).pads[0]!.axes as number[]).splice(0, 4, 0, 0, 0, -1, -1, 0));
  // The square is the first of its buttons, and it chooses nothing. The cross is the second.
  await press(page, 0, 0);
  await expect(road(page, "Lantern Way")).toBeFocused();
  await press(page, 0, 1);
  await expect(stage(page)).toBeFocused();
  await go(page, 7);
  await set(page, 0, 6, 1);
  await expect(page.locator('[data-key="brake"]')).toHaveAttribute("data-down");
});

test("the settings know which there are, and can shake one", async ({ page }) => {
  await withPads(page);
  await page.addInitScript(() => localStorage.setItem("bisel-consola", JSON.stringify({ version: 1, started: true, who: "vera", jobs: [], players: {} })));
  await page.goto("/bisel/samples/consola/");
  await page.locator("html[data-ready]").waitFor();
  await page.getByRole("button", { name: "Quick settings" }).click();
  const settings = page.getByRole("dialog", { name: "Quick settings" });
  await expect(settings).toContainText("Plug one in, or pair it");
  await plug(page, 0);
  await plug(page, 1);
  await expect(settings.getByRole("button", { name: "Shake it" })).toHaveCount(2);
  await page.evaluate(() => void (window as unknown as Pads).shook.splice(0));
  await settings.getByRole("button", { name: "Shake it" }).nth(1).click();
  expect(await page.evaluate(() => (window as unknown as Pads).shook)).toEqual([1]);
});

test("whoever presses a controller sits down with it, and is whoever they like", async ({ page }) => {
  await withPads(page);
  await open(page);
  await hold(page);
  await together(page).click();
  const seats = sofa(page).getByRole("button", { name: /Be somebody else/ });
  await expect(seats).toHaveCount(2);
  await expect(seats.nth(0)).toHaveAccessibleName(/^Vera, with the letters/);
  await expect(seats.nth(1)).toHaveAccessibleName(/^Teo, with the arrow keys/);
  await plug(page, 0);
  await press(page, 0, 0);
  await expect(seats.nth(0)).toHaveAccessibleName(/^Vera, with controller/);
  await expect(seats.nth(1)).toHaveAccessibleName(/^Teo, with the arrow keys/);
  await plug(page, 1);
  await press(page, 1, 2);
  await expect(seats.nth(1)).toHaveAccessibleName(/^Teo, with controller 2/);
  // Each has something of their own to drive. The one on its left is for something else, and so is a press on what they have.
  const drives = sofa(page).getByRole("button", { name: /Drive something else/ });
  await expect(drives.nth(1)).toHaveAccessibleName(/^Teo drives the single-seater/);
  await press(page, 1, 2);
  await expect(drives.nth(1)).toHaveAccessibleName(/^Teo drives the motorbike/);
  await drives.nth(1).click();
  await expect(drives.nth(1)).toHaveAccessibleName(/^Teo drives the kart/);
  await expect(drives.nth(0)).toHaveAccessibleName(/^Vera drives the single-seater/);
  // The ones on its shoulders are for being somebody else, and so is a press on the face.
  await press(page, 1, 5);
  await expect(seats.nth(1)).toHaveAccessibleName(/^Nan/);
  await seats.nth(0).click();
  await expect(seats.nth(0)).toHaveAccessibleName(/^Teo/);
  // One more on the keyboard, who then thinks better of it.
  await sofa(page).getByRole("button", { name: /^One more/ }).click();
  await expect(seats).toHaveCount(3);
  await sofa(page).getByRole("button", { name: "Vera isn’t playing" }).click();
  await expect(seats).toHaveCount(2);
  // One goes to sleep before it has begun, and the keyboard is there again.
  await page.evaluate(() => (window as unknown as Pads).pull(1));
  await expect(seats.nth(1)).toHaveAccessibleName(/with the arrow keys/);
});

test("two at one keyboard each drive their own car", async ({ page }) => {
  await open(page);
  await hold(page);
  await together(page).click();
  await road(page, "Lantern Way").click();
  await expect(page.locator(".hai-panes")).toHaveAttribute("data-shape", "beside");
  await expect(page.locator(".hai-pane .hai-place")).toHaveText(["3rd", "4th"]);
  await expect(page.locator(".hai-pressed li")).toHaveText([/Vera.*Space/, /Teo.*Enter/]);
  await expect(page.locator("[data-dot]")).toHaveCount(4);
  await page.keyboard.press("KeyC");
  // One brakes and the other doesn't.
  await go(page, 7);
  await page.keyboard.down("KeyS");
  await go(page, 1);
  expect(await speed(page, 0)).toBeLessThan((await speed(page, 1)) - 30);
  await page.keyboard.up("KeyS");
  await page.keyboard.down("ArrowDown");
  await go(page, 2);
  expect(await speed(page, 1)).toBeLessThan((await speed(page, 0)) - 30);
  await page.keyboard.up("ArrowDown");
  // One stops it for both, and whoever was still on the button for the battery doesn't start it again.
  await page.keyboard.press("Escape");
  const stopped = page.getByRole("dialog", { name: "Stopped" });
  await expect(stopped).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(stopped).toBeVisible();
  await page.clock.fastForward(1200);
  await page.keyboard.press("Enter");
  await expect(stopped).toHaveCount(0);
});

test("a controller that goes stops it for everybody, and another takes its place", async ({ page }) => {
  await withPads(page);
  await open(page);
  await hold(page);
  await together(page).click();
  for (const index of [0, 1]) {
    await plug(page, index);
    await press(page, index, 0);
  }
  await road(page, "Lantern Way").click();
  await go(page, 7);
  await press(page, 1, 3);
  await go(page, 1);
  // Only the one who asked sees it from above.
  await expect(pane(page, 1).locator('[data-says="speed"]')).toBeVisible();
  await expect(pane(page, 0).locator('[data-says="speed"]')).toHaveCount(0);
  await page.evaluate(() => (window as unknown as Pads).pull(1));
  const stopped = page.getByRole("dialog", { name: "Stopped" });
  await expect(stopped).toContainText("Teo’s controller has gone");
  await go(page, 1.2);
  await plug(page, 2);
  await press(page, 2, 0);
  await expect(stopped).toContainText("It waits");
  await press(page, 2, 0);
  await expect(stopped).toHaveCount(0);
  await go(page, 6);
  const before = await speed(page, 1);
  expect(before).toBeGreaterThan(60);
  await set(page, 2, 6, 1);
  await go(page, 1);
  expect(await speed(page, 1)).toBeLessThan(before - 40);
});

test("a race of three is driven to its end, and everybody's laps are their own", async ({ page }) => {
  test.slow();
  await withPads(page);
  await open(page);
  await hold(page);
  await together(page).click();
  for (const index of [0, 1, 2]) {
    await plug(page, index);
    await press(page, index, 0);
  }
  await road(page, "Lantern Way").click();
  await expect(page.locator(".hai-panes")).toHaveAttribute("data-shape", "quarters");
  await expect(page.locator(".hai-spare .hai-map")).toBeVisible();
  // The first of them lets go of everything, and the others hold the wheel a little to one side: all of them get there.
  await lean(page, 1, 0.2);
  await lean(page, 2, -0.2);
  const over = page.getByRole("dialog", { name: "That’s the race" });
  for (let tries = 0; tries < 26 && !(await over.isVisible()); tries++) await go(page, 10);
  await expect(over.getByRole("listitem")).toHaveCount(4);
  await expect(over.locator("[data-me]")).toHaveCount(3);
  await expect(over.getByRole("heading")).toContainText("wins");
  await expect(page.locator(".hai-home")).toHaveCount(3);
  const { players } = await page.evaluate(() => JSON.parse(localStorage.getItem("bisel-consola")!));
  for (const who of ["vera", "teo", "nan"]) {
    expect(players[who].laps.lantern, who).toBeGreaterThan(20);
    expect(players[who].won.sofa, who).toBeTruthy();
  }
  expect(players.guest.laps?.lantern).toBeUndefined();
  await page.clock.fastForward(1200);
  await press(page, 2, 0);
  await expect(over).toHaveCount(0);
  await expect(page.locator("[data-pane]")).toHaveCount(3);
});

test.describe("on a phone", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  for (const [how, size, shape] of [["upright", { width: 390, height: 844 }, "over"], ["lying down", { width: 844, height: 390 }, "beside"], ["the smallest there is", { width: 320, height: 568 }, "over"]] as const)
    test(`a finger and a controller share it, ${how}`, async ({ page }) => {
      await page.setViewportSize(size);
      await withPads(page);
      await page.addInitScript(() => {
        const own = window.matchMedia;
        window.matchMedia = (query) => (query === "(pointer: coarse)" ? ({ matches: true, addEventListener() {}, removeEventListener() {} } as unknown as MediaQueryList) : own.call(window, query));
      });
      await open(page);
      await hold(page);
      await together(page).click();
      await expect(sofa(page)).toContainText("It takes two");
      await plug(page, 0);
      await press(page, 0, 0);
      await expect(sofa(page).getByRole("button", { name: /with a finger/ })).toBeVisible();
      // All of what's asked fits, and each is as large as a finger.
      for (const each of await page.locator(".hai-sofa button, .hai-book .con-song").all()) {
        const box = (await each.boundingBox())!;
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(43.9);
        expect(box.y + box.height).toBeLessThanOrEqual(size.height);
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(size.width);
      }
      await road(page, "Lantern Way").click();
      await expect(page.locator(".hai-panes")).toHaveAttribute("data-shape", shape);
      await expect(page.locator(".hai-groove")).toBeVisible();
      await go(page, 7);
      await page.locator('[data-key="brake"]').dispatchEvent("pointerdown", { pointerId: 4, pointerType: "touch", button: 0, bubbles: true });
      await go(page, 0.2);
      await expect(page.locator('[data-key="brake"]')).toHaveAttribute("data-down");
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
});
