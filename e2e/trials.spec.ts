import { expect, test, type Page } from "@playwright/test";

/* What agents who had never seen Bisel ran into while they made something with it. */

const open = async (page: Page, path: string) => {
  await page.goto(`/bisel/components/${path}/`);
  await page.locator("html[data-ready]").waitFor();
};

test("the button that deletes can be read, in light and in dark", async ({ page }) => {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await open(page, "dialog");
    await page.getByRole("button", { name: "Delete…" }).click();
    const button = page.getByRole("button", { name: "Delete it" });
    await expect(button).toBeVisible();
    const { face, words } = await button.evaluate((element) => {
      const { backgroundColor, color } = getComputedStyle(element);
      return { face: backgroundColor, words: color };
    });
    expect(face).not.toBe(words);
    // Red, whichever way the browser writes it down.
    const [red, green] = await page.evaluate((color) => {
      const pen = new OffscreenCanvas(1, 1).getContext("2d")!;
      pen.fillStyle = color;
      pen.fillRect(0, 0, 1, 1);
      return [...pen.getImageData(0, 0, 1, 1).data];
    }, face);
    expect(red - green).toBeGreaterThan(80);
  }
});

test("a double click on what opens a dialog leaves it open", async ({ page }) => {
  await open(page, "dialog");
  await page.getByRole("button", { name: "Delete…" }).dblclick();
  await expect(page.getByRole("button", { name: "Delete it" })).toBeVisible();
  await page.waitForTimeout(400);
  await expect(page.getByRole("button", { name: "Delete it" })).toBeVisible();
});

test("on a phone a table is sorted from a line over its rows", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "table");
  const sort = page.getByRole("combobox", { name: "Sort" }).first();
  await sort.scrollIntoViewIfNeeded();
  const table = page.locator(".bisel-table-box", { has: sort });
  const names = () => table.locator("[data-narrow] [data-row]").evaluateAll((rows) => rows.map((row) => (row as HTMLElement).dataset.row));
  const options = await sort.locator("option:not(:disabled)").evaluateAll((all) => all.map((each) => (each as HTMLOptionElement).value));
  await sort.selectOption(options[0]);
  const before = await names();
  await table.getByRole("button", { name: "Reverse the order" }).click();
  // Rows that are the same in this keep the order they had.
  await expect.poll(names).not.toEqual(before);
  expect((await names()).toSorted()).toEqual(before.toSorted());
});

test("a press while the page is turning dark still does what it was meant to", async ({ page, browserName }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await open(page, "button");
  const toggle = page.locator("[data-demo] button[aria-pressed]").first();
  await toggle.scrollIntoViewIfNeeded();
  const before = await toggle.getAttribute("aria-pressed");
  const box = (await toggle.boundingBox())!;
  await page.getByRole("button", { name: /^Appearance/ }).first().click();
  await page.getByRole("menuitemcheckbox", { name: "Dark" }).click();
  // Firefox draws it without the circle until it can.
  const turning = await page.evaluate(() => document.documentElement.hasAttribute("data-bisel-spreading"));
  if (browserName === "chromium") expect(turning).toBe(true);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(toggle).toHaveAttribute("aria-pressed", before === "true" ? "false" : "true");
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "dark");
});

test("what's in a popover comes with its first opening, and what's set there stays", async ({ page }) => {
  await open(page, "popover");
  const field = page.getByRole("switch", { name: "Show delivered" });
  await expect(page.locator(".bisel-switch")).toHaveCount(0);
  const asks = page.getByRole("button", { name: "View" });
  await asks.click();
  await field.click();
  await page.keyboard.press("Escape");
  await expect(field).toBeHidden();
  await asks.click();
  await expect(field).toBeChecked();
});

test("a song is a slider: pressed where you want to be, it's there, and what's behind is lit", async ({ page }) => {
  await open(page, "slider");
  const wave = page.locator('[data-demo="Wave"] .bisel-slider');
  await wave.scrollIntoViewIfNeeded();
  const box = (await wave.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.5, box.y + 8);
  const slider = page.getByRole("slider", { name: "Place in the song" });
  await expect(slider).toHaveValue(/^10[678]$/);
  await expect(slider).toHaveAttribute("aria-valuetext", /^1:4[678] of 3:34$/);
  const thumb = wave.locator(".bisel-slider-thumb");
  await expect(async () => {
    const at = (await thumb.boundingBox())!;
    expect(Math.abs(at.x + at.width / 2 - box.x - box.width / 2)).toBeLessThan(2);
  }).toPass();
  // As far as the thumb, and no further.
  const lit = await wave.locator(".bisel-slider-bars[data-lit]").evaluate((element) => /inset\(\S+ ([\d.]+)px/.exec(getComputedStyle(element).clipPath)?.[1]);
  expect(Math.abs(Number(lit) - box.width / 2)).toBeLessThan(2);
});

test("a toast doesn't stand on the buttons of the sheet it's over", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "dialog");
  await page.getByRole("button", { name: "Rename", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Rename" }).click();
  const toast = page.locator(".bisel-toast", { hasText: "Renamed" });
  await expect(toast).toBeVisible();
  // Another sheet comes up while it's still there: the toast goes over it, and clear of its buttons.
  await page.getByRole("button", { name: "Hand it over…" }).click();
  const next = page.getByRole("button", { name: "Next" });
  await expect(next).toBeVisible();
  await expect(toast).toBeVisible();
  await expect.poll(async () => {
    const [one, other] = [(await toast.boundingBox())!, (await next.boundingBox())!];
    return other.y - one.y - one.height;
  }).toBeGreaterThanOrEqual(0);
  await next.click();
  await expect(page.getByText("Step 2 of 3")).toBeVisible();
});
