import { expect, test, type Locator, type Page } from "@playwright/test";

const [PHONE, DESK] = [{ width: 390, height: 844 }, { width: 1280, height: 800 }];
/** The same house every time: with this seed the room always wants the same things. */
const HOUSE = { v: 1, seed: 7, purse: 900, standing: 0, held: 0, promise: null, letters: {}, seen: {}, shelf: [], offered: {}, gone: {}, ledger: [], kept: 0, broken: 0, open: null, pace: "brisk" };
type House = Omit<typeof HOUSE, "promise" | "letters" | "shelf" | "offered" | "open" | "seen"> & { promise: number | null; letters: Record<string, number>; seen: Record<string, number[]>; shelf: { lot: string; paid: number; sale: number }[]; offered: Record<string, number>; open: { promise: number; results: { lot: string; price: number; to: string | null }[]; under?: { price: number | null; leader: string | null; bids: { by: string }[] } } | null };

const open = async (page: Page, hash = "", { size = DESK, house = {} }: { size?: typeof DESK; house?: Partial<House> } = {}) => {
  await page.setViewportSize(size);
  await page.addInitScript((kept) => localStorage.getItem("bisel-gavel") ?? localStorage.setItem("bisel-gavel", kept), JSON.stringify({ ...HOUSE, ...house }));
  await page.goto(`/bisel/samples/gavel/${hash}`);
  await page.locator("html[data-ready]").waitFor();
};
/** In the room, with both clocks stopped: the sale's, and the one your thumb is timed by. */
const sit = async (page: Page, options: Parameters<typeof open>[2] = {}) => {
  await page.clock.install({ time: new Date("2026-03-05T19:00:00Z") });
  await open(page, "#room/step", options);
  await expect(paddle(page)).toBeVisible();
  await page.clock.pauseAt(new Date("2026-03-05T20:00:00Z"));
  await settled(page);
};
/** Sitting down, with the paddle in your hand: what's pressed in the first moment was meant for something else. */
const settled = async (page: Page) => {
  await arrives(page, page.locator(".gavel-room:not([data-held])"));
  await page.clock.runFor(900);
};
/** Whether there's anything in the books that you've bid. */
const bidding = async (page: Page) => {
  const { open } = await kept(page);
  return Boolean(open?.results.some(({ to }) => to === "you") || open?.under?.bids.some(({ by }) => by === "you"));
};
const kept = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("bisel-gavel")!) as House);
const paddle = (page: Page) => page.locator(".gavel-grip");
const arm = (page: Page) => page.locator(".gavel-arm");
const price = (page: Page) => page.locator(".gavel-price");
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
/** So many pounds, as the paddle says it out loud. */
const asks = async (page: Page) => Number((await paddle(page).getAttribute("aria-label"))!.replace(/\D/g, ""));
const pounds = (amount: number) => `£${amount.toLocaleString("en-GB")}`;
/** Lets the sale run, a tenth of a second at a time, until the room is as it's wanted. */
const until = async (page: Page, wanted: { phase?: string; status?: string }) => {
  const came = await page.evaluate(async ({ phase, status }) => {
    for (let turn = 0; turn < 3000; turn++) {
      const [room, own] = [document.querySelector<HTMLElement>(".gavel-room"), document.querySelector<HTMLElement>(".gavel-arm")];
      if (room && (!phase || room.dataset.phase === phase) && (!status || own!.dataset.status === status)) return true;
      dispatchEvent(new CustomEvent("gavel-go", { detail: 100 }));
      // React draws between one turn and the next. A message is what it waits for itself, and no clock is needed for that.
      await new Promise((done) => {
        const { port1, port2 } = new MessageChannel();
        port1.onmessage = done;
        port2.postMessage(0);
      });
    }
    return false;
  }, wanted);
  expect(came, `the room never came to ${JSON.stringify(wanted)}`).toBe(true);
};
const pass = (page: Page, time: number) => page.evaluate((detail) => void dispatchEvent(new CustomEvent("gavel-go", { detail })), time);
/** What's fetched, or drawn a moment later, comes with the clock that's stopped. */
const arrives = async (page: Page, locator: Locator, step = 400) => expect(async () => {
  await page.clock.runFor(step);
  await expect(locator).toBeVisible({ timeout: 250 });
}).toPass();
const press = async (page: Page, time = 90) => {
  // Long enough to have read it.
  await page.clock.runFor(300);
  await page.keyboard.down("Space");
  await page.clock.runFor(time);
  await page.keyboard.up("Space");
};

