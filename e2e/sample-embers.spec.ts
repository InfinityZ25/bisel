import { expect, test, type Locator, type Page } from "@playwright/test";

const DESK = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };
/** #fast: everything has happened as soon as it's done. */
const open = async (page: Page, hash = "seed=FROSTY&fast", size = DESK) => {
  await page.setViewportSize(size);
  await page.goto(`/bisel/samples/embers/#${hash}`);
  await page.locator("html[data-ready]").waitFor();
};
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
const kept = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("bisel-embers") ?? "null") as { version: number; going: { seed: string; did: unknown[] } | null; past: { won: boolean; seed: string }[]; cards: string[] } | null);
/** Past the door and the shelf, and out to the first pair of eyes. */
const intoFight = async (page: Page) => {
  await button(page, "Take that winter").click();
  await expect(page.getByRole("heading", { name: "Take one thing off the shelf" })).toBeVisible();
  await page.locator("[data-choice]").first().click();
  await page.locator(".embers-stop-open").first().click();
  await expect(page.locator("[data-card]")).toHaveCount(5);
};
const plate = (page: Page) => page.locator(".embers-plate").first();
const lifeOf = async (page: Page) => Number((await plate(page).getAttribute("aria-label"))!.match(/(\d+) of \d+ life/)![1]);
const cardThat = (page: Page, says: RegExp) => page.locator("[data-card]").filter({ has: page.getByRole("button", { name: says }) }).first();
/** A real winter, as far as what's left after the first fight: a card that fans whatever burns, and two crows further on who don't. */
const FAN = { version: 1, going: { seed: "FAN1254", winter: 0, did: [{ do: "charm", charm: "sock" }, { do: "go", lane: 0 }, ...["card8", "card1", "card2"].map((card) => ({ do: "play", card, on: "foe0" })), { do: "end" }, ...["card3", "card0"].map((card) => ({ do: "play", card, on: "foe0" })), { do: "end" }] }, past: [], cards: [], charms: [], creatures: [], open: 0, told: true };
const keep = (page: Page, box: object) => page.addInitScript((text) => sessionStorage.getItem("put") ?? (localStorage.setItem("bisel-embers", text), sessionStorage.setItem("put", "1")), JSON.stringify(box));
type Box = { x: number; y: number; width: number; height: number };
const apart = (a: Box, b: Box) => a.x + a.width <= b.x + 1 || b.x + b.width <= a.x + 1 || a.y + a.height <= b.y + 1 || b.y + b.height <= a.y + 1;
/** Where it is, once it's done flying. */
const lying = async (page: Page, card: Locator) => {
  for (let was = await card.boundingBox(); ; ) {
    await page.waitForTimeout(100);
    const now = (await card.boundingBox())!;
    if (was && Math.hypot(now.x - was.x, now.y - was.y) < 0.5) return now;
    was = now;
  }
};
const middle = async (page: Page, selector: string) => {
  const box = (await page.locator(selector).first().boundingBox())!;
  return [box.x + box.width / 2, box.y + box.height / 2] as const;
};

test("a card dragged onto what's out there does what it says, and can be taken back", async ({ page }) => {
  await open(page, "seed=FROSTY");
  await intoFight(page);
  const before = await lifeOf(page);
  const ember = cardThat(page, /^Ember.*Hit for \d+/);
  const hit = Number((await ember.getByRole("button").getAttribute("aria-label"))!.match(/Hit for (\d+)/)![1]);
  // Where it peeks out from under the next one.
  const box = await lying(page, ember);
  const to = await middle(page, "[data-target=foe0]");
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.4);
  await page.mouse.down();
  await page.mouse.move(box.x + 20, box.y - 60, { steps: 4 });
  await page.mouse.move(...to, { steps: 8 });
  // It's said before it's done.
  await expect(plate(page).locator(".embers-life-figure")).toContainText(String(before - hit));
  await page.mouse.up();
  await expect.poll(() => lifeOf(page)).toBe(before - hit);
  await expect(page.locator("[data-card]")).toHaveCount(4);
  await expect(button(page, /^Ashes, 1 card/)).toBeVisible();

  await button(page, "Take it back").click();
  await expect.poll(() => lifeOf(page)).toBe(before);
  await expect(page.locator("[data-card]")).toHaveCount(5);
  await expect(button(page, "Nothing to take back")).toBeVisible();
});

