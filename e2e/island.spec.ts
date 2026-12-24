import { expect, test, type Locator, type Page } from "@playwright/test";

/*
 * The bars that change shape: the island, the bar at the top of a site and the
 * menu round a finger. What has to be seen half-way is read from inside the
 * page, frame by frame, so it holds on a slow machine too.
 */
const open = async (page: Page, path: string) => {
  await page.goto(`/bisel/components/${path}/`);
  await page.locator("html[data-ready]").waitFor();
};
const demo = async (page: Page, name: string) => {
  const found = page.locator(`[data-demo="${name}"]`);
  await found.evaluate((element) => element.scrollIntoView({ block: "center" }));
  return found;
};
const boxOf = async (locator: Locator) => (await locator.boundingBox())!;
const middle = async (locator: Locator) => {
  const { x, y, width, height } = await boxOf(locator);
  return { x: x + width / 2, y: y + height / 2 };
};
/** Once it stops moving. */
const settled = (locator: Locator) =>
  locator.evaluate(async (element) => {
    let last = "";
    for (let same = 0; same < 6; ) {
      await new Promise(requestAnimationFrame);
      const box = element.getBoundingClientRect();
      const now = [box.x, box.y, box.width, box.height, element.getAttribute("style")].join();
      same = now === last ? same + 1 : 0;
      last = now;
    }
  });

/* ---- Island ---- */
const going = async (page: Page) => {
  await open(page, "island");
  const place = await demo(page, "GoingOn");
  const island = place.getByRole("region", { name: "Going on now" });
  return { place, island, body: island.locator(".bisel-island-body"), pill: island.locator("[data-face=pill][data-on]"), drop: island.locator("[data-face=drop][data-on]"), card: island.locator("[data-face=card][data-on]") };
};
/** How many shapes its line is made of. */
const shapes = (body: Locator) => body.evaluate((element) => element.style.clipPath.split("M").length - 1);

test("pressed it opens into its card, and Escape or a press outside puts it away", async ({ page }) => {
  const { island, pill, card } = await going(page);
  await expect(pill).toHaveAttribute("aria-expanded", "false");
  await pill.click();
  await expect(card.getByText("Glue drying")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card).toHaveCount(0);
  await expect(pill).toHaveAttribute("aria-expanded", "false");
  await pill.click();
  await expect(card).toBeVisible();
  await settled(island.locator(".bisel-island-body"));
  await page.mouse.click(5, 300);
  await expect(card).toHaveCount(0);
});

