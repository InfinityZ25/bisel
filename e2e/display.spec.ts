import { expect, test, type Locator, type Page } from "@playwright/test";

const open = async (page: Page, path: string) => {
  await page.goto(`/bisel${path}/`);
  await page.locator("html[data-ready]").waitFor();
};
const demo = async (page: Page, name: string) => {
  const found = page.locator(`[data-demo="${name}"]`);
  await found.scrollIntoViewIfNeeded();
  return found;
};
/** Drags from one point to another, and lets go in motion. */
const drag = async (page: Page, from: { x: number; y: number }, to: { x: number; y: number }, steps = 8) => {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps });
};
const boxOf = async (locator: Locator) => (await locator.boundingBox())!;
/** Once it has stopped: it's drawn in the same place for some frames in a row. */
const atRest = (locator: Locator) => locator.evaluate(async (element) => {
  let [last, same] = ["", 0];
  while (same < 6) {
    await new Promise(requestAnimationFrame);
    const { x, y, width, height } = element.getBoundingClientRect();
    const now = [x, y, width, height].map((each) => each.toFixed(1)).join();
    same = now === last ? same + 1 : 0;
    last = now;
  }
});

test("a chart is read with the keys, and a stretch of it by dragging", async ({ page }) => {
  await open(page, "/components/line-chart");
  const chart = await demo(page, "Balance");
  const plot = chart.getByRole("img").first();
  await plot.focus();
  await page.keyboard.press("End");
  const said = chart.locator("figure [role=status]");
  await expect(said).toContainText("$27,258");
  const last = await said.textContent();
  await page.keyboard.press("ArrowLeft");
  await expect(said).not.toHaveText(last!);
  await page.keyboard.press("Shift+ArrowLeft");
  await expect(said).toContainText("%");
  await page.keyboard.press("Escape");
  await expect(said).toBeEmpty();
  // Every value is there for whoever can't see the drawing.
  expect(await chart.getByRole("table").getByRole("row").count()).toBeGreaterThan(20);

  const box = await boxOf(plot);
  await drag(page, { x: box.x + box.width * 0.3, y: box.y + 80 }, { x: box.x + box.width * 0.7, y: box.y + 80 });
  await expect(chart.locator(".bisel-reading")).toContainText("–");
  await expect(chart.locator(".bisel-reading")).toContainText("%");
  await page.mouse.up();
});

test("a meter says what it holds, and draws it whole at any size", async ({ page }) => {
  await open(page, "/components/meter");
  const bar = await demo(page, "Bar");
  const meter = bar.getByRole("meter", { name: "Hours on the oak bookcase" });
  await expect(meter).toHaveAttribute("aria-valuetext", "31 h");
  await bar.getByRole("slider").fill("60");
  await expect(meter).toHaveAttribute("aria-valuetext", "60 h");
  await expect(bar.locator("[data-part]")).toHaveAttribute("data-ink", "bad");
  const ring = await demo(page, "Ring");
  const path = ring.locator(".bisel-meter").nth(1).locator("[data-part]");
  for (const [value, arcs] of [["0", 0], ["1", 6], ["99", 6], ["100", 4]] as const) {
    await ring.getByRole("slider").fill(value);
    await expect.poll(async () => ((await path.getAttribute("d")) ?? "").match(/A/g)?.length ?? 0).toBe(arcs);
  }
});

