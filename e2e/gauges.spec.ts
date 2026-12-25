import { expect, test, type Locator, type Page } from "@playwright/test";

const open = async (page: Page, slug: string) => {
  await page.goto(`/bisel/components/${slug}/`);
  await page.locator("html[data-ready]").waitFor();
};
const demo = (page: Page, name: string) => page.locator(`[data-demo="${name}"]`);
/** Where something is once it's in view, with its middle. */
const place = async (it: Locator) => {
  await it.scrollIntoViewIfNeeded();
  const box = (await it.boundingBox())!;
  return { ...box, cx: box.x + box.width / 2, cy: box.y + box.height / 2 };
};
/** How far something is turned, in degrees, or how far along it is, as it's drawn now. */
const drawn = (it: Locator) => it.evaluate((element) => {
  const { a, b, e, f, m23, m33 } = new DOMMatrix(getComputedStyle(element).transform);
  return { turn: (Math.atan2(b, a) * 180) / Math.PI, tilt: (Math.atan2(m23, m33) * 180) / Math.PI, x: e, y: f };
});
/** Puts a control in a form of its own, where React still hears of it. */
const inForm = (control: Locator) => control.evaluate((input: HTMLInputElement) => {
  const form = document.createElement("form");
  const root = input.parentElement!;
  root.before(form);
  form.append(root);
});
/** What that form would send. */
const sends = (control: Locator) => control.evaluate((input: HTMLInputElement) => {
  input.name = "it";
  return new FormData(input.form!).get("it");
});

test("a gauge's needle swings past its value and comes to rest there, and says it once", async ({ page }) => {
  await open(page, "gauge");
  const gauge = demo(page, "Basic").getByRole("meter");
  const needle = demo(page, "Basic").locator(".bisel-gauge-hand").first();
  await expect(gauge).toHaveAccessibleName(/Spindle speed/);
  await expect(gauge).toHaveAttribute("aria-valuenow", "2400");
  // It has run to the end and back by now.
  await expect.poll(async () => Math.abs((await drawn(needle)).turn + 27), { timeout: 8000 }).toBeLessThan(0.2);
  await page.getByRole("button", { name: "4600" }).click();
  const seen = await needle.evaluate(async (element) => {
    const turns: number[] = [];
    for (let i = 0; i < 60; i++) {
      await new Promise(requestAnimationFrame);
      const { a, b } = new DOMMatrix(getComputedStyle(element).transform);
      turns.push((Math.atan2(b, a) * 180) / Math.PI);
    }
    return turns;
  });
  const rests = -135 + (270 * 4600) / 6000;
  expect(Math.max(...seen)).toBeGreaterThan(rests + 0.5);
  await expect.poll(async () => Math.abs((await drawn(needle)).turn - rests)).toBeLessThan(0.2);
  await expect(gauge).toHaveAttribute("aria-valuenow", "4600");
  // More than it can show: it lies against its pin, and the figure still says how much.
  await page.getByRole("button", { name: "Too much" }).click();
  await expect(gauge).toHaveAttribute("aria-valuetext", /7,?000/);
});

test("with less motion a needle is simply where it should be", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "gauge");
  await page.getByRole("button", { name: "4600" }).click();
  const needle = demo(page, "Basic").locator(".bisel-gauge-hand").first();
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  expect(Math.abs((await drawn(needle)).turn - 72)).toBeLessThan(0.2);
});

