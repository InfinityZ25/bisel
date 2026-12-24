import { expect, test, type Locator, type Page } from "@playwright/test";

const open = async (page: Page, slug: string) => {
  await page.goto(`/bisel/components/${slug}/`);
  await page.locator("html[data-ready]").waitFor();
};
const demo = (page: Page, name: string) => page.locator(`[data-demo="${name}"]`);
const middle = async (it: Locator) => {
  await it.scrollIntoViewIfNeeded();
  const { x, y, width, height } = (await it.boundingBox())!;
  return { x: x + width / 2, y: y + height / 2, width, height };
};
/** Taken, carried in a few steps and let go of at once, at the speed it had. */
const drag = async (page: Page, from: { x: number; y: number }, by: { x: number; y: number }, { rest = 0, steps = 8 } = {}) => {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let step = 1; step <= steps; step++) await page.mouse.move(from.x + (by.x * step) / steps, from.y + (by.y * step) / steps);
  if (rest) await page.waitForTimeout(rest);
  await page.mouse.up();
};
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test.describe("deck", () => {
  const top = (deck: Locator) => deck.locator("[data-sheet]:not([inert])").last();

  test("a card is thrown the way the hand goes, and comes back", async ({ page }) => {
    await open(page, "deck");
    const deck = demo(page, "Catalogue");
    await expect(top(deck)).toContainText("Spindle-back chair");
    const from = await middle(top(deck));
    await drag(page, from, { x: 240, y: 10 });
    await expect(deck.getByRole("status").first()).toHaveText(/^Spindle-back chair: Keep\. Dining table$/);
    // However far it flies, the page gets no wider.
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    await expect(deck.locator("[data-sheet]")).toHaveCount(4);
    await expect(top(deck)).toContainText("Dining table");
    await deck.getByRole("button", { name: "Undo" }).click();
    await expect(top(deck)).toContainText("Spindle-back chair");
    await expect.poll(async () => Math.abs((await middle(top(deck))).x - from.x)).toBeLessThan(1);
  });

  test("moved a little and let go, it stays", async ({ page }) => {
    await open(page, "deck");
    const deck = demo(page, "Catalogue");
    const from = await middle(top(deck));
    // Held by its middle, its middle goes where the hand goes, however it swings. (Downwards it gives less: nothing is meant by it.)
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 120, from.y - 40, { steps: 6 });
    await expect.poll(async () => { const at = await middle(top(deck)); return Math.hypot(at.x - from.x - 120, at.y - from.y + 40); }).toBeLessThan(3);
    await page.mouse.move(from.x + 10, from.y, { steps: 6 });
    await page.waitForTimeout(150);
    await page.mouse.up();
    await expect.poll(async () => Math.abs((await middle(top(deck))).x - from.x)).toBeLessThan(1);
    await drag(page, from, { x: 50, y: 0 }, { rest: 200 });
    await expect.poll(async () => Math.abs((await middle(top(deck))).x - from.x)).toBeLessThan(1);
    await expect(top(deck)).toContainText("Spindle-back chair");
    // Where nothing is meant by it, it gives a little and comes back, however far it's pulled.
    const other = demo(page, "TrueOrFalse");
    await drag(page, await middle(top(other)), { x: 0, y: -300 }, { rest: 100 });
    await expect(top(other)).toContainText("Oak floats.");
  });

  test("the arrows throw it, and Backspace brings it back", async ({ page }) => {
    await open(page, "deck");
    const deck = demo(page, "TrueOrFalse");
    await deck.locator(".bisel-deck-pile").focus();
    await page.keyboard.press("ArrowRight");
    await expect(top(deck)).toContainText("Balsa is a hardwood.");
    await page.keyboard.press("ArrowUp");
    await expect(deck.getByRole("group")).toHaveAccessibleName("True or false: Balsa is a hardwood., 4 left");
    await page.keyboard.press("ArrowLeft");
    await expect(top(deck)).toContainText("Bamboo");
    await page.keyboard.press("Backspace");
    await page.keyboard.press("Backspace");
    await expect(top(deck)).toContainText("Oak floats.");
    await expect(deck.getByRole("status").first()).toHaveText(/Oak floats\./);
  });

  test("the buttons do the same, and at the bottom is what the app put there", async ({ page }) => {
    await open(page, "deck");
    const deck = demo(page, "TrueOrFalse");
    for (const answer of ["True", "True", "False", "False", "True"]) await deck.getByRole("button", { name: answer }).click();
    await expect(deck.getByText("5 of 5")).toBeVisible();
    await expect(deck.locator("[data-sheet]")).toHaveCount(0);
    await deck.getByRole("button", { name: "Undo" }).click();
    await expect(top(deck)).toContainText("A tree gets taller");
  });

  test("a card in the air goes along when the page scrolls, and lands on its place", async ({ page }) => {
    await open(page, "deck");
    const deck = demo(page, "Catalogue");
    const from = await middle(top(deck));
    const off = () => deck.evaluate((each) => { const [pile, sheet] = [".bisel-deck-pile", "[data-sheet]:not([inert])"].map((name) => [...each.querySelectorAll(name)].at(-1)!.getBoundingClientRect()); return Math.hypot(sheet.x - pile.x, sheet.y - pile.y); });
    await drag(page, from, { x: 90, y: -30 }, { rest: 150 });
    await page.evaluate(() => scrollBy(0, 60));
    // Never further from its place than where it was let go.
    for (let look = 0; look < 6; look++) expect(await off()).toBeLessThan(110);
    await expect.poll(off).toBeLessThan(0.5);
  });

  test.describe("under a finger", () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 700 } });
    test("going down over it scrolls the page, and going up throws the card", async ({ page, browserName }) => {
      test.skip(browserName !== "chromium", "Only Chromium can be given a real finger");
      await open(page, "deck");
      const deck = demo(page, "Catalogue");
      await deck.locator(".bisel-deck-pile").evaluate((pile) => pile.scrollIntoView({ block: "center" }));
      const finger = await page.context().newCDPSession(page);
      const swipe = async (far: number) => {
        const { x, y } = await middle(deck.locator(".bisel-deck-pile"));
        const at = (step: number) => [{ x, y: y + (far * step) / 12 }];
        await finger.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
        for (let step = 1; step <= 12; step++) {
          await finger.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(step) });
          await page.waitForTimeout(16);
        }
        await finger.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      };
      const before = await page.evaluate(() => scrollY);
      await swipe(160);
      await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(before - 60);
      await expect(top(deck)).toContainText("Spindle-back chair");
      await swipe(-240);
      await expect(top(deck)).toContainText("Dining table");
    });
  });

  test("a thousand cards are four on the page", async ({ page }) => {
    await open(page, "deck");
    const deck = demo(page, "AThousand");
    await expect(deck.locator("[data-sheet]")).toHaveCount(4);
    for (let at = 0; at < 5; at++) await deck.getByRole("button", { name: "Yes" }).click();
    await expect(top(deck)).toContainText("6");
    await expect(deck.locator("[data-sheet]")).toHaveCount(4);
  });
});

