import { expect, test, type Locator, type Page } from "@playwright/test";

const open = async (page: Page, slug: string) => {
  await page.goto(`/bisel/components/${slug}/`);
  await page.locator("html[data-ready]").waitFor();
};
const demo = (page: Page, name: string) => page.locator(`[data-demo="${name}"]`);
const less = (page: Page) => page.emulateMedia({ reducedMotion: "reduce" });
/** What a live region has said from here on, in order. */
const listen = (region: Locator) => region.evaluate((element) => {
  const said: string[] = [];
  new MutationObserver(() => element.textContent && said.at(-1) !== element.textContent && said.push(element.textContent)).observe(element, { childList: true, characterData: true, subtree: true });
  Object.assign(window, { said });
});
/** What there is to read in it, everything but what's hidden from who listens: now, or each thing in turn until it's told to stop. */
const read = (place: Locator, until?: string) => place.evaluate((element, until) => new Promise<string[]>((resolve) => {
  const all: string[] = [];
  const look = () => {
    const copy = element.cloneNode(true) as HTMLElement;
    copy.querySelectorAll("[aria-hidden]").forEach((each) => each.remove());
    if (all.at(-1) !== copy.textContent) all.push(copy.textContent!);
    if (!until || element.matches(until)) resolve(all);
    else requestAnimationFrame(look);
  };
  look();
}), until);
const heard = (page: Page) => page.evaluate(() => (window as unknown as { said: string[] }).said);

test("the big button wakes as a hand comes near, works, holds, and goes off", async ({ page }) => {
  await open(page, "power-button");
  const button = demo(page, "Basic").getByRole("button", { name: "Compressor" });
  const wake = () => button.locator(".bisel-power-wake").evaluate((element) => Number(element.style.opacity));
  await button.scrollIntoViewIfNeeded();
  const box = (await button.boundingBox())!;
  await page.mouse.move(box.x + box.width + 90, box.y + 20);
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2, { steps: 6 });
  await expect.poll(wake).toBeGreaterThan(0.8);
  // The glint is on the side the hand is on: a quarter of the way round from the top.
  await expect.poll(() => button.locator(".bisel-power-wake").evaluate((element) => Math.round(parseFloat(element.style.rotate) / 10))).toBe(9);
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(button).toHaveAttribute("aria-busy", "true");
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await expect(button.getByRole("status")).toHaveText("Loading…");
  // While it works there's nothing to press, and whoever's on it stays there.
  await page.keyboard.press("Enter");
  await expect(button).toHaveAttribute("data-state", "working");
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(button).toBeFocused();
  await page.keyboard.press("Space");
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await expect(button).toHaveAttribute("data-state", "off");
});

test("three, two, one, go: each on its second, and said twice in all", async ({ page }) => {
  await open(page, "countdown");
  const place = demo(page, "Basic");
  const start = place.getByRole("button");
  const timer = place.getByRole("timer");
  await expect(timer).toContainText("3");
  const { seen, said, longest } = await place.evaluate((element) => new Promise<{ seen: { text: string; at: number }[]; said: string[]; longest: number }>((resolve) => {
    const [seen, said] = [[] as { text: string; at: number }[], [] as string[]];
    // Started from in here, or the way from the test to the page would count as well.
    element.querySelector("button")!.click();
    let [last, longest] = [performance.now(), 0];
    const look = () => {
      longest = Math.max(longest, performance.now() - last);
      last = performance.now();
      const text = element.querySelector("[role=timer] > span")!.textContent!;
      const says = element.querySelector("[role=status]")!.textContent!;
      if (seen.at(-1)?.text !== text) seen.push({ text, at: performance.now() });
      if (says && said.at(-1) !== says) said.push(says);
      if (text === "Go") resolve({ seen, said, longest });
      else requestAnimationFrame(look);
    };
    look();
  }));
  expect(said).toEqual(["3 seconds left", "Go"]);
  // A machine that can't draw a frame a second misses a figure, as a tab in the background does. It's never later at the end than that machine's frames are long, one at each end.
  expect(["3 2 1 Go", "3 2 Go", "3 1 Go", "3 Go"]).toContain(seen.map(({ text }) => text).join(" "));
  expect(Math.abs(seen.at(-1)!.at - seen[0].at - 3000)).toBeLessThan(200 + 2 * longest);
  await expect(timer.getByRole("status")).toHaveText("Go");
  await expect(start).toBeEnabled();
  await expect(start).toHaveText("Again");
});

