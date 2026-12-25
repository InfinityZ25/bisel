import { expect, test, type Page } from "@playwright/test";

/* What the house promises about itself: that the name in the window can be read, that what's pressed answers at once, that a room is a room all the way down, and that the film goes along wherever it's taken. */

const [PHONE, SMALL, DESK, LOW] = [{ width: 390, height: 844 }, { width: 320, height: 568 }, { width: 1280, height: 800 }, { width: 1366, height: 640 }];
const open = async (page: Page, hash = "", size = DESK) => {
  await page.setViewportSize(size);
  await page.goto(`/bisel/samples/nocturne/${hash}`);
  await page.locator("html[data-ready]").waitFor();
};
/** With a clock that can be sent on ahead. */
const openAt = async (page: Page, hash = "", size = DESK) => {
  await page.clock.install({ time: new Date("2026-11-16T21:00:00Z") });
  await open(page, hash, size);
};
/** From here on time only goes when it's sent: a slow machine would get to the end of a chapter by itself, or of an interval, while it looks for a button. */
const hold = async (page: Page) => page.clock.pauseAt((await page.evaluate(() => Date.now())) + 2000);
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
const reel = (page: Page) => page.getByRole("slider", { name: /^Where you are in/ });
const second = (page: Page) => reel(page).evaluate((input: HTMLInputElement) => Number(input.value));
const room = (page: Page) => page.locator(".noct-room");
const running = async (page: Page) => {
  await expect(button(page, "Pause")).toBeVisible();
  await expect(page.locator(".noct-room .noct-sheet")).toHaveCount(1);
};

/** Letter by letter: how much of it is behind something, in hundredths, and how much of the rest is hard to tell from what's behind it. */
async function lettersIn(page: Page) {
  const shot = async (css: string) => {
    const tag = await page.addStyleTag({ content: `${css}.noct-top{visibility:hidden}.noct-still{transition:none!important}` });
    // Safari's engine puts a page on the screen a piece at a time, so it's looked at until it's the same twice.
    let [it, before] = ["", "-"];
    const clip = (await page.locator(".noct-window").boundingBox())!;
    for (let look = 0; look < 12 && it !== before; look++) {
      await page.waitForTimeout(60);
      [before, it] = [it, (await page.screenshot({ scale: "css", clip })).toString("base64")];
    }
    await tag.evaluate((element: HTMLElement) => element.remove());
    return it;
  };
  const pink = ".noct-name{color:#ff00ff!important;text-shadow:none!important}";
  const shots = [await shot(pink), await shot(`${pink}.noct-still:is(.bisel-scene-layer:last-child *){visibility:hidden}`), await shot(".noct-name{visibility:hidden}")];
  return page.evaluate(async (all) => {
    const read = async (it: string) => {
      const image = new Image();
      image.src = `data:image/png;base64,${it}`;
      await image.decode();
      const canvas = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height });
      const pen = canvas.getContext("2d", { willReadFrequently: true })!;
      pen.drawImage(image, 0, 0);
      return pen.getImageData(0, 0, canvas.width, canvas.height);
    };
    const [covered, bare, behind] = await Promise.all(all.map(read));
    const window_ = document.querySelector(".noct-window")!.getBoundingClientRect();
    const name = document.querySelector<HTMLElement>(".noct-name")!;
    const light = (ink: number[]) => {
      const [red, green, blue] = ink.map((value) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    };
    const mine = light(getComputedStyle(name).color.match(/[\d.]+/g)!.slice(0, 3).map(Number));
    const at = ({ data, width }: ImageData, x: number, y: number) => [...data.subarray((y * width + x) * 4, (y * width + x) * 4 + 3)];
    const isPink = ([red, green, blue]: number[]) => red > 128 && blue > 128 && green < 128;
    const said: { letter: string; covered: number; poor: number }[] = [];
    const walk = document.createTreeWalker(name, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const node = walk.currentNode as Text;
      if (!node.parentElement!.offsetWidth) continue;
      for (let index = 0; index < node.length; index++) {
        if (!node.data[index].trim()) continue;
        const range = document.createRange();
        range.setStart(node, index);
        range.setEnd(node, index + 1);
        const box = range.getBoundingClientRect();
        let [whole, seen, poor] = [0, 0, 0];
        for (let y = Math.max(0, Math.floor(box.top - window_.top)); y < Math.min(bare.height, box.bottom - window_.top); y++) for (let x = Math.max(0, Math.floor(box.left - window_.left)); x < Math.min(bare.width, box.right - window_.left); x++) {
          if (!isPink(at(bare, x, y))) continue;
          whole++;
          if (!isPink(at(covered, x, y))) continue;
          seen++;
          const other = light(at(behind, x, y));
          if ((Math.max(mine, other) + 0.05) / (Math.min(mine, other) + 0.05) < 3) poor++;
        }
        said.push({ letter: node.data[index], covered: Math.round((1 - seen / Math.max(1, whole)) * 100), poor: Math.round((poor / Math.max(1, seen)) * 100) });
      }
    }
    return said;
  }, shots);
}