test.describe("hand", () => {
  const cards = (hand: Locator) => hand.locator("[data-card]");
  /** Where a card shows, whatever lies on it. */
  const edge = async (card: Locator) => {
    await card.scrollIntoViewIfNeeded();
    const box = (await card.boundingBox())!;
    return { x: box.x + 16, y: box.y + box.height * 0.5 };
  };

  test("a card is put on the table, and one that doesn't go there comes back", async ({ page }) => {
    await open(page, "hand");
    const game = demo(page, "FollowSuit");
    const table = game.locator('[data-target="table"]');
    let from = await edge(cards(game).nth(2));
    const to = await middle(table);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y + 40, { steps: 8 });
    await expect(table).not.toHaveAttribute("data-open");
    await page.mouse.up();
    await expect(cards(game)).toHaveCount(6);
    await expect(cards(game).nth(2).getByRole("button")).toHaveAccessibleName("5 of tides");
    await expect(game.getByRole("status").first()).toHaveText("5 of tides can't go on the table");

    await page.mouse.move(5, 5);
    await page.waitForTimeout(600);
    from = await edge(cards(game).nth(1));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x, from.y - 60, { steps: 4 });
    await expect(table).toHaveAttribute("data-open");
    await page.mouse.move(to.x, to.y + 30, { steps: 8 });
    await expect(table).toHaveAttribute("data-aimed");
    await page.mouse.up();
    await expect(cards(game)).toHaveCount(5);
    await expect(game.getByRole("status").first()).toHaveText("8 of leaves played on the table");
    await expect(table).not.toHaveAttribute("data-open");
    // It lands exactly on its place.
    await expect.poll(async () => Math.abs((await middle(table.locator(".bisel-card").last())).x - to.x)).toBeLessThan(1);
  });

  test("a card can be thrown at the table", async ({ page }) => {
    await open(page, "hand");
    const game = demo(page, "FollowSuit");
    const from = await edge(cards(game).nth(1));
    const to = await middle(game.locator('[data-target="table"]'));
    // Timed in the page: a computer with too much to do lets go long after it stopped, and that's no throw.
    await page.evaluate(([from, to]) => {
      const send = (type: string, part: number) => {
        const [clientX, clientY] = [from.x + (to.x - from.x) * part, from.y + (to.y - from.y) * part];
        document.elementFromPoint(clientX, clientY)!.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "mouse", isPrimary: true, clientX, clientY, button: type === "pointermove" ? -1 : 0, buttons: type === "pointerup" ? 0 : 1 }));
        for (const until = performance.now() + 10; performance.now() < until;);
      };
      send("pointerdown", 0);
      for (const part of [0.1, 0.2, 0.3, 0.4, 0.5]) send("pointermove", part);
      send("pointerup", 0.5);
    }, [from, to] as const);
    await expect(cards(game)).toHaveCount(5);
  });

  test("a drawn card joins the hand, and they can be put in order", async ({ page }) => {
    await open(page, "hand");
    const game = demo(page, "FollowSuit");
    await game.getByRole("button", { name: /^Draw a card/ }).click();
    await expect(cards(game)).toHaveCount(7);
    await game.getByRole("button", { name: "Sort" }).click();
    const names = await cards(game).getByRole("button").evaluateAll((all) => all.map((each) => each.getAttribute("aria-label")!.split(" of ")[1]));
    expect(names).toEqual([...names].sort((a, b) => ["suns", "tides", "leaves", "peaks"].indexOf(a) - ["suns", "tides", "leaves", "peaks"].indexOf(b)));
    // At rest they lie from left to right in that order, and none is still in the air.
    await expect.poll(async () => {
      const at = await cards(game).evaluateAll((all) => all.map((each) => { const box = each.getBoundingClientRect(); return box.x + box.width / 2; }));
      return at.every((x, index) => !index || x > at[index - 1] + 8);
    }).toBe(true);
  });

  test("the arrows go along it, Enter plays and the focus stays in the hand", async ({ page }) => {
    await open(page, "hand");
    const game = demo(page, "FollowSuit");
    const button = (name: string) => game.getByRole("button", { name, exact: true });
    await button("2 of peaks").focus();
    await page.keyboard.press("ArrowRight");
    await expect(button("8 of leaves")).toBeFocused();
    await expect(cards(game).nth(1)).toHaveAttribute("data-up");
    await page.keyboard.press("Alt+ArrowRight");
    await expect(button("8 of leaves")).toBeFocused();
    await expect(cards(game).nth(2).getByRole("button")).toHaveAccessibleName("8 of leaves");
    await page.keyboard.press("Enter");
    await expect(cards(game)).toHaveCount(5);
    await expect(cards(game).nth(2).getByRole("button")).toBeFocused();
    await expect(game.getByRole("status").first()).toHaveText("8 of leaves played on the table");
    // One that can't be played says so and stays.
    await page.keyboard.press("Home");
    await expect(cards(game).first().getByRole("button")).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Enter");
    await expect(game.getByRole("status").first()).toHaveText("2 of peaks can't be played now");
    await expect(cards(game)).toHaveCount(5);
  });

  test("with nowhere to go a press only brings one up, and says nothing of playing it", async ({ page }) => {
    await open(page, "hand");
    const many = demo(page, "HowMany");
    const at = await edge(cards(many).nth(5));
    await page.mouse.click(at.x, at.y);
    await expect(cards(many).nth(5)).toHaveAttribute("data-up");
    await page.waitForTimeout(100);
    await expect(cards(many)).toHaveCount(12);
    await expect(many.getByRole("status").first()).toHaveText("");
  });

  test("where the focus goes can be seen, in a low window too", async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await open(page, "hand");
    const beds = demo(page, "SeveralPlaces");
    await beds.locator(".bisel-hand").evaluate((hand) => hand.scrollIntoView({ block: "center" }));
    const seen = () => page.evaluate(() => { const box = document.activeElement!.getBoundingClientRect(); return box.top >= 60 && box.bottom <= innerHeight; });
    await cards(beds).nth(1).getByRole("button").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect(beds.getByRole("button", { name: "Play 5 of tides on North bed" })).toBeFocused();
    expect(await seen()).toBe(true);
    await page.keyboard.press("Escape");
    await expect(beds.getByRole("button", { name: "5 of tides", exact: true })).toBeFocused();
    expect(await seen()).toBe(true);
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await expect(beds.getByRole("button", { name: "7 of leaves", exact: true })).toBeFocused();
    expect(await seen()).toBe(true);
  });

  test("with several places to go it asks where", async ({ page }) => {
    await open(page, "hand");
    const beds = demo(page, "SeveralPlaces");
    const button = beds.getByRole("button", { name: "8 of suns", exact: true });
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(beds.getByRole("button", { name: "Play 8 of suns on North bed" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(button).toBeFocused();
    await expect(beds.getByRole("button", { name: /^Play / })).toHaveCount(0);
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(beds.getByRole("group", { name: "Middle bed" }).locator(".bisel-card")).toHaveCount(1);
    await expect(cards(beds)).toHaveCount(4);
  });

  test("under a finger they come up as it slides along, and pulled up one is taken", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, "hand");
    const game = demo(page, "FollowSuit");
    await cards(game).first().scrollIntoViewIfNeeded();
    const list = (await game.locator(".bisel-hand ul").boundingBox())!;
    const finger = (type: string, x: number, y: number) => page.evaluate(([type, x, y]) => {
      const at = document.elementFromPoint(x as number, y as number) ?? document.body;
      at.dispatchEvent(new PointerEvent(type as string, { bubbles: true, cancelable: true, pointerId: 9, pointerType: "touch", isPrimary: true, clientX: x as number, clientY: y as number, buttons: type === "pointerup" ? 0 : 1 }));
    }, [type, x, y] as const);
    const y = list.y + list.height - 40;
    await finger("pointerdown", list.x + 30, y);
    await expect(cards(game).nth(0)).toHaveAttribute("data-up");
    // Along the fan each comes up in turn.
    const seen = new Set<string>();
    let on = list.x + 30;
    while (on < list.x + list.width - 20) {
      await finger("pointermove", (on += 14), y);
      seen.add(await game.locator("[data-up]").getAttribute("data-card").then(String));
    }
    expect(seen.size).toBe(6);
    // Back to one that can be played, and up with it. It comes along from the first pixels, before it's out of the fan.
    const card = cards(game).nth(3);
    const id = await card.getAttribute("data-card");
    while (on > list.x && (await game.locator("[data-up]").getAttribute("data-card")) !== id) await finger("pointermove", (on -= 8), y);
    await page.waitForTimeout(500);
    const top = () => card.evaluate((each) => each.getBoundingClientRect().top);
    const before = await top();
    await finger("pointermove", on, y - 6);
    expect(before - (await top())).toBeGreaterThan(3);
    for (const by of [10, 20, 30, 50]) await finger("pointermove", on, y - by);
    await expect(card).toHaveAttribute("data-held");
    const to = (await game.locator('[data-target="table"]').boundingBox())!;
    for (const part of [0.4, 0.8, 1]) await finger("pointermove", on + (to.x + to.width / 2 - on) * part, y - 50 + (to.y + to.height / 2 - y + 50) * part);
    await finger("pointerup", to.x + to.width / 2, to.y + to.height / 2);
    await expect(cards(game)).toHaveCount(5);
  });

  test("one to twelve of them fit in 320 pixels", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await open(page, "hand");
    const many = demo(page, "HowMany");
    await many.scrollIntoViewIfNeeded();
    const inside = () => cards(many).evaluateAll((all) => all.every((each) => { const box = each.getBoundingClientRect(); return box.left >= 0 && box.right <= innerWidth; }));
    await expect(cards(many)).toHaveCount(12);
    expect(await inside()).toBe(true);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    const number = many.getByRole("spinbutton");
    await number.fill("1");
    await number.press("Enter");
    await expect(cards(many)).toHaveCount(1);
    expect(await inside()).toBe(true);
  });
});