test("from the keyboard the focus goes into the card, stays in the island and comes back to the pill", async ({ page }) => {
  const { pill, card } = await going(page);
  await pill.focus();
  await page.keyboard.press("Enter");
  await expect(card.getByRole("button", { name: "Five minutes more" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(pill).toBeFocused();
});

test("what's urgent takes the pill, opens and is said once", async ({ page }) => {
  const { place, island, pill, drop, card } = await going(page);
  const said = island.getByRole("status");
  await expect(said).toHaveText("");
  await place.getByRole("button", { name: "A call" }).click();
  await expect(said).toHaveText("Call from Pilar Soto");
  await expect(card.getByText("About the alder table")).toBeVisible();
  await card.getByRole("button", { name: "Answer" }).click();
  await expect(card).toHaveCount(0);
  await expect(pill).toContainText("Talking to Pilar Soto");
  await expect(drop).toContainText("Glue drying");
  // Answered, it's the same thing going on. It isn't said again.
  await expect(said).toHaveText("Call from Pilar Soto");
  await pill.click();
  await card.getByRole("button", { name: "Hang up" }).click();
  await expect(pill).toContainText("Glue drying");
  await expect(drop).toHaveCount(0);
});

test("the second comes away as a drop through a neck, and each opens its own card", async ({ page }) => {
  const { place, body, pill, drop, card } = await going(page);
  await settled(body);
  expect(await shapes(body)).toBe(1);
  // Watched from before the press till it has broken, however long the press takes to get there.
  const seen = body.evaluate(async (element) => {
    const counts = new Set<number>();
    for (const from = performance.now(); !counts.has(2) && performance.now() - from < 12000; ) {
      await new Promise(requestAnimationFrame);
      counts.add(element.style.clipPath.split("M").length - 1);
    }
    return [...counts];
  });
  await place.getByRole("button", { name: "Music" }).click();
  // One line while they hold together, two once the neck has broken.
  expect(await seen).toEqual([1, 2]);
  await expect.poll(() => shapes(body)).toBe(2);
  await expect(pill).toContainText("Playing Slow Grain");
  await drop.click();
  await expect(card.getByText("Glue drying")).toBeVisible();
  await expect.poll(() => shapes(body)).toBe(1);
});

test("a third thing waits behind the drop, which says so, and the arrows or a push bring it round", async ({ page }) => {
  const { place, body, pill, drop, card } = await going(page);
  await place.getByRole("button", { name: "Music" }).click();
  await place.getByRole("button", { name: "A call" }).click();
  await card.getByRole("button", { name: "Answer" }).click();
  await expect(pill).toContainText("Talking to Pilar Soto");
  await expect(drop).toContainText("Playing Slow Grain, 1 more");
  await expect.poll(() => shapes(body)).toBe(2);
  // In the order they're seen, whichever was there first.
  await pill.focus();
  await page.keyboard.press("Tab");
  await expect(drop).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(pill).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowRight");
  await expect(drop).toContainText("Glue drying on the oak bookcase, 1 more");
  await expect(drop).toBeFocused();
  await expect.poll(() => shapes(body)).toBe(2);
  await settled(body);
  // Pushed into the pill, it comes back as the next one. That isn't a press.
  const at = await middle(drop);
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x - 30, at.y, { steps: 5 });
  await page.mouse.up();
  await expect(drop).toContainText("Playing Slow Grain");
  await expect(card).toHaveCount(0);
  await place.getByRole("button", { name: "Glue drying", exact: true }).click();
  await expect(drop).not.toContainText("more");
});

test("a press isn't lost when the clock ticks under it", async ({ page }) => {
  const { body, pill, card } = await going(page);
  await settled(body);
  const { x, y, width, height } = await boxOf(pill);
  await page.mouse.move(x + width * 0.72, y + height / 2);
  // Down just before a tick, and up after it.
  const ticks = () => pill.evaluate((element) => new Promise((done) => new MutationObserver((_, watching) => { watching.disconnect(); done(null); }).observe(element, { subtree: true, childList: true, characterData: true, attributes: true })));
  await ticks();
  await page.mouse.down();
  await ticks();
  await page.mouse.up();
  await expect(card.getByText("Glue drying")).toBeVisible();
});

for (const width of [390, 320])
  test(`at ${width} pixels its first card keeps its figure clear of its buttons`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    const { body, pill, card } = await going(page);
    await pill.click();
    await expect(card.getByText("Glue drying")).toBeVisible();
    await settled(body);
    const figure = await boxOf(card.locator("[data-piece=left]"));
    const whole = await boxOf(card);
    for (const button of await card.getByRole("button").all()) {
      const box = await boxOf(button);
      const apart = box.x >= figure.x + figure.width || box.x + box.width <= figure.x || box.y >= figure.y + figure.height || box.y + box.height <= figure.y;
      expect(apart).toBe(true);
      expect(box.x + box.width).toBeLessThanOrEqual(whole.x + whole.width);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });

test("nothing in it is squashed while it changes, and it can be turned round half-way", async ({ page }) => {
  const { body, pill, card } = await going(page);
  await settled(body);
  const seen = body.evaluate(async (element) => {
    const out = { squashed: 0, frames: 0, tallest: 0 };
    for (const from = performance.now(); performance.now() - from < 1200; ) {
      await new Promise(requestAnimationFrame);
      const face = element.querySelector<HTMLElement>("[data-face=card]");
      if (!face) continue;
      const { a, b, c, d } = new DOMMatrix(getComputedStyle(face).transform);
      out.frames++;
      if (Math.abs(a - d) > 0.001 || b || c) out.squashed++;
    }
    return out;
  });
  await pill.click();
  await page.waitForTimeout(90);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(90);
  await pill.click();
  const { squashed, frames } = await seen;
  expect(frames).toBeGreaterThan(3);
  expect(squashed).toBe(0);
  await expect(card).toBeVisible();
});

test("pulled, it comes out as far as the hand goes, and let go it opens or goes back", async ({ page }) => {
  const { body, pill, card } = await going(page);
  await settled(body);
  const from = await middle(pill);
  const tall = () => body.evaluate((element) => { const ys = [...element.style.clipPath.matchAll(/[\d.]+ ([\d.]+)(?= [ALZ])/g)].map(([, y]) => Number(y)); return Math.max(...ys) - Math.min(...ys); });
  const rest = await tall();
  // It rises a little to meet the pointer, and that's where the hand takes it from.
  await page.mouse.move(from.x, from.y);
  await expect.poll(tall).toBeGreaterThan(rest + 1.5);
  await settled(body);
  const met = await tall();
  await page.mouse.down();
  await page.mouse.move(from.x, from.y + 14, { steps: 4 });
  // WebKit gives the pointer in whole pixels.
  await expect.poll(async () => Math.abs((await tall()) - met - 14)).toBeLessThanOrEqual(1);
  // Not far enough, and slowly.
  await page.waitForTimeout(150);
  await page.mouse.up();
  await expect(card).toHaveCount(0);
  await expect.poll(tall).toBeCloseTo(rest, 0);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, from.y + 75, { steps: 6 });
  await page.waitForTimeout(100);
  await page.mouse.up();
  await expect(card.getByText("Glue drying")).toBeVisible();
});

test("held half-way, the words wait till what travels is out of their way, and nothing in the card is pressed", async ({ page }) => {
  const { place, island, body, pill, card } = await going(page);
  await place.getByRole("button", { name: "Music" }).click();
  await expect(pill).toContainText("Playing Slow Grain");
  await expect.poll(() => shapes(body)).toBe(2);
  await settled(body);
  const from = await middle(pill);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, from.y + 55, { steps: 6 });
  await settled(body);
  await expect(island.locator(".bisel-island-stage")).toHaveAttribute("data-held", "");
  const words = island.locator("[data-face=card]").filter({ hasText: "Slow Grain" });
  expect(Number(await words.evaluate((element) => getComputedStyle(element).opacity))).toBeLessThan(0.35);
  await expect(words).toHaveCSS("pointer-events", "none");
  await page.mouse.move(from.x, from.y + 110, { steps: 6 });
  await page.mouse.up();
  await expect(card.getByText("Slow Grain")).toBeVisible();
  await expect(words).toHaveCSS("opacity", "1");
});