test("a needle that trembles asks for no frames, and stands still for whoever wants that", async ({ page }) => {
  await open(page, "gauge");
  const hand = demo(page, "Sizes").locator(".bisel-gauge-hand > svg").first();
  await hand.scrollIntoViewIfNeeded();
  const shivers = () => hand.evaluate((element) => element.getAnimations().filter((each) => each.playState === "running").length);
  await expect.poll(shivers).toBe(1);
  // Once every needle has come to rest, nothing on the page runs a loop for it.
  await expect.poll(() => page.evaluate(async () => {
    const real = window.requestAnimationFrame;
    let asked = 0;
    window.requestAnimationFrame = (call) => {
      asked++;
      return real(call);
    };
    await new Promise((done) => setTimeout(done, 400));
    window.requestAnimationFrame = real;
    return asked;
  }), { timeout: 12000 }).toBe(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(shivers).toBe(0);
});

test("on the narrowest phone every gauge is whole, and round", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page, "gauge");
  const sizes = await page.locator("[data-demo] .bisel-gauge").evaluateAll((all) => all.map((element) => {
    const [own, card] = [element.getBoundingClientRect(), element.closest("[data-demo]")!.getBoundingClientRect()];
    return { shape: element.getAttribute("data-shape"), wide: own.width, high: own.height, start: own.left - card.left, end: card.right - own.right };
  }));
  expect(sizes.length).toBeGreaterThan(8);
  for (const each of sizes) {
    expect(each.start, JSON.stringify(each)).toBeGreaterThan(7);
    expect(each.end, JSON.stringify(each)).toBeGreaterThan(7);
    expect(each.wide).toBeGreaterThan(60);
  }
  const first = demo(page, "Basic").locator(".bisel-gauge-face");
  const face = (await first.boundingBox())!;
  expect(Math.abs(face.width - face.height)).toBeLessThan(1);
});

test("levels rise at once, fall slowly, and stop when there's nothing", async ({ page }) => {
  await open(page, "level");
  const level = demo(page, "Desk").getByRole("meter", { name: "Kick" });
  const light = demo(page, "Desk").locator(".bisel-level-light").first();
  const high = async () => 1 - (await drawn(light)).y / (await light.evaluate((element) => (element as HTMLElement).offsetHeight));
  expect(await high()).toBeLessThan(0.02);
  await page.getByRole("button", { name: "Play something" }).click();
  await expect.poll(high).toBeGreaterThan(0.4);
  await page.getByRole("button", { name: "Stop" }).click();
  await expect.poll(high).toBeLessThan(0.02);
  await expect(level).toHaveAttribute("aria-valuenow", "0");
});

test("a readout is one text to a screen reader, whatever it's drawn with", async ({ page }) => {
  await open(page, "readout");
  const clock = demo(page, "Looks").locator(".bisel-readout");
  const spoken = clock.locator("> span").first();
  await expect(spoken).toHaveText(/^09:4\d:\d\d$/);
  await expect(clock.locator("> span").nth(1)).toHaveAttribute("aria-hidden", "true");
  for (const look of ["Segments", "Tubes", "Points", "Cards"]) {
    await page.getByRole("radio", { name: look }).click({ force: true });
    await expect(clock.locator(".bisel-readout-cell")).toHaveCount(8);
    await expect(clock).toBeVisible();
  }
  // A hundred times a second to the eye, and once in a while to the ear.
  const watch = demo(page, "Stopwatch").locator(".bisel-readout");
  const counted = await watch.evaluate(async (element) => {
    let said = 0;
    const from = performance.now();
    new MutationObserver((changes) => (said += changes.length)).observe(element.firstElementChild!, { childList: true, characterData: true, subtree: true });
    [...document.querySelectorAll("button")].find((each) => each.textContent === "Start")!.click();
    while (said < 2 && performance.now() - from < 8000) await new Promise((done) => setTimeout(done, 100));
    return { said, seconds: (performance.now() - from) / 1000 };
  });
  expect(counted.said).toBeGreaterThan(1);
  expect(counted.said).toBeLessThan(counted.seconds + 1);
  await page.getByRole("button", { name: "Stop", exact: true }).click();
});

