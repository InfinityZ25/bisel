import { expect, test, type Page } from "@playwright/test";

const open = async (page: Page, hash = "") => {
  await page.goto(`/bisel/samples/shop/${hash}`);
  await page.locator("html[data-ready]").waitFor();
};
const cord = (page: Page) => page.getByRole("switch", { name: "Lamp" });
/** Takes hold of the bead and pulls it down by so many pixels, without letting go. */
const pull = async (page: Page, far: number) => {
  const box = (await cord(page).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + far / 6, y + far, { steps: 8 });
};
const basket = (page: Page) => page.getByRole("button", { name: /^Basket/ });
const panel = (page: Page) => page.getByRole("dialog", { name: "Your basket" });

test("the cord has to be pulled far enough, and goes once a pull", async ({ page }) => {
  await open(page);
  await expect(cord(page)).toBeChecked();
  await pull(page, 6);
  await page.mouse.up();
  await expect(cord(page)).toBeChecked();
  await pull(page, 60);
  // It goes in the hand, not when it's let go, and pulling on does nothing more.
  await expect(cord(page)).not.toBeChecked();
  await page.mouse.up();
  await expect(cord(page)).not.toBeChecked();
  // Only pressed, it does the pull by itself. So does the space bar, without one.
  await page.waitForTimeout(1500);
  await cord(page).click();
  await expect(cord(page)).toBeChecked();
  await cord(page).press("Space");
  await expect(cord(page)).not.toBeChecked();
});

test("what a lamp is made of is what it costs", async ({ page }) => {
  await open(page, "#cala");
  const price = page.locator(".candil-till");
  await expect(page.getByRole("radio", { name: "Dome" })).toBeChecked();
  await expect(price).toContainText("Price $174");
  await page.getByRole("radio", { name: "Globe" }).check({ force: true });
  await page.getByRole("radio", { name: /Walnut/ }).check({ force: true });
  await expect(price).toContainText("Price $214");
  const height = page.getByRole("slider", { name: "Height" });
  await height.focus();
  await height.press("End");
  await expect(height).toHaveAttribute("aria-valuetext", "64 cm");
  await expect(price).toContainText("Price $242");
  // It isn't the lamp in the address any more.
  await expect(page).toHaveURL(/\/samples\/shop\/$/);
});

test("a lamp taken out comes back where it was, and the sums follow", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Add to basket" }).click();
  await page.getByRole("radio", { name: "Globe" }).check({ force: true });
  await page.getByRole("button", { name: "Add to basket" }).click();
  await expect(basket(page)).toHaveAccessibleName("Basket 2");
  await basket(page).click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(["Marea", "Clay globe"]);
  await expect(panel(page)).toContainText("Delivery is free.");
  await panel(page).getByRole("button", { name: "Take out Marea" }).click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(["Clay globe"]);
  await expect(panel(page).locator("dl")).toContainText("$236");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(["Marea", "Clay globe"]);
  await expect(panel(page).locator("dl")).toContainText("$424");
  await expect(page.getByRole("button", { name: "Undo" })).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
  await expect(page).toHaveURL(/\/samples\/shop\/$/);
});

test("a wrong postcode is said where it was typed, and the order has its number", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Add to basket" }).click();
  await basket(page).click();
  await panel(page).getByRole("button", { name: "Go to pay" }).click();
  await expect(page.getByRole("heading", { name: "Where does it go?" })).toBeVisible();
  await page.getByLabel("Name").fill("Noémie Laurent");
  await page.getByLabel("Email").fill("noemie@harbour.example");
  await page.getByLabel("Street and number").fill("Harbour Street 12");
  await page.getByLabel("Postcode").fill("123");
  await page.getByLabel("Town").fill("Port Alder");
  await expect(page.getByLabel("Postcode")).toHaveAccessibleDescription("A postcode has five digits.");
  // The basket opens over it, and what was typed is still there after.
  await basket(page).click();
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Town")).toHaveValue("Port Alder");
  await page.getByLabel("Postcode").fill("12345");
  await expect(page.getByLabel("Postcode")).toHaveAccessibleDescription("");
  await page.getByRole("button", { name: "Choose the day" }).click();
  await expect(page.getByRole("heading", { name: "When, and how?" })).toBeFocused();
  await page.getByRole("radio", { name: /You collect it/ }).check({ force: true });
  await page.getByRole("button", { name: "Look it over" }).click();
  await expect(page.getByText("The workshop, 14 Cooper’s Yard")).toBeVisible();
  // Collected, there's no delivery to pay.
  await page.getByRole("button", { name: "Order, $202" }).click();
  await expect(page.getByRole("heading", { name: "Thank you, Noémie" })).toBeVisible();
  await expect(page.getByText("Your order is number 0412")).toBeVisible();
  await expect(basket(page)).toHaveAccessibleName("Basket 0");
});

test("one of the collection goes on the table", async ({ page }) => {
  await open(page);
  const cala = page.locator("#collection").getByRole("link", { name: "Cala" });
  await cala.scrollIntoViewIfNeeded();
  await cala.click();
  await expect(page.getByRole("radio", { name: "Dome" })).toBeChecked();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(page).toHaveURL(/#cala$/);
});