test("a press of the thumb is one bid, for what it says, and a second one is nothing", async ({ page }) => {
  await sit(page, { size: PHONE });
  await until(page, { phase: "open" });
  const box = (await paddle(page).boundingBox())!;
  // Where a thumb is, and hard to miss.
  expect(box.y).toBeGreaterThan(PHONE.height * 0.6);
  expect(box.width * box.height).toBeGreaterThan(200 * 150);
  const ask = await asks(page);
  await page.clock.runFor(300);
  // The edge of the phone is the phone's, and beside the paddle is nowhere.
  await paddle(page).dispatchEvent("pointerdown", { pointerType: "touch", pointerId: 9, button: 0, clientX: 195, clientY: PHONE.height - 12 });
  await page.mouse.click(6, box.y + box.height / 2);
  await page.mouse.click(box.x + box.width / 2, PHONE.height - 3);
  await page.clock.runFor(90);
  expect(await bidding(page)).toBe(false);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.clock.runFor(90);
  // What it would be is said where no thumb is in the way.
  await expect(page.locator(".gavel-reach b")).toHaveText(pounds(ask));
  // While the arm is on its way up nobody is quicker, and it's no bid yet.
  await pass(page, 1500);
  await expect(arm(page)).toHaveAttribute("data-way", "bid");
  expect(await bidding(page)).toBe(false);
  await page.mouse.up();
  await expect(price(page)).toHaveText(pounds(ask));
  await expect(arm(page)).toHaveAttribute("data-status", "with");
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.locator(".gavel-note")).toContainText("already with you");
  await expect(price(page)).toHaveText(pounds(ask));
});

test("held it climbs, thrown it jumps, and pulled away it was nothing", async ({ page }) => {
  await sit(page, { size: PHONE });
  await until(page, { phase: "open" });
  await page.clock.runFor(300);
  const before = await price(page).textContent();
  const { x, y, width, height } = (await paddle(page).boundingBox())!;
  const [cx, cy] = [x + width / 2, y + height / 2];
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.clock.runFor(1200);
  await expect(arm(page)).toHaveAttribute("data-way", "more");
  await page.mouse.move(cx, cy + 90, { steps: 4 });
  await expect(arm(page)).toHaveAttribute("data-way", "off");
  await page.mouse.up();
  await expect(price(page)).toHaveText(before!);
  await expect(arm(page)).toHaveAttribute("data-status", "ready");

  const ask = await asks(page);
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.clock.runFor(60);
  await page.mouse.move(cx, cy - 100, { steps: 5 });
  await expect(arm(page)).toHaveAttribute("data-way", "jump");
  const said = (await page.locator(".gavel-blade-sum").textContent())!;
  await page.mouse.up();
  // What was read is what was bid, and it's more than was asked.
  await expect(price(page)).toHaveText(said);
  expect(Number(said.replace(/\D/g, ""))).toBeGreaterThan(ask);
});

test("the keyboard has the whole arm", async ({ page }) => {
  await sit(page);
  await until(page, { phase: "open" });
  const ask = await asks(page);
  await page.clock.runFor(300);
  await page.keyboard.down("Space");
  await page.clock.runFor(1300);
  await expect(arm(page)).toHaveAttribute("data-way", "more");
  await page.keyboard.press("Escape");
  await page.keyboard.up("Space");
  await expect(arm(page)).toHaveAttribute("data-status", "ready");
  expect(await asks(page)).toBe(ask);
  await page.keyboard.press("ArrowUp");
  await expect(arm(page)).toHaveAttribute("data-status", "with");
  expect(Number((await price(page).textContent())!.replace(/\D/g, ""))).toBeGreaterThan(ask);
  // And a click from something that has no hands, a screen reader say, is a press.
  await until(page, { status: "ready" });
  const next = await asks(page);
  await page.clock.runFor(300);
  await paddle(page).evaluate((element: HTMLElement) => element.click());
  await expect(price(page)).toHaveText(pounds(next));
});

