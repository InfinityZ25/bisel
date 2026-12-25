import { expect, test, type Locator, type Page } from "@playwright/test";

import { hold } from "./clock.js";

const PHONE = { width: 390, height: 844 };
const open = async (page: Page, hash = "", size: { width: number; height: number } | null = PHONE) => {
  if (size) await page.setViewportSize(size);
  await page.goto(`/bisel/samples/forge/${hash}`);
  await page.locator("html[data-ready]").waitFor();
};
const kept = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("bisel-forge") ?? "null") as { stack: number[]; done: { lift: string; weight: number; reps: number; record?: boolean }[]; reps: number | null; note: string; today: string; moved: Record<string, string> } | null);
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
const doneButton = (page: Page) => page.getByRole("button", { name: /^Done: / });
const middle = async (it: Locator) => {
  const box = (await it.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
/** What the bar weighs, for whoever can't see it. */
const onBar = (page: Page, words: string) => expect(page.locator(".forge-bench > .sr-only")).toHaveText(words);

test("a plate is thrown at the bar, lands, and comes off the other way", async ({ page }) => {
  await open(page);
  await onBar(page, "112.5 kilos on the bar: 25, 20 and 1.25 on each side");
  const five = page.locator(".forge-slot", { hasText: /^5$/ });
  // Not every engine can draw it on a machine without a card. The bar is in lines there, and a plate is pressed.
  const iron = await page.evaluate(() => document.createElement("canvas").getContext("webgl2") !== null);
  if (iron) {
    // The iron comes a moment after the page, and with it what can be thrown. Drawn by the processor the moment is ten seconds.
    test.slow();
    await expect(page.locator(".forge-canvas")).toHaveAttribute("data-painted", { timeout: 45_000 });
    const [from, stage] = [await middle(five.locator(".forge-plate")), await page.locator(".forge-stage").boundingBox()];
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x - 20, from.y - 60, { steps: 4 });
    await page.mouse.move(stage!.x + stage!.width * 0.4, stage!.y + stage!.height * 0.5, { steps: 6 });
    await page.mouse.up();
  } else await five.click();
  await onBar(page, "122.5 kilos on the bar: 25, 20, 1.25 and 5 on each side");
  // Written large only once it has landed.
  await expect(page.locator(".forge-weight")).toContainText("122.5");
  await expect(page.getByText("3 here would be your best.")).toBeVisible();

  await button(page, "Take off 5").click();
  await onBar(page, "112.5 kilos on the bar: 25, 20 and 1.25 on each side");
  if (!iron) return;
  // Let go of in the rack, it stays there.
  const again = await middle(page.locator(".forge-slot", { hasText: /^25$/ }).locator(".forge-plate"));
  await page.mouse.move(again.x, again.y);
  await page.mouse.down();
  await page.mouse.move(again.x + 30, again.y + 40, { steps: 5 });
  await page.mouse.up();
  await onBar(page, "112.5 kilos on the bar: 25, 20 and 1.25 on each side");
  expect((await kept(page))!.stack).toEqual([25, 20, 1.25]);
});

test("a record falls: the iron is lit, cools in a minute, and one press takes it all back", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-11-16T18:00:00Z") });
  await open(page);
  await button(page, "Load it").click();
  await expect(doneButton(page)).toHaveText("Done: 3 at 122.5");
  await doneButton(page).click();
  // In leaps: every picture of hot iron takes a machine without a graphics card its time.
  await page.clock.fastForward(1400);
  await page.clock.runFor(100);
  await expect(page.getByText("Your best yet.")).toBeVisible();
  await expect(page.locator("[aria-live]", { hasText: "Best back squat yet: 3 at 122.5. It was 3 at 120." })).toHaveCount(1);
  expect((await kept(page))!.done.at(-1)).toMatchObject({ weight: 122.5, reps: 3, record: true });
  const heat = () => page.locator(".forge-canvas").evaluate((canvas: HTMLCanvasElement) => (canvas.dataset.heat === undefined ? null : Number(canvas.dataset.heat)));
  // Where there's a card to draw it with.
  if ((await heat()) !== null) expect(await heat()).toBeGreaterThan(0.7);
  await page.clock.fastForward(63_000);
  await page.clock.runFor(100);
  if ((await heat()) !== null) expect(await heat()).toBe(0);
  await expect(page.getByText("Your best yet.")).toHaveCount(0);

  await button(page, "Undo: set done").click();
  await expect(doneButton(page)).toHaveText("Done: 3 at 122.5");
  expect((await kept(page))!.done).toHaveLength(4);
});