test("from the door to the second night without a hand on the mouse", async ({ page }) => {
  await open(page);
  await button(page, "Take that winter").focus();
  await page.keyboard.press("Enter");
  // What's on offer is counted: once to look at it, and again to take it.
  await expect(page.getByRole("heading", { name: "Take one thing off the shelf" })).toBeFocused();
  await page.keyboard.press("2");
  await expect(page.locator("[data-choice]").nth(1)).toBeFocused();
  await page.keyboard.press("2");
  await expect(page.locator(".embers-stop-open").first()).toBeVisible();
  await page.keyboard.press("1");
  // From there the arrows go on to what's further off: it's told, and the snow shows the way. Nobody has gone anywhere.
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".embers-stop:focus")).toHaveAttribute("aria-label", /^Night 2: /);
  await expect(page.locator(".embers-stop:focus .embers-stop-name")).toBeVisible();
  await expect(page.locator(".embers-land path[data-there]")).toHaveAttribute("d", /^M/);
  await page.keyboard.press("1");
  await page.keyboard.press("1");
  await expect(page.locator("[data-card]")).toHaveCount(5);
  const fight = page.locator(".embers-fight");
  for (let turn = 0; turn < 25 && (await fight.count()); turn++) {
    for (const key of ["5", "5", "4", "4", "3", "3", "2", "2", "1", "1"]) await page.keyboard.press(key);
    if (await fight.count()) await page.keyboard.press("e");
  }
  await expect(page.getByRole("heading", { name: "It’s gone, and the coal’s still lit" })).toBeVisible();
  await page.keyboard.press("1");
  await page.keyboard.press("1");
  await expect(button(page, /night 1 of 9. Look at the map/)).toBeVisible();
  await page.keyboard.press("d");
  const deck = page.getByRole("dialog", { name: "Your deck" });
  await expect(deck).toBeVisible();
  // Eleven cards by now, and as many as there are of each.
  await page.keyboard.press("Escape");
  await expect(deck).toBeHidden();
  await page.keyboard.press("m");
  await expect(page.getByRole("dialog", { name: "The way so far" })).toBeVisible();
  expect((await kept(page))!.going!.did.length).toBeGreaterThan(5);
});