test("a carousel can be thrown, stops at its ends, and steps with the keys", async ({ page }) => {
  await open(page, "/components/carousel");
  const carousel = await demo(page, "Pictures");
  const scroller = carousel.locator(".bisel-carousel-scroller");
  const dots = carousel.getByRole("slider", { name: "From the workshop" });
  const [back, next] = [carousel.getByRole("button", { name: "Previous" }), carousel.getByRole("button", { name: "Next" })];
  await expect(back).toHaveAttribute("aria-disabled", "true");
  const box = await boxOf(scroller);
  // More than half a picture, so it goes to the next however slowly it was dragged.
  await drag(page, { x: box.x + 400, y: box.y + 100 }, { x: box.x + 160, y: box.y + 100 });
  await page.mouse.up();
  await expect(dots).toHaveAttribute("aria-valuetext", "2 of 6");
  await expect(back).not.toHaveAttribute("aria-disabled", "true");
  // At rest the browser's own snapping has it again, in the same place.
  await expect(scroller).not.toHaveAttribute("data-moving", "");
  const rest = await scroller.evaluate((element) => element.scrollLeft);
  await page.waitForTimeout(200);
  expect(Math.abs((await scroller.evaluate((element) => element.scrollLeft)) - rest)).toBeLessThan(1.5);
  await next.click();
  await next.click();
  await expect(dots).toHaveAttribute("aria-valuetext", "4 of 6");
  await scroller.focus();
  await page.keyboard.press("End");
  await expect(next).toHaveAttribute("aria-disabled", "true");
  expect(await scroller.evaluate((element) => element.scrollWidth - element.clientWidth - element.scrollLeft)).toBeLessThan(1.5);
});

test("the edge between two pictures follows the hand, and is a number in a form", async ({ page }) => {
  await open(page, "/components/compare");
  const compare = (await demo(page, "Oiled")).locator(".bisel-compare");
  const slider = compare.getByRole("slider", { name: "Oak before and after oiling" });
  const box = await boxOf(compare);
  // Taken off its middle, the grip keeps that distance.
  const grip = await boxOf(compare.locator(".bisel-compare-grip"));
  const hold = { x: grip.x + grip.width / 2 + 8, y: grip.y + grip.height / 2 };
  await drag(page, hold, { x: hold.x + 100, y: hold.y + 40 });
  await expect(slider).toHaveValue(String(Math.round(42 + (100 / box.width) * 100)));
  await page.mouse.up();
  await page.mouse.click(box.x + box.width * 0.25, box.y + 30);
  await expect(slider).toHaveValue("25");
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveValue("26");
});

test("the page is held still under a picture, until it's back in its place", async ({ page }) => {
  await open(page, "/components/lightbox");
  const thumbs = await demo(page, "Pictures");
  const view = page.getByRole("dialog", { name: "Photographs of the work" });
  const held = () => page.evaluate(() => getComputedStyle(document.documentElement).overflowY === "hidden");
  expect(await held()).toBe(false);
  for (const time of [1, 2]) {
    await thumbs.getByRole("button", { name: "Lamp and sideboard" }).click();
    await atRest(view.locator('[data-plate="2"]'));
    expect(await held(), `time ${time}`).toBe(true);
    await page.keyboard.press("Escape");
    await expect(view).toBeHidden();
    await expect.poll(held).toBe(false);
  }
});

test("a picture comes closer on a slow double click and on two quick taps, and not on two presses of a button", async ({ page }) => {
  await open(page, "/components/lightbox");
  const thumbs = await demo(page, "Pictures");
  const view = page.getByRole("dialog", { name: "Photographs of the work" });
  await thumbs.getByRole("button", { name: "Lamp and sideboard" }).click();
  await atRest(view.locator('[data-plate="2"]'));
  const box = await boxOf(view);
  const [x, y] = [box.width / 2, box.height / 2];
  // As slow as someone may have set their computer to take.
  const slowly = async () => {
    await page.mouse.click(x, y);
    await page.waitForTimeout(450);
    await page.mouse.click(x, y, { clickCount: 2 });
  };
  await slowly();
  await expect(view).toHaveAttribute("data-zoomed", "true");
  await slowly();
  await expect(view).not.toHaveAttribute("data-zoomed", "true");
  await atRest(view.locator('[data-plate="2"]'));

  await view.locator('[data-plate="2"]').evaluate((plate, [clientX, clientY]) => {
    for (const type of ["pointerdown", "pointerup", "pointerdown", "pointerup"]) plate.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX, clientY }));
  }, [x, y]);
  await expect(view).toHaveAttribute("data-zoomed", "true");
  await page.keyboard.press("Escape");
  await expect(view).toBeHidden();

  await thumbs.getByRole("button", { name: "Lamp and sideboard" }).click();
  await atRest(view.locator('[data-plate="2"]'));
  await view.getByRole("button", { name: "Next" }).dblclick();
  await expect(view.getByRole("status")).toContainText("5 of 7");
  await expect(view).not.toHaveAttribute("data-zoomed", "true");
});

