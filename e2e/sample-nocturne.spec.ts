import { expect, test, type Page } from "@playwright/test";

const [PHONE, DESK] = [{ width: 390, height: 844 }, { width: 1280, height: 800 }];
const NIGHT = new Date("2026-11-16T21:00:00Z");
const open = async (page: Page, hash = "", size = DESK) => {
  await page.setViewportSize(size);
  await page.goto(`/bisel/samples/nocturne/${hash}`);
  await page.locator("html[data-ready]").waitFor();
};
/** With a clock that can be sent on ahead. */
const openAt = async (page: Page, hash = "", size = DESK) => {
  await page.clock.install({ time: NIGHT });
  await open(page, hash, size);
};
/** From here on time only goes when it's sent. Without a graphics card every frame of a film is dear, and one that runs by itself is drawn all the while a test looks for a button. */
const hold = async (page: Page) => page.clock.pauseAt((await page.evaluate(() => Date.now())) + 2000);
type Kept = { who: string; profiles: { id: string; name: string; watched: Record<string, { at: number; done: boolean }>; list: string[] }[]; subtitles: boolean };
const kept = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("bisel-nocturne") ?? "null") as Kept | null);
const me = async (page: Page) => (await kept(page))!.profiles.find(({ id }) => id === "wren")!;
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
const shelf = (page: Page, film: string) => page.locator(`.noct-row [data-film="${film}"]`).first();
const reel = (page: Page) => page.getByRole("slider", { name: /^Where you are in/ });
const second = (page: Page) => reel(page).evaluate((input: HTMLInputElement) => Number(input.value));
/** The film is threaded, and running. */
const running = async (page: Page) => {
  await expect(button(page, "Pause")).toBeVisible();
  await expect(page.locator(".noct-room .noct-sheet")).toHaveCount(1);
};

test("a picture comes out of its poster, its trailer starts by itself, and it goes back where it was", async ({ page }) => {
  await openAt(page);
  const poster = shelf(page, "king");
  await poster.scrollIntoViewIfNeeded();
  await page.clock.runFor(1500);
  await poster.click();
  await expect(page.getByRole("heading", { level: 1, name: "The Cardboard King" })).toBeFocused();
  // One picture, and its place on the shelf is empty.
  await expect(page.locator(".noct-sheet")).toHaveCount(1);
  await expect(poster.locator(".noct-poster")).toHaveAttribute("data-out", "");
  await page.clock.runFor(1200);
  await expect(button(page, "Trailer")).toBeEnabled();
  await page.clock.runFor(2800);
  await expect(button(page, "Stop the trailer")).toBeVisible();
  await button(page, "Stop the trailer").click();
  // Stopped, it stays stopped.
  await page.clock.fastForward(4000);
  await expect(button(page, "Trailer")).toBeVisible();

  await page.keyboard.press("Escape");
  await page.clock.runFor(900);
  await expect(page.locator(".noct-foyer")).toHaveCount(0);
  await expect(page.locator(".noct-sheet")).toHaveCount(0);
  await expect(poster).toBeFocused();
  await expect(poster.locator(".noct-poster")).toBeVisible();
});

test("a film goes on from where it was left, here and tomorrow", async ({ page }) => {
  await openAt(page, "#film/lamp");
  await page.clock.runFor(800);
  await button(page, "Carry on from 1:37").click();
  await page.clock.runFor(600);
  await running(page);
  await hold(page);
  const from = await second(page);
  expect(from).toBeGreaterThanOrEqual(96);
  // The reel goes by whole seconds.
  await page.clock.runFor(1100);
  await expect.poll(() => second(page)).toBeGreaterThan(from);
  await page.keyboard.press("l");
  await page.keyboard.press("l");
  await page.keyboard.press("ArrowRight");
  await page.clock.runFor(50);
  await expect.poll(() => second(page)).toBeGreaterThanOrEqual(from + 25);
  await page.keyboard.press(" ");
  await expect(button(page, "Play")).toBeVisible();
  await page.clock.runFor(100);
  const stopped = await second(page);
  await page.clock.runFor(500);
  expect(await second(page)).toBe(stopped);
  expect(Math.abs((await me(page)).watched.lamp.at - stopped)).toBeLessThan(1.5);

  // Nothing's playing, and a page has to have time to arrive.
  await page.clock.resume();
  await page.keyboard.press("Escape");
  await expect(button(page, /^Carry on from 2:0/)).toBeVisible();
  await page.reload();
  await page.locator("html[data-ready]").waitFor();
  await expect(button(page, /^Carry on from 2:0/)).toBeVisible();
  // Watched to the end, it's been seen, and it starts at the start.
  await hold(page);
  await page.goto("/bisel/samples/nocturne/#watch/lamp?at=203.2");
  await page.clock.runFor(600);
  await running(page);
  await page.clock.runFor(900);
  await expect(page.getByText("The end", { exact: true })).toBeVisible();
  // The lights come up by themselves.
  await expect(page.getByRole("switch", { name: "House lights" })).toBeChecked();
  await button(page, "Out of the room").click();
  await expect(button(page, "Watch")).toBeVisible();
});