test.describe("under a thumb", () => {
  test.use({ hasTouch: true });
  test("on a phone a card is pressed twice, everything is in reach, and nothing hangs over the edge", async ({ page }) => {
    await open(page, "seed=FROSTY&fast", PHONE);
    await intoFight(page);
    // What's said to somebody who has never played is on neither what's there nor what it's about.
    const hint = (await page.locator(".embers-hint").boundingBox())!;
    for (const selector of [".embers-plate", "[data-target=coal]", "[data-card]"]) expect(apart(hint, (await page.locator(selector).first().boundingBox())!), `the hint is over ${selector}`).toBe(true);
    const before = await lifeOf(page);
    const ember = cardThat(page, /^Ember/).getByRole("button");
    const box = (await ember.boundingBox())!;
    const spot = [box.x + 14, box.y + box.height * 0.6] as const;
    await page.touchscreen.tap(...spot);
    // What it does is written out for the thumb that's on it.
    await expect(page.locator(".embers-caption")).toContainText("Ember. Hit for");
    await ember.tap({ position: { x: 14, y: box.height * 0.6 } });
    await expect.poll(() => lifeOf(page)).toBeLessThan(before);
    // Or it's pressed, and then what it's for.
    await button(page, "Take it back").tap();
    await expect.poll(() => lifeOf(page)).toBe(before);
    await expect(page.locator("[data-card]")).toHaveCount(5);
    const back = await lying(page, cardThat(page, /^Ember/));
    await page.touchscreen.tap(back.x + 14, back.y + back.height * 0.6);
    await expect(page.locator(".embers-caption")).toContainText("Ember. Hit for");
    await page.touchscreen.tap(...(await middle(page, "[data-target=foe0]")));
    await expect.poll(() => lifeOf(page)).toBeLessThan(before);
    // And beside it, not over it.
    const words = (await page.locator(".embers-gauge").boundingBox())!;
    for (const card of await page.locator("[data-card]").all()) expect(apart(words, (await card.boundingBox())!)).toBe(true);
    const end = (await button(page, "End turn").boundingBox())!;
    expect(end.height).toBeGreaterThanOrEqual(40);
    expect(end.y).toBeGreaterThan(PHONE.height * 0.75);
    for (const size of [PHONE, { width: 320, height: 640 }, { width: 844, height: 390 }]) {
      await page.setViewportSize(size);
      for (const selector of [".embers-plate", ".embers-gauge", ".embers-end", ".embers-bar-end", ".embers-warmth"]) {
        const it = (await page.locator(selector).first().boundingBox())!;
        expect(it.x, `${selector} at ${size.width}`).toBeGreaterThanOrEqual(0);
        expect(it.x + it.width, `${selector} at ${size.width}`).toBeLessThanOrEqual(size.width + 1);
        expect(it.y, `${selector} at ${size.width}`).toBeGreaterThanOrEqual(0);
        expect(it.y + it.height, `${selector} at ${size.width}`).toBeLessThanOrEqual(size.height + 1);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
  });
});

test("a card taken with the mouse doesn't stop the next hand, and one that would do nothing isn't let go", async ({ page }) => {
  await keep(page, FAN);
  await open(page, "");
  await expect(page.getByRole("heading", { name: "It’s gone, and the coal’s still lit" })).toBeVisible();
  await button(page, /^Take Fan the flames/).click();
  await page.locator(".embers-stop-open[data-stop=fight]").click();
  await expect(page.locator("[data-card]")).toHaveCount(5);
  // Everything that comes up does it by one clock. If a thing that's gone had stopped that, nothing would.
  const fan = cardThat(page, /^Fan the flames/);
  const box = await lying(page, fan);
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.5, { steps: 3 });
  await expect.poll(async () => (await fan.boundingBox())!.y).toBeLessThan(box.y - 12);

  // Taken and let go of over nothing, it isn't looked at any more.
  const words = page.locator(".embers-reading");
  await page.mouse.down();
  await page.mouse.move(box.x + 20, box.y - 80, { steps: 4 });
  await expect(words).toHaveAttribute("data-up");
  await page.keyboard.press("Escape");
  await expect(words).not.toHaveAttribute("data-up");
  await page.mouse.up();
  await expect(page.locator("[data-held]")).toHaveCount(0);

  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.5, { steps: 3 });
  await page.mouse.down();
  await page.mouse.move(box.x + 20, box.y - 80, { steps: 4 });
  await expect(page.locator(".embers-chip-no").first()).toHaveText("Not burning");
  await page.mouse.move(...(await middle(page, "[data-target=foe0]")), { steps: 6 });
  await page.mouse.up();
  await expect(page.locator(".embers-chip-no")).toHaveCount(0);
  await expect(page.locator("[data-card]")).toHaveCount(5);
  expect((await kept(page))!.going!.did.at(-1)).toMatchObject({ do: "go" });
});

test("there's room for the creature on a short phone, and for the words on a low screen", async ({ page }) => {
  await open(page, "the-long-night", { width: 360, height: 640 });
  await expect(page.locator("[data-card]")).toHaveCount(5);
  const boxOf = async (selector: string) => (await page.locator(selector).first().boundingBox())!;
  const crown = await page.locator(".embers-foe").evaluate((foe) => Number(getComputedStyle(foe).getPropertyValue("--crown")));
  const sheet = await boxOf(".embers-beast");
  const beast = { ...sheet, y: sheet.y + sheet.height * crown, height: sheet.height * (1 - crown) };
  expect(beast.height).toBeGreaterThan(170);
  for (const selector of [".embers-plate", ".embers-gauge", ".embers-habits"]) expect(apart(beast, await boxOf(selector)), `${selector} is over the creature`).toBe(true);
  for (const size of [{ width: 1366, height: 640 }, DESK]) {
    await page.setViewportSize(size);
    await expect(cardThat(page, /^The last log/).locator(".embers-face-words")).toBeVisible();
    for (const selector of [".embers-plate", ".embers-gauge", ".embers-habits", ".embers-end"]) expect(apart(await boxOf(selector), await boxOf("[data-card]")), `${selector} at ${size.width}`).toBe(true);
  }
});