test("with less motion it's simply there", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { body, pill, card } = await going(page);
  const before = await body.evaluate((element) => element.style.clipPath);
  await pill.click();
  await expect(card).toBeVisible();
  const after = await body.evaluate((element) => element.style.clipPath);
  expect(after).not.toBe(before);
  await page.waitForTimeout(200);
  expect(await body.evaluate((element) => element.style.clipPath)).toBe(after);
});

/* ---- NavBar ---- */
const bar = async (page: Page, variant: string) => {
  await open(page, "nav-bar");
  const place = await demo(page, "AsItScrolls");
  if (variant !== "Floating") await place.getByText(variant, { exact: true }).click();
  const scroller = place.locator(".bisel-navbar").locator("..");
  const to = async (top: number) => {
    // Read once it stands still: a busy machine draws it a while after it has scrolled.
    await scroller.evaluate(async (element, top) => {
      element.scrollTop = top;
      const where = () => [...element.querySelectorAll(".bisel-navbar-piece")].map((piece) => piece.getBoundingClientRect().x).join();
      for (let [still, before] = [0, ""]; still < 3; ) {
        await new Promise(requestAnimationFrame);
        still = where() === before ? still + 1 : 0;
        before = where();
      }
    }, top);
  };
  return { place, scroller, to, header: place.locator(".bisel-navbar"), piece: (index: number) => place.locator(`.bisel-navbar-piece[data-cell="${index}"]`) };
};