test.describe("cover flow", () => {
  const flow = (page: Page) => demo(page, "Records");
  const cover = (page: Page, name: string) => flow(page).locator(".bisel-coverflow-cover").filter({ hasText: new RegExp(`^${name}`) });
  const now = (page: Page) => flow(page).locator('.bisel-coverflow-cover[aria-current="true"]');

  test("the middle one faces you and the others stand turned beside it", async ({ page }) => {
    await open(page, "cover-flow");
    await expect(now(page)).toHaveAccessibleName("Brass Meridian, Brass Meridian");
    const shapes = () => flow(page).locator(".bisel-coverflow-cover").evaluateAll((all) => all.map((each) => { const box = each.getBoundingClientRect(); return { x: box.x + box.width / 2, wide: box.width / box.height }; }));
    await expect.poll(async () => Math.abs((await shapes())[4].wide - 1)).toBeLessThan(0.01);
    const at = await shapes();
    const stage = (await flow(page).locator(".bisel-coverflow-scroller").boundingBox())!;
    expect(Math.abs(at[4].x - stage.x - stage.width / 2)).toBeLessThan(1);
    for (const side of [2, 3, 5, 6]) expect(at[side].wide).toBeLessThan(0.7);
    expect(at.every(({ x }, index) => !index || x > at[index - 1].x)).toBe(true);
  });

  test("read from the right, it's the same shelf in a mirror", async ({ page }) => {
    await page.addInitScript(() => {
      const turn = () => document.documentElement && (document.documentElement.dir = "rtl");
      if (!turn()) new MutationObserver((_, watch) => turn() && watch.disconnect()).observe(document, { childList: true });
    });
    await open(page, "cover-flow");
    await flow(page).locator(".bisel-coverflow-scroller").focus();
    await page.keyboard.press("ArrowLeft");
    await expect(now(page)).toHaveAccessibleName(/^Small Thunder/);
    const wide = (at: number) => flow(page).locator(".bisel-coverflow-cover").nth(at).evaluate((each) => { const box = each.getBoundingClientRect(); return [box.x + box.width / 2, box.width / box.height]; });
    await expect.poll(async () => Math.abs((await wide(5))[1] - 1)).toBeLessThan(0.01);
    const [before, middle, after] = [await wide(4), await wide(5), await wide(6)];
    expect(before[0]).toBeGreaterThan(middle[0]);
    expect(after[0]).toBeLessThan(middle[0]);
    expect(before[1]).toBeLessThan(0.7);
    expect(Math.abs(before[1] - after[1])).toBeLessThan(0.02);
  });

  test("a press brings one to the middle, and there it opens it", async ({ page }) => {
    await open(page, "cover-flow");
    const small = await middle(cover(page, "Small Thunder"));
    // The part of it that nothing covers.
    await page.mouse.click(small.x + small.width * 0.3, small.y);
    await expect(now(page)).toHaveAccessibleName(/^Small Thunder/);
    await expect.poll(async () => { const box = await middle(cover(page, "Small Thunder")); return Math.abs(box.width - box.height); }).toBeLessThan(1);
    await cover(page, "Small Thunder").click();
    await expect(page.getByRole("region", { name: "Notifications" }).getByText("Side one of Small Thunder")).toBeVisible();
  });

  test("the arrows, Home, End and Enter", async ({ page }) => {
    await open(page, "cover-flow");
    await flow(page).locator(".bisel-coverflow-scroller").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect(now(page)).toHaveAccessibleName(/^Paper Admirals/);
    await expect(flow(page).getByRole("status").last()).toHaveText(/Paper Admirals.*7 of 11/);
    await page.keyboard.press("Home");
    await expect(now(page)).toHaveAccessibleName(/^Low Tide/);
    await page.keyboard.press("End");
    await expect(now(page)).toHaveAccessibleName(/^Night Bus/);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("region", { name: "Notifications" }).getByText("Side one of Night Bus")).toBeVisible();
  });

  test("whichever cover is taken, and wherever, it stays under the hand", async ({ page }) => {
    await open(page, "cover-flow");
    for (const [index, at, way] of [[4, 0.3, 1], [6, 0.8, -1], [3, 0.2, 1]] as const) {
      await page.reload();
      await page.locator("html[data-ready]").waitFor();
      const held = flow(page).locator(".bisel-coverflow-cover").nth(index);
      await expect.poll(() => now(page).evaluate((cover) => { const box = cover.getBoundingClientRect(); return Math.abs(box.width - box.height); })).toBeLessThan(1);
      // A point of the cover itself, however it's turned.
      const mark = () => held.evaluate((cover, at) => {
        const mark = cover.querySelector("i") ?? cover.appendChild(document.createElement("i"));
        mark.style.cssText = `position:absolute;top:50%;left:${at * 100}%;width:0;height:0`;
        const { x, y } = mark.getBoundingClientRect();
        return { x, y };
      }, at);
      const from = await mark();
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      for (const by of [10, 40, 90, 150]) {
        await page.mouse.move(from.x + by * way, from.y, { steps: 5 });
        await expect.poll(async () => Math.abs((await mark()).x - from.x - by * way)).toBeLessThan(2.5);
      }
      await page.mouse.up();
    }
  });

  test("its words are as sharp as the screen", async ({ playwright, browserName, baseURL }) => {
    test.skip(browserName !== "chromium", "only Chrome's screen can be told to be a sharp one");
    // A screen that is one. Made out to be one, as deviceScaleFactor does, Chrome draws whatever is in an animation at half the points, which it does on no real screen.
    const browser = await playwright.chromium.launch({ args: ["--force-device-scale-factor=2"] });
    const page = await browser.newPage({ baseURL, viewport: null, deviceScaleFactor: undefined, isMobile: undefined, colorScheme: "light" });
    await open(page, "cover-flow");
    await flow(page).locator(".bisel-coverflow-scroller").focus();
    await page.keyboard.press("ArrowRight");
    await expect(now(page)).toHaveAccessibleName(/^Small Thunder/);
    // Dark words on yellow: the steepest step from one point to the next is less than half as steep when they're drawn small and blown up.
    await expect.poll(async () => {
      const { x, y, width, height } = (await now(page).boundingBox())!;
      const picture = await page.screenshot({ clip: { x: x + 6, y: y + height - 60, width: width - 12, height: 50 } });
      return page.evaluate(async (data) => {
        const image = new Image();
        image.src = `data:image/png;base64,${data}`;
        await image.decode();
        const canvas = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height });
        const drawn = canvas.getContext("2d")!;
        drawn.drawImage(image, 0, 0);
        const { data: points } = drawn.getImageData(0, 0, image.width, image.height);
        let steepest = 0;
        for (let at = 0; at < points.length - 4; at += 4) if ((at / 4 + 1) % image.width) steepest = Math.max(steepest, Math.abs(points[at + 1] - points[at + 5]));
        return steepest;
      }, picture.toString("base64"));
    }).toBeGreaterThan(130);
    await browser.close();
  });

  test("it's thrown, and stops on a cover", async ({ page }) => {
    await open(page, "cover-flow");
    const scroller = flow(page).locator(".bisel-coverflow-scroller");
    await drag(page, await middle(scroller), { x: -200, y: 0 }, { steps: 6 });
    await expect(now(page)).not.toHaveAccessibleName(/^Brass Meridian/);
    await expect(scroller).not.toHaveAttribute("data-moving");
    await expect.poll(() => now(page).evaluate((each) => { const box = each.getBoundingClientRect(); return Math.abs(box.width - box.height); })).toBeLessThan(1);
    // A press at the end of a throw presses nothing.
    await expect(page.getByText(/^Side one of/)).toHaveCount(0);
  });
});