test("a card falls through the figures between, and lands", async ({ page }) => {
  await open(page, "readout");
  const units = demo(page, "Score").locator(".bisel-readout").first().locator(".bisel-readout-cell").last();
  await expect(units.locator("b").first()).toHaveText("8");
  await page.getByRole("button", { name: "Oak +3" }).click();
  await expect(units.locator("> span").last()).toBeVisible();
  await expect(units.locator("b").first()).toHaveText("1");
  await expect(units.locator("> span").last()).toBeHidden();
  await expect(units.locator("b").nth(1)).toHaveText("1");
});

test("a guarded switch takes two presses, and its cover falls shut by itself", async ({ page }) => {
  await open(page, "guard");
  const plate = demo(page, "Basic").locator(".bisel-guard");
  const it = plate.getByRole("switch", { name: "Launch" });
  const cover = plate.locator(".bisel-guard-cover");
  const { cx, cy } = await place(plate);
  await expect(it).toHaveAccessibleDescription("Under a cover. Press to lift it");
  // Twice in a hurry only lifts it.
  await page.mouse.dblclick(cx, cy + 10);
  await expect(it).not.toBeChecked();
  await expect(it).toHaveAccessibleDescription("The cover is up. Press again to switch");
  await expect.poll(async () => Math.abs((await drawn(cover)).tilt)).toBeGreaterThan(100);
  await page.waitForTimeout(300);
  await page.mouse.click(cx, cy + 10);
  await expect(it).toBeChecked();
  await page.mouse.move(5, 5);
  await expect(plate).not.toHaveAttribute("data-open", "true");
  await expect.poll(async () => Math.abs((await drawn(cover)).tilt)).toBeLessThan(0.1);
  await expect(it).toBeChecked();
});

test("a cover is lifted by hand, or let go too soon", async ({ page }) => {
  await open(page, "guard");
  const plate = demo(page, "Basic").locator(".bisel-guard");
  const it = plate.getByRole("switch");
  const cover = plate.locator(".bisel-guard-cover");
  const { cx, y } = await place(plate);
  const lip = y + 128;
  await page.mouse.move(cx, lip);
  await page.mouse.down();
  await page.mouse.move(cx, lip - 34, { steps: 6 });
  // The edge that was taken is under the hand.
  const edge = await plate.locator('[data-side="far"]').boundingBox();
  expect(Math.abs(edge!.y - (lip - 34))).toBeLessThan(26);
  await page.waitForTimeout(150);
  await page.mouse.up();
  await expect.poll(async () => Math.abs((await drawn(cover)).tilt)).toBeLessThan(0.1);
  await expect(plate).not.toHaveAttribute("data-open", "true");
  await page.mouse.move(cx, lip);
  await page.mouse.down();
  await page.mouse.move(cx, lip - 150, { steps: 8 });
  await page.mouse.up();
  await expect(plate).toHaveAttribute("data-open", "true");
  await expect(it).not.toBeChecked();
});

/** Counts what a control says of itself from now on, once for each change. */
const counted = (control: Locator) => control.evaluate((input) => {
  input.dataset.changes = "0";
  input.addEventListener("change", () => (input.dataset.changes = String(Number(input.dataset.changes) + 1)));
});

test("the switch is thrown by hand, wherever the hand lets go of it", async ({ page }) => {
  await open(page, "guard");
  const plate = demo(page, "Basic").locator(".bisel-guard");
  const it = plate.getByRole("switch");
  const { cx, y, height } = await place(plate);
  await counted(it);
  await page.mouse.click(cx, y + 80);
  // On its way up the cover is still in front, and it's the cover that would be taken.
  await expect.poll(async () => Math.abs((await drawn(plate.locator(".bisel-guard-cover"))).tilt)).toBeGreaterThan(100);
  const bat = await place(plate.locator(".bisel-guard-bat b").last());
  await page.mouse.move(bat.cx, bat.cy);
  await page.mouse.down();
  // Up and off the plate, past where it was held to.
  await page.mouse.move(bat.cx, y - 40, { steps: 8 });
  await page.mouse.up();
  await expect(it).toBeChecked();
  await expect(it).toHaveAttribute("data-changes", "1");
  await page.mouse.move(bat.cx, y + 70);
  await page.mouse.down();
  await page.mouse.move(bat.cx, y + height + 60, { steps: 8 });
  await page.mouse.up();
  await expect(it).not.toBeChecked();
  await expect(it).toHaveAttribute("data-changes", "2");
  await expect(it).toBeFocused();
});