test("a double click brings a picture closer, and another takes it back, before it has stopped sliding", async ({ page }) => {
  await open(page, "/components/lightbox");
  const thumbs = await demo(page, "Pictures");
  const view = page.getByRole("dialog", { name: "Photographs of the work" });
  await thumbs.getByRole("button", { name: "Lamp and sideboard" }).click();
  await atRest(view.locator('[data-plate="2"]'));
  const box = await boxOf(view);
  const zoomed: (string | null)[] = [];
  const next = await boxOf(view.getByRole("button", { name: "Next" }));
  await page.mouse.click(next.x + next.width / 2, next.y + next.height / 2);
  // Under the pointer already, and still on its way.
  await page.waitForFunction(([x, y]) => document.elementFromPoint(x, y)?.closest('[data-plate="3"]'), [box.width / 2, box.height / 2]);
  for (let time = 0; time < 2; time++) {
    await page.mouse.dblclick(box.width / 2, box.height / 2);
    // React has it by the next frame.
    zoomed.push(await view.evaluate((dialog) => new Promise<string | null>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(dialog.getAttribute("data-zoomed")))))));
  }
  expect(zoomed).toEqual(["true", null]);
  await expect(view.getByRole("status")).toHaveText("Window seat. 4 of 7");
});

test("a picture opens from its thumbnail, turns to the next, and goes back when it's thrown", async ({ page }) => {
  await open(page, "/components/lightbox");
  const thumbs = await demo(page, "Pictures");
  const view = page.getByRole("dialog", { name: "Photographs of the work" });
  const lamp = thumbs.getByRole("button", { name: "Lamp and sideboard" });
  await lamp.click();
  await expect(view).toBeVisible();
  await expect(lamp).toHaveAttribute("data-away", "");
  const plate = view.locator('[data-plate="2"]');
  // As wide as the window, less a scrollbar where they take up room.
  const [thumb, size] = [await boxOf(lamp), await boxOf(view)];
  await expect.poll(async () => { const box = await boxOf(plate); return Math.abs(box.x + box.width / 2 - size.width / 2) < 1 && box.width > thumb.width * 3; }).toBe(true);
  await view.getByRole("button", { name: "Next" }).click();
  await expect(view.getByRole("status")).toHaveText("Window seat. 4 of 7");
  await expect(lamp).not.toHaveAttribute("data-away", "");
  await expect.poll(async () => { const box = await boxOf(view.locator('[data-plate="3"]')); return Math.abs(box.x + box.width / 2 - size.width / 2) < 1; }).toBe(true);

  const middle = { x: size.width / 2, y: size.height / 2 };
  await page.mouse.dblclick(middle.x, middle.y);
  await expect(view).toHaveAttribute("data-zoomed", "true");
  await page.mouse.dblclick(middle.x, middle.y);
  await expect(view).not.toHaveAttribute("data-zoomed", "true");
  await atRest(view.locator('[data-plate="3"]'));

  await drag(page, middle, { x: middle.x + 20, y: middle.y + 260 });
  await page.mouse.up();
  await expect(view).toBeHidden();
  await expect(thumbs.getByRole("button", { name: "Window seat" })).toBeFocused();
});

test("with the keys a picture is there at once, and so is its thumbnail", async ({ page }) => {
  await open(page, "/components/lightbox");
  const thumbs = await demo(page, "Pictures");
  const view = page.getByRole("dialog", { name: "Photographs of the work" });
  await thumbs.getByRole("button", { name: "Dining table" }).focus();
  await page.keyboard.press("Enter");
  await expect(view).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("End");
  await expect(view.getByRole("status")).toHaveText("The bench. 7 of 7");
  await expect(view.getByRole("button", { name: "Next" })).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Escape");
  await expect(view).toBeHidden();
  await expect(thumbs.getByRole("button", { name: "The bench" })).toBeFocused();
});