test("nothing glows for turning up, and it says what to change for the next one", async ({ page }) => {
  await open(page);
  await doneButton(page).click();
  await expect(page.getByText("Set 3 of 4, 3 at 112.5")).toBeVisible();
  await expect(page.getByText("Your best yet.")).toHaveCount(0);
  expect((await kept(page))!.done.at(-1)!.record).toBeUndefined();
});

test("the rest goes on while the phone's in a pocket, and is still right when it comes back", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-11-16T18:00:00Z") });
  await open(page);
  await doneButton(page).click();
  await page.clock.runFor(1500);
  const pill = page.locator(".bisel-island [data-face=pill][data-of=rest]");
  await expect(pill).toContainText(/2:2\d/);
  await page.clock.fastForward(60_000);
  await page.clock.runFor(1500);
  await expect(pill).toContainText(/1:2\d/);
  // Loaded again, it's the same rest.
  await page.reload();
  await page.locator("html[data-ready]").waitFor();
  await page.clock.runFor(1500);
  await expect(pill).toContainText(/1:[12]\d/);
  await pill.click();
  await page.clock.runFor(1000);
  await button(page, "+30 s").click();
  await expect(page.locator(".bisel-island [data-face=card]")).toContainText(/1:[45]\d/);
  await button(page, "Skip").click();
  await page.clock.runFor(1000);
  await expect(pill).toHaveCount(0);
});

test("a rep for each tap, and how hard it was has a word and a colour", async ({ page }) => {
  await open(page);
  const bar = page.locator(".forge-count");
  const { x, y } = await middle(bar);
  // Beside the plates: on them it might be a pull.
  for (let rep = 0; rep < 4; rep++) await page.mouse.click(x + 60, y + 90);
  await expect(doneButton(page)).toHaveText("Done: 4 at 112.5");
  await expect(bar).toHaveAccessibleName("Count a rep. 4 so far");
  const slider = page.getByRole("slider", { name: "How hard" });
  await slider.focus();
  await page.keyboard.press("End");
  await expect(slider).toHaveAttribute("aria-valuetext", "Nothing left");
  await page.keyboard.press("Home");
  await expect(slider).toHaveAttribute("aria-valuetext", "Easy");
  await doneButton(page).click();
  expect((await kept(page))!.done.at(-1)).toMatchObject({ reps: 4, weight: 112.5, effort: 5 });
});

test("one press is one set, however impatient the thumb and however long the key is held", async ({ page }) => {
  await open(page, "", { width: 1280, height: 800 });
  const press = page.locator(".forge-done");
  const { x, y } = await middle(press);
  // It only says so for a moment, and a slow machine looks seldom.
  const said = press.evaluate((button) => new Promise<string>((done) => {
    const look = () => button.textContent!.includes("Written down") && done(button.getAttribute("aria-disabled")!);
    new MutationObserver(look).observe(button, { subtree: true, childList: true, characterData: true, attributes: true });
  }));
  await page.mouse.click(x, y);
  expect(await said).toBe("true");
  await page.mouse.click(x, y);
  await expect(doneButton(page)).toBeVisible();
  expect((await kept(page))!.done).toHaveLength(5);
  // Held for longer than the button stays down.
  await page.keyboard.down("d");
  for (let beat = 0; beat < 12; beat++) {
    await page.waitForTimeout(100);
    await page.keyboard.down("d");
  }
  await page.keyboard.up("d");
  await expect(doneButton(page)).toBeVisible();
  expect((await kept(page))!.done).toHaveLength(6);
});