test.describe("under a finger", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 780 } });

  test("a tap lifts the cover, and another throws the switch", async ({ page }) => {
    await open(page, "guard");
    const plate = demo(page, "Basic").locator(".bisel-guard");
    const it = plate.getByRole("switch");
    const { cx, y } = await place(plate);
    await counted(it);
    // Down at its lip, where a finger would take it.
    const lip = await place(plate.locator(".bisel-guard-lip"));
    await page.touchscreen.tap(lip.cx, lip.cy);
    await expect(plate).toHaveAttribute("data-open", "true");
    await expect(it).not.toBeChecked();
    await expect.poll(async () => Math.abs((await drawn(plate.locator(".bisel-guard-cover"))).tilt)).toBeGreaterThan(100);
    await page.waitForTimeout(300);
    await page.touchscreen.tap(cx, y + 90);
    await expect(it).toBeChecked();
    await expect(it).toHaveAttribute("data-changes", "1");
    // And then it's shut by itself, with nobody's mouse to leave.
    await expect(plate).not.toHaveAttribute("data-open", "true");
    await expect(it).toBeChecked();
  });

  test("a swipe down the page goes over it, and one at its lip or its lever takes hold", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "only its tools can move a finger");
    await open(page, "guard");
    const plate = demo(page, "Basic").locator(".bisel-guard");
    const it = plate.getByRole("switch");
    await counted(it);
    const fingers = await page.context().newCDPSession(page);
    const swipe = async (x: number, y: number, by: number) => {
      await fingers.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      for (let i = 1; i <= 10; i++) {
        await fingers.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + (by * i) / 10 }] });
        await page.waitForTimeout(16);
      }
      await fingers.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    const scrolled = () => page.evaluate(() => scrollY);
    let box = await place(plate);
    const before = await scrolled();
    await swipe(box.cx, box.y + 100, -90);
    await expect.poll(scrolled).toBeGreaterThan(before + 40);
    await page.waitForTimeout(300);
    await expect(plate).not.toHaveAttribute("data-open", "true");
    await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), before);
    box = await place(plate);
    const lip = await place(plate.locator(".bisel-guard-lip"));
    await swipe(lip.cx, lip.cy, -110);
    await expect.poll(async () => Math.abs((await drawn(plate.locator(".bisel-guard-cover"))).tilt)).toBeGreaterThan(100);
    expect(await scrolled()).toBe(before);
    const bat = await place(plate.locator(".bisel-guard-bat b").last());
    await swipe(bat.cx, bat.cy, -70);
    await expect(it).toBeChecked();
    await expect(it).toHaveAttribute("data-changes", "1");
    expect(await scrolled()).toBe(before);
  });
});

test("from the keyboard a guard lifts, switches and is let down, and a form hears of the switch alone", async ({ page }) => {
  await open(page, "guard");
  const it = demo(page, "Covers").getByRole("switch", { name: "Vent" });
  const plate = demo(page, "Covers").locator(".bisel-guard").nth(1);
  await inForm(it);
  await it.focus();
  await page.keyboard.press("Space");
  await expect(plate).toHaveAttribute("data-open", "true");
  expect(Math.abs((await drawn(plate.locator(".bisel-guard-cover"))).tilt)).toBeGreaterThan(100);
  await page.keyboard.press("Escape");
  await expect(plate).not.toHaveAttribute("data-open", "true");
  expect(await sends(it)).toBe(null);
  await page.keyboard.press("Space");
  await page.waitForTimeout(320);
  await page.keyboard.press("Space");
  await expect(it).toBeChecked();
  expect(await sends(it)).toBe("on");
  await it.evaluate((input: HTMLInputElement) => input.form!.reset());
  await expect(it).not.toBeChecked();
  await expect(demo(page, "Covers").getByRole("switch", { name: "Out of use" })).toBeDisabled();
});