test("the hammer can be stopped until it lands, and what it lands on is sold and stays sold", async ({ page }) => {
  await sit(page);
  await until(page, { phase: "falling", status: "ready" });
  const ask = await asks(page);
  await press(page);
  await expect(page.locator(".gavel-room")).toHaveAttribute("data-phase", "open");
  await expect(price(page)).toHaveText(pounds(ask));
  for (let bids = 0; bids < 30; bids++) {
    await until(page, { phase: "twice" });
    if ((await arm(page).getAttribute("data-status")) === "with") break;
    await press(page);
  }
  await until(page, { phase: "sold" });
  const paid = Number((await price(page).textContent())!.replace(/\D/g, ""));
  await expect(page.locator(".gavel-pressed svg")).toBeVisible();
  // It has been there, and it has gone, and it took its shadow along.
  await page.clock.runFor(460);
  await page.clock.runFor(1200);
  await expect(page.locator(".gavel-hammer")).toBeHidden();
  await expect(page.locator("[aria-live=assertive]")).toHaveText(`Sold, to you, for ${pounds(paid)}.`);
  expect((await kept(page)).open!.results).toMatchObject([{ price: paid, to: "you" }]);
  // Gone home and come back: it's written down, and the next lot is up.
  await page.reload();
  await settled(page);
  await expect(page.locator(".gavel-ticket-lot")).toHaveText("Lot 2");
  await expect(page.locator(".gavel-ticket-old")).toContainText(pounds(paid));
  await expect(page.locator(".gavel-promise")).toContainText(pounds(paid * 1.2));
});

test("whoever steps out, loses the page or opens a second one still has the bid", async ({ page, context }) => {
  await sit(page);
  await until(page, { phase: "open" });
  await press(page);
  const mine = (await price(page).textContent())!;
  const stillMine = async (at: Page) => {
    await expect(price(at)).toHaveText(mine);
    await expect(arm(at)).toHaveAttribute("data-status", "with");
  };
  await button(page, "Leave the room").click();
  await arrives(page, page.locator(".gavel-desk"));
  await page.goBack();
  await settled(page);
  await stillMine(page);
  await page.reload();
  await settled(page);
  await stillMine(page);
  await expect(page.locator(".gavel-says")).toContainText("Where were we?");

  // There's one of you.
  const other = await context.newPage();
  await other.goto("/bisel/samples/gavel/#room/step");
  await arrives(other, other.getByRole("heading", { level: 1, name: "You’re already sitting down" }));
  await button(other, "Sit here instead").click();
  await stillMine(other);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("You’re already sitting down");
  await pass(page, 60_000);
  await stillMine(other);
});

test("whatever is pressed twice, by hand or by key, is never a bid", async ({ page }) => {
  test.slow();
  await page.clock.install({ time: new Date("2026-03-05T19:00:00Z") });
  await open(page, "", { house: { pace: "hand" } });
  // Pressed twice is pressed at once, and that's not for a slow machine to decide.
  await page.clock.pauseAt(new Date("2026-03-05T20:00:00Z"));
  await page.evaluate(() => void (location.hash = "room/step"));
  await settled(page);
  await button(page, "Leave the room").dblclick();
  await arrives(page, page.locator(".gavel-desk"));
  // Sat down with a key, and it's pressed once more than it had to be.
  await button(page, "Back to your seat").focus();
  await page.keyboard.press("Enter");
  await arrives(page, page.locator(".gavel-grip:focus"), 50);
  for (const key of ["Enter", "Space", "ArrowUp"]) await page.keyboard.press(key);
  expect(await bidding(page)).toBe(false);
  await settled(page);
  let said = new Set<string>();
  for (let turn = 0; turn < 60 && !said.has("Next lot"); turn++) {
    const on = page.locator(".gavel-on");
    if (await on.isVisible()) {
      said = said.add((await on.textContent())!);
      if (turn % 2) await on.dblclick();
      else {
        await on.focus();
        await page.keyboard.press("Enter");
        await page.keyboard.press("Enter");
        await page.keyboard.press("Space");
      }
      expect(await bidding(page), `after "${[...said].at(-1)}"`).toBe(false);
    }
    await page.clock.runFor(600);
    await pass(page, 700);
  }
  expect([...said]).toEqual(expect.arrayContaining(["Begin", "Going once", "Going twice", "Let it fall", "Next lot"]));

  // Behind something that's open nothing is sold, and what closes it isn't a bid either.
  await button(page, "Settings").dblclick();
  // Twice may have been open and shut again.
  const still = page.locator(".gavel-room[data-held=true]");
  await expect(async () => {
    await page.clock.runFor(400);
    if (!(await still.isVisible())) await button(page, "Settings").click();
    await expect(still).toBeVisible({ timeout: 500 });
  }).toPass();
  await arrives(page, page.getByText("Nothing’s sold while this is open"));
  const phase = await page.locator(".gavel-room").getAttribute("data-phase");
  await pass(page, 60_000);
  await expect(page.locator(".gavel-room")).toHaveAttribute("data-phase", phase!);
  await page.keyboard.press("Escape");
  await arrives(page, page.locator(".gavel-room:not([data-held])"), 50);
  await paddle(page).click({ force: true });
  expect(await bidding(page)).toBe(false);
});