test("the last squat leads to the bench: first what's on the bar, then the set", async ({ page }) => {
  await open(page);
  for (let set = 0; set < 3; set++) await doneButton(page).click();
  await expect(page.locator(".forge-name")).toContainText("Bench press");
  await button(page, "Load 75").click();
  await expect(doneButton(page)).toHaveText("Done: 6 at 75");
  await onBar(page, "75 kilos on the bar: 25 and 2.5 on each side");
  expect((await kept(page))!.done.filter(({ lift }) => lift === "bench")).toHaveLength(0);
  await doneButton(page).click();
  expect((await kept(page))!.done.at(-1)).toMatchObject({ lift: "bench", weight: 75, reps: 6 });
});

test("undo takes back the set and leaves the note that was written since", async ({ page }) => {
  await open(page, "", { width: 1280, height: 800 });
  await doneButton(page).click();
  await button(page, "Note").click();
  const note = page.getByRole("dialog", { name: "Note" });
  await note.getByLabel("Today").fill("Knees were fine");
  await note.getByRole("button", { name: "Done" }).click();
  await button(page, "Undo: set done").click();
  await expect.poll(async () => (await kept(page))!.done.length).toBe(4);
  expect((await kept(page))!.note).toBe("Knees were fine");
});

test("the last ten seconds of a rest are written where the weight was", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-11-16T18:00:00Z") });
  await open(page);
  await hold(page);
  await doneButton(page).click();
  await page.clock.runFor(1500);
  const large = page.locator(".forge-weight");
  await expect(large).not.toHaveAttribute("data-ending");
  await page.clock.fastForward(139_900);
  // Long enough for the figures to have rolled.
  await page.clock.runFor(1500);
  await expect(large).toHaveAttribute("data-ending", /^[789]$/);
  await expect(large).toContainText(/[789]s$/);
  await page.clock.fastForward(10_000);
  await page.clock.runFor(1200);
  await expect(large).not.toHaveAttribute("data-ending");
  await expect(large).toContainText("112.5");
});

test("a set that was written down wrong is put right, and so is what it was the best of", async ({ page }) => {
  await open(page);
  await button(page, "Load it").click();
  await doneButton(page).click();
  await expect(page.getByText("Your best yet.")).toBeVisible();
  await button(page, /^Back squat/).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByLabel("Best yet")).toHaveCount(1);
  await sheet.locator(".forge-set[aria-expanded]", { hasText: "122.5" }).click();
  await sheet.getByLabel("Weight, in kilos").fill("115");
  await page.keyboard.press("Tab");
  await expect(sheet.locator(".forge-set[aria-expanded]", { hasText: "115 × 3" })).toBeVisible();
  await expect(sheet.getByLabel("Best yet")).toHaveCount(0);
  expect((await kept(page))!.done.at(-1)!.record ?? false).toBe(false);
  await sheet.getByRole("button", { name: "Delete this set" }).click();
  await expect(sheet.locator(".forge-set[aria-expanded]", { hasText: "115 × 3" })).toHaveCount(0);
});