test.describe("flip", () => {
  test("a press turns it over, and only the side that faces you can be reached", async ({ page }) => {
    await open(page, "flip");
    const card = demo(page, "Postcard").locator(".bisel-flip");
    const back = demo(page, "Postcard").getByText("Noémie");
    await expect(back).toBeHidden();
    await card.click();
    await expect(back).toBeVisible();
    await expect(card.getByRole("button", { name: "Turn over" })).toHaveAttribute("aria-pressed", "true");
    await expect(card.locator(".bisel-flip-side").first()).toHaveAttribute("inert");
    // At rest it's flat again: no layer of it is turned.
    await expect(card).not.toHaveAttribute("data-turning");
    const box = (await card.boundingBox())!;
    const side = (await card.locator(".bisel-flip-side").last().boundingBox())!;
    expect(Math.abs(box.width - side.width)).toBeLessThan(0.5);
  });

  test("it turns under the hand, and can be turned back", async ({ page }) => {
    await open(page, "flip");
    const card = demo(page, "Postcard").locator(".bisel-flip");
    const from = await middle(card);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + from.width * 0.3, from.y, { steps: 6 });
    await expect(card).toHaveAttribute("data-turning");
    // Half way it's narrower than it is wide open.
    expect((await card.locator(".bisel-flip-side").first().boundingBox())!.width).toBeLessThan(from.width * 0.8);
    await page.mouse.move(from.x + 4, from.y, { steps: 6 });
    await page.waitForTimeout(120);
    await page.mouse.up();
    await expect(card).not.toHaveAttribute("data-turning");
    await expect(demo(page, "Postcard").getByText("Noémie")).toBeHidden();
    await drag(page, from, { x: from.width * 0.7, y: 0 });
    await expect(demo(page, "Postcard").getByText("Noémie")).toBeVisible();
  });

  test("pressed again as it turns, it goes back", async ({ page }) => {
    await open(page, "flip");
    const card = demo(page, "Postcard").locator(".bisel-flip");
    const { x, y } = await middle(card);
    await page.mouse.click(x + 20, y);
    await expect(card).toHaveAttribute("data-turning");
    await page.mouse.click(x + 20, y);
    await expect(card).not.toHaveAttribute("data-turning");
    await expect(card.getByRole("button")).toHaveAttribute("aria-pressed", "false");
    await expect(demo(page, "Postcard").getByText("Noémie")).toBeHidden();
  });

  test("Space turns it, and it says so", async ({ page }) => {
    await open(page, "flip");
    const card = demo(page, "Questions").getByRole("button", { name: "What does a rebate do?" });
    await card.focus();
    await page.keyboard.press("Space");
    await expect(card).toHaveAttribute("aria-pressed", "true");
    await expect(demo(page, "Questions").getByText(/^It’s a step cut along an edge/)).toBeVisible();
    await page.keyboard.press("Space");
    await expect(demo(page, "Questions").getByText(/^It’s a step cut along an edge/)).toBeHidden();
  });

  test("the app can turn it back", async ({ page }) => {
    await open(page, "flip");
    const cards = demo(page, "Pairs").locator(".bisel-flip");
    const up = demo(page, "Pairs").locator('.bisel-flip > button[aria-pressed="true"]');
    await cards.nth(0).click();
    await cards.nth(1).click();
    await expect(up).toHaveCount(2);
    await cards.nth(2).click();
    await expect(up).toHaveCount(1);
  });
});