test("a long count is quiet, stops where it's told to and goes on from there", async ({ page }) => {
  await open(page, "countdown");
  const place = demo(page, "Long");
  const timer = place.getByRole("timer");
  await place.getByRole("button", { name: "Clamp it" }).click();
  await expect(timer.getByRole("status")).toHaveText("70 seconds left");
  await expect(timer.locator(":scope > span").first()).toHaveText("1:08");
  await expect(timer.getByRole("status")).toHaveText("");
  await expect(timer.locator(".bisel-count-figure")).toHaveCount(0);
  await place.getByRole("button", { name: "Hold on" }).click();
  const held = await timer.locator(":scope > span").first().textContent();
  await page.waitForTimeout(1300);
  await expect(timer.locator(":scope > span").first()).toHaveText(held!);
});

test("with less motion a figure is there or it isn't", async ({ page }) => {
  await less(page);
  await open(page, "countdown");
  await demo(page, "Basic").getByRole("button").click();
  const figure = demo(page, "Basic").locator(".bisel-count-figure:not([data-leaving])");
  await figure.waitFor();
  expect(await figure.evaluate((element) => element.getAnimations().flatMap((each) => (each.effect as KeyframeEffect).getKeyframes().flatMap((frame) => Object.keys(frame))).filter((name) => ["transform", "scale", "translate", "rotate"].includes(name)))).toEqual([]);
  await expect(demo(page, "Basic").locator(".bisel-count-ring")).toBeHidden();
  // It's as large as its place: the letters, which are seven tenths of their box, nearly fill it by the last.
  await expect(figure).toHaveText("1");
  const [tall, room] = await Promise.all([figure, demo(page, "Basic").getByRole("timer")].map(async (each) => (await each.boundingBox())!.height));
  expect((tall * 0.71) / room).toBeGreaterThan(0.75);
  expect((tall * 0.71) / room).toBeLessThan(0.95);
});

test("hits in a row add up, are said when it gets hotter, and are lost when they stop", async ({ page }) => {
  await open(page, "combo");
  const place = demo(page, "Basic");
  const combo = place.locator(".bisel-combo");
  const hit = place.getByRole("button", { name: "Hit it" });
  const pops = place.locator(".bisel-pop");
  await expect(combo).toHaveAttribute("data-heat", "1");
  expect(await read(combo)).toEqual(["7 nails in a row"]);
  const texts = read(combo, "[data-lost]");
  await listen(combo.getByRole("status"));
  // All on the page's own time: a slow machine mustn't let it burn out in between.
  await hit.evaluate(async (element: HTMLElement) => {
    for (let each = 0; each < 6; each += 1) {
      element.click();
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
  });
  await expect(combo.locator(".bisel-combo-figure")).toContainText("13");
  await expect(combo).toHaveAttribute("data-heat", "2");
  // It was hot already when it appeared, which is no news. It got hotter once since.
  await expect(pops).toHaveText(["Steady hand"]);
  await expect(combo).toHaveAttribute("data-lost", "true", { timeout: 8000 });
  expect(await heard(page)).toEqual(["12 in a row", "Lost at 13"]);
  // How many there are can be read all the time, also when what was said is gone again.
  expect(await texts).toEqual(expect.arrayContaining(["13 nails in a row12 in a row", "13 nails in a row"]));
  await expect.poll(() => read(combo)).toEqual([""]);
  // From nothing, one is not yet a row and two is.
  await hit.click();
  await expect(combo).toHaveAttribute("data-lost", "true");
  await hit.click();
  await expect(combo).not.toHaveAttribute("data-lost", "true");
});

test("another digit moves nothing round it, and with less motion it doesn't swing", async ({ page }) => {
  await less(page);
  await open(page, "combo");
  const place = demo(page, "Basic");
  const seen = await place.evaluate(async (element) => {
    const [combo, figure, hit] = [".bisel-combo", ".bisel-combo-figure", "button"].map((each) => element.querySelector<HTMLElement>(each)!);
    const boxes = new Set<string>();
    const turns = new Set<string>();
    for (let count = 7; count < 101; count += 1) {
      hit.click();
      await new Promise(requestAnimationFrame);
      const { width, height } = combo.getBoundingClientRect();
      boxes.add(`${width} × ${height}`);
      turns.add(/rotate\(([^)]*)\)/.exec(figure.style.transform)?.[1] ?? "none");
    }
    return { boxes: [...boxes], turns: [...turns], figure: figure.textContent };
  });
  expect(seen).toEqual({ boxes: [expect.any(String)], turns: [expect.stringMatching(/^(none|-?0(\.0+)?deg)$/)], figure: "×101" });
});