for (const [film, title] of Object.entries({ delayed: "The 23:10, Delayed", east: "Fourth Floor, Facing East", keeper: "The Keeper’s Arithmetic", lamp: "The Lamp Was Left On", water: "Low Water", king: "The Cardboard King" })) {
  test(`${title} can be read in the window, whatever stands in front of it`, async ({ page }) => {
    test.slow();
    await page.addInitScript((id) => localStorage.setItem("bisel-nocturne", JSON.stringify({ version: 1, who: "a", profiles: [{ id: "a", name: "Wren Halloran", watched: { [id]: { at: 60, done: false, turn: 3 } } }] })), film);
    for (const size of [DESK, PHONE, SMALL]) {
      await open(page, "", size);
      await expect(page.locator("#noct-window")).toContainText(title.split(" ")[0]);
      await expect(page.locator(".noct-window .noct-still[data-here]")).toHaveCount(2);
      const letters = await lettersIn(page);
      expect(letters.map(({ letter }) => letter).join("")).toBe(title.replaceAll(" ", ""));
      const where = `at ${size.width} wide`;
      // Behind something, but never more than a fifth of any letter. And what's left of it stands out three to one, but for its edges.
      expect(letters.filter(({ covered }) => covered > 20), where).toEqual([]);
      expect(letters.filter(({ poor }) => poor > 6), where).toEqual([]);
    }
  });
}