test("the floating bar closes up with the page and opens again with it", async ({ page }) => {
  const { to, header, piece } = await bar(page, "Floating");
  const wide = async () => (await boxOf(piece(2))).x - (await boxOf(piece(0))).x;
  const [apart, height] = [await wide(), (await boxOf(header)).height];
  const surface = header.locator(".bisel-navbar-surface");
  const shadow = () => surface.evaluate((element) => Number(getComputedStyle(element, "::before").opacity));
  await to(64);
  const [half, low] = [await wide(), await shadow()];
  await to(400);
  const [closed, high] = [await wide(), await shadow()];
  // The further the page has gone the higher it stands over it.
  expect(low).toBeLessThan(0.1);
  expect(high).toBeGreaterThan(0.5);
  expect(half).toBeLessThan(apart - 10);
  expect(closed).toBeLessThan(half - 10);
  // It takes the same room all along, so nothing under it moves.
  expect((await boxOf(header)).height).toBe(height);
  await to(64);
  expect(await wide()).toBeCloseTo(half, 0);
  await to(0);
  expect(await wide()).toBeCloseTo(apart, 0);
});

test("the three pieces of the split bar touch, and become one", async ({ page }) => {
  const { to, piece, header } = await bar(page, "Split");
  const gaps = async () => {
    const [first, second, third] = [await boxOf(piece(0)), await boxOf(piece(1)), await boxOf(piece(2))];
    return [second.x - first.x - first.width, third.x - second.x - second.width];
  };
  for (const gap of await gaps()) expect(gap).toBeGreaterThan(20);
  await to(300);
  for (const gap of await gaps()) expect(Math.abs(gap)).toBeLessThan(1);
  await expect(header.locator(".bisel-navbar-surface")).toHaveCSS("opacity", "1");
  await to(0);
  await expect(header.locator(".bisel-navbar-surface")).toHaveCSS("opacity", "0");
});

test("where the links don't fit they're in the sheet, whatever the window, and come back when they do", async ({ page }) => {
  const { scroller, header } = await bar(page, "Floating");
  const [link, button] = [header.getByRole("link", { name: "Prices" }), header.getByRole("button", { name: "Show menu" })];
  await expect(link).toBeVisible();
  await expect(button).toBeHidden();
  const wide = (width: string) => scroller.evaluate((element, width) => { element.style.width = width; }, width);
  await wide("480px");
  await expect(button).toBeVisible();
  await expect(link).toBeHidden();
  // It has made up its mind.
  const seen = await header.evaluate(async (element) => {
    const states = new Set<boolean>();
    for (let frame = 0; frame < 20; frame++) {
      states.add(element.hasAttribute("data-tight"));
      await new Promise(requestAnimationFrame);
    }
    return [...states];
  });
  expect(seen).toEqual([true]);
  await button.click();
  await expect(page.getByRole("dialog", { name: "Holt & Kane" }).getByRole("link", { name: "Prices" })).toBeVisible();
  // Should there be room again, the sheet doesn't stay behind.
  await wide("");
  await expect(page.getByRole("dialog", { name: "Holt & Kane" })).toHaveCount(0);
  await expect(link).toBeVisible();
  await expect(button).toBeHidden();
});

test("a panel opens under it wherever the page is, and Escape gives the focus back", async ({ page }) => {
  const { to, header } = await bar(page, "Floating");
  await to(400);
  const work = header.getByRole("button", { name: "Work" });
  await work.click();
  await expect(header.getByRole("link", { name: "Shelving" })).toBeVisible();
  expect((await boxOf(header.locator(".bisel-nav-face"))).y).toBeGreaterThan((await boxOf(work)).y);
  await page.keyboard.press("Escape");
  await expect(header.getByRole("link", { name: "Shelving" })).toBeHidden();
  await expect(work).toBeFocused();
});

test("for reading it goes on the way down, comes back on the way up, and says how far one has got", async ({ page }) => {
  await open(page, "nav-bar");
  const place = await demo(page, "ForReading");
  const header = place.locator(".bisel-navbar");
  const scroller = header.locator("..");
  const go = async (to: number) => {
    await scroller.evaluate(async (element, to) => {
      for (const from = element.scrollTop, step = (to - from) / 6; Math.abs(element.scrollTop - to) > 1; ) {
        element.scrollTop = Math.abs(to - element.scrollTop) < Math.abs(step) ? to : element.scrollTop + step;
        await new Promise(requestAnimationFrame);
      }
    }, to);
  };
  const end = await scroller.evaluate((element) => element.scrollHeight - element.clientHeight);
  await go(end * 0.6);
  await expect(header).toHaveAttribute("data-away", "");
  // That's when one reads, so the line stays.
  const [edge, box] = [await boxOf(header.locator(".bisel-navbar-line")), await boxOf(scroller)];
  expect(edge.y).toBeGreaterThanOrEqual(box.y - 1);
  expect(edge.y).toBeLessThan(box.y + 12);
  await go(end * 0.5);
  await expect(header).not.toHaveAttribute("data-away");
  const line = await header.evaluate((element) => new DOMMatrix(getComputedStyle(element.querySelector(".bisel-navbar-line")!, "::before").transform).a);
  expect(line).toBeCloseTo(0.5, 1);
  // Somebody in it with the keyboard keeps it.
  await go(end * 0.8);
  await expect(header).toHaveAttribute("data-away", "");
  await header.getByRole("link", { name: "Drawings" }).focus();
  await expect(header).not.toHaveAttribute("data-away");
});