test("the reel shows what's under the hand, and holds on to where a chapter begins", async ({ page }) => {
  await openAt(page, "#watch/keeper?at=10");
  await page.clock.runFor(800);
  await running(page);
  const box = (await page.locator(".noct-reel").boundingBox())!;
  const at = (share: number) => [box.x + box.width * share, box.y + box.height / 2] as const;
  await page.mouse.move(...at(0.5));
  await page.clock.runFor(50);
  const look = page.locator(".noct-look");
  await expect(look).toHaveAttribute("data-on", "");
  const words = await look.innerText();
  expect(words).toMatch(/ · 1:4\d$/);
  // Let go a few pixels past where one begins, it's there.
  const parts = await page.locator(".noct-reel-part").evaluateAll((all) => all.map((part) => part.getBoundingClientRect().left));
  await page.mouse.down();
  await page.mouse.move(parts[2] + 5, box.y + 4, { steps: 4 });
  await expect(look).toHaveAttribute("data-snapped", "");
  await page.mouse.up();
  await page.mouse.move(400, 300);
  await button(page, "Pause").click();
  await page.clock.runFor(100);
  const there = await second(page);
  await reel(page).focus();
  // To where the next one begins, and back to where this one does, however far into it a slow machine had got.
  await page.keyboard.press("PageUp");
  await expect.poll(() => second(page)).toBeGreaterThan(there + 5);
  await page.keyboard.press("PageDown");
  await expect.poll(() => second(page)).toBeLessThanOrEqual(there);
  expect(await second(page)).toBeGreaterThan(5);
  // A tenth of the film to a figure, and how fast it goes.
  await page.keyboard.press("0");
  await expect.poll(() => second(page)).toBeLessThan(1);
  await button(page, "Speed, 1×").click();
  await page.clock.runFor(300);
  await page.getByRole("menuitemcheckbox", { name: "2×" }).click();
  await expect(button(page, "Speed, 2×")).toBeVisible();
});

test("the lights are on a switch, what's said can be read, and what's thrown flies", async ({ page }) => {
  await openAt(page, "#watch/water?at=60");
  await page.clock.runFor(800);
  await running(page);
  const lights = page.getByRole("switch", { name: "House lights" });
  await expect(lights).not.toBeChecked();
  const box = (await lights.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y + 12);
  await page.mouse.down();
  await page.mouse.move(x, y - 24, { steps: 6 });
  await page.mouse.up();
  await page.clock.runFor(50);
  await expect(lights).toBeChecked();
  await expect(page.locator(".noct-room")).toHaveAttribute("data-lights", "up");
  await page.keyboard.press("h");
  await expect(lights).not.toBeChecked();

  // The picture itself stops and starts, once for each press.
  for (const name of ["Play", "Pause", "Play", "Pause"]) {
    await page.mouse.click(600, 200);
    await expect(button(page, name)).toBeVisible();
  }

  await page.keyboard.press("c");
  expect((await kept(page))!.subtitles).toBe(false);
  await page.keyboard.press("c");
  expect((await kept(page))!.subtitles).toBe(true);

  await button(page, "Watching with Juno, Pim and Bea").click();
  await page.clock.runFor(300);
  await page.getByRole("group", { name: "Throw something" }).getByRole("button").first().click();
  await expect(page.locator(".noct-flying")).not.toHaveCount(0);
  await button(page, "Watch on your own").click();
  await page.keyboard.press("Escape");
  await expect(button(page, "Watching on your own")).toBeVisible();
  // The one Escape shut what was open. The film is still on.
  await expect(page.locator(".noct-room")).toHaveAttribute("data-state", "here");
});