test("a lever falls into its notches, and a gate stops it until it's taken round", async ({ page }) => {
  await open(page, "lever");
  const lever = demo(page, "Throttle").locator(".bisel-lever");
  const slider = lever.getByRole("slider", { name: "Power" });
  const grip = await place(lever.locator(".bisel-lever-grip"));
  await expect(slider).toHaveAttribute("aria-valuetext", "Cruise, 40 %");
  await page.mouse.move(grip.cx, grip.cy);
  await page.mouse.down();
  await page.mouse.move(grip.cx, grip.cy - 71, { steps: 8 });
  // Near enough to a notch is in it, and it's drawn where the hand is, or almost.
  await expect(slider).toHaveValue("75");
  const now = (await lever.locator(".bisel-lever-grip").boundingBox())!;
  expect(Math.abs(now.y + now.height / 2 - (grip.cy - 71))).toBeLessThan(18);
  // Straight down, it goes no further than the gate.
  await page.mouse.move(grip.cx, grip.cy + 160, { steps: 12 });
  await expect(slider).toHaveValue("0");
  await page.mouse.move(grip.cx - 30, grip.cy + 160, { steps: 6 });
  await expect(slider).toHaveValue("-30");
  await page.mouse.up();
  await expect(slider).toHaveAttribute("aria-valuetext", "Reverse, -30 %");
  // Pressed beside a notch, it goes there.
  const beside = async (name: string) => {
    const label = await place(lever.getByText(name));
    await page.mouse.click(label.cx, label.cy);
  };
  await beside("Climb");
  await expect(slider).toHaveValue("75");
  // But not past the gate, however often: only a hand on the grip goes round it.
  for (let i = 0; i < 3; i++) {
    await beside("Reverse");
    await expect(slider).toHaveValue("0");
  }
  await expect.poll(async () => Math.abs((await drawn(lever.locator('[data-part="stem"]'))).x)).toBeLessThan(0.05);
});

test("a gate stops a key that's held, and lets the next press through", async ({ page }) => {
  await open(page, "lever");
  const slider = demo(page, "Throttle").getByRole("slider");
  await inForm(slider);
  await slider.focus();
  await page.keyboard.press("PageDown");
  await expect(slider).toHaveValue("0");
  await page.keyboard.press("PageUp");
  await expect(slider).toHaveValue("40");
  await page.keyboard.press("Home");
  await expect(slider).toHaveValue("0");
  await page.keyboard.press("ArrowDown");
  await expect(slider).toHaveValue("-1");
  await expect(slider).toHaveAttribute("aria-valuetext", "-1 %");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(slider).toHaveValue("1");
  // Down again and again without letting go: the gate holds.
  await page.keyboard.down("ArrowDown");
  for (let i = 0; i < 5; i++) await page.keyboard.down("ArrowDown");
  await expect(slider).toHaveValue("0");
  await page.keyboard.up("ArrowDown");
  expect(await sends(slider)).toBe("0");
  // Put back with the form, it goes where the page keeps it.
  await slider.evaluate((input: HTMLInputElement) => input.form!.reset());
  await expect(slider).toHaveValue("0");
});