test("closing, the sheet leaves only its name and its button, and takes them to the bar's", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "nav-bar");
  const place = await demo(page, "AsItScrolls");
  await place.getByRole("button", { name: "Show menu" }).click();
  const sheet = page.getByRole("dialog", { name: "Holt & Kane" });
  await sheet.getByRole("button", { name: "Work" }).click();
  await expect(sheet.getByRole("link", { name: "Doors" })).toBeVisible();
  await settled(sheet.getByRole("link", { name: "Doors" }));
  // Held on its way instead of watched: how much of it is seen depends on how often the machine draws.
  const seen = await sheet.evaluate(async (element) => {
    const [body, foot, name, bar] = [element.querySelector(".bisel-navsheet-body")!, element.querySelector(".bisel-navsheet-foot")!, element.querySelector(".bisel-navbar-brand")!, element.closest("header")!.querySelector(".bisel-navbar-brand")!];
    element.querySelector<HTMLElement>("[data-dialog-close]")!.click();
    const endOf = (motion: Animation) => Number(motion.effect!.getComputedTiming().endTime);
    let [going, shape]: [Animation[], Animation | undefined] = [[], undefined];
    while (!shape) {
      // Asked before the next frame: on a slow computer the first of them is over by then.
      await new Promise((done) => setTimeout(done));
      going = element.getAnimations({ subtree: true });
      shape = going.find((each) => (each as CSSTransition).transitionProperty === "clip-path");
    }
    return [0, 0.4, 0.7].map((part) => {
      going.forEach((each) => {
        each.pause();
        each.currentTime = Math.min(endOf(shape) * part, endOf(each));
      });
      return { foot: Number(getComputedStyle(foot).opacity), words: Number(getComputedStyle(body).opacity), sheet: Number(getComputedStyle(element).opacity), off: Math.abs(name.getBoundingClientRect().y - bar.getBoundingClientRect().y) };
    });
  });
  const [first, half, late] = seen;
  expect(first.words).toBe(1);
  expect(first.off).toBeGreaterThan(late.off);
  expect(half.words).toBeCloseTo(0, 5);
  expect(half.foot).toBeCloseTo(0, 5);
  expect(half.off).toBeLessThan(first.off);
  expect(late.sheet).toBe(1);
  expect(late.off).toBeLessThan(12);
});

test("on a phone it opens over the whole screen, and closes back into the bar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "nav-bar");
  const place = await demo(page, "AsItScrolls");
  await expect(place.getByRole("link", { name: "Prices" })).toBeHidden();
  const button = place.getByRole("button", { name: "Show menu" });
  await button.click();
  const sheet = page.getByRole("dialog", { name: "Holt & Kane" });
  await expect(sheet.getByRole("link", { name: "Prices" })).toBeVisible();
  await expect.poll(async () => (await boxOf(sheet)).height).toBe(844);
  await sheet.getByRole("button", { name: "Timber" }).click();
  await expect(sheet.getByRole("link", { name: "Oak" })).toBeVisible();
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet).toHaveCount(0);
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(sheet).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(button).toBeFocused();
  // A long word doesn't push it sideways.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

/* ---- RadialMenu ---- */
const pictures = async (page: Page) => {
  await open(page, "radial-menu");
  const place = await demo(page, "OnAPicture");
  return { place, said: place.getByRole("status"), picture: (name: string) => place.getByRole("button", { name }), menu: page.getByRole("menu", { name: "Window seat" }) };
};
const items = (menu: Locator) => menu.getByRole("menuitem");