test("the rounds have the screen while they run, and the top of it from anywhere else", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-11-16T18:00:00Z") });
  await open(page, "", { width: 1280, height: 800 });
  await button(page, "Intervals").click();
  await page.clock.runFor(600);
  await page.getByRole("dialog", { name: "Intervals" }).getByRole("button", { name: "Go, for 5:45" }).click();
  await page.clock.runFor(1000);
  const rounds = page.getByRole("region", { name: "Intervals" });
  await expect(rounds).toContainText("Get set");
  await page.clock.fastForward(20_000);
  await page.clock.runFor(1200);
  await expect(rounds).toContainText("Round 1");
  await expect(rounds.getByRole("timer")).toHaveText(/^2\d$/);
  // The bar is under it, and out of reach.
  await page.keyboard.press("5");
  await onBar(page, "112.5 kilos on the bar: 25, 20 and 1.25 on each side");
  await rounds.getByRole("button", { name: "Hold" }).click();
  const stopped = await rounds.getByRole("timer").textContent();
  await page.clock.fastForward(30_000);
  await page.clock.runFor(1200);
  await expect(rounds.getByRole("timer")).toHaveText(stopped!);
  await rounds.getByRole("button", { name: "Go on" }).click();
  // The rail is as wide as its icons until it's pointed at.
  await page.getByRole("navigation", { name: "Forge" }).getByRole("button", { name: "Plan" }).click({ position: { x: 22, y: 20 } });
  await page.clock.runFor(1200);
  await expect(page.locator(".bisel-island [data-face=pill][data-of=rounds]")).toContainText("Work");
  await page.goBack();
  await page.mouse.move(700, 200);
  await page.clock.runFor(1200);
  await rounds.getByRole("button", { name: "Stop" }).click();
  await expect(rounds).toHaveCount(0);
  await expect(doneButton(page)).toBeVisible();
});

test("the ring opens from the anvil, and what's in it can be thrown at", async ({ page }) => {
  await open(page);
  const anvil = page.locator(".forge-anvil");
  const at = await middle(anvil);
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  // Still held down, and it goes to where the thing has come to rest.
  await page.getByRole("menuitem", { name: "Plates" }).hover();
  await page.mouse.up();
  const sheet = page.getByRole("dialog", { name: "Plates for a weight" });
  await expect(sheet).toBeVisible();
  await sheet.getByLabel("Weight", { exact: true }).fill("142.5");
  await page.keyboard.press("Tab");
  await expect(sheet.getByText("25, 25, 10 and 1.25 on each side of a bar of 20.")).toBeVisible();
  await sheet.getByRole("button", { name: "Put it on the bar" }).click();
  await expect(sheet).toHaveCount(0);
  await onBar(page, "142.5 kilos on the bar: 25, 25, 10 and 1.25 on each side");
});

test("at a desk it can all be done from the keyboard", async ({ page }) => {
  await open(page, "", { width: 1280, height: 800 });
  await page.keyboard.press("5");
  await onBar(page, "122.5 kilos on the bar: 25, 20, 1.25 and 5 on each side");
  await page.keyboard.press("Backspace");
  await onBar(page, "112.5 kilos on the bar: 25, 20 and 1.25 on each side");
  await page.keyboard.press("l");
  await onBar(page, "122.5 kilos on the bar: 25, 20, 1.25 and 5 on each side");
  await page.keyboard.press("r");
  await page.keyboard.press("r");
  await page.keyboard.press("d");
  const today = page.getByRole("complementary", { name: "Today" });
  await expect(today.locator(".forge-set", { hasText: "122.5 × 2" })).toBeVisible();
  await page.keyboard.press("u");
  await expect(today.locator(".forge-set", { hasText: "122.5 × 2" })).toHaveCount(0);
  // Typed into a field, a letter is a letter.
  await today.getByRole("textbox").fill("");
  await today.getByRole("textbox").pressSequentially("drull 5");
  await expect(today.getByRole("textbox")).toHaveValue("drull 5");
  await onBar(page, "122.5 kilos on the bar: 25, 20, 1.25 and 5 on each side");
});

