import { expect, test, type Page } from "@playwright/test";

import { hold } from "./clock.js";
import { go, open, road, stage } from "./hairpin.js";

const kept = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("bisel-consola")!).players.vera);
const speed = async (page: Page) => Number(await page.locator('[data-says="speed"]').textContent());
const drives = (page: Page, name: string) => page.getByRole("radiogroup", { name: "What you drive" }).getByRole("radio", { name: new RegExp(`^${name}`) });
const time = (page: Page) => page.locator('[data-says="time"]').textContent();

test("a road is chosen, it's counted in, and the arrows drive", async ({ page }) => {
  await open(page);
  await hold(page);
  await page.keyboard.press("Enter");
  await expect(stage(page)).toBeFocused();
  // Down to the road first, and nobody goes before it's time.
  await go(page, 2.4);
  await expect(page.locator(".hai-place")).toHaveText("4th");
  await expect(page.locator(".con-counting")).toHaveText("3");
  expect(await time(page)).toBe("0:00.0");
  await page.keyboard.press("KeyC");
  await page.keyboard.down("ArrowUp");
  await go(page, 4.5);
  await expect(page.locator(".con-counting")).toHaveCount(0);
  expect(await speed(page)).toBeGreaterThan(90);
  // One key is let go and another held.
  await page.keyboard.up("ArrowUp");
  await page.keyboard.down("ArrowDown");
  await expect(page.locator('[data-key="brake"]')).not.toHaveAttribute("data-down");
  await go(page, 0.3);
  await expect(page.locator('[data-key="brake"]')).toHaveAttribute("data-down");
  const slower = await speed(page);
  await go(page, 0.5);
  expect(await speed(page)).toBeLessThan(slower);
  await page.keyboard.up("ArrowDown");
});

test("whoever's off before the page has said how large it is drives all the same", async ({ page }) => {
  const noise: string[] = [];
  page.on("pageerror", ({ message }) => noise.push(message));
  // On a slow machine it says so late. Here it's when we say.
  await page.addInitScript(() => {
    const own = window as unknown as { sized: boolean; size: () => void };
    const late: (() => void)[] = [];
    const Observer = ResizeObserver;
    window.ResizeObserver = class extends Observer {
      constructor(told: ResizeObserverCallback) {
        super((all, self) => {
          if (own.sized || !all.some(({ target }) => target.matches(".hai-road"))) told(all, self);
          else late.push(() => told(all, self));
        });
      }
    };
    own.size = () => {
      own.sized = true;
      late.splice(0).forEach((each) => each());
    };
  });
  await open(page);
  await hold(page);
  await page.keyboard.press("Enter");
  await expect(stage(page)).toBeFocused();
  await go(page, 1);
  await page.evaluate(() => (window as unknown as { size: () => void }).size());
  // From above it's said how fast.
  await page.keyboard.press("KeyC");
  await page.keyboard.down("ArrowUp");
  await go(page, 6);
  expect(await speed(page)).toBeGreaterThan(90);
  expect(noise).toEqual([]);
});

test("what you drive is chosen with a press or the arrows, and is there again the next time", async ({ page }) => {
  await open(page);
  await hold(page);
  await expect(drives(page, "Single-seater")).toBeChecked();
  await expect(page.locator(".hai-rides canvas[data-drawn]")).toHaveCount(5);
  // It's looked at from close by, until they look at a road again.
  await drives(page, "Motorbike").click();
  await expect(drives(page, "Motorbike")).toBeChecked();
  await expect(page.locator(".hai-garage")).toContainText("First away, and fits any gap");
  await expect(page.locator(".hai-haze")).toHaveAttribute("data-near");
  await road(page, "Pell Harbour").focus();
  await expect(page.locator(".hai-haze")).not.toHaveAttribute("data-near");
  await drives(page, "Motorbike").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(drives(page, "Monster truck")).toBeChecked();
  await expect(drives(page, "Monster truck")).toBeFocused();
  expect((await kept(page)).ride).toBe("truck");
  await page.clock.resume();
  await page.reload();
  await expect(drives(page, "Monster truck")).toBeChecked();
  await expect(road(page, "Lantern Way")).toBeFocused();
});