test("the picture is on its way at the first press, whatever is still being fetched, and can be sent back", async ({ page }) => {
  // The page it's for and the room never get here.
  await page.route(/\/(foyer|room)[^/]*\.(js|tsx)/, () => {});
  await open(page);
  const poster = page.locator('.noct-row [data-film="king"]').first();
  await poster.scrollIntoViewIfNeeded();
  await expect(poster.locator("img")).toBeVisible();
  const frames = page.evaluate(() => new Promise<number>((done) => addEventListener("click", (event) => {
    const from = (event.target as Element).closest(".noct-card")!.querySelector(".noct-poster")!.getBoundingClientRect();
    let count = 0;
    const look = () => {
      count++;
      const at = document.querySelector(".noct-sheet")?.getBoundingClientRect();
      if (at && Math.hypot(at.left - from.left, at.top - from.top) > 1) done(count);
      else if (count > 200) done(count);
      else requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, { once: true, capture: true })));
  await poster.click();
  // Eighty milliseconds, for a machine that keeps up.
  expect(await frames).toBeLessThanOrEqual(5);
  await expect(page.locator(".noct-sheet")).toHaveCount(1);
  // Pressed twice it's still pressed once: one step back is all the way back.
  await poster.dispatchEvent("click");
  await page.keyboard.press("Escape");
  await expect(page.locator(".noct-sheet")).toHaveCount(0);
  await expect(poster.locator(".noct-poster")).toBeVisible();
});

test("every way in brings the picture along, and the rail stays shut on the way out", async ({ page }) => {
  // Four pages, one after the other.
  test.slow();
  await open(page);
  // From the window, by the way that isn't to watch it. From where a chapter begins. From the list.
  const ways: [hash: string, press: () => Promise<void>, from: string][] = [
    ["", () => page.getByRole("link", { name: "About it" }).click(), ".noct-window"],
    ["", () => page.locator(".noct-onward .noct-chapter").nth(1).click(), ".noct-chapter-still"],
    ["#list", () => button(page, "Start the evening").click(), ".noct-poster"],
  ];
  for (const [hash, press, from] of ways) {
    // Something can be seen before it can be pressed.
    await open(page, hash);
    await expect(page.locator(`.noct-shelf ${from}`).first()).toBeVisible();
    await press();
    // Out of what was pressed, whose place is empty until it's back.
    await expect(page.locator(`.noct-shelf ${from}[data-out]`)).toHaveCount(1);
    await expect(page.locator(".noct-sheet")).toHaveCount(1);
    await page.goBack();
    await expect(page.locator(".noct-shelf [data-out]")).toHaveCount(0);
  }
  await open(page, "#browse");
  const rail = page.locator(".bisel-places-rail");
  await expect(button(page, /^Low Water/)).toBeVisible();
  const closed = (await rail.boundingBox())!;
  await button(page, /^Low Water/).click();
  const back = button(page, "Back to the shelf");
  await expect(back).toBeVisible();
  expect((await back.boundingBox())!.x).toBeGreaterThan(closed.x + closed.width);
  await back.click();
  await expect(page.locator(".noct-foyer")).toHaveCount(0);
  await page.waitForTimeout(400);
  expect((await rail.boundingBox())!.width).toBeCloseTo(closed.width, 0);
});

test("a shelf has arrows when there's more of it than can be seen, and they go as far as can be seen", async ({ page }) => {
  await open(page);
  const row = (name: string | RegExp) => page.locator(".noct-posters").filter({ has: page.getByRole("heading", { name }) });
  await expect(row("In the building tonight").locator(".noct-card")).toHaveCount(6);
  await expect(row("In the building tonight").getByRole("button", { name: "Along the shelf", exact: true })).toHaveCount(0);
  const long = row(/^Because you stayed/);
  const [on, back] = [long.getByRole("button", { name: "Along the shelf", exact: true }), long.getByRole("button", { name: "Back along the shelf" })];
  const at = () => long.locator(".bisel-carousel-scroller").evaluate((it) => Math.round(it.scrollLeft));
  await on.scrollIntoViewIfNeeded();
  await expect(back).toHaveAttribute("aria-disabled", "true");
  await on.click();
  await expect.poll(at).toBeGreaterThan(100);
  await expect(back).not.toHaveAttribute("aria-disabled", "true");
  await expect(on).toHaveAttribute("aria-disabled", "true");
  await back.click();
  await expect.poll(at).toBeLessThan(2);
});

test("whoever has had hold of the film, the keys are still for the room", async ({ page }) => {
  await openAt(page, "#watch/keeper?at=10");
  await page.clock.runFor(800);
  await running(page);
  const box = (await page.locator(".noct-reel").boundingBox())!;
  await page.mouse.move(box.x + 100, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + 10, { steps: 4 });
  await page.mouse.up();
  await expect(room(page)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(page.locator(".noct-said")).toHaveText(/%$/);
  // On the reel by the keys, an arrow says what it does and does it once.
  await page.keyboard.press("k");
  await page.clock.runFor(100);
  const before = await second(page);
  await reel(page).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".noct-said")).toHaveText("+5");
  await page.clock.runFor(100);
  expect(Math.abs((await second(page)) - before - 5)).toBeLessThan(1);
  // A button that's been pressed with a pointer doesn't keep the space bar.
  await button(page, "Ten seconds on").click();
  await page.clock.runFor(100);
  const further = await second(page);
  await page.keyboard.press(" ");
  await running(page);
  await page.keyboard.press(" ");
  await expect(button(page, "Play")).toBeVisible();
  expect((await second(page)) - further).toBeLessThan(3);
});

test("the sleep timer goes along into the corner, and leaves a moon on", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", ({ message }) => errors.push(message));
  // Its chapter ends at 2:13.
  await openAt(page, "#watch/keeper?at=115");
  await page.clock.runFor(800);
  await running(page);
  await hold(page);
  await button(page, "Sleep timer").click();
  await page.clock.runFor(300);
  await page.getByText("At the end of the chapter").click();
  await page.clock.runFor(300);
  await button(page, "Into the corner").click();
  await page.clock.runFor(900);
  const corner = page.getByRole("group", { name: "The Keeper’s Arithmetic, in the corner" });
  const dark = () => corner.locator(".noct-dark").evaluate((it) => Number(getComputedStyle(it).opacity));
  await expect.poll(async () => (await page.clock.runFor(500), dark())).toBeGreaterThan(0.4);
  await expect.poll(async () => (await page.clock.runFor(1000), corner.locator(".noct-night-moon").count()), { timeout: 60_000, intervals: [100] }).toBe(1);
  await expect(page.getByText(/^The Keeper’s Arithmetic has stopped, and kept your place at 2:13/)).toHaveCount(1);
  // What's in the corner isn't in the window as well, and nothing in the window was changed while it was looked at.
  await expect(page.locator("#noct-window")).toContainText("The Lamp");
  await corner.getByRole("button", { name: "Play" }).click();
  await page.clock.runFor(900);
  await expect(corner.locator(".noct-night-moon")).toHaveCount(0);
  await expect.poll(async () => (await page.clock.runFor(200), dark())).toBeLessThan(0.05);
  expect(errors).toEqual([]);
});

