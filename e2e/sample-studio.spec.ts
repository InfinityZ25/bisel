import { expect, test, type Locator, type Page } from "@playwright/test";

/** With its speakers unplugged: a test is seen, not heard. */
const open = async (page: Page, hash = "") => {
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect as (this: AudioNode, to: AudioNode, ...rest: number[]) => AudioNode;
    AudioNode.prototype.connect = function (this: AudioNode, to: AudioNode, ...rest: number[]) {
      if (!(to instanceof AudioDestinationNode) || !(this.context instanceof AudioContext)) return connect.call(this, to, ...rest);
      const silence = this.context.createGain();
      silence.gain.value = 0;
      connect.call(silence, to);
      return connect.call(this, silence);
    } as typeof AudioNode.prototype.connect;
  });
  await page.goto(`/bisel/samples/studio/${hash}`);
  await page.locator("html[data-ready]").waitFor();
};
const key = (page: Page, track: number, step: number) => page.locator(`[data-key="${track}-${step}"]`);
const place = async (it: Locator) => {
  const box = (await it.boundingBox())!;
  return { ...box, x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
/** A track as it's set: how hard each step is, in percent, and 0 for none. */
const track = (page: Page, index: number) => page.locator(`[data-key^="${index}-"]`).evaluateAll((keys) => keys.map((each) => (each.getAttribute("aria-pressed") === "true" ? Number(/(\d+) %/.exec(each.getAttribute("aria-label")!)![1]) : 0)));
const waiting = (page: Page) => page.locator(".sixteen").getByRole("status");
const playing = (page: Page) => page.getByRole("button", { name: "Stop", exact: true });

test("steps are painted, set to a level, wiped and undone with one hand", async ({ page }) => {
  await open(page);
  const [first, eighth] = [await place(key(page, 1, 0)), await place(key(page, 1, 7))];
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  await expect(key(page, 1, 0)).toHaveAttribute("aria-pressed", "true");
  // In one jump: none in between is skipped.
  await page.mouse.move(eighth.x, eighth.y);
  await page.mouse.up();
  const painted = [...Array(8).fill(80), ...Array(8).fill(0)];
  await expect.poll(() => track(page, 1)).toEqual(painted);

  // The light's edge goes as far as the hand does.
  const third = await place(key(page, 1, 2));
  await page.mouse.move(third.x, third.y);
  await page.mouse.down();
  for (let down = 1; down <= third.height / 2; down += 1) await page.mouse.move(third.x, third.y + down);
  await page.mouse.up();
  const level = (await track(page, 1))[2];
  expect(level).toBeGreaterThan(28);
  expect(level).toBeLessThan(42);

  const [from, to] = [await place(key(page, 1, 4)), await place(key(page, 1, 6))];
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => track(page, 1)).toEqual([80, 80, level, 80, 0, 0, 0, 80, ...Array(8).fill(0)]);

  // Each stroke is one thing to undo.
  for (let times = 0; times < 2; times += 1) await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => track(page, 1)).toEqual(painted);
  await key(page, 1, 0).click();
  await expect(key(page, 1, 0)).toHaveAttribute("aria-pressed", "false");
});