test("a promise holds the paddle down until you mean it", async ({ page }) => {
  await sit(page, { house: { promise: 60 } });
  await until(page, { status: "promise" });
  const before = await price(page).textContent();
  await press(page, 300);
  await expect(page.locator(".gavel-note")).toHaveText("Good. Hold it longer if you mean it.");
  await expect(price(page)).toHaveText(before!);
  // This time with a hand, which nothing takes off it but itself.
  const { x, y, width, height } = (await paddle(page).boundingBox())!;
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.clock.runFor(1400);
  await expect(page.locator(".gavel-note")).toContainText("That promise is broken");
  await page.mouse.up();
  // Meaning it isn't a bid yet: the next press is.
  await expect(price(page)).toHaveText(before!);
  await expect(arm(page)).toHaveAttribute("data-status", "ready");
  const ask = await asks(page);
  await press(page);
  await expect(price(page)).toHaveText(pounds(ask));
});

test("on the way a promise can be made smaller, and the paddle knows it at once", async ({ page }) => {
  await sit(page, { house: { promise: 600 } });
  await until(page, { phase: "open", status: "ready" });
  await button(page, "Leave the room").click();
  await arrives(page, page.locator(".gavel-desk"));
  await expect(page.locator(".gavel-long li").first()).toContainText("up now");
  const slider = page.getByRole("slider", { name: "What you’ll spend at most" });
  await slider.focus();
  await page.keyboard.press("End");
  expect((await kept(page)).open!.promise).toBe(600);
  await page.keyboard.press("Home");
  expect((await kept(page)).open!.promise).toBeLessThan(30);
  await button(page, "Back to your seat").click();
  await settled(page);
  await expect(arm(page)).toHaveAttribute("data-status", "promise");
});

test("a sale ends in a bill that adds up, a shelf and a ledger", async ({ page }) => {
  test.slow();
  await sit(page, { size: PHONE });
  for (let lot = 1; lot <= 6; lot++) {
    await expect(page.locator(".gavel-ticket-lot")).toHaveText(`Lot ${lot}`);
    for (let bids = 0; bids < 40; bids++) {
      await page.evaluate(async () => {
        while (!["twice", "sold", "passed"].includes(document.querySelector<HTMLElement>(".gavel-room")!.dataset.phase!)) {
          dispatchEvent(new CustomEvent("gavel-go", { detail: 100 }));
          for (let wait = 0; wait < 4; wait++) await null;
        }
      });
      if (await page.locator(".gavel-room").evaluate((room: HTMLElement) => room.dataset.phase !== "twice")) break;
      if (lot < 3 && (await arm(page).getAttribute("data-status")) === "ready") await press(page);
      else await until(page, { phase: "falling" }).then(() => pass(page, 600));
    }
    // He gives everyone a moment to look at what it fetched.
    await page.clock.runFor(1000);
    await button(page, lot < 6 ? "Next lot" : "The bill, please").click();
  }
  await arrives(page, page.getByRole("heading", { level: 1, name: "The bill" }));
  const house = await kept(page);
  expect(house.held).toBe(1);
  expect(house.shelf.length).toBeGreaterThan(0);
  expect(house.purse).toBe(900 + (house.ledger as unknown as { amount: number }[]).reduce((sum, { amount }) => sum + amount, 0));
  // It's added up a line at a time, and stamped when it's right.
  await arrives(page, page.locator(".gavel-paid"));
  await page.getByRole("button", { name: /on the shelf$/ }).click();
  await arrives(page, page.locator(".gavel-owned").first());
  await expect(page.locator(".gavel-owned")).toHaveCount(house.shelf.length);
  await page.getByRole("navigation", { name: "Gavel" }).getByRole("link", { name: "Ledger" }).click();
  await arrives(page, page.locator(".gavel-home"));
  await expect(page.locator(".gavel-home")).toContainText("From your aunt");
});