test.describe("scene", () => {
  const place = (page: Page, at: number) => demo(page, "Hero").locator(".bisel-scene-layer").nth(at).evaluate((layer) => { const box = layer.getBoundingClientRect(); const own = layer.parentElement!.getBoundingClientRect(); return { x: box.x + box.width / 2 - own.x - own.width / 2, y: box.y + box.height / 2 - own.y - own.height / 2 }; });
  const last = 9;

  test("what's far goes with the hand and what's near against it", async ({ page }) => {
    await open(page, "scene");
    const scene = demo(page, "Hero").locator(".bisel-scene");
    const { x, y, width } = await middle(scene);
    await page.mouse.move(x, y);
    await page.mouse.move(x + width * 0.45, y, { steps: 4 });
    await expect.poll(async () => (await place(page, 0)).x).toBeGreaterThan(20);
    expect((await place(page, 5)).x).toBeLessThan((await place(page, 0)).x);
    expect((await place(page, last - 1)).x).toBeLessThan(-4);
    expect(Math.abs((await place(page, last)).x)).toBeLessThan(0.5);
    await page.mouse.move(x, 2);
    await expect.poll(async () => Math.abs((await place(page, 0)).x)).toBeLessThan(0.5);
  });

  test("it shifts as the page scrolls, and never shows an edge", async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 600 });
    await open(page, "scene");
    const covers = () => demo(page, "Hero").locator(".bisel-scene").evaluate((scene) => {
      const own = scene.getBoundingClientRect();
      return [...scene.children].every((layer) => { const box = layer.getBoundingClientRect(); return box.left <= own.left && box.right >= own.right && box.top <= own.top && box.bottom >= own.bottom; });
    });
    const before = (await place(page, 0)).y;
    expect(await covers()).toBe(true);
    await page.evaluate(() => scrollTo(0, 420));
    await expect.poll(async () => (await place(page, 0)).y - before).toBeGreaterThan(8);
    expect(await covers()).toBe(true);
  });

  test("the page stays where it was scrolled to", async ({ page }) => {
    await open(page, "scene");
    for (const top of [560, 1250, 1940]) expect(await page.evaluate(async (top) => {
      scrollTo(0, top);
      await new Promise((then) => setTimeout(then, 400));
      return Math.round(scrollY);
    }, top)).toBe(top);
  });

  test("words are never soft", async ({ page }) => {
    await open(page, "scene");
    const inFocus = demo(page, "InFocus");
    await inFocus.getByRole("radio", { name: "Larches" }).click();
    const soft = (at: number) => inFocus.locator(".bisel-scene-art").nth(at).evaluate((art) => getComputedStyle(art).filter);
    await expect.poll(() => soft(2)).toMatch(/^(none|blur\(0(\.00\d*)?px\))$/);
    await expect.poll(() => soft(4)).toMatch(/blur\([1-9]/);
    expect(await soft(5)).toBe("none");
  });

  test("with less motion it holds still", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, "scene");
    const { x, y, width } = await middle(demo(page, "Hero").locator(".bisel-scene"));
    await page.mouse.move(x, y);
    await page.mouse.move(x + width * 0.4, y, { steps: 4 });
    await page.waitForTimeout(300);
    const { x: aside, y: down } = await place(page, 0);
    expect(Math.abs(aside) + Math.abs(down)).toBeLessThan(0.01);
  });
});

test("with less motion nothing flies, and everything still happens", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "deck");
  const deck = demo(page, "TrueOrFalse");
  await deck.getByRole("button", { name: "True" }).click();
  await expect(deck.locator("[data-sheet]:not([inert])").last()).toContainText("Balsa");
  await open(page, "hand");
  const game = demo(page, "FollowSuit");
  await game.getByRole("button", { name: "8 of leaves", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(game.locator("[data-card]")).toHaveCount(5);
  await expect(game.locator("[data-flying]")).toHaveCount(0);
  await open(page, "cover-flow");
  await demo(page, "Records").locator(".bisel-coverflow-scroller").focus();
  await page.keyboard.press("End");
  await expect(demo(page, "Records").locator('[aria-current="true"]')).toHaveAccessibleName(/^Night Bus/);
});

for (const slug of ["deck", "hand", "cover-flow", "flip", "scene"]) test(`${slug} fits in 320 pixels`, async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page, slug);
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});
