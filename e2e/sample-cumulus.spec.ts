import { expect, test, type Page } from "@playwright/test";

const DESK = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };
/** An hour in the address stands still, and the weather's the same on every machine: dry until half past twelve. */
const MORNING = "window/ammerby@2027-06-18T04:50";

const open = async (page: Page, hash = MORNING, size = DESK) => {
  await page.setViewportSize(size);
  await page.goto(`/bisel/samples/cumulus/${hash && `#${hash}`}`);
  await page.locator("html[data-ready]").waitFor();
  await page.locator(".cumulus[data-ready]").waitFor();
};
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
const rail = (page: Page) => page.getByRole("slider", { name: "The next two days" });
/** Hours past the beginning of the rail. */
const hour = async (page: Page) => Number(await rail(page).inputValue());
const kept = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("bisel-cumulus") ?? "null") as Record<string, unknown> | null);
const card = (page: Page, town: string) => page.getByRole("region", { name: `The weather in ${town}` });
/** The flag at the cursor, once it's been let go of somewhere else and is the way back. */
const back = (page: Page) => page.locator(".cumulus-flag.stays:visible");
const strip = async (page: Page) => (await page.locator(".cumulus-strip:visible").boundingBox())!;

for (const [name, size] of [["on a desk", DESK], ["on a phone", PHONE]] as const)
  test(`time is pulled along and springs back to now, ${name}`, async ({ page }) => {
    await open(page, MORNING, size);
    await expect(rail(page)).toHaveValue("0");
    await expect(rail(page)).toHaveAttribute("aria-valuetext", /04:50: a few clouds, 9°$/);
    const box = await strip(page);
    await page.mouse.move(box.x + 2, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.1, box.y + 20, { steps: 4 });
    // Into tomorrow, where it rains.
    await page.mouse.move(box.x + box.width * 0.625, box.y + 20, { steps: 8 });
    await expect.poll(() => hour(page)).toBeCloseTo(30, 0);
    await expect(rail(page)).toHaveAttribute("aria-valuetext", /^Tomorrow, 1\d:\d\d: .*(rain|drizzle)/);
    await expect(card(page, "Ammerby")).toContainText("Drizzle");
    await page.mouse.up();
    await expect(rail(page)).toHaveValue("0");
    await expect(card(page, "Ammerby")).toContainText("A few clouds");
    await expect(back(page)).toHaveCount(0);
  });

