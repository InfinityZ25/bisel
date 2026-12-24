import { expect, test, type Locator, type Page } from "@playwright/test";

/* Dates: a calendar in a field, a range, and the strip of months under a finger. */

const open = async (page: Page, path: string) => {
  await page.goto(`/bisel${path}/`);
  await page.locator("html[data-ready]").waitFor();
};
const demo = (page: Page, name: string) => page.locator(`[data-demo="${name}"]`);
const middle = async (locator: Locator) => {
  const box = (await locator.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
/** A finger on the days, made of pointer events so that both engines have one. */
const finger = (days: Locator) => {
  const at = { x: 0, y: 0 };
  const send = (type: string) => days.dispatchEvent(type, { pointerId: 9, pointerType: "touch", isPrimary: true, clientX: at.x, clientY: at.y });
  return {
    async down() {
      Object.assign(at, await middle(days));
      await send("pointerdown");
    },
    async by(distance: number) {
      for (let step = 0; step < 10; step += 1) {
        at.x += distance / 10;
        await send("pointermove");
      }
    },
    async up() {
      await send("pointerup");
    },
  };
};

for (const kind of ["date-input", "date-range"])
  test(`the calendar of a ${kind} stays open while its months are turned, and its button shuts it`, async ({ page, browserName }) => {
    await open(page, `/components/${kind}`);
    const input = demo(page, "Input");
    const button = input.getByRole("button", { name: "Open calendar" });
    await button.click();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await input.getByRole("button", { name: "Next month" }).click();
    await expect(input.getByRole("button", { name: /March 11, 2027/ })).toBeVisible();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await button.click();
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await button.click();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    // Tabbed out of, it shuts too. In Safari a plain Tab goes only to text fields.
    await input.getByRole("textbox").first().focus();
    await page.keyboard.press(browserName === "webkit" ? "Alt+Shift+Tab" : "Shift+Tab");
    await expect(button).toHaveAttribute("aria-expanded", "false");
  });

test("a month goes where it was left, not where it was going before it was held still", async ({ page }) => {
  await open(page, "/components/date-input");
  const month = demo(page, "Month");
  await month.scrollIntoViewIfNeeded();
  const days = month.locator("[data-layer=days] .bisel-pager");
  const { width } = (await days.boundingBox())!;
  const hand = finger(days);
  await hand.down();
  await hand.by(-width * 0.25);
  await page.waitForTimeout(250);
  await hand.up();
  await expect(days).not.toHaveAttribute("data-moving");
  await expect(month.getByRole("grid", { name: "February 2027" })).toBeVisible();
  await hand.down();
  await hand.by(-width * 0.7);
  await page.waitForTimeout(250);
  await hand.up();
  await expect(month.getByRole("grid", { name: "March 2027" })).toBeVisible();
});

test("a month caught on its way back from past the end doesn't jump", async ({ page }) => {
  await open(page, "/components/date-range");
  const input = demo(page, "Limits");
  await input.getByRole("button", { name: "Open calendar" }).click();
  await expect(input.getByRole("button", { name: /February 2, 2027/ })).toBeVisible();
  // In the page, so nothing but two frames goes by between letting go and catching it.
  const places = await input.locator(".bisel-pager").evaluate(async (days) => {
    const strip = days.querySelector<HTMLElement>(".bisel-pager-strip")!;
    const at = () => Number(strip.style.getPropertyValue("--pos"));
    const box = days.getBoundingClientRect();
    let x = box.x + 20;
    const send = (type: string) => days.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 9, pointerType: "touch", isPrimary: true, clientX: x, clientY: box.y + box.height / 2 }));
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    send("pointerdown");
    for (let step = 0; step < 12; step += 1) {
      x += box.width / 16;
      send("pointermove");
    }
    // Held still, so it only goes back.
    await new Promise((done) => setTimeout(done, 200));
    send("pointerup");
    await frame();
    await frame();
    send("pointerdown");
    const caught = at();
    x += 1;
    send("pointermove");
    return [caught, at()];
  });
  expect(places[0]).toBeLessThan(-0.05);
  expect(Math.abs(places[1] - places[0])).toBeLessThan(0.01);
});