test("press and hold, slide and let go: one movement", async ({ page }) => {
  const { place, said, picture, menu } = await pictures(page);
  await place.evaluate((element) => element.addEventListener("click", () => element.setAttribute("data-clicked", ""), true));
  const from = await middle(picture("Window seat"));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await expect(items(menu)).toHaveCount(5);
  await page.mouse.move(from.x + 60, from.y - 60, { steps: 5 });
  await expect(menu.getByRole("menuitem", { name: "Send" })).toHaveAttribute("data-on", "true");
  await page.mouse.up();
  await expect(said).toHaveText("Window seat sent to Pilar");
  await expect(menu).toHaveCount(0);
  // The picture isn't pressed as well.
  await expect(place).not.toHaveAttribute("data-clicked");
});

/** By a hand of its own, so it's as quick on a slow machine. `at` is how far across what's flicked over. */
const flick = (over: Locator, dx: number, dy: number, pointerType = "mouse", at = 0.5) =>
  over.evaluate((element, [dx, dy, pointerType, at]) => {
    const box = element.getBoundingClientRect();
    const [x, y] = [box.x + box.width * at, box.y + box.height / 2];
    const send = (type: string, by: number) => element.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 77, pointerType, isPrimary: true, button: type === "pointermove" ? -1 : 0, buttons: type === "pointerup" ? 0 : 1, clientX: x + dx * by, clientY: y + dy * by }));
    send("pointerdown", 0);
    for (const by of [0.3, 0.7, 1]) send("pointermove", by);
    const seen = document.querySelector("[role=menu]:popover-open") !== null;
    send("pointerup", 1);
    return seen;
  }, [dx, dy, pointerType, at] as const);

test("a flick does it without waiting for the menu, and a tap doesn't open it", async ({ page }) => {
  const { place, said, picture } = await pictures(page);
  expect(await flick(picture("Window seat"), 45, -45)).toBe(false);
  await expect(said).toHaveText("Window seat sent to Pilar");
  await flick(picture("Ash chair"), 0, -60);
  await expect(place.getByRole("img", { name: "Marked" }).or(place.getByLabel("Marked"))).toHaveCount(2);
  await picture("Alder table").click();
  await page.waitForTimeout(350);
  await expect(page.locator("[role=menu]:popover-open")).toHaveCount(0);
});

test("each action is always the same way, wherever it's pressed", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { said, picture } = await pictures(page);
  for (const [name, at] of [["Alder table", 0.04], ["Oak bookcase", 0.96], ["Ash chair", 0.3], ["Window seat", 0.6]] as const) {
    await flick(picture(name), -60, 0, "mouse", at);
    await expect(said).toHaveText(`${name} copied`);
    await flick(picture(name), 45, -45, "mouse", at);
    await expect(said).toHaveText(`${name} sent to Pilar`);
  }
  // Seen, it's moved in from the side and stands clear of the hand, which hasn't pointed at anything yet.
  const { x, y, height } = await boxOf(picture("Ash chair"));
  await page.mouse.move(x + 4, y + height / 2);
  await page.mouse.down();
  const menu = page.getByRole("menu", { name: "Ash chair" });
  await expect(items(menu)).toHaveCount(5);
  await settled(items(menu).last());
  await expect(menu.locator("[data-on]").and(items(menu))).toHaveCount(0);
  const copy = await boxOf(menu.getByRole("menuitem", { name: "Copy" }));
  expect(copy.x).toBeGreaterThanOrEqual(0);
  expect(copy.y + copy.height).toBeLessThan(y + height / 2);
  // And what's under the hand is what's meant.
  const send = await middle(menu.getByRole("menuitem", { name: "Send" }));
  await page.mouse.move(send.x, send.y, { steps: 6 });
  await page.mouse.up();
  await expect(said).toHaveText("Ash chair sent to Pilar");
});