test("it waits for whoever has to answer the door, and counts them back in", async ({ page }) => {
  await open(page);
  await hold(page);
  await road(page, "Pell Harbour").click();
  await go(page, 7);
  const before = await time(page);
  expect(before).not.toBe("0:00.0");
  await page.keyboard.press("Escape");
  const stopped = page.getByRole("dialog", { name: "Stopped" });
  await expect(stopped).toContainText("Pell Harbour");
  await expect(page.locator(":focus")).toHaveText("Carry on");
  await page.clock.fastForward(60_000);
  await page.keyboard.press("Enter");
  await go(page, 0.3);
  await expect(page.locator(".con-counting")).toHaveText("3");
  expect(await time(page)).toBe(before);
  await go(page, 3.6);
  expect(await time(page)).not.toBe(before);
  // Somebody goes to another tab, and it waits for them as well. The way out is the roads, and then the shelf.
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(stopped).toBeVisible();
  await page.evaluate(() => {
    delete (document as unknown as { hidden?: boolean }).hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.resume();
  await stopped.getByRole("button", { name: "Roads" }).click();
  await expect(road(page, "Pell Harbour")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator(".con-shelf [aria-current]")).toBeVisible();
});

test("a race is driven to its end, and says how everybody did", async ({ page }) => {
  test.slow();
  await open(page);
  await hold(page);
  await drives(page, "Motorbike").click();
  await road(page, "Lantern Way").click();
  // Nobody touches a thing: it goes by itself, and along with the road as well as that can be done without looking.
  const over = page.getByRole("dialog", { name: "That’s the race" });
  for (let tries = 0; tries < 20 && !(await over.isVisible()); tries++) await go(page, 10);
  await expect(over).toBeVisible();
  await expect(over.getByRole("listitem")).toHaveCount(4);
  await expect(over.locator("[data-me]")).toContainText("Vera");
  await expect(page.locator(":focus")).toHaveText("Again");
  const { laps, paths, rode } = await kept(page);
  expect(laps.lantern).toBeGreaterThan(20);
  expect(rode.lantern).toBe("bike");
  expect(paths.lantern.length).toBeGreaterThan(200);
  await expect(over).toContainText(laps.lantern.toFixed(2));
  // Then it stands still again, and the road has their time on it.
  await over.getByRole("button", { name: "Roads" }).click();
  await expect(road(page, "Lantern Way")).toContainText(laps.lantern.toFixed(2));
});

test("on your own it's Nan you're after, and then yourself", async ({ page }) => {
  test.slow();
  await open(page);
  await hold(page);
  await page.getByRole("radio", { name: "Alone" }).click();
  await road(page, "Lantern Way").click();
  await go(page, 8.5);
  await expect(page.locator(".hai-place")).toHaveCount(0);
  await expect(page.locator("[data-tag]")).toHaveText("Nan");
  await expect(page.locator("[data-dot]")).toHaveCount(2);
  await page.keyboard.press("Escape");
  const laps = page.getByRole("dialog", { name: "Stopped" }).getByRole("listitem");
  await expect(laps.first()).toContainText("Nan27.48");
  await expect(laps.filter({ hasText: "Vera" })).toContainText("nothing yet");
  // The first lap of theirs is their best, and from then on it's that one that goes round with them, under their own name.
  await page.keyboard.press("Enter");
  for (let tries = 0; tries < 20 && !(await page.locator(".hai-flash").count()); tries++) await go(page, 2.5);
  await expect(page.locator(".hai-flash")).toContainText("Your first, and so your best");
  await expect(page.locator("[data-tag]")).toHaveText("You");
  await expect(page.locator("[data-dot]")).toHaveCount(2);
  await page.clock.resume();
  await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem("bisel-consola")!);
    Object.assign(save.players.vera, { laps: { lantern: 40 }, paths: { lantern: Array.from({ length: 400 }, (_, index) => (index % 2 ? 0 : index * 25)) } });
    localStorage.setItem("bisel-consola", JSON.stringify(save));
  });
  await page.reload();
  await expect(road(page, "Lantern Way")).toContainText("40.00");
  await page.getByRole("radio", { name: "Alone" }).click();
  await road(page, "Lantern Way").click();
  await expect(page.locator("[data-tag]")).toHaveText("You");
});