test("another pattern waits for the bar while one plays, and says so", async ({ page, browserName }) => {
  test.skip(browserName === "firefox" && process.platform === "linux", "On a machine with no sound card, Firefox's clock for sound stands still.");
  await open(page);
  await expect(key(page, 1, 4)).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.locator(".sixteen-led[data-now]")).toHaveCount(1);
  // Pressed early in the bar, and told what's said as it's said: where frames are slow, the words can come and go between two of them.
  const said = await page.getByRole("radio", { name: "D, Swung" }).evaluate(async (radio: HTMLElement) => {
    const step = () => Number(document.querySelector(".sixteen-led[data-now]")?.textContent ?? 0);
    while (step() < 1 || step() > 6) await new Promise(requestAnimationFrame);
    const status = document.querySelector(".sixteen [role=status]")!;
    return new Promise((done) => {
      const watch = new MutationObserver(() => {
        if (!status.textContent) return;
        watch.disconnect();
        done({ words: status.textContent, pressed: document.querySelector('[data-key="1-4"]')!.getAttribute("aria-pressed") });
      });
      watch.observe(status, { childList: true, characterData: true, subtree: true });
      radio.click();
    });
  });
  expect(said).toEqual({ words: "Swung from the next bar", pressed: "false" });
  await expect(waiting(page)).toHaveText("");
  await expect(key(page, 1, 4)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("spinbutton", { name: "Tempo" })).toHaveAttribute("aria-valuenow", "130");
  // The meters hear it.
  await expect.poll(() => page.locator('[data-meter="0"]').evaluate((meter) => Number((meter as HTMLElement).style.getPropertyValue("--level")))).toBeGreaterThan(0.3);
  // Stopped while one waits, it comes in at once.
  await page.getByRole("radio", { name: "B, Broken" }).click();
  await playing(page).click();
  await expect(page.locator(".sixteen-led[data-now]")).toHaveCount(0);
  await expect(page.getByRole("spinbutton", { name: "Tempo" })).toHaveAttribute("aria-valuenow", "108");
});

test("the whole machine is played from the keyboard", async ({ page }) => {
  await open(page);
  await page.keyboard.press("ArrowRight");
  await expect(key(page, 0, 0)).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(key(page, 1, 1)).toHaveAttribute("aria-label", "Snare, step 2, 80 %");
  await page.keyboard.press("Shift+ArrowDown");
  await expect(key(page, 1, 1)).toHaveAttribute("aria-label", "Snare, step 2, 70 %");
  await page.keyboard.press("Space");
  await expect(playing(page)).toBeVisible();
  await expect(key(page, 1, 1)).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Space");
  await expect(playing(page)).toBeHidden();
  await page.keyboard.press("m");
  await expect(page.getByRole("button", { name: "Mute snare" }).first()).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ControlOrMeta+z");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(key(page, 1, 1)).toHaveAttribute("aria-pressed", "false");
  // A tempo being typed isn't a drum being hit.
  await page.keyboard.press("5");
  await expect(page.getByRole("group", { name: "Open hat, sound" })).toBeVisible();
  await page.locator(".bisel-stepper-figure").click();
  await page.keyboard.type("138");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("spinbutton", { name: "Tempo" })).toHaveAttribute("aria-valuenow", "138");
  await expect(page.getByRole("group", { name: "Open hat, sound" })).toBeVisible();
});

test("clearing takes everything out, and gives it back", async ({ page }) => {
  await open(page);
  const lit = page.locator("[data-key][aria-pressed=true]");
  const before = await lit.count();
  await page.getByRole("button", { name: "Clear the steps" }).click();
  await expect(lit).toHaveCount(0);
  await page.locator(".bisel-toast").getByRole("button", { name: "Undo" }).click();
  await expect(lit).toHaveCount(before);
});

test("on a phone the steps come eight at a time, and the desk has an address", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await open(page);
  await expect(key(page, 0, 0)).toBeInViewport();
  await expect(key(page, 0, 8)).not.toBeInViewport();
  await page.getByRole("radio", { name: "Steps 9 to 16" }).click();
  await expect(key(page, 0, 8)).toBeInViewport({ ratio: 1 });
  await expect(key(page, 0, 0)).not.toBeInViewport();
  await page.getByRole("radio", { name: "Desk" }).click();
  await expect(page).toHaveURL(/#desk$/);
  await expect(key(page, 0, 8)).toBeHidden();
  await page.getByRole("button", { name: "Play Bell and show its sound" }).click();
  await expect(page.getByRole("slider", { name: "Cowbell tune" })).toHaveValue("-3");
  await expect(page.getByRole("slider", { name: "Cowbell tune" })).toBeInViewport();
  await page.goBack();
  await expect(key(page, 0, 8)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
