import { expect, test, type Page } from "@playwright/test";

const open = async (page: Page, path: string) => {
  await page.goto(`/bisel${path}/`);
  await page.locator("html[data-ready]").waitFor();
};
const demo = (page: Page, name: string) => page.locator(`[data-demo="${name}"]`);

test("a row taken by its handle lands where it's let go, and Escape puts it back", async ({ page }) => {
  await open(page, "/components/sortable-list");
  const list = demo(page, "Jobs");
  await list.evaluate((element) => element.scrollIntoView({ block: "center" }));
  const names = list.locator("[data-item] p:first-child .truncate");
  await expect(names.first()).toHaveText("Oak bookcase");
  const from = (await list.getByRole("button", { name: /Oak bookcase/ }).boundingBox())!;
  const third = (await list.locator("[data-item]").nth(2).boundingBox())!;
  const drag = async () => {
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(from.x + 20, third.y + third.height / 2 + 12, { steps: 12 });
  };
  await drag();
  await expect(page.locator(".bisel-sortable-ghost")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(page.locator(".bisel-sortable-ghost")).toHaveCount(0);
  await expect(names.first()).toHaveText("Oak bookcase");
  await drag();
  // Still for a moment, so it isn't thrown.
  await page.waitForTimeout(150);
  await page.mouse.up();
  await expect(names).toHaveText(["Walnut writing desk", "Alder dining table", "Oak bookcase", "Window seat", "Ash bench"]);
});

test("the keyboard puts a list in order and keeps the focus", async ({ page }) => {
  await open(page, "/components/sortable-list");
  const list = demo(page, "Jobs");
  const names = list.locator("[data-item] p:first-child .truncate");
  const handle = list.getByRole("button", { name: /Oak bookcase/ });
  await handle.focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Space");
  await expect(names).toHaveText(["Walnut writing desk", "Alder dining table", "Oak bookcase", "Window seat", "Ash bench"]);
  await expect(handle).toBeFocused();
});

test("a long slide does the first thing behind a row, and a short one leaves it open", async ({ page }) => {
  await open(page, "/components/swipe-row");
  const list = demo(page, "Inbox");
  await list.evaluate((element) => element.scrollIntoView({ block: "center" }));
  const rows = list.getByRole("listitem");
  await expect(rows).toHaveCount(4);
  const slide = async (index: number, by: number) => {
    const box = (await rows.nth(index).boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.6 + by, box.y + box.height / 2, { steps: 14 });
    await page.waitForTimeout(150);
    await page.mouse.up();
  };
  await slide(1, -110);
  await expect(rows.nth(1).getByRole("button", { name: "Delete" })).toBeVisible();
  // One open at a time.
  await slide(2, -110);
  await expect(rows.nth(1).getByRole("button", { name: "Delete" })).toBeHidden();
  await slide(0, -330);
  await expect(rows).toHaveCount(3);
  await expect(list.getByText("Pilar Soto")).toHaveCount(0);
});

test("rows are chosen by the run, and what to do with them rises and goes", async ({ page }) => {
  await open(page, "/components/action-bar");
  const list = demo(page, "Selected");
  await list.evaluate((element) => element.scrollIntoView({ block: "center" }));
  const boxes = list.locator("[data-wide] tbody input[type=checkbox]");
  await boxes.nth(1).click();
  await boxes.nth(3).click({ modifiers: ["Shift"] });
  await expect(boxes.nth(2)).toBeChecked();
  const bar = list.getByRole("group", { name: "3 selected" });
  await expect(bar).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(list.locator("tbody input:checked")).toHaveCount(0);
  await expect(bar.getByRole("button", { name: "Archive" })).toBeHidden();
  await boxes.nth(0).click();
  await boxes.nth(1).click();
  await list.getByRole("button", { name: "Archive" }).click();
  await expect(list.locator("[data-wide] tbody tr")).toHaveCount(4);
});

test("a table sorts and says which way", async ({ page }) => {
  await open(page, "/components/table");
  const table = demo(page, "Records").locator("[data-wide]");
  const first = table.locator("tbody tr").first();
  await expect(first).toContainText("Oak bookcase");
  await table.getByRole("button", { name: "Sort by Piece" }).click();
  await expect(first).toContainText("Alder dining table");
  await expect(table.getByRole("columnheader", { name: /Piece/ })).toHaveAttribute("aria-sort", "ascending");
  await table.getByRole("button", { name: "Sort by Piece" }).click();
  await expect(first).toContainText("Walnut writing desk");
});

test("tags are picked, made and taken back from the keyboard", async ({ page }) => {
  await open(page, "/components/tag-picker");
  const field = demo(page, "Picker").getByRole("combobox");
  const chosen = demo(page, "Picker").getByRole("button", { name: /^Remove/ });
  await field.click();
  await page.keyboard.type("out");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Glue");
  await page.keyboard.press("Enter");
  await expect(chosen).toHaveCount(4);
  await expect(demo(page, "Picker").getByRole("button", { name: "Remove Glue" })).toBeVisible();
  await page.keyboard.press("Backspace");
  await expect(chosen).toHaveCount(3);
  await demo(page, "Picker").getByRole("button", { name: "Remove Kitchen" }).click();
  await expect(chosen).toHaveCount(2);
  await expect(field).toBeFocused();
});

test("files go up, turn into ticks and can be taken away", async ({ page }) => {
  await open(page, "/components/file-upload");
  const area = demo(page, "Sending");
  await area.locator("input[type=file]").setInputFiles([{ name: "Oak counter.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(2000) }, { name: "Grain.png", mimeType: "image/png", buffer: Buffer.alloc(4000) }]);
  await expect(area.getByRole("progressbar")).toHaveCount(2);
  await expect(area.getByRole("img", { name: "Done" })).toHaveCount(2, { timeout: 10_000 });
  await area.getByRole("button", { name: "Remove Oak counter.pdf" }).click();
  await area.getByRole("button", { name: "Remove Grain.png" }).click();
  await expect(area.getByRole("listitem")).toHaveCount(0);
  expect(await area.locator("input[type=file]").evaluate((input: HTMLInputElement) => input.files!.length)).toBe(0);
});