test("the catalogue is leafed through, looked at closely, and written to", async ({ page }) => {
  await open(page, "#catalogue/teapot");
  const title = page.locator(".gavel-book > .gavel-page").getByRole("heading", { level: 2 });
  await expect(title).toHaveText("Teapot with two spouts");
  const book = (await page.locator(".gavel-book").boundingBox())!;
  // By hand, by its edge.
  await page.mouse.move(book.x + book.width * 0.95, book.y + 40);
  await page.mouse.down();
  await page.mouse.move(book.x + book.width * 0.2, book.y + 60, { steps: 12 });
  await page.mouse.up();
  await expect(title).toHaveText("Three-legged stool with four legs");
  await page.keyboard.press("ArrowLeft");
  await expect(title).toHaveText("Teapot with two spouts");
  await expect(page).toHaveURL(/#catalogue\/teapot$/);

  const loupe = page.getByRole("button", { name: /^Loupe/ });
  await expect(loupe).toHaveAccessibleName(/^Loupe\. 0 of 3/);
  await loupe.focus();
  await page.keyboard.press("Enter");
  await expect(loupe).toHaveAccessibleName(/^Loupe\. 1 of 3/);
  await expect(page.locator(".gavel-marks [data-found]")).toHaveCount(1);

  await button(page, "Leave a sealed bid").click();
  const letter = page.getByRole("dialog", { name: "A letter to the auctioneer" });
  await letter.getByRole("button", { name: "Hold to press the seal" }).focus();
  await page.keyboard.down("Space");
  await expect(letter.locator("[data-sealed]")).toBeVisible();
  await page.keyboard.up("Space");
  await expect(letter).toBeHidden();
  await expect(page.getByText("He’ll open it tonight.")).toBeVisible();
  const { letters, seen } = await kept(page);
  expect(letters.teapot).toBeGreaterThan(0);
  expect(seen.teapot).toHaveLength(1);

  // With a letter in, nobody has to go.
  await page.goto("/bisel/samples/gavel/#desk");
  await button(page, "Send the letter and stay in").click();
  await expect(page.getByRole("heading", { level: 1, name: "The bill" })).toBeVisible();
  const after = await kept(page);
  expect(after.held).toBe(1);
  expect(after.shelf.every(({ lot, paid }) => lot === "teapot" && paid <= letters.teapot * 1.2)).toBe(true);
});

test("what's on the shelf can go back to the room, where you sit on your hands", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-03-05T19:00:00Z") });
  await open(page, "#shelf", { size: PHONE, house: { held: 1, shelf: [{ lot: "teapot", paid: 132, sale: 1 }] } });
  await button(page, /^Teapot with two spouts/).click();
  await button(page, "Send it back to the room").click();
  await expect(page.locator(".gavel-owned")).toContainText("Next sale, from £");
  // What's said about it stays clear of the way out.
  await page.getByRole("navigation", { name: "Gavel" }).getByRole("link", { name: "Next sale" }).click();
  await expect(page.locator(".gavel-long li").nth(2)).toContainText("Yours");
  // Straight to it: two lots have gone already.
  await page.evaluate(() => {
    const house = JSON.parse(localStorage.getItem("bisel-gavel")!);
    const lots = [...document.querySelectorAll<HTMLAnchorElement>(".gavel-long a")].map((link) => link.hash.split("/")[1]);
    localStorage.setItem("bisel-gavel", JSON.stringify({ ...house, open: { promise: 100, results: lots.slice(0, 2).map((lot) => ({ lot, own: false, price: 50, to: "pell" })) } }));
    // Without a word to the page, or it writes down what it knew.
    history.replaceState(null, "", "#room/step");
    location.reload();
  });
  await expect(page.locator(".gavel-ticket-lot")).toHaveText("Lot 3, yours");
  await expect(arm(page)).toHaveAttribute("data-status", "own");
  await settled(page);
  const before = await price(page).textContent();
  // It says that it can't, and a thumb comes down on it all the same.
  await paddle(page).click({ force: true });
  await expect(page.locator(".gavel-note")).toContainText("can’t bid on your own things");
  await expect(price(page)).toHaveText(before!);
});

test("it runs by itself, waits while nobody has said begin, and fits a small phone", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-03-05T19:00:00Z") });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "#room", { size: { width: 320, height: 568 } });
  await expect(page.locator(".gavel-room")).toHaveAttribute("data-phase", "shown");
  await page.clock.runFor(8000);
  await expect(page.locator(".gavel-room")).not.toHaveAttribute("data-phase", "shown");
  for (const place of ["Leave the room", "Settings"]) {
    const box = (await button(page, place).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
  }
  for (const hash of ["desk", "catalogue", "shelf", "ledger"]) {
    await page.evaluate((to) => void (location.hash = to), hash);
    await expect(page.locator(`.gavel[data-place=${hash}] .gavel-main :is(h1, h2)`).first()).toBeAttached();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  }
  // "Skip to content" is an address too, and no reason to leave.
  await page.getByRole("link", { name: "Skip to content" }).press("Enter");
  await expect(page.locator("#bisel-main")).toBeFocused();
  await expect(page.locator(".gavel")).toHaveAttribute("data-place", "ledger");
});