test("the telegraph goes round with the hand, notch by notch", async ({ page }) => {
  await open(page, "lever");
  const lever = demo(page, "Telegraph").locator(".bisel-lever");
  const slider = lever.getByRole("slider");
  const scene = await place(lever.locator(".bisel-lever-scene"));
  const [cx, cy, radius] = [scene.cx, scene.y + scene.width / 2, scene.width * 0.435];
  const at = (angle: number) => [cx + radius * Math.sin((angle * Math.PI) / 180), cy - radius * Math.cos((angle * Math.PI) / 180)] as const;
  // The same word stands on both sides of it, and it's read with the side it's on.
  await expect(slider).toHaveAttribute("aria-valuetext", "Slow ahead");
  await page.mouse.move(...at(37));
  await page.mouse.down();
  for (let angle = 37; angle >= -72; angle -= 5) await page.mouse.move(...at(angle));
  await page.mouse.up();
  await expect(slider).toHaveValue("-2");
  await expect(slider).toHaveAttribute("aria-valuetext", "Half astern");
  // It drops the rest of the way into its notch.
  await expect.poll(async () => Math.abs((await drawn(lever.locator('[data-part="arm"]'))).turn + 74.67)).toBeLessThan(0.3);
});

test("a cord clicks as it's pulled, once, and hangs still again", async ({ page }) => {
  await open(page, "lever");
  const cord = demo(page, "Cord").getByRole("switch");
  const dark = () => page.evaluate(() => document.documentElement.dataset.appearance === "dark");
  const box = await place(cord);
  await expect(cord).toBeChecked();
  await page.mouse.move(box.cx, box.cy);
  await page.mouse.down();
  await page.mouse.move(box.cx, box.cy + 8, { steps: 3 });
  await expect(cord).toBeChecked();
  await page.mouse.move(box.cx + 4, box.cy + 60, { steps: 6 });
  await expect(cord).not.toBeChecked();
  expect(await dark()).toBe(true);
  await page.mouse.up();
  await expect(cord).not.toBeChecked();
  // A tap tugs it, and so does a key.
  await page.waitForTimeout(400);
  await page.mouse.click(box.cx, box.cy);
  await expect(cord).toBeChecked();
  await cord.focus();
  await page.keyboard.press("Space");
  await expect(cord).not.toBeChecked();
  // Swung to the side it comes to hang straight down again, and once it does nobody asks for another picture of it.
  await page.mouse.move(box.cx, box.cy);
  await page.mouse.down();
  await page.mouse.move(box.cx + 50, box.cy - 10, { steps: 6 });
  const path = demo(page, "Cord").locator("path[data-cord]").first();
  const aside = () => path.evaluate((element) => Math.max(...[...element.getAttribute("d")!.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x]) => Math.abs(Number(x)))));
  // While it's held: let go, a slow machine may only look as it passes the middle.
  await expect.poll(aside).toBeGreaterThan(30);
  await page.mouse.up();
  const asked = () => page.evaluate(async () => {
    const own = window.requestAnimationFrame;
    let frames = 0;
    window.requestAnimationFrame = (draw) => (frames++, own.call(window, draw));
    // In as many pictures and not in as much time: on a slow machine there may be none in half a second.
    for (let picture = 0; picture < 6; picture++) await new Promise((done) => own.call(window, done));
    window.requestAnimationFrame = own;
    return frames;
  });
  await expect.poll(asked, { timeout: 45_000 }).toBe(0);
  expect(await aside()).toBeLessThan(0.3);
});

test("slid all the way it's done, and let go half-way it runs back", async ({ page }) => {
  await open(page, "slide-to");
  const it = demo(page, "Basic").locator(".bisel-slideto").first();
  const grip = it.locator(".bisel-slideto-grip");
  const track = await place(it);
  const from = await place(grip);
  await page.mouse.move(from.cx, from.cy);
  await page.mouse.down();
  await page.mouse.move(from.cx + track.width / 2, from.cy, { steps: 6 });
  expect(Math.abs((await drawn(grip)).x - track.width / 2)).toBeLessThan(1);
  await page.waitForTimeout(150);
  await page.mouse.up();
  await expect.poll(async () => (await drawn(grip)).x).toBe(0);
  await expect(it).toHaveAttribute("data-state", "ready");
  await page.mouse.move(from.cx, from.cy);
  await page.mouse.down();
  await page.mouse.move(from.cx + track.width, from.cy + 30, { steps: 8 });
  await page.mouse.up();
  await expect(it).toHaveAttribute("data-state", "done");
  await expect(page.getByRole("status").filter({ hasText: "Answered" })).toHaveCount(1);
  // It can be done again a while later.
  await expect(it).toHaveAttribute("data-state", "ready");
  await expect.poll(async () => (await drawn(grip)).x).toBe(0);
});