test("what can't be undone isn't done unseen: the flick opens the menu there, to be confirmed", async ({ page }) => {
  const { place, said, picture, menu } = await pictures(page);
  await flick(picture("Window seat"), 60, 6);
  const away = menu.getByRole("menuitem", { name: "Throw away" });
  await expect(away).toHaveAttribute("data-on", "true");
  await expect(picture("Window seat")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(said).toHaveText("Press and hold a picture");
  await flick(picture("Window seat"), 60, 6);
  await expect(away).toHaveAttribute("data-on", "true");
  // The click that ends a flick is swallowed for a moment, and Enter is one too.
  await page.waitForTimeout(150);
  await page.keyboard.press("Enter");
  await expect(said).toHaveText("Window seat thrown away");
  await expect(place.getByRole("listitem")).toHaveCount(3);
});

test("a finger scrolls past the pictures, and on a drawing it flicks", async ({ page }) => {
  const { place, said, picture } = await pictures(page);
  await flick(picture("Window seat"), 45, -45, "touch");
  await flick(picture("Oak bookcase"), 60, 6, "touch");
  await expect(said).toHaveText("Press and hold a picture");
  await expect(place.getByRole("listitem")).toHaveCount(4);
  await expect(place.locator(".bisel-radial-ground").first()).toHaveCSS("touch-action", "auto");
  const plan = await demo(page, "OnAPlan");
  await expect(plan.locator(".bisel-radial-ground")).toHaveCSS("touch-action", "none");
  await flick(plan.getByRole("button", { name: "The room" }), 0, -60, "touch");
  await expect(plan.getByRole("status")).toHaveText("6 things in the room");
});

test("under a real finger a swipe is a scroll, and a press that waits is the menu", async ({ browser, browserName }) => {
  test.skip(browserName !== "chromium", "Only Chromium can be given a real finger.");
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const { place, said, picture } = await pictures(page);
  const fingers = await context.newCDPSession(page);
  const finger = (type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) => fingers.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  const down = () => page.evaluate(() => scrollY);
  const before = await down();
  const from = await middle(picture("Ash chair"));
  await finger("touchStart", from.x, from.y);
  for (let by = 20; by <= 160; by += 20) await finger("touchMove", from.x + by / 8, from.y - by);
  await finger("touchEnd");
  await expect.poll(down).toBeGreaterThan(before + 60);
  await expect(place.getByRole("listitem")).toHaveCount(4);
  await expect(said).toHaveText("Press and hold a picture");
  await settled(picture("Ash chair"));
  const [still, at] = [await down(), await middle(picture("Ash chair"))];
  await finger("touchStart", at.x, at.y);
  const menu = page.getByRole("menu", { name: "Ash chair" });
  await expect(items(menu)).toHaveCount(5);
  await settled(items(menu).first());
  const send = await middle(menu.getByRole("menuitem", { name: "Send" }));
  for (let step = 1; step <= 6; step++) await finger("touchMove", at.x + ((send.x - at.x) * step) / 6, at.y + ((send.y - at.y) * step) / 6);
  await finger("touchEnd");
  await expect(said).toHaveText("Ash chair sent to Pilar");
  expect(await down()).toBe(still);
  await context.close();
});

test("a right click leaves it open, for a press on what's wanted or anywhere else", async ({ page }) => {
  const { said, picture, menu } = await pictures(page);
  await picture("Window seat").click({ button: "right" });
  await expect(items(menu).first()).toBeVisible();
  await settled(items(menu).first());
  const copy = await middle(menu.getByRole("menuitem", { name: "Copy" }));
  await page.mouse.click(copy.x, copy.y);
  await expect(said).toHaveText("Window seat copied");
  await picture("Window seat").click({ button: "right" });
  await expect(items(menu).first()).toBeVisible();
  await page.mouse.click(8, 400);
  await expect(menu).toHaveCount(0);
});

test("going on outwards brings out the second ring, all of it in the window", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { said, picture } = await pictures(page);
  const menu = page.getByRole("menu", { name: "Ash chair" });
  const from = await middle(picture("Ash chair"));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await expect(items(menu).first()).toBeVisible();
  await page.mouse.move(from.x - 62, from.y - 60, { steps: 4 });
  await page.mouse.move(from.x - 112, from.y - 108, { steps: 4 });
  const second = page.getByRole("menu", { name: "Move" });
  await expect(second.getByRole("menuitem")).toHaveCount(3);
  await settled(second.getByRole("menuitem").first());
  for (const item of [...(await items(menu).all()), ...(await second.getByRole("menuitem").all())]) {
    const box = await boxOf(item);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(box.y).toBeGreaterThanOrEqual(0);
  }
  // It has moved over for that, and what's under the hand is what's meant.
  const van = await middle(second.getByRole("menuitem", { name: "Van" }));
  await page.mouse.move(van.x, van.y, { steps: 4 });
  await page.mouse.up();
  await expect(said).toHaveText("Ash chair is on the van");
});

