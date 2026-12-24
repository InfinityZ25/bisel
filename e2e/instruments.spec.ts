import { expect, test, type Locator, type Page } from "@playwright/test";

const open = async (page: Page, slug: string) => {
  await page.goto(`/bisel/components/${slug}/`);
  await page.locator("html[data-ready]").waitFor();
};
const demo = (page: Page, name: string) => page.locator(`[data-demo="${name}"]`);
/** Where something is once it's in view, with its middle. */
const place = async (it: Locator) => {
  await it.scrollIntoViewIfNeeded();
  const box = (await it.boundingBox())!;
  return { ...box, cx: box.x + box.width / 2, cy: box.y + box.height / 2 };
};

test("a knob follows a hand that goes up, and one that goes round", async ({ page }) => {
  await open(page, "dial");
  const knob = demo(page, "Basic").locator(".bisel-dial");
  const value = async () => Number(await knob.getByRole("slider").inputValue());
  const { cx, cy } = await place(knob);
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx, cy - 40, { steps: 6 });
  await page.mouse.up();
  expect(await value()).toBe(84);
  // From the top, a quarter of the way round it.
  await page.getByRole("button", { name: "50", exact: true }).click();
  await expect.poll(() => knob.evaluate((element) => parseFloat(element.style.getPropertyValue("--turn")))).toBe(0);
  await page.mouse.move(cx, cy - 36);
  await page.mouse.down();
  for (let turn = 0; turn <= 90; turn += 6) await page.mouse.move(cx + 36 * Math.sin((turn * Math.PI) / 180), cy - 36 * Math.cos((turn * Math.PI) / 180));
  await page.mouse.up();
  expect(Math.abs((await value()) - 50 - 100 / 3)).toBeLessThan(4);
  // Back to where it began, on as slow a double click as someone may have set their computer to take.
  await page.mouse.click(cx, cy);
  await page.waitForTimeout(450);
  await page.mouse.click(cx, cy, { clickCount: 2 });
  await expect.poll(value).toBe(64);
  await page.keyboard.press("ArrowUp");
  expect(await value()).toBe(65);
});

test("a stepper runs while it's held, stops at its end and is typed in", async ({ page }) => {
  await open(page, "stepper");
  const stepper = demo(page, "Basic").locator(".bisel-stepper");
  const figure = stepper.getByRole("spinbutton");
  const more = await place(stepper.getByRole("button", { name: "Increase" }));
  await page.mouse.move(more.cx, more.cy);
  await page.mouse.down();
  await expect(figure).toHaveAttribute("aria-valuenow", "7");
  await expect(figure).toHaveAttribute("aria-valuenow", "12");
  await page.mouse.up();
  await expect(stepper.getByRole("button", { name: "Increase" })).toHaveAttribute("aria-disabled", "true");
  const middle = await place(stepper.locator(".bisel-stepper-figure"));
  await page.mouse.click(middle.cx, middle.cy);
  await expect(figure).toBeFocused();
  await page.keyboard.type("40");
  await page.keyboard.press("Enter");
  await expect(figure).toHaveAttribute("aria-valuenow", "12");
  await page.keyboard.press("ArrowDown");
  await expect(figure).toHaveAttribute("aria-valuenow", "11");
  await expect(demo(page, "Units").locator('input[type="hidden"][name="board"]')).toHaveValue("2.5");
});

test("a wrong code empties itself, and a pasted one fills every box", async ({ page }) => {
  await open(page, "pin-input");
  const code = demo(page, "Basic").getByRole("textbox");
  await place(code);
  await code.focus();
  await page.keyboard.type("12x3456");
  await expect(demo(page, "Basic").getByRole("alert")).toBeVisible();
  await expect(code).toHaveValue("");
  await code.evaluate((element) => {
    const data = new DataTransfer();
    data.setData("text", " 246 810 ");
    // Firefox makes one with nothing on it, whatever it's given.
    element.dispatchEvent(Object.defineProperty(new ClipboardEvent("paste", { bubbles: true, cancelable: true }), "clipboardData", { value: data }));
  });
  await expect(code).toHaveValue("246810");
  await expect(demo(page, "Basic").locator('[data-state="right"]')).toBeVisible();
});

test("a colour is dragged to, or typed another way", async ({ page }) => {
  // Narrow, where the thumbs were once left standing at the width they'd been measured with.
  await page.setViewportSize({ width: 700, height: 900 });
  await open(page, "color-picker");
  const picker = demo(page, "Basic").locator(".bisel-color");
  const hue = picker.getByRole("slider", { name: "Hue" });
  const rail = await place(picker.locator(".bisel-color-rail"));
  const thumb = (await picker.locator(".bisel-slider-thumb").boundingBox())!;
  expect(Math.abs((thumb.x - rail.x) / (rail.width - thumb.width) - Number(await hue.inputValue()) / 360)).toBeLessThan(0.02);
  const code = picker.getByRole("textbox");
  const area = await place(picker.locator(".bisel-color-area"));
  await page.mouse.move(area.cx, area.cy);
  await page.mouse.down();
  await page.mouse.move(area.x - 40, area.y - 40, { steps: 5 });
  await page.mouse.up();
  await expect(code).toHaveValue("#ffffff");
  await code.fill("rgb(200 30 30)");
  await code.press("Enter");
  await expect(code).toHaveValue("#c81e1e");
  await code.fill("nonsense");
  await code.press("Enter");
  await expect(code).toHaveValue("#c81e1e");
});

test("a wheel stops on a row, wherever it's let go", async ({ page }) => {
  await open(page, "wheel-picker");
  const wheel = demo(page, "List").locator(".bisel-wheel");
  const list = wheel.getByRole("listbox");
  const { cx, cy } = await place(wheel);
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx, cy - 64, { steps: 8 });
  await page.waitForTimeout(150);
  await page.mouse.up();
  await expect(list).toHaveValue("Sycamore");
  const middle = wheel.locator(".bisel-wheel-near span span", { hasText: "Sycamore" });
  await expect.poll(async () => { const row = (await middle.boundingBox())!; return Math.abs(Math.round(row.y + row.height / 2 - cy)); }).toBe(0);
  await page.keyboard.type("be");
  await expect(list).toHaveValue("Beech");
});

test("a rating is pressed, slid and taken back", async ({ page }) => {
  await open(page, "rating");
  const rating = demo(page, "Basic").getByRole("radiogroup");
  const given = rating.locator("input:checked");
  const { x, width, cy } = await place(rating);
  await page.mouse.click(x + width * 0.9, cy);
  await expect(given).toHaveValue("5");
  await page.mouse.move(x + width * 0.9, cy);
  await page.mouse.down();
  await page.mouse.move(x - 30, cy, { steps: 6 });
  await page.mouse.up();
  await expect(given).toHaveCount(0);
  await page.keyboard.press("ArrowRight");
  await expect(given).toHaveValue("1");
  await page.keyboard.press("ArrowRight");
  await expect(given).toHaveValue("2");
});