test("in the corner a film goes on while you look for another, and can be thrown across the room", async ({ page }) => {
  await open(page, "#watch/east?at=30");
  await running(page);
  await button(page, "Into the corner").click();
  const corner = page.getByRole("group", { name: "Fourth Floor, Facing East, in the corner" });
  await expect(corner.locator(".noct-sheet")).toHaveCount(1);
  await expect(page.locator(".noct-room")).toHaveCount(0);
  await button(page, "Browse").click({ position: { x: 20, y: 20 } });
  await expect(page.getByRole("heading", { name: "Browse", exact: true })).toBeVisible();
  await expect(corner).toBeVisible();
  const settled = async () => {
    let last = "";
    await expect.poll(async () => {
      const box = (await corner.boundingBox())!;
      const [now, was] = [`${Math.round(box.x)} ${Math.round(box.y)}`, last];
      last = now;
      return now === was;
    }, { intervals: [120] }).toBe(true);
    return (await corner.boundingBox())!;
  };
  const from = await settled();
  await page.mouse.move(from.x + 80, from.y + 40);
  await page.mouse.down();
  await page.mouse.move(from.x - 200, from.y - 160, { steps: 5 });
  await page.mouse.move(from.x - 500, from.y - 400, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await settled()).x).toBeLessThan(200);
  expect((await settled()).y).toBeLessThan(200);
  // Thrown, it wasn't pressed. Pressed, it's back on the wall, further on.
  await expect(page.locator(".noct-room")).toHaveCount(0);
  await page.locator(".noct-corner-picture").focus();
  await page.keyboard.press("ArrowRight");
  await expect(corner).toHaveAttribute("data-right", "true");
  await page.keyboard.press("Enter");
  await running(page);
  expect(await second(page)).toBeGreaterThan(30);
});

test("found by a name, a kind or a mood, and told kindly when there's nothing", async ({ page }) => {
  await open(page, "#browse");
  const found = page.locator(".noct-grid > li");
  await expect(found).toHaveCount(24);
  await page.keyboard.press("/");
  await page.keyboard.type("pevery");
  await expect(found).toHaveCount(1);
  await expect(button(page, /^The Cardboard King/)).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "One film" })).toHaveCount(1);
  await page.keyboard.type("zzz");
  await expect(page.getByText("We haven’t got that one")).toBeVisible();
  await button(page, "Show me everything").click();
  await expect(found).toHaveCount(24);
  await button(page, "Horror").click();
  await expect.poll(() => found.count()).toBeLessThan(10);
  // It's all still there after a look at one of them.
  const many = await found.count();
  await found.first().getByRole("button").click();
  await expect(page.locator(".noct-foyer")).toBeVisible();
  await page.goBack();
  await expect(page.locator(".noct-foyer")).toHaveCount(0);
  await expect(found).toHaveCount(many);
});

test("what's kept waits in order, belongs to whoever kept it, and can be put back", async ({ page }) => {
  await open(page, "#film/cat");
  await button(page, "Keep me a seat").click();
  await expect(button(page, "Your seat’s kept")).toHaveAttribute("aria-pressed", "true");
  expect((await me(page)).list).toEqual(["keeper", "king", "garden", "address", "cat"]);
  await page.goto("/bisel/samples/nocturne/#list");
  await button(page, "Take The Cat Did It off the list").click();
  const cat = button(page, /^The Cat Did It\. Your seat’s kept/);
  await expect(cat).toHaveCount(0);
  await button(page, "Undo").click();
  await expect(cat).toBeVisible();
  // By hand: the last to the top.
  await button(page, "Move The Cat Did It").focus();
  await page.keyboard.press(" ");
  for (let step = 0; step < 4; step++) await page.keyboard.press("ArrowUp");
  await page.keyboard.press(" ");
  await expect.poll(async () => (await me(page)).list[0]).toBe("cat");

  await button(page, /^Wren Halloran, change/).click();
  await page.getByText("Somebody else").click();
  await page.getByRole("dialog").getByRole("textbox").fill("Ida");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Nothing kept yet")).toBeVisible();
  await expect(button(page, /^Ida, change/)).toBeVisible();
  await button(page, "Have a look round").click();
  await expect(page.getByRole("heading", { name: "Browse", exact: true })).toBeVisible();
});