test("the arrows go over a day that can't be chosen, and Enter doesn't choose it", async ({ page }) => {
  await open(page, "/components/date-input");
  const month = demo(page, "Month");
  const day = (name: RegExp) => month.getByRole("button", { name });
  await day(/February 19, 2027/).focus();
  await page.keyboard.press("ArrowRight");
  await expect(day(/Saturday, February 20, 2027/)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(month.getByRole("gridcell", { selected: true })).toHaveText("19");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(day(/Monday, February 22, 2027/)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(month.getByRole("gridcell", { selected: true })).toHaveText("22");
});

test("a range is chosen from the keyboard over a weekend it can't end on", async ({ page }) => {
  await open(page, "/components/date-range");
  const input = demo(page, "Limits");
  await input.getByRole("button", { name: "Open calendar" }).focus();
  await page.keyboard.press("Enter");
  const day = (name: RegExp) => input.getByRole("button", { name });
  await expect(day(/February 1, 2027/)).toBeFocused();
  await page.keyboard.press("Enter");
  for (let step = 0; step < 5; step += 1) await page.keyboard.press("ArrowRight");
  await expect(day(/Saturday, February 6, 2027/)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(input.locator("input[name=closed-to]")).toHaveValue("");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(input.locator("input[name=closed-from]")).toHaveValue("2027-02-01");
  await expect(input.locator("input[name=closed-to]")).toHaveValue("2027-02-08");
});

test("the arrow that reaches the first month keeps the focus", async ({ page }) => {
  await open(page, "/components/date-range");
  const input = demo(page, "Limits");
  await input.getByRole("button", { name: "Open calendar" }).click();
  await input.getByRole("button", { name: "Next month" }).focus();
  await page.keyboard.press("Enter");
  const back = input.getByRole("button", { name: "Previous month" });
  await expect(back).toBeEnabled();
  await back.focus();
  await page.keyboard.press("Enter");
  await expect(back).toBeDisabled();
  await expect(back).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(input.getByRole("button", { name: /February 1, 2027/ })).toBeVisible();
});

test("a range drawn with the pointer is read out once, when it's done", async ({ page }) => {
  await open(page, "/components/date-range");
  const months = demo(page, "Months");
  const said = months.getByRole("status");
  await said.evaluate((status) => {
    const heard: string[] = [];
    Object.assign(window, { heard });
    new MutationObserver(() => void heard.push(status.textContent)).observe(status, { childList: true, characterData: true, subtree: true });
  });
  await months.scrollIntoViewIfNeeded();
  const day = (date: number) => middle(months.getByRole("button", { name: new RegExp(`February ${date}, 2027`) }));
  const [from, to] = [await day(1), await day(5)];
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await expect(months.getByText("Feb 1 – 5, 2027 · 5 days").first()).toBeVisible();
  await page.mouse.up();
  await expect(said).toHaveText("Feb 1 – 5, 2027 · 5 days");
  expect(await page.evaluate(() => (window as unknown as { heard: string[] }).heard)).toEqual(["Feb 1 – 5, 2027 · 5 days"]);
});

test("dates go back with their form, and aren't sent while their fieldset is off", async ({ page }) => {
  await open(page, "/components/form");
  const card = demo(page, "Everything");
  const [due, dates] = [card.getByRole("textbox", { name: "Promised for" }), card.getByRole("group", { name: "In the workshop" })];
  await due.fill("03/04/2027");
  await dates.getByRole("textbox", { name: "In the workshop from" }).fill("02/03/2027");
  // Left half-way, it isn't a date yet.
  await dates.getByRole("textbox", { name: "In the workshop to" }).fill("02/0");
  await card.getByRole("button", { name: "Reset" }).click();
  await expect(due).toHaveValue("02/19/2027");
  await expect(dates.getByRole("textbox").first()).toHaveValue("02/01/2027");
  await expect(dates.getByRole("textbox").last()).toHaveValue("02/12/2027");
  await card.getByRole("button", { name: "Send", exact: true }).click();
  const sent = card.locator('dl[aria-label="What was sent"]');
  await expect(sent).toContainText("due2027-02-19");
  await expect(sent).toContainText("dates-from2027-02-01");
  await expect(sent).toContainText("dates-to2027-02-12");
  await card.getByRole("button", { name: "Switch the fields off" }).click();
  await expect(dates.getByRole("button", { name: "Open calendar" })).toBeDisabled();
  await card.getByRole("button", { name: "Send", exact: true }).click();
  await expect(sent).not.toContainText("due");
  await expect(sent).not.toContainText("dates-");
});

test("in a list of events the dot is beside the title, not between it and what's under it", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await open(page, "/components/event-calendar");
  const event = demo(page, "Month").getByRole("button", { name: /Timber arrives/ }).filter({ visible: true });
  const [dot, title] = [await middle(event.locator("> span").first()), await middle(event.getByText("Timber arrives"))];
  expect(Math.abs(dot.y - title.y)).toBeLessThan(3);
  await context.close();
});