test.describe("with a finger on the map", () => {
  test.use({ hasTouch: true });
  test("what's further on is told before anybody goes there", async ({ page }) => {
    await open(page, "seed=FROSTY&fast", PHONE);
    await button(page, "Take that winter").tap();
    await page.locator("[data-choice]").first().tap();
    const told = page.locator(".embers-way-title p");
    await expect(told).toHaveText("Press one further on to see what’s there.");
    const last = button(page, /^Night 9: The Long Night/);
    await last.tap();
    await expect(told).toHaveText("The Long Night, night 9. Nobody goes round it.");
    // All of it's on the way there, so nothing goes dark. From one of the first, some of it does.
    await expect(page.locator(".embers-stop[data-off]")).toHaveCount(0);
    expect((await last.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect((await kept(page))!.going!.did).toHaveLength(1);
    await page.locator(".embers-stop-open").first().tap();
    await expect(page.locator("[data-card]")).toHaveCount(5);
  });
});

test("a closed tab loses nothing, and rubbish in the box is a new beginning", async ({ page }) => {
  await open(page);
  await intoFight(page);
  await cardThat(page, /^Ember/).getByRole("button").press("Enter");
  await button(page, "End turn").click();
  const seen = () => page.evaluate(() => [...document.querySelectorAll("[data-card] button, .embers-plate, .embers-gauge [role=img], .embers-heap")].map((each) => each.getAttribute("aria-label")));
  await expect(page.locator("[data-card]")).toHaveCount(5);
  const was = await seen();
  await page.reload();
  await expect(page.locator("[data-card]")).toHaveCount(5);
  expect(await seen()).toEqual(was);

  await page.evaluate(() => localStorage.setItem("bisel-embers", '{"version":1,"going":{"seed":3},"past":[null],"cards":"all"'));
  await page.reload();
  await expect(page.getByRole("heading", { name: "Embers" })).toBeVisible();
  await expect(button(page, "Take that winter")).toBeEnabled();
});

test("a winter that goes badly is over, and is remembered", async ({ page }) => {
  await open(page);
  await intoFight(page);
  for (let turn = 0; turn < 40 && (await page.locator(".embers-fight").count()); turn++) await page.keyboard.press("e");
  await expect(page.getByRole("heading", { name: "It’s out" })).toBeVisible();
  // It's written down: nobody takes that back.
  await expect(button(page, "Nothing to take back")).toBeVisible();
  expect((await kept(page))!.past).toMatchObject([{ won: false, seed: "FROSTY" }]);
  await button(page, "Another winter").click();
  await button(page, "Keepers").click();
  const keepers = page.getByRole("dialog", { name: "Keepers before you" });
  await expect(keepers.getByRole("listitem")).toHaveCount(1);
  await expect(keepers).toContainText("As far as night 1 of 9");
  await keepers.getByRole("button", { name: /winter again$/ }).click();
  await expect(page.getByRole("heading", { name: "Take one thing off the shelf" })).toBeVisible();
  expect((await kept(page))!.going!.seed).toBe("FROSTY");
});

test("the same name is the same winter, for whoever it's sent to", async ({ page }) => {
  await open(page, "fast");
  await button(page, "By name").click();
  await page.getByLabel("The winter’s name").fill("  frosty morning ");
  await page.keyboard.press("Enter");
  const shelf = page.locator("[data-choice]");
  await expect(shelf).toHaveCount(3);
  const names = () => shelf.evaluateAll((all) => all.map((each) => each.getAttribute("aria-label")));
  const mine = await names();
  await page.evaluate(() => localStorage.clear());
  await open(page, "seed=FROSTY-MORNING&fast");
  await page.reload();
  await expect(page.getByText("Somebody sent you a winter")).toContainText("FROSTY-MORNING");
  await button(page, "Take that winter").click();
  await expect(shelf).toHaveCount(3);
  expect(await names()).toEqual(mine);

  await button(page, "More").click();
  await page.getByRole("menuitem", { name: "Give up this winter" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Give it up" }).click();
  await expect(page.getByRole("heading", { name: "Embers" })).toBeVisible();
});

test("the almanac only knows what's been seen, and all of it can be forgotten and remembered", async ({ page }) => {
  await open(page);
  await intoFight(page);
  await page.keyboard.press("a");
  const almanac = page.getByRole("dialog", { name: "Almanac" });
  await expect(almanac.getByRole("tab", { name: /Cards/ })).toContainText(/4\/\d\d/);
  await expect(almanac.getByRole("img", { name: "A card you haven’t seen" }).first()).toBeVisible();
  await almanac.getByRole("tab", { name: /Creatures/ }).click();
  await expect(almanac.getByRole("heading", { name: "Only its eyes, so far" }).first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(almanac).toBeHidden();

  await button(page, "More").click();
  await page.getByRole("menuitem", { name: "Settings" }).click();
  await button(page, "Forget it all").click();
  await expect(page.getByRole("heading", { name: "Embers" })).toBeVisible();
  expect((await kept(page))!.cards).toEqual([]);
  await button(page, "Remember it").click();
  await expect(page.locator("[data-card]")).toHaveCount(5);
  expect((await kept(page))!.cards).toHaveLength(4);
});

test("turned all the way down it still says what's happening", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
  await open(page, "seed=FROSTY");
  await intoFight(page);
  const before = await lifeOf(page);
  await cardThat(page, /^Ember/).getByRole("button").press("Enter");
  await expect.poll(() => lifeOf(page)).toBeLessThan(before);
  await expect(page.locator("main ~ [role=status]")).toContainText(/takes \d+, \d+ left/);
  await button(page, "End turn").click();
  await expect(page.locator("[data-card]")).toHaveCount(5);
  await expect(page.locator("main ~ [role=status]")).not.toBeEmpty();
  await expect(plate(page)).toBeVisible();
});

test("the long night is a picture: it plays, and nothing of it is kept", async ({ page }) => {
  await open(page, "the-long-night");
  await expect(plate(page)).toHaveAttribute("aria-label", /The Long Night, 74 of 170 life/);
  await expect(page.locator("[data-card]")).toHaveCount(5);
  await cardThat(page, /^The last log/).getByRole("button").press("Enter");
  await expect.poll(() => lifeOf(page)).toBeLessThan(74);
  expect(await kept(page)).toBeNull();
});

test("the thaw is a picture too, and what it says of the winter can be sent", async ({ page }) => {
  await open(page, "the-thaw");
  await expect(page.getByRole("heading", { name: "The thaw" })).toBeVisible();
  // The light gets there first.
  await expect(page.locator(".embers-after[data-come]")).toHaveCount(1);
  await expect(page.locator(".embers-ending-seed b")).toHaveText("MIDWINTER");
  await expect(page.locator(".embers-figures")).toContainText("61");
  for (const size of [DESK, PHONE, { width: 320, height: 640 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(size);
    for (const name of ["The same winter", "Another winter"]) {
      const box = (await button(page, name).boundingBox())!;
      expect(box.x + box.width, `${name} at ${size.width}`).toBeLessThanOrEqual(size.width);
      expect(box.y + box.height, `${name} at ${size.width}`).toBeLessThanOrEqual(size.height);
    }
  }
  expect(await kept(page)).toBeNull();
  await button(page, "The same winter").click();
  await expect(page.getByRole("heading", { name: "Take one thing off the shelf" })).toBeVisible();
});
