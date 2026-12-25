import { expect, test, type Locator, type Page } from "@playwright/test";

const open = async (page: Page, path: string) => {
  await page.goto(`/bisel${path}/`);
  await page.locator("html[data-ready]").waitFor();
};
const demo = (page: Page, name: string) => page.locator(`[data-demo="${name}"]`);

/** Takes hold of something and moves it sideways by so much, without letting go. */
const take = async (page: Page, what: Locator, by: number, from = 0.5) => {
  await what.scrollIntoViewIfNeeded();
  const box = (await what.boundingBox())!;
  const [x, y] = [box.x + box.width * from, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + by, y, { steps: 8 });
};

test("a switch goes where its thumb is taken, and stays if it's hardly moved", async ({ page }) => {
  await open(page, "/components/switch");
  const photos = demo(page, "Settings").getByRole("switch", { name: "Photos for the client" });
  await expect(photos).toBeChecked();
  await take(page, photos, -20, 0.75);
  await page.waitForTimeout(120);
  await page.mouse.up();
  await expect(photos).not.toBeChecked();
  // A short way and back to rest: let go of, not thrown.
  await take(page, photos, 5, 0.25);
  await page.waitForTimeout(120);
  await page.mouse.up();
  await expect(photos).not.toBeChecked();
  await photos.click();
  await expect(photos).toBeChecked();
  // A click doesn't focus it in Safari.
  await photos.focus();
  await page.keyboard.press("Space");
  await expect(photos).not.toBeChecked();
});

test("the selection of a segmented control can be slid to another option", async ({ page }) => {
  await open(page, "/components/segmented");
  const basic = demo(page, "Basic");
  const [month, year] = [basic.getByRole("radio", { name: "Month" }), basic.getByRole("radio", { name: "Year" })];
  await expect(month).toBeChecked();
  const apart = (await year.boundingBox())!.x - (await month.boundingBox())!.x;
  await take(page, month, apart);
  await page.waitForTimeout(120);
  // Not chosen until it's let go.
  await expect(month).toBeChecked();
  await page.mouse.up();
  await expect(year).toBeChecked();
  await page.keyboard.press("ArrowLeft");
  await expect(month).toBeChecked();
  await expect(month).toBeFocused();
});

test("a button that has to be held does nothing when it's let go early", async ({ page }) => {
  await open(page, "/components/hold-button");
  const card = demo(page, "InPlace");
  const burn = card.getByRole("button", { name: "Hold to burn them" });
  await take(page, burn, 0);
  await page.waitForTimeout(400);
  await page.mouse.up();
  await burn.focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(1500);
  await expect(card.getByText("The shop is warm.")).toHaveCount(0);
  await page.keyboard.down("Space");
  await expect(card.getByText("The shop is warm.")).toBeVisible();
  await page.keyboard.up("Space");
  await expect(card.getByRole("status").filter({ hasText: "Burnt" })).toHaveCount(1);
  // Used up, it's off once it has said so.
  await expect(burn).toBeDisabled();
});

test("a button that's held gives more and more light, and nothing cuts it", async ({ page }) => {
  await open(page, "/components/hold-button");
  await page.evaluate(() => document.documentElement.style.setProperty("--bisel-glow", "1"));
  const burn = demo(page, "InPlace").getByRole("button", { name: "Hold to burn them" });
  const light = burn.locator(".bisel-hold-light");
  const shines = () => light.evaluate((element) => Number(getComputedStyle(element).opacity));
  expect(await shines()).toBe(0);
  expect(await light.evaluate((element) => getComputedStyle(element).clipPath)).toBe("none");
  // The colour is uncovered with a straight edge, so it has no light of its own to cut.
  expect(await burn.locator(".bisel-hold-fill").evaluate((element) => getComputedStyle(element).getPropertyValue("--bisel-glow").trim())).toBe("0");
  await take(page, burn, 0);
  await expect.poll(shines).toBeGreaterThan(0.3);
  await page.mouse.up();
  await expect.poll(shines).toBe(0);
});

test("a screen reader, which can't hold, presses twice", async ({ page }) => {
  await open(page, "/components/hold-button");
  const card = demo(page, "InPlace");
  const burn = card.getByRole("button", { name: "Hold to burn them" });
  await burn.evaluate((button: HTMLButtonElement) => button.click());
  await expect(card.getByText("Press again to confirm")).toHaveCount(1);
  await expect(card.getByText("The shop is warm.")).toHaveCount(0);
  await burn.evaluate((button: HTMLButtonElement) => button.click());
  await expect(card.getByText("The shop is warm.")).toBeVisible();
});

test("a button changes what it says, keeps the focus and has one name at a time", async ({ page }) => {
  await open(page, "/components/button");
  const button = demo(page, "Changing").getByRole("button").first();
  await expect(button).toHaveAccessibleName("Send quote");
  const before = (await button.boundingBox())!.width;
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(button).toHaveAccessibleName("Sending…");
  await expect(button).toHaveAttribute("aria-busy", "true");
  await expect(button).toBeFocused();
  // Ignored while it works.
  await page.keyboard.press("Enter");
  await expect(button).toHaveAccessibleName("Sent");
  await expect.poll(async () => (await button.boundingBox())!.width).toBeLessThan(before - 20);
});

test("the first field with something wrong takes the focus, and its words are tied to it", async ({ page }) => {
  await open(page, "/components/form");
  const form = demo(page, "Checked");
  const [name, email] = [form.getByLabel("Name"), form.getByLabel("Email")];
  await name.fill("Maren Holt");
  await email.fill("maren");
  await form.getByRole("button", { name: "Add client" }).click();
  await expect(email).toBeFocused();
  await expect(name).not.toHaveAttribute("aria-invalid", "true");
  await expect(email).toHaveAccessibleDescription("Enter an address like name@example.com");
  // What the server answers lands in the same place.
  await email.fill("maren@example.com");
  await expect(email).toHaveAccessibleDescription(/Quotes and drawings/);
  await page.keyboard.press("Enter");
  await expect(email).toHaveAccessibleDescription("Maren already has an account. Try signing in.");
  await expect(email).toBeFocused();
});

test("showing a password leaves the caret where it was", async ({ page }) => {
  await open(page, "/components/input");
  const field = demo(page, "Password").getByLabel("Password", { exact: true });
  await expect(field).toHaveAttribute("type", "password");
  await field.evaluate((input: HTMLInputElement) => {
    input.focus();
    input.setSelectionRange(4, 4);
  });
  await demo(page, "Password").getByRole("button").first().click();
  await expect(field).toHaveAttribute("type", "text");
  await expect(field).toBeFocused();
  await page.keyboard.type("-");
  await expect(field).toHaveValue("dove-tail");
});
