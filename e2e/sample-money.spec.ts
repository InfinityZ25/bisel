import { expect, test, type Locator, type Page } from "@playwright/test";

import { hold } from "./clock.js";

const open = async (page: Page, hash = "") => {
  await page.goto(`/bisel/samples/money/${hash}`);
  await page.locator("html[data-ready]").waitFor();
};
/** The balance of the account that's showing, with its line underneath. */
const balance = (page: Page) => page.locator(".tern-accounts [role=group] [role=group] > :not([aria-hidden])");
const sending = (page: Page) => page.getByRole("dialog", { name: "Send money" });
const day = (page: Page, name: string) => page.locator(".tern-day", { has: page.getByRole("heading", { name, exact: true }) });
const middle = async (it: Locator) => {
  const box = (await it.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
const cents = (text: string) => Math.round(Number(text.replace(/[^\d.]/g, "")) * 100);

test("money is sent with nothing but the keyboard, and what was typed waits for you", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Send money" }).focus();
  await page.keyboard.press("Enter");
  await expect(sending(page).getByRole("searchbox")).toBeFocused();
  await expect(page).toHaveURL(/#send$/);
  await page.keyboard.type("tomas");
  await page.keyboard.press("Enter");
  const amount = sending(page).getByRole("textbox", { name: "Amount, in euros" });
  await expect(amount).toBeFocused();
  // More than there is stays where it is, and says by how much.
  await page.keyboard.type("4000");
  await page.keyboard.press("Enter");
  await expect(sending(page).getByRole("alert")).toHaveText("€736.65 more than there is in Everyday");
  await amount.fill("64.5");
  await page.keyboard.press("Enter");
  await sending(page).getByRole("textbox", { name: /What’s it for/ }).fill("Paint");
  await page.keyboard.press("Escape");
  await expect(sending(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Send money" })).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(amount).toHaveValue("64.50");
  await expect(sending(page).getByRole("textbox", { name: /What’s it for/ })).toHaveValue("Paint");
  await sending(page).getByRole("button", { name: /Hold to send/ }).focus();
  await page.keyboard.down("Enter");
  await expect(sending(page).getByText("Tomás has €64.50")).toBeVisible();
  await page.keyboard.up("Enter");
  await expect(sending(page)).toHaveCount(0);
  await expect(balance(page)).toContainText("€3,198.85");
  await expect(day(page, "Today").locator("[data-payment]").first()).toContainText("Tomás VidalPaint€64.50");
  await expect(day(page, "Today").locator("header")).toContainText("€71.10");
});

test("over the limit it asks for the code, and a later day leaves the balance alone", async ({ page }) => {
  await open(page, "#send");
  await sending(page).getByRole("button", { name: "Pilar", exact: true }).click();
  for (const key of ["7", "5", "0"]) await sending(page).getByRole("button", { name: key, exact: true }).click();
  await sending(page).getByRole("button", { name: "Look it over" }).click();
  await sending(page).getByRole("radio", { name: "On a day" }).click();
  await expect(sending(page).getByRole("button", { name: /Hold to/ })).toHaveCount(0);
  await sending(page).getByLabel("Your code").first().click();
  await page.keyboard.type("2580");
  const hold = sending(page).getByRole("button", { name: "Hold to set it for 1 Mar" });
  await expect(hold).toBeFocused();
  await hold.hover();
  await page.mouse.down();
  await expect(sending(page).getByText("Goes on Monday 1 March")).toBeVisible();
  await page.mouse.up();
  await expect(day(page, "Coming up").locator("[data-payment]").last()).toContainText("Pilar SotoMonday 1 March€750.00");
  await expect(balance(page)).toContainText("€3,263.35");
});

test("the line is read by hand, and a stretch of it says what it changed", async ({ page }) => {
  await open(page);
  const line = (await page.getByRole("img", { name: /^Everyday, the last month/ }).boundingBox())!;
  const y = line.y + line.height / 2;
  await page.mouse.move(line.x + line.width - 2, y);
  await expect(balance(page)).toContainText("Today");
  await page.mouse.down();
  await page.mouse.move(line.x + 60, y, { steps: 8 });
  await expect(balance(page)).toContainText("−€52.50");
  await expect(balance(page)).toContainText("19 Jan to 18 Feb");
  await page.mouse.up();
  await page.mouse.move(line.x + 60, line.y - 200);
  await expect(balance(page)).toContainText("€52.50 less than a month ago");
});

test("throwing the balance goes to the next account, and Back comes back", async ({ page }) => {
  await open(page);
  const from = await middle(balance(page));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  // Past half-way, for a machine too slow to throw.
  await page.mouse.move(from.x - 370, from.y, { steps: 4 });
  await page.mouse.up();
  await expect(page).toHaveURL(/#savings$/);
  await expect(page.getByRole("link", { name: "Savings" })).toHaveAttribute("aria-current", "page");
  await expect(balance(page)).toContainText("€7,075.68");
  await expect(page.locator("[data-payment]").first()).toContainText("Interest");
  await page.goBack();
  await expect(balance(page)).toContainText("€3,263.35");
});

test("a bill is split by dragging, always comes to the whole of it, and can be undone", async ({ page }) => {
  await page.clock.install();
  await open(page);
  const row = page.locator("[data-payment]", { hasText: "The Salt House" }).first();
  await row.getByRole("button", { name: /^The Salt House/ }).click();
  await row.getByRole("button", { name: "Split it" }).click();
  const split = page.getByRole("dialog", { name: "Split €83.80" });
  const parts = async () => (await split.locator("[data-part]").allInnerTexts()).map((text) => cents(text.split("\n").pop()!));
  expect(await parts()).toEqual([2794, 2793, 2793]);
  const edge = split.getByRole("slider", { name: "Between you and Olu Adeyemi" });
  const at = await middle(edge);
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x - 40, at.y, { steps: 5 });
  await page.mouse.up();
  const dragged = await parts();
  expect(dragged[0]).toBeLessThan(2400);
  expect(dragged[2]).toBe(2793);
  expect(dragged.reduce((sum, part) => sum + part)).toBe(8380);
  await expect(edge).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => (await parts())[0]).toBe(dragged[0] + 10);
  // What can be undone is only there for so long.
  await hold(page);
  await split.getByRole("button", { name: /^Ask for/ }).click();
  await page.clock.runFor(600);
  await expect(row).toContainText(/yours €2\d\.\d0/);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(row).not.toContainText("yours");
});

test("a pot dropped on another moves money between them", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await open(page);
  const pot = (name: string) => page.locator(`[data-pot="${name}"]`);
  const [from, to] = [await middle(pot("rainy").locator("[data-ring]")), await middle(pot("norway").locator("[data-ring]"))];
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x + 10, to.y + 10, { steps: 8 });
  await expect(pot("norway").locator("[data-over]")).toHaveCount(1);
  await page.mouse.up();
  await expect(page.getByLabel("From", { exact: true })).toHaveValue("rainy");
  await expect(pot("norway").getByRole("button")).toHaveAccessibleName("Norway in June €2,400 of €3,200, move money");
  await page.getByRole("button", { name: /^Move €50/ }).click();
  await expect(page.locator("[data-toast]").getByText("€50 moved to Norway in June")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(pot("norway").getByRole("button")).toHaveAccessibleName("Norway in June €2,350 of €3,200, move money");
});

test("the card is turned over by hand, and says it’s frozen", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("button", { name: "Copy the number" })).toHaveCount(0);
  const at = await middle(page.locator(".tern-card"));
  await page.mouse.move(at.x - 100, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + 100, at.y, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByRole("button", { name: "Turn it back" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy the number" })).toBeVisible();
  await page.getByRole("button", { name: "Freeze", exact: true }).click();
  await expect(page.getByRole("status").getByText("The card is frozen")).toBeAttached();
  await expect(page.getByRole("slider", { name: "Most in a day" })).toBeDisabled();
});

test("what a category comes to is what its payments come to", async ({ page }) => {
  await open(page);
  const bar = page.getByRole("button", { name: /^Eating out, €/ });
  const said = cents((await bar.getAttribute("aria-label"))!);
  await bar.click();
  await expect(bar).toHaveAttribute("aria-pressed", "true");
  const rows = page.locator("[data-payment]");
  await expect(rows.filter({ hasNotText: "Eating out" })).toHaveCount(0);
  const amounts = await rows.locator(".text-end > :first-child").allInnerTexts();
  expect(amounts.length).toBeGreaterThan(3);
  expect(amounts.reduce((sum, text) => sum + cents(text), 0)).toBe(said);
});