test("when nobody can decide, there's a pile: not that one, keep that one, and that one now", async ({ page }) => {
  await open(page, "#surprise", PHONE);
  const pile = page.getByRole("group", { name: /^Films you might like: / });
  const top = async () => (await pile.getAttribute("aria-label"))!.replace(/^Films you might like: /, "").replace(/, [^,]*$/, "");
  const first = await top();
  await button(page, "Keep it").click();
  await expect.poll(top).not.toBe(first);
  expect((await me(page)).list).toHaveLength(5);
  await button(page, "Undo").click();
  await expect.poll(top).toBe(first);
  await expect.poll(async () => (await me(page)).list.length).toBe(4);
  await pile.focus();
  await page.keyboard.press("ArrowLeft");
  await expect.poll(top).not.toBe(first);
  const name = await top();
  await button(page, "That one").click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
});

test("the sleep timer dims the room, stops the film and keeps the place", async ({ page }) => {
  await openAt(page, "#watch/delayed?at=100");
  await page.clock.runFor(800);
  await running(page);
  await hold(page);
  await button(page, "Sleep timer").click();
  await page.clock.runFor(300);
  await page.getByText("At the end of the film").click();
  await page.clock.runFor(100);
  const dark = () => page.locator(".noct-dark").evaluate((it) => Number(getComputedStyle(it).opacity));
  expect(await dark()).toBeLessThan(0.05);
  await reel(page).evaluate((input: HTMLInputElement) => input.focus());
  // Nine tenths of it are 3:18, and it's 3:40 long: twelve seconds to go, and then two.
  await page.keyboard.press("9");
  for (let step = 0; step < 2; step++) await page.keyboard.press("ArrowRight");
  await page.clock.runFor(100);
  expect(await dark()).toBeGreaterThan(0.3);
  expect(await dark()).toBeLessThan(0.9);
  for (let step = 0; step < 2; step++) await page.keyboard.press("ArrowRight");
  await page.clock.runFor(2200);
  await expect(page.getByText("Good night.")).toBeVisible();
  await expect(button(page, "Pause")).toHaveCount(0);
  await button(page, "I was only resting my eyes").click();
  await expect(page.getByText("Good night.")).toHaveCount(0);
  await page.clock.runFor(100);
  await expect.poll(dark).toBeLessThan(0.05);
});

test("asleep at the very end of a film, nothing comes after it", async ({ page }) => {
  await openAt(page, "#watch/delayed?at=100");
  await page.clock.runFor(800);
  await running(page);
  await hold(page);
  await button(page, "Sleep timer").click();
  await page.clock.runFor(300);
  await page.getByText("At the end of the film").click();
  // All the way in one go, as a slow frame would.
  await reel(page).press("End");
  await page.clock.runFor(300);
  await expect(page.getByText("Good night.")).toBeVisible();
  await expect(page.locator(".noct-over")).toHaveCount(0);
});

test("on a phone it's all under a thumb, and the film goes up into the island", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("bisel-nocturne", '{"version":1,"who":"nobody","profiles":[{"id":7}],"volume":"loud"}'));
  await open(page, "", PHONE);
  // Rubbish written down last time is only forgotten.
  await expect(button(page, /change who’s watching$/)).toBeVisible();
  for (const hash of ["", "#browse", "#list", "#surprise", "#film/keeper", "#watch/keeper?at=40"]) {
    await page.goto(`/bisel/samples/nocturne/${hash}`);
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), hash).toBeLessThanOrEqual(0);
  }
  await running(page);
  const small = await page.locator(".noct-bar button:visible").evaluateAll((all) => all.map((it) => it.getBoundingClientRect()).filter(({ width, height }) => width < 32 || height < 32).length);
  expect(small).toBe(0);
  await button(page, "Into the corner").click();
  const island = button(page, /The Keeper’s Arithmetic is playing/);
  await expect(island).toBeVisible();
  await island.click();
  await button(page, "Back to The Keeper’s Arithmetic").click();
  await running(page);
  expect(await second(page)).toBeGreaterThan(39);
});