test("Escape takes it back with the hand still down", async ({ page }) => {
  const { place, said, picture, menu } = await pictures(page);
  const from = await middle(picture("Window seat"));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await expect(items(menu)).toHaveCount(5);
  await page.mouse.move(from.x + 90, from.y + 6, { steps: 5 });
  await expect(menu.getByRole("menuitem", { name: "Throw away" })).toHaveAttribute("data-on", "true");
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await page.mouse.move(from.x + 90, from.y, { steps: 2 });
  await page.mouse.up();
  await expect(said).toHaveText("Press and hold a picture");
  await expect(place.getByRole("listitem")).toHaveCount(4);
});

test("in the reader's own colours what's chosen is theirs too", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari has no forced colours.");
  await page.emulateMedia({ forcedColors: "active" });
  const { picture, menu } = await pictures(page);
  await picture("Window seat").focus();
  await page.keyboard.press("Shift+F10");
  await expect(menu.getByRole("menuitem", { name: "Copy" })).toBeFocused();
  const own = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement("i"));
    const read = (colour: string) => ((probe.style.color = colour), getComputedStyle(probe).color);
    probe.style.setProperty("forced-color-adjust", "none");
    return { highlight: read("Highlight"), on: read("HighlightText"), canvas: read("Canvas"), text: read("CanvasText") };
  });
  await expect(menu.locator(".bisel-radial-wedge[data-on]")).toHaveCSS("fill", own.highlight);
  await expect(menu.getByRole("menuitem", { name: "Copy" })).toHaveCSS("color", own.on);
  await expect(menu.locator(".bisel-radial-band")).toHaveCSS("fill", own.canvas);
  await expect(menu.locator(".bisel-radial-band")).toHaveCSS("stroke", own.text);
});

test("from the keyboard it's a menu like any other", async ({ page }) => {
  const { said, picture, menu } = await pictures(page);
  // Nobody has to find it by chance.
  await expect(picture("Window seat")).toHaveAttribute("aria-haspopup", "menu");
  await expect(picture("Window seat")).toHaveAttribute("aria-keyshortcuts", "Shift+F10");
  await expect(picture("Window seat")).toHaveAccessibleDescription("Hold, or press Shift F10, for actions");
  await picture("Window seat").focus();
  await page.keyboard.press("Shift+F10");
  await expect(menu.getByRole("menuitem", { name: "Copy" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  const move = menu.getByRole("menuitem", { name: "Move" });
  await expect(move).toBeFocused();
  await expect(move).toHaveAttribute("aria-haspopup", "menu");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Workshop" })).toBeFocused();
  await page.keyboard.press("End");
  await expect(page.getByRole("menuitem", { name: "Drawings" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(move).toBeFocused();
  await page.keyboard.press("s");
  await expect(menu.getByRole("menuitem", { name: "Send" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(picture("Window seat")).toBeFocused();
  await page.keyboard.press("Shift+F10");
  await page.keyboard.press("s");
  await page.keyboard.press("Enter");
  await expect(said).toHaveText("Window seat sent to Pilar");
});

test("a button of its own opens it at once, and closes it", async ({ page }) => {
  await open(page, "radial-menu");
  const place = await demo(page, "FromAButton");
  const button = place.getByRole("button", { name: "Add" });
  const menu = page.getByRole("menu", { name: "Add to the job" });
  await expect(button).toHaveAttribute("aria-haspopup", "menu");
  await button.click();
  await expect(items(menu).first()).toBeVisible();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  // Its middle is the way out.
  const at = await middle(button);
  await page.mouse.click(at.x, at.y);
  await expect(menu).toHaveCount(0);
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(menu.getByRole("menuitem", { name: "Photo" })).toBeFocused();
  await page.keyboard.press("n");
  await page.keyboard.press("Enter");
  await expect(place.getByRole("status")).toHaveText("A note added");
});