test("figures leap off, are nobody's to read, and are used again", async ({ page }) => {
  await open(page, "combo");
  const place = demo(page, "Figures");
  const layer = place.locator(".bisel-pops");
  await expect(layer).toHaveAttribute("aria-hidden", "true");
  await place.getByRole("button", { name: "Clean cut" }).evaluate((element: HTMLElement) => {
    for (let each = 0; each < 40; each += 1) element.click();
  });
  await expect(layer.locator(".bisel-pop")).toHaveCount(24);
  await expect(place.locator(".bisel-pop").first()).toHaveText("+25");
  await expect(place).toContainText("2,240");
  // Once they've all landed the layer is out of the page's way.
  await expect.poll(() => layer.evaluate((element) => element.matches(":popover-open"))).toBe(false);
  await place.getByRole("button", { name: "Splinter" }).click();
  await expect(layer.locator(".bisel-pop")).toHaveCount(24);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("a label is deciphered without a jump, and is only ever the word to be read", async ({ page }) => {
  await open(page, "decode");
  const word = demo(page, "Basic").locator(".bisel-decode");
  await expect(word).not.toHaveAttribute("data-decoding");
  await word.scrollIntoViewIfNeeded();
  const seen = await word.evaluate((element) => new Promise<{ widths: number[]; read: string[]; long: number }>((resolve) => {
    const [widths, read] = [[element.getBoundingClientRect().width], [] as string[]];
    (element.parentElement!.querySelector("button") as HTMLElement).click();
    let long = 0;
    const look = () => {
      const busy = element.hasAttribute("data-decoding");
      long ||= busy ? Math.max(...element.getAnimations({ subtree: true }).map((each) => Number(each.effect!.getComputedTiming().endTime))) : 0;
      widths.push(element.getBoundingClientRect().width);
      const copy = element.cloneNode(true) as HTMLElement;
      copy.querySelectorAll("[aria-hidden]").forEach((each) => each.remove());
      read.push(copy.textContent!);
      if (long && !busy) resolve({ widths, read, long });
      else requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }));
  expect(new Set(seen.read)).toEqual(new Set(["Checking the key"]));
  expect(seen.long).toBeLessThanOrEqual(900);
  // It widens all the way, and never goes further than it has to.
  const last = seen.widths.at(-1)!;
  expect(last).toBeGreaterThan(seen.widths[0] + 50);
  expect(Math.max(...seen.widths)).toBeLessThanOrEqual(last + 1);
  expect(seen.widths[1]).toBeLessThan(last - 20);
});

test("from the keyboard, or with less motion, the word is simply there", async ({ page }) => {
  await less(page);
  await open(page, "decode");
  await demo(page, "Basic").getByRole("button").click();
  const word = demo(page, "Basic").locator(".bisel-decode");
  await expect(word).toHaveText("Checking the key");
  await expect(word.locator(".bisel-decode-over")).toHaveCount(0);
  await expect(word.locator(".bisel-decode-words")).toHaveCSS("opacity", "1");
});

test("words made of something are still words", async ({ page }) => {
  await open(page, "lit-text");
  const sign = demo(page, "Neon").locator(".bisel-lettering");
  await expect(sign).toHaveText("Open late");
  await expect(sign).toHaveAttribute("data-lit", "true");
  await demo(page, "Neon").getByRole("switch").focus();
  await page.keyboard.press("Space");
  await expect(sign).not.toHaveAttribute("data-lit");
  await page.keyboard.press("Space");
  await expect(sign).toHaveAttribute("data-struck", "true");
  // Selected and copied it's there once, whatever it's drawn with.
  const bulbs = demo(page, "Materials").locator(".bisel-lettering");
  await expect(bulbs.locator("svg path").first()).toBeAttached();
  expect(await bulbs.evaluate((element) => {
    getSelection()!.selectAllChildren(element);
    return getSelection()!.toString().trim();
  })).toBe("Tonight 8:30");
  await demo(page, "Materials").getByText("Chrome", { exact: true }).click();
  await expect(demo(page, "Materials").locator('.bisel-lettering[data-look="chrome"]')).toHaveText("Roadster");
});

test("a vessel says how full it is, slops when it's touched and comes to rest", async ({ page }) => {
  await open(page, "vessel");
  const place = demo(page, "Basic");
  const vessel = place.getByRole("progressbar", { name: "Linseed oil" });
  const surface = () => vessel.locator(".bisel-vessel-sunk").evaluate((element) => element.style.clipPath);
  await vessel.scrollIntoViewIfNeeded();
  await expect(vessel).toHaveAttribute("aria-valuenow", "72");
  const flat = await surface();
  expect(flat).toContain("polygon");
  const box = (await vessel.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.25, box.y + box.height * 0.5);
  await expect.poll(surface).not.toBe(flat);
  // At rest it's exactly as it was, and nothing's drawn any more.
  await expect.poll(surface, { timeout: 15_000 }).toBe(flat);
  await place.getByRole("slider").focus();
  await page.keyboard.press("Home");
  await expect(vessel).toHaveAttribute("aria-valuenow", "0");
  await expect(vessel).toHaveAttribute("aria-valuetext", "0%");
  await expect.poll(surface, { timeout: 15_000 }).toContain("inset(100%");
  // There's something on the canvas, and at the bottom there's more of it than at the top.
  await page.keyboard.press("End");
  await expect(vessel).toHaveAttribute("aria-valuenow", "100");
  await expect.poll(() => vessel.locator("canvas").evaluate((element: HTMLCanvasElement) => element.getContext("2d")!.getImageData(element.width / 2, element.height * 0.2, 1, 1).data[3]), { timeout: 15_000 }).toBe(255);
});

test("nearly full isn't full: there's still air over it", async ({ page }) => {
  await less(page);
  await open(page, "vessel");
  const place = demo(page, "Basic");
  const vessel = place.getByRole("progressbar", { name: "Linseed oil" });
  // What's in the middle, a few pixels under the top of the glass.
  const top = () => vessel.locator("canvas").evaluate((element: HTMLCanvasElement) => element.getContext("2d")!.getImageData(element.width / 2, (element.height / element.offsetHeight) * 2, 1, 1).data[3]);
  await place.getByRole("slider").focus();
  await page.keyboard.press("End");
  await expect(vessel).toHaveAttribute("aria-valuenow", "100");
  await expect.poll(top).toBe(255);
  for (let each = 0; each < 3; each += 1) await page.keyboard.press("ArrowLeft");
  await expect(vessel).toHaveAttribute("aria-valuenow", "97");
  await expect.poll(top).toBe(0);
});

test("with less motion a vessel is at its level at once", async ({ page }) => {
  await less(page);
  await open(page, "vessel");
  const place = demo(page, "Basic");
  await place.getByRole("button", { name: "Use some" }).click();
  const surface = () => place.locator(".bisel-vessel-sunk").evaluate((element) => element.style.clipPath);
  const now = await surface();
  await page.waitForTimeout(300);
  expect(await surface()).toBe(now);
});