test("a pad drives it, and its other keys look and stop", async ({ page }) => {
  await page.addInitScript(() => {
    const pad = { connected: true, index: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    Object.assign(window, { pad });
    navigator.getGamepads = () => [pad] as unknown as Gamepad[];
  });
  await open(page);
  await hold(page);
  await page.evaluate(() => dispatchEvent(new Event("gamepadconnected")));
  const set = async (button: number, value: number) => {
    await page.evaluate(([button, value]) => void Object.assign((window as unknown as { pad: { buttons: object[] } }).pad.buttons[button], { pressed: value > 0.5, value }), [button, value] as const);
    await go(page, 0.2);
  };
  await set(0, 1);
  await set(0, 0);
  await expect(stage(page)).toBeFocused();
  await set(3, 1);
  await set(3, 0);
  await expect(page.getByRole("button", { name: "See it from behind" })).toBeVisible();
  await set(7, 1);
  await go(page, 7);
  expect(await speed(page)).toBeGreaterThan(90);
  await page.evaluate(() => void ((window as unknown as { pad: { axes: number[] } }).pad.axes[0] = -1));
  await go(page, 0.2);
  await expect(page.locator(".hai-lever")).toHaveAttribute("style", /-50/);
  await set(6, 1);
  await expect(page.locator('[data-key="brake"]')).toHaveAttribute("data-down");
  await set(1, 1);
  await expect(page.getByRole("dialog", { name: "Stopped" })).toBeVisible();
});

test.describe("with fingers", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  const finger = (page: Page, id: number, type: "pointerdown" | "pointermove" | "pointerup", x: number, y: number) =>
    page.evaluate(([id, type, x, y]) => void (document.elementFromPoint(x, y) ?? document.body).dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: "touch", clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: type === "pointerup" ? 0 : 1 })), [id, type, x, y] as const);

  for (const [how, size] of [["upright", { width: 390, height: 844 }], ["lying down", { width: 844, height: 390 }], ["on the smallest there is", { width: 320, height: 568 }]] as const)
    test(`one steers while another brakes, ${how}`, async ({ page }) => {
      await page.setViewportSize(size);
      await open(page);
      await hold(page);
      // Before that all of what's asked fits, and each is as large as a finger.
      for (const each of await page.locator(".hai-book .con-song, .hai-book [role=radio], .hai-book .con-hearing button").all()) {
        const { x, y, width, height } = (await each.boundingBox())!;
        expect(Math.min(width, height)).toBeGreaterThanOrEqual(35.9);
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x + width).toBeLessThanOrEqual(size.width);
        expect(y + height).toBeLessThanOrEqual(size.height);
      }
      await road(page, "Lantern Way").click();
      await go(page, 7);
      for (const each of [".hai-groove", '[data-key="brake"]', '[data-key="push"]']) {
        const { x, y, width, height } = (await page.locator(each).boundingBox())!;
        expect(Math.min(width, height)).toBeGreaterThanOrEqual(43.9);
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x + width).toBeLessThanOrEqual(size.width);
        expect(y + height).toBeLessThanOrEqual(size.height);
      }
      const groove = (await page.locator(".hai-groove").boundingBox())!;
      const brake = (await page.locator('[data-key="brake"]').boundingBox())!;
      const middle = [groove.x + groove.width / 2, groove.y + groove.height / 2] as const;
      await finger(page, 1, "pointerdown", ...middle);
      await finger(page, 1, "pointermove", groove.x + groove.width - 4, middle[1]);
      await go(page, 0.1);
      await expect(page.locator(".hai-lever")).toHaveAttribute("style", /translateX\(50/);
      await finger(page, 2, "pointerdown", brake.x + brake.width / 2, brake.y + brake.height / 2);
      await go(page, 0.1);
      await expect(page.locator('[data-key="brake"]')).toHaveAttribute("data-down");
      await expect(page.locator(".hai-lever")).toHaveAttribute("style", /translateX\(50/);
      await finger(page, 2, "pointerup", 5, 5);
      await finger(page, 1, "pointerup", 5, 5);
      await go(page, 0.1);
      await expect(page.locator('[data-key="brake"]')).not.toHaveAttribute("data-down");
      await expect(page.locator(".hai-lever")).toHaveAttribute("style", /translateX\(-?0/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
});

test("the road is really there, by day and by night", async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 640, height: 480 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto("about:blank");
    await open(page, { drawn: true });
    // Each of what there is to drive is a picture of its own, on nothing.
    const rides = () => page.locator(".hai-rides canvas").evaluateAll((all) => all.map((canvas) => {
      const { width, height } = canvas as HTMLCanvasElement;
      const { data } = (canvas as HTMLCanvasElement).getContext("2d")!.getImageData(0, 0, width, height);
      let [filled, sum] = [0, 0];
      for (let index = 0; index < data.length; index += 4) if (data[index + 3] > 127) [filled, sum] = [filled + 1, (sum * 31 + index + data[index]) % 1e9];
      return { filled: filled / (width * height), sum };
    }));
    // They're asked for once the road can be drawn, and are there a picture later.
    await expect.poll(async () => new Set((await rides()).map(({ sum }) => sum)).size).toBe(5);
    for (const { filled } of await rides()) {
      expect(filled).toBeGreaterThan(0.08);
      expect(filled).toBeLessThan(0.8);
    }
    await road(page, "Lantern Way").click();
    await expect.poll(() => time(page), { timeout: 60_000 }).not.toBe("0:00.0");
    // In the same picture as it was drawn in: afterwards there's nothing left to read.
    const seen = await page.evaluate(() => new Promise<{ colours: number; light: number }>((done) => requestAnimationFrame(() => {
      const small = Object.assign(document.createElement("canvas"), { width: 64, height: 48 }).getContext("2d")!;
      small.drawImage(document.querySelector<HTMLCanvasElement>(".hai-road")!, 0, 0, 64, 48);
      const { data } = small.getImageData(0, 0, 64, 48);
      const colours = new Set<number>();
      let light = 0;
      for (let index = 0; index < data.length; index += 4) {
        colours.add(((data[index] >> 3) << 10) | ((data[index + 1] >> 3) << 5) | (data[index + 2] >> 3));
        light += (data[index] + data[index + 1] + data[index + 2]) / 765;
      }
      done({ colours: colours.size, light: light / (data.length / 4) });
    })));
    expect(seen.colours).toBeGreaterThan(60);
    if (colorScheme === "light") expect(seen.light).toBeGreaterThan(0.4);
    else expect(seen.light).toBeLessThan(0.3);
  }
});

test("at rest it does nothing, and neither does it while it waits", async ({ page }) => {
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
  await drives(page, "Kart").click();
  await expect.poll(pictures).toBeLessThan(3);
  await road(page, "Tamsin Pass").click();
  await expect(stage(page)).toBeFocused();
  await page.keyboard.press("KeyP");
  await expect(page.getByRole("dialog", { name: "Stopped" })).toBeVisible();
  await expect.poll(pictures).toBeLessThan(3);
});

test("without WebGL it says so, and the shelf is one press away", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("bisel-consola", JSON.stringify({ version: 1, started: true, who: "vera", jobs: [], players: {} }));
    const get = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) => unknown;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind.startsWith("webgl") ? null : get.call(this, kind, ...rest);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto("/bisel/samples/consola/#hairpin");
  await expect(page.getByRole("alert")).toContainText("There’s no road here");
  await expect(page.locator(":focus")).toHaveText("Back to the shelf");
  await page.keyboard.press("Enter");
  await expect(page.locator(".con-shelf [aria-current]")).toBeVisible();
});