test("a day is closed, the next one opens, and the plan and the history both know", async ({ page }) => {
  await open(page);
  await doneButton(page).click();
  await button(page, /^Back squat/).click();
  await page.getByRole("dialog").getByRole("button", { name: "That’s enough for today" }).click();
  await expect(page.getByRole("heading", { name: "Monday’s done" })).toBeVisible();
  // One session of the two a week asks for: its link lies on the anvil, open. And a closed day counts nothing.
  await expect(page.locator(".forge-smithy")).toHaveAttribute("data-last", "open");
  await expect(page.locator(".forge-count")).toHaveCount(0);
  await button(page, "On to Wednesday").click();
  await expect(page.locator(".forge-name")).toContainText("Deadlift");
  const tabs = page.getByRole("navigation", { name: "Forge" });
  await tabs.getByRole("button", { name: "History" }).click();
  await expect(page).toHaveURL(/#log$/);
  await page.getByRole("region", { name: "Sessions" }).getByRole("button").first().click();
  await expect(page.getByRole("dialog", { name: "Squat day" })).toContainText("112.5 × 3");
  await page.keyboard.press("Escape");
  await tabs.getByRole("button", { name: "Plan" }).click();
  // Friday is put off, and put back.
  const friday = page.locator(".forge-week", { hasText: "This week" }).locator(".forge-day", { hasText: "Bench day" });
  await friday.getByRole("button").first().click();
  await friday.getByRole("button", { name: "Day later" }).click();
  await expect(friday).toContainText(/Sat,? 21 Nov/);
  // By key: a hand on it keeps it there, and on a slow machine it's gone before it has stopped moving.
  await page.getByRole("button", { name: "Undo" }).press("Enter");
  await expect(friday).toContainText(/Fri,? 20 Nov/);
  await page.goBack();
  await expect(page).toHaveURL(/#log$/);
});

test("a day on the plan's line and its page are the same day", async ({ page }) => {
  await open(page, "#plan", { width: 1440, height: 1000 });
  const point = page.getByRole("button", { name: /^Squat day, Mon,? 16 Nov\. Asked for 3 at 122\.5\. To come$/ });
  await point.focus();
  await expect(page.locator(".forge-day[data-lit]")).toHaveCount(1);
  await expect(page.locator(".forge-day[data-lit]")).toContainText(/Mon,? 16 Nov/);
  await page.locator(".forge-day", { hasText: /Mon,? 9 Nov/ }).hover();
  await expect(page.locator(".forge-load-day[data-lit]")).toHaveAccessibleName(/^Squat day, Mon,? 9 Nov/);
});

test("the year is read with a finger or with the arrows, and tomorrow's body is cooler", async ({ page }) => {
  await open(page, "#log");
  const year = page.getByRole("slider", { name: "Day of the year" });
  await expect(year).toHaveAttribute("aria-valuetext", /^Friday 13 November: Bench day/);
  await year.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(year).toHaveAttribute("aria-valuetext", /^Friday 6 November/);
  const box = (await year.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.7, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.2, box.y + 25, { steps: 5 });
  await page.mouse.up();
  await expect(year).not.toHaveAttribute("aria-valuetext", /November/);

  await page.getByRole("navigation", { name: "Forge" }).getByRole("button", { name: "Body" }).click();
  await expect(page.getByText("10 of 14 fresh")).toBeVisible();
  await page.getByRole("slider", { name: "Day" }).focus();
  for (let day = 0; day < 5; day++) await page.keyboard.press("ArrowRight");
  await expect(page.getByText("All of you is fresh")).toBeVisible();
});

test("somebody starts from nothing, with their own numbers, and what's kept can be rubbish", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.getItem("been") ?? (localStorage.setItem("bisel-forge", '{"version":1,"stack":"heavy","done":7}'), sessionStorage.setItem("been", "")));
  await open(page);
  await onBar(page, "112.5 kilos on the bar: 25, 20 and 1.25 on each side");
  await button(page, "Settings").click();
  const settings = page.getByRole("dialog", { name: "Settings" });
  await settings.getByRole("switch", { name: "These are my numbers" }).click();
  await settings.getByRole("button", { name: "Write me four weeks" }).click();
  await expect(settings).toHaveCount(0);
  await onBar(page, "An empty bar, 20 kilos");
  await expect(page.getByText(/^Warm-up 1 of/)).toBeVisible();
  await page.getByRole("navigation", { name: "Forge" }).getByRole("button", { name: "History" }).click();
  await expect(page.getByText("Nothing yet, which is how all of them began")).toBeVisible();
  await button(page, "To the bar").click();
  await button(page, "Undo: starting over").click();
  await onBar(page, "112.5 kilos on the bar: 25, 20 and 1.25 on each side");
});