test("an hour that's tapped stays, and the keyboard goes along the same rail", async ({ page }) => {
  await open(page);
  const box = await strip(page);
  await page.mouse.click(box.x + box.width / 4, box.y + 20);
  await expect(rail(page)).toHaveValue(/^1[12]/);
  await expect(back(page)).toHaveText(/^1\d:\d\dBack to now$/);
  await back(page).click();
  await expect(rail(page)).toHaveValue("0");
  await expect(back(page)).toHaveCount(0);
  // What they pressed isn't there any more, and they're still on the rail.
  await expect(rail(page)).toBeFocused();

  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(rail(page)).toHaveValue("1");
  await page.keyboard.press("PageUp");
  await expect(rail(page)).toHaveValue("7");
  await page.keyboard.press("End");
  await expect(rail(page)).toHaveValue("48");
  await expect(back(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(rail(page)).toHaveValue("0");
});

test("a day that's chosen is outside the window, and the rail is that day's", async ({ page }) => {
  await open(page);
  const days = page.getByRole("region", { name: "Ten days" }).getByRole("button");
  await expect(days).toHaveCount(10);
  await expect(days.first()).toHaveAttribute("aria-pressed", "true");
  await days.nth(3).click();
  await expect(days.nth(3)).toHaveAttribute("aria-pressed", "true");
  await expect(card(page, "Ammerby")).toContainText("Monday 21 June");
  // It's about what's in the window, so that's where they're taken.
  await expect(card(page, "Ammerby")).toBeInViewport();
  // It begins at midnight, and it's by day that one looks at it.
  expect(await hour(page)).toBeGreaterThanOrEqual(9);
  await back(page).click();
  await expect(card(page, "Ammerby")).toContainText("Friday 18 June");
  await expect(days.first()).toHaveAttribute("aria-pressed", "true");
});

test("the barometer remembers when it was tapped, and the gauge when it was emptied", async ({ page }) => {
  await open(page, "window/ammerby@2027-06-19T18:00");
  const [barometer, gauge] = [page.getByRole("region", { name: "Barometer" }), page.getByRole("region", { name: "Rain gauge" })];
  await expect(barometer).toContainText("Tap the glass to set the brass hand.");
  await barometer.getByRole("button", { name: /^Tap the barometer/ }).click();
  await expect(barometer).toContainText("as you left it");

  await expect(gauge).toContainText("Since yesterday, 08:00. Empty it and it counts from now.");
  await gauge.getByRole("button", { name: "Empty" }).click();
  await expect(gauge).toContainText("Dry since you emptied it");
  await page.reload();
  await expect(barometer).toContainText("as you left it");
  await expect(gauge).toContainText("Dry since you emptied it");

  // Later the glass has moved, and the hand hasn't.
  await rail(page).focus();
  await page.keyboard.press("PageUp");
  await page.keyboard.press("PageUp");
  await expect(barometer).toContainText(/(Up|Down) \d+\.\d since you tapped it/);
  await gauge.getByRole("button", { name: "Empty" }).click();
  await button(page, "Undo").click();
  await expect.poll(async () => (await kept(page))?.emptied).toMatchObject({ ammerby: expect.any(Number) });
});

test("a warning is noted, and shutters close against a gale", async ({ page }) => {
  await open(page, "window/sallowfen@2027-01-09T10:00");
  const warning = page.getByRole("status", { name: "Warning" });
  await expect(warning).toContainText("Gale");
  await warning.getByRole("button", { name: "Close the shutters" }).click();
  await expect(page.locator(".cumulus[data-shutters]")).toBeAttached();
  await expect.poll(async () => (await kept(page))?.shutters).toBe(true);
  await page.locator(".cumulus-open").click();
  await expect(page.locator(".cumulus[data-shutters]")).toHaveCount(0);

  await warning.getByRole("button", { name: "Noted" }).click();
  await expect(warning).toContainText("Heavy snow");
  // The next one's cross is under the same finger, and it's what the keyboard's on.
  await expect(warning.getByRole("button", { name: "Noted" })).toBeFocused();
  await button(page, "Undo").click();
  await expect(warning).toContainText("Gale");
  // A second press while it slides in isn't meant for it.
  await page.waitForTimeout(700);
  await warning.getByRole("button", { name: "Noted" }).click();
  await expect(warning).toContainText("Heavy snow");
  // And it takes you to the hour it's about.
  await warning.getByRole("button", { name: "See it" }).click();
  await expect(card(page, "Sallowfen")).toContainText(/snow/i);
  await warning.getByRole("button", { name: "Noted" }).press("Enter");
  await expect(warning).toHaveCount(0);
  await expect(rail(page)).toBeFocused();
});

test("two towns stand side by side, with a bar between them", async ({ page }) => {
  await open(page);
  await button(page, "Compare two towns").click();
  await page.getByRole("dialog", { name: "Compare Ammerby with" }).getByRole("button", { name: /^Tamsel/ }).click();
  await expect(card(page, "Tamsel")).toBeVisible();
  await expect(page).toHaveURL(/#window\/ammerby\+tamsel@/);
  await expect(page.getByRole("region", { name: "Side by side" })).toContainText(/(Go to|Stay in) (Ammerby|Tamsel)|Nothing in it/);

  const bar = page.getByRole("separator", { name: "Between the two towns" });
  const box = (await bar.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x - 200, box.y + 60, { steps: 5 });
  await page.mouse.up();
  const now = async () => Number(await bar.getAttribute("aria-valuenow"));
  expect(await now()).toBeLessThan(55);
  await bar.focus();
  await page.keyboard.press("End");
  expect(await now()).toBe(94);

  await page.keyboard.press("Home");
  await button(page, "Put Tamsel away").press("Enter");
  await expect(bar).toHaveCount(0);
  await expect(page).toHaveURL(/#window\/ammerby@/);
  // The cross has gone with the town, and the button that brought it hasn't.
  const compare = button(page, "Compare two towns");
  await expect(compare).toBeFocused();
  await compare.press("Enter");
  await page.getByRole("dialog", { name: "Compare Ammerby with" }).getByRole("button", { name: /^Hettle/ }).press("Enter");
  const again = button(page, "One town again");
  await expect(again).toHaveAttribute("aria-pressed", "true");
  await expect(again).toBeFocused();
  await again.press("Enter");
  await expect(bar).toHaveCount(0);
  await expect(compare).toBeFocused();
});

test("the card on the glass keeps up with the hand", async ({ page }) => {
  await open(page);
  const box = await strip(page);
  const reads = page.locator(".cumulus-now .when");
  for (let turn = 0; turn < 3; turn++) {
    await expect(reads).toHaveText(/04:50$/);
    await page.mouse.move(box.x + 2, box.y + 20);
    await page.mouse.down();
    // Three hours at a time, and it's read while there's still a hand on it.
    for (const hours of [3, 6, 9, 12]) {
      await page.mouse.move(box.x + (box.width * hours) / 48, box.y + 20, { steps: 3 });
      await expect(reads).toHaveText(new RegExp(`${String(4 + hours).padStart(2, "0")}:[45]\\d$`));
    }
    await page.mouse.up();
    await expect(rail(page)).toHaveValue("0");
  }
});

test("the lamp comes on at dusk, and whoever pulls its cord has the last word", async ({ page }) => {
  await open(page, "night");
  const lamp = page.getByRole("switch", { name: "Lamp" });
  const pool = () => page.locator(".cumulus-desk > .cumulus-light > [data-light=lamp]").evaluate((element) => Number(getComputedStyle(element).opacity));
  await expect(lamp).toBeChecked();
  expect(await pool()).toBeGreaterThan(0.9);
  await lamp.focus();
  await page.keyboard.press("Space");
  await expect(lamp).not.toBeChecked();
  await expect.poll(pool).toBe(0);
  await page.reload();
  await expect(lamp).not.toBeChecked();
  await lamp.press("Space");
  await expect(lamp).toBeChecked();
  await expect.poll(pool).toBeGreaterThan(0.9);
  // By its knob as well.
  const knob = (await lamp.boundingBox())!;
  await page.mouse.click(knob.x + knob.width / 2, knob.y + knob.height / 2);
  await expect(lamp).not.toBeChecked();
  await open(page, "window/ammerby@2027-05-14T12:30");
  await expect(lamp).not.toBeChecked();
});

test("on a desk the rail stays within reach, whatever's gone by", async ({ page }) => {
  await open(page);
  await page.locator(".cumulus-scroll").evaluate((scroller) => scroller.scrollTo(0, 700));
  await expect(card(page, "Ammerby")).not.toBeInViewport();
  const box = await strip(page);
  expect(box.y).toBeLessThan(140);
  await page.mouse.click(box.x + box.width / 4, box.y + 20);
  await expect(rail(page)).toHaveValue(/^1[12]/);
});

test("the way past the bar isn't an address of a town", async ({ page }) => {
  await open(page, "map/lisk");
  const past = page.locator('a[href="#bisel-main"]').first();
  await past.focus();
  await past.press("Enter");
  await expect(page.locator("#bisel-main")).toBeFocused();
  await expect(page).toHaveURL(/#map\/lisk$/);
  await expect(card(page, "Lisk")).toBeVisible();
  await expect(page.getByRole("group", { name: "Towns" }).getByRole("button", { name: /^Lisk/ })).toBeVisible();
});

test("the map plays the two days, and a pin is the way to a town", async ({ page }) => {
  await open(page);
  await page.getByRole("radio", { name: "Map" }).click();
  await button(page, "Play the two days").click();
  // Pressed in the page itself: two days go by in the time a slow machine takes over a click.
  await rail(page).evaluate((slider) => new Promise<void>((done) => {
    const look = () => (Number((slider as HTMLInputElement).value) > 3 ? (document.querySelector<HTMLElement>('[aria-label="Stop here"]')!.click(), done()) : setTimeout(look, 30));
    look();
  }));
  await expect(button(page, "Play the two days")).toBeVisible();
  const stopped = await hour(page);
  expect(stopped).toBeGreaterThan(3);
  await expect(back(page)).toBeVisible();

  await page.getByRole("group", { name: "Towns" }).getByRole("button", { name: /^Hettle/ }).click();
  await expect(card(page, "Hettle")).toBeVisible();
  await button(page, "Its window").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cumulus, the weather in Hettle");
  await expect(page.getByRole("region", { name: "Barometer" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("group", { name: "Towns" }).getByRole("button", { name: /^Hettle/ })).toBeVisible();
});

test("a phone has its places and its rail under the thumb, and nothing goes off the side", async ({ page }) => {
  for (const size of [PHONE, { width: 320, height: 568 }, { width: 844, height: 390 }, { width: 667, height: 375 }]) {
    await open(page, MORNING, size);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(over).toBeLessThanOrEqual(0);
    const box = await strip(page);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);
  }
  await open(page, MORNING, PHONE);
  await page.locator(".cumulus-dock").getByText("Towns").click();
  const towns = page.getByRole("button", { name: /^Skerry Dow: / });
  await towns.click();
  await expect(card(page, "Skerry Dow")).toBeVisible();
  await expect.poll(async () => (await kept(page))?.town).toBe("dow");
});

test("the first time it asks whose window it is, and never again", async ({ page }) => {
  await open(page, "");
  const welcome = page.getByRole("region", { name: "Welcome" });
  await expect(welcome).toContainText("Is this your window?");
  await welcome.getByRole("button", { name: "Show me the others" }).click();
  await page.getByRole("button", { name: /^Sallowfen: / }).click();
  await expect(card(page, "Sallowfen")).toBeVisible();
  await expect(welcome).toHaveCount(0);
  await page.goto("/bisel/samples/cumulus/");
  await page.locator(".cumulus[data-ready]").waitFor();
  await expect(card(page, "Sallowfen")).toBeVisible();
  await expect(welcome).toHaveCount(0);
});

test("units are kept, and rubbish in the drawer isn't", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.getItem("been") || (sessionStorage.setItem("been", "1"), localStorage.setItem("bisel-cumulus", '{"version":1,"town":9,"hands":[3],"emptied":"x","read":{"a":1},"wind":"parsecs"')));
  await open(page);
  await expect(card(page, "Ammerby")).toContainText("9°");
  await button(page, "Settings").click();
  await page.getByRole("dialog", { name: "Settings" }).getByRole("radio", { name: "°F" }).click();
  await page.getByRole("dialog", { name: "Settings" }).getByRole("radio", { name: "knots" }).click();
  await page.keyboard.press("Escape");
  await expect(card(page, "Ammerby")).toContainText(/4\d°/);
  await page.reload();
  await expect(card(page, "Ammerby")).toContainText(/4\d°/);
  await expect(page.getByRole("region", { name: "Wind" })).toContainText("knots");
});

test("for whoever asked for less motion nothing hangs in the wind, and at rest nothing's drawn", async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  const box = await strip(page);
  await page.mouse.click(box.x + box.width / 4, box.y + 20);
  await expect(rail(page)).toHaveValue(/^1[12]/);
  const asked = () => page.evaluate(() => new Promise<number>((done) => {
    const real = window.requestAnimationFrame;
    let count = 0;
    window.requestAnimationFrame = (draw) => (count++, real.call(window, draw));
    setTimeout(() => ((window.requestAnimationFrame = real), done(count)), 500);
  }));
  // Once the last picture of the window has gone out, which can take a while without a graphics card.
  await expect.poll(asked, { timeout: 40000 }).toBe(0);
});