test("long words stay between the grip and the end on the narrowest phone, each letter once", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page, "slide-to");
  for (const it of await page.locator(".bisel-slideto").all()) {
    await it.locator(".bisel-slideto-words").evaluate((element) => (element.textContent = "Desliza para desbloquear la caja registradora"));
    const track = await place(it);
    const grip = await place(it.locator(".bisel-slideto-grip"));
    const words = await it.locator(".bisel-slideto-words").evaluate((element) => {
      const text = document.createRange();
      text.selectNodeContents(element);
      const { left, right, top, bottom } = text.getBoundingClientRect();
      return { left, right, top, bottom };
    });
    expect(words.left).toBeGreaterThan(grip.x + grip.width - 1);
    expect(words.right).toBeLessThan(track.x + track.width - grip.width + 1);
    expect(words.top).toBeGreaterThan(track.y - 1);
    expect(words.bottom).toBeLessThan(track.y + track.height + 1);
  }
  // The light over the words is a second copy of them, and is seen only while it passes.
  const shine = demo(page, "Basic").locator(".bisel-slideto-shine").first();
  await shine.evaluate((element) => element.getAnimations({ subtree: true }).forEach((each) => each.finish()));
  expect(await shine.evaluate((element) => getComputedStyle(element).opacity)).toBe("0");
});

test("a key held takes it across, a short one doesn't, and a screen reader presses twice", async ({ page }) => {
  await open(page, "slide-to");
  const it = demo(page, "Basic").getByRole("button", { name: "Slide to answer" });
  const state = demo(page, "Basic").locator(".bisel-slideto").first();
  await expect(it).toHaveAccessibleDescription("Press and hold");
  await it.focus();
  await page.keyboard.press("Space", { delay: 80 });
  await page.waitForTimeout(900);
  await expect(state).toHaveAttribute("data-state", "ready");
  await page.keyboard.down("Space");
  await expect(state).toHaveAttribute("data-state", "done");
  await page.keyboard.up("Space");
  await expect(state).toHaveAttribute("data-state", "ready");
  await page.waitForTimeout(600);
  await it.evaluate((element: HTMLButtonElement) => element.click());
  await expect(page.getByRole("status").filter({ hasText: "Press again to confirm" })).toHaveCount(1);
  await it.evaluate((element: HTMLButtonElement) => element.click());
  await expect(state).toHaveAttribute("data-state", "done");
});

test("it waits for what was asked for, and runs back when that fails", async ({ page }) => {
  await open(page, "slide-to");
  const slides = demo(page, "Waits").locator(".bisel-slideto");
  const across = async (it: Locator) => {
    const [track, grip] = [await place(it), await place(it.locator(".bisel-slideto-grip"))];
    await page.mouse.move(grip.cx, grip.cy);
    await page.mouse.down();
    await page.mouse.move(grip.cx + track.width, grip.cy, { steps: 6 });
    await page.mouse.up();
  };
  await across(slides.first());
  await expect(slides.first()).toHaveAttribute("aria-busy", "true");
  await expect(slides.first()).toHaveAttribute("data-state", "done");
  await across(slides.nth(1));
  await expect(slides.nth(1)).toHaveAttribute("aria-busy", "true");
  await expect(slides.nth(1)).toHaveAttribute("data-state", "ready");
  await expect(slides.nth(1)).toContainText("Not possible now");
});