test("on a phone the seats go all the way down, and the whole screen is the whole screen", async ({ page }) => {
  // As it is where a page can't have the whole screen, or turn it.
  await page.addInitScript(() => void Reflect.deleteProperty(Element.prototype, "requestFullscreen"));
  await open(page, "#watch/water?at=60", PHONE);
  await running(page);
  const all = (await room(page).boundingBox())!;
  const stalls = (await page.locator(".noct-stalls").boundingBox())!;
  expect(stalls.y + stalls.height).toBeGreaterThanOrEqual(all.y + all.height - 1);
  const upright = (await page.locator(".noct-screen").last().boundingBox())!;
  await button(page, "The whole screen").click();
  await expect(room(page)).toHaveAttribute("data-full", "true");
  await expect.poll(async () => Math.round((await page.locator(".noct-room .noct-screen").boundingBox())!.height)).toBeGreaterThan(700);
  const turned = (await page.locator(".noct-room .noct-screen").boundingBox())!;
  expect(turned.width * turned.height).toBeGreaterThan(upright.width * upright.height * 3);
  // A hand goes along it the way it lies.
  const box = (await page.locator(".noct-reel").boundingBox())!;
  expect(box.height).toBeGreaterThan(box.width);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect.poll(() => second(page)).toBeGreaterThan(110);
  expect(await second(page)).toBeLessThan(122);
  await button(page, "Back to the room").click();
  await expect(room(page)).not.toHaveAttribute("data-full", "true");
});

test("nobody talks in front of the subtitles, however small the room is", async ({ page }) => {
  test.slow();
  for (const size of [DESK, LOW, PHONE, SMALL]) for (const at of [57.6, 180.6]) {
    await page.goto("about:blank");
    await open(page, `#watch/delayed?at=${at}`, size);
    // What's said doesn't stay: it's looked at from in here, for as long as it's there, and by the end of it everything has made way.
    const over = await page.evaluate(() => new Promise<number>((done) => {
      let last: number | null = null;
      const look = () => {
        const [words, says] = [".noct-subtitles span", ".noct-says"].map((what) => document.querySelector(what)?.getBoundingClientRect());
        if (words && says) last = Math.min(words.bottom - says.top, says.bottom - words.top, words.right - says.left, says.right - words.left);
        else if (last !== null) return done(last);
        requestAnimationFrame(look);
      };
      look();
    }));
    expect(over, `at ${size.width} wide, ${at} in`).toBeLessThanOrEqual(0);
  }
});

test("on the narrowest phone a film on the list has its whole name, and its ways are in the menu", async ({ page }) => {
  await open(page, "#list", SMALL);
  const row = page.getByRole("listitem").filter({ hasText: "The Keeper’s Arithmetic" }).first();
  await expect(row.getByRole("button", { name: "Watch The Keeper’s Arithmetic" })).toBeHidden();
  await row.getByRole("button", { name: "More about The Keeper’s Arithmetic" }).click();
  await page.getByRole("menuitem", { name: "Watch" }).click();
  await running(page);
});

test("an evening has an interval, and the lights go down for what's next", async ({ page }) => {
  await openAt(page, "#list");
  await page.clock.runFor(500);
  const programme = page.getByRole("complementary", { name: "Tonight’s programme" });
  await expect(programme.getByRole("listitem")).toHaveCount(3);
  await button(page, "Start the evening").click();
  await page.clock.runFor(1200);
  await running(page);
  await hold(page);
  // It's 3:36 long. Nine tenths and twenty seconds leave less than two.
  await page.keyboard.press("9");
  for (let step = 0; step < 4; step++) await page.keyboard.press("ArrowRight");
  await page.clock.runFor(2000);
  await expect(page.getByText("Interval", { exact: true })).toBeVisible();
  await expect(page.getByText("Then The Cardboard King")).toBeVisible();
  await expect(room(page)).toHaveAttribute("data-lights", "up");
  await button(page, "Hold on").click();
  // Somebody's still in the queue for ices.
  await page.clock.runFor(1000);
  await expect(page.getByText("Interval", { exact: true })).toBeVisible();
  await expect(button(page, "Ready")).toBeVisible();
  await button(page, "Now").click();
  await page.clock.runFor(1200);
  await expect(page.getByRole("heading", { level: 1, name: "The Cardboard King" })).toBeVisible();
  await running(page);
  await expect(room(page)).toHaveAttribute("data-lights", "down");
});