test("rubbish in the drawer is a clean start, and the picture keeps nothing", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("bisel-gavel", '{"v":1,"purse":"lots"'));
  await page.goto("/bisel/samples/gavel/#sold");
  await expect(page.locator(".gavel-room[data-phase=sold]")).toBeVisible();
  await expect(price(page)).toHaveText("£1,000");
  await expect(page.locator(".gavel-pressed svg")).toBeVisible();
  await button(page, "Leave the room").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Household errors");
  await expect(page.locator(".gavel-top")).toContainText("£900");
  expect(await page.evaluate(() => localStorage.getItem("bisel-gavel"))).toContain("lots");
});

/** How well the words in each place can be read, from one picture of all of them: the strongest ink against what's behind most of it. */
const legible = async (page: Page, places: string[]) =>
  page.evaluate(async ({ shot, places }) => {
    const picture = new Image();
    picture.src = `data:image/png;base64,${shot}`;
    await picture.decode();
    const pen = Object.assign(document.createElement("canvas"), { width: picture.width, height: picture.height }).getContext("2d")!;
    pen.drawImage(picture, 0, 0);
    const scale = picture.width / innerWidth;
    const line = (value: number) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4);
    return places.map((place) => {
      const { x, y, width, height } = document.querySelector(place)!.getBoundingClientRect();
      const { data } = pen.getImageData(Math.round(x * scale), Math.round(y * scale), Math.round(width * scale), Math.round(height * scale));
      const light = Array.from({ length: data.length / 4 }, (_, at) => 0.2126 * line(data[at * 4]) + 0.7152 * line(data[at * 4 + 1]) + 0.0722 * line(data[at * 4 + 2])).sort((one, other) => one - other);
      const [low, middle, high] = [0.01, 0.5, 0.99].map((share) => light[Math.floor(share * light.length)] + 0.05);
      return { place, contrast: Math.max(middle / low, high / middle) };
    });
  }, { shot: (await page.screenshot()).toString("base64"), places });

for (const colorScheme of ["light", "dark"] as const)
  test(`with the hammer up everything that matters is seen and can be read, ${colorScheme}`, async ({ browser }) => {
    test.slow();
    const context = await browser.newContext({ colorScheme, deviceScaleFactor: 2 });
    const page = await context.newPage();
    // The sale waits to be moved, and everything else takes its own time.
    await open(page, "#room/step");
    await expect(page.locator(".gavel-room:not([data-held])")).toBeVisible();
    for (const phase of ["once", "twice"]) {
      await until(page, { phase });
      await page.waitForTimeout(2200);
      const read = await legible(page, [".gavel-condition", ".gavel-seats li:first-child .gavel-seat-name", ".gavel-with", ".gavel-past li:first-child > span:first-child", ".gavel-promise > span", ".gavel-hint-start > span"]);
      expect(read.filter(({ contrast }) => contrast < 4.5), `going ${phase}`).toEqual([]);
    }
    // What's promised is never behind it.
    const clip = (await page.locator(".gavel-promise").boundingBox())!;
    const seen = await page.screenshot({ clip });
    await page.locator(".gavel-hammer").evaluate((canvas: HTMLElement) => void (canvas.style.visibility = "hidden"));
    expect((await page.screenshot({ clip })).equals(seen)).toBe(true);
    // And on a small phone you see who you're up against.
    for (const [width, height] of [[360, 640], [375, 667], [390, 664], [844, 390]]) {
      await page.setViewportSize({ width, height });
      const [first, last, blade] = await Promise.all([page.locator(".gavel-seat-in").first().boundingBox(), page.locator(".gavel-seat-in").last().boundingBox(), page.locator(".gavel-blade").boundingBox()]);
      expect(first!.height, `${width} by ${height}`).toBeGreaterThan(24);
      expect(last!.x + last!.width).toBeLessThanOrEqual(width);
      expect(last!.y + last!.height).toBeLessThanOrEqual(height);
      expect(blade!.y + blade!.height).toBeLessThanOrEqual(height + 40);
    }
    await context.close();
  });
