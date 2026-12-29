import { expect, test, type Locator, type Page } from "@playwright/test";

/* Choosing one of a few: the segmented control, the toolbar, radios, switches and colours, by hand, by keyboard and in a form. */

const open = async (page: Page, path: string) => {
  await page.goto(`/bisel${path}/`);
  await page.locator("html[data-ready]").waitFor();
};
const demo = (page: Page, name: string) => page.locator(`[data-demo="${name}"]`);

/** How far the selection of a group is from the option that's chosen, at both ends, in whole pixels. */
const off = (group: Locator) =>
  group.evaluate((element) => {
    const [thumb, chosen] = [".bisel-thumb", "[aria-checked=true]"].map((each) => element.querySelector(each)!.getBoundingClientRect());
    return Math.floor(Math.max(Math.abs(thumb.left - chosen.left), Math.abs(thumb.right - chosen.right)));
  });
const middle = async (what: Locator) => {
  const box = (await what.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
/** Takes hold of something by its middle and moves it sideways by so much, without letting go. */
const take = async (page: Page, what: Locator, by: number) => {
  await what.scrollIntoViewIfNeeded();
  const { x, y } = await middle(what);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + by, y, { steps: 8 });
};

test("a selection caught before it has settled goes on to its option", async ({ page }) => {
  await open(page, "/components/segmented");
  const group = demo(page, "Basic").getByRole("radiogroup");
  const [week, month, year] = ["Week", "Month", "Year"].map((name) => group.getByRole("radio", { name }));
  const [left, start, right] = [await middle(week), await middle(month), await middle(year)];
  // Let go short of an option, and pressed again on its way there.
  await take(page, month, (left.x - start.x) * 0.72);
  await page.mouse.up();
  await page.mouse.move(left.x, left.y);
  await page.mouse.down();
  await page.mouse.up();
  await expect(week).toBeChecked();
  await expect.poll(() => off(group)).toBe(0);
  // Another one pressed on the way, and thought better of.
  await take(page, week, (start.x - left.x) * 0.72);
  await page.mouse.up();
  await page.mouse.move(right.x, right.y);
  await page.mouse.down();
  await page.mouse.move(right.x, right.y + 200);
  await page.mouse.up();
  await expect.poll(() => off(group)).toBe(0);
  // Another one chosen on the way.
  await take(page, group.getByRole("radio", { checked: true }), 20);
  await page.mouse.up();
  await year.click();
  await expect(year).toBeChecked();
  await expect.poll(() => off(group)).toBe(0);
});

test("a selection slides to another option, and stays with its own while the room changes", async ({ page }) => {
  await page.setViewportSize({ width: 760, height: 800 });
  await open(page, "/components/segmented");
  const group = demo(page, "Full").getByRole("radiogroup", { name: "Document", exact: true });
  await group.scrollIntoViewIfNeeded();
  await group.locator(".bisel-thumb").evaluate((thumb) => {
    const slides: string[] = [];
    Object.assign(window, { slides });
    thumb.addEventListener("transitionrun", (event) => slides.push((event as TransitionEvent).propertyName));
  });
  const slides = () => page.evaluate(() => (window as unknown as { slides: string[] }).slides.splice(0));
  await group.getByRole("radio", { name: "Invoice" }).click();
  await expect.poll(() => off(group)).toBe(0);
  expect(await slides()).toContain("translate");
  const wide = (await group.boundingBox())!.width;
  await page.waitForTimeout(400);
  await page.setViewportSize({ width: 340, height: 800 });
  await expect.poll(async () => (await group.boundingBox())!.width).toBeLessThan(wide - 20);
  await expect.poll(() => off(group)).toBe(0);
  expect(await slides()).toEqual([]);
});

test("a segmented control is as wide as its options, also in a grid", async ({ page }) => {
  await open(page, "/components/ticker");
  const group = demo(page, "Formats").getByRole("radiogroup");
  const [around, last] = [(await group.boundingBox())!, (await group.getByRole("radio").last().boundingBox())!];
  expect(around.x + around.width - last.x - last.width).toBeLessThan(4);
});

test("with more options than fit it keeps to its room and scrolls", async ({ page }) => {
  await open(page, "/components/segmented");
  const group = demo(page, "Lengths").getByRole("radiogroup");
  const [room, width] = await group.evaluate((root) => [root.parentElement!.clientWidth, root.getBoundingClientRect().width]);
  expect(width).toBeLessThanOrEqual(room);
  const last = group.getByRole("radio").last();
  await expect(last).not.toBeInViewport({ ratio: 1 });
  await group.getByRole("radio").first().focus();
  await page.keyboard.press("End");
  await expect(last).toBeInViewport({ ratio: 1 });
});

test("a tool that turns itself off keeps the focus, and the arrows go on from it", async ({ page }) => {
  await open(page, "/components/toolbar");
  const drawing = demo(page, "Drawing");
  const out = drawing.getByRole("button", { name: "Zoom out" });
  await out.focus();
  for (const scale of [75, 50, 25]) {
    await page.keyboard.press("Enter");
    await expect(drawing.getByText(`${scale} %`)).toBeVisible();
  }
  await expect(out).toBeDisabled();
  await expect(out).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(drawing.getByText("25 %")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(drawing.getByRole("button", { name: "Zoom in" })).toBeFocused();
  // Left behind, it's passed over like any other that's off.
  await page.keyboard.press("ArrowLeft");
  await expect(drawing.getByRole("radio", { name: "Add a board" })).toBeFocused();
});

test("from the keyboard a tool is simply on", async ({ page }) => {
  await open(page, "/components/toolbar");
  const text = demo(page, "Text");
  const italic = text.getByRole("button", { name: "Italic" });
  const moving = (tool: Locator) => tool.locator(".bisel-tool-on").evaluate((fill) => fill.getAnimations().length);
  await text.getByRole("button", { name: "Bold" }).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");
  await expect(italic).toHaveAttribute("aria-pressed", "true");
  expect(await moving(italic)).toBe(0);
});

test("a button turned off by being held keeps the focus", async ({ page }) => {
  await open(page, "/components/hold-button");
  const burn = demo(page, "InPlace").getByRole("button").last();
  await burn.focus();
  await page.keyboard.down("Enter");
  await expect(burn).toHaveText(/Burnt/);
  await page.keyboard.up("Enter");
  await expect(burn).toHaveText(/Hold to burn them/);
  await expect(burn).toBeDisabled();
  await expect(burn).toBeFocused();
});

test("a switch goes all the way at any size of text, by itself and by hand", async ({ page }) => {
  await open(page, "/components/switch");
  await page.evaluate(() => document.documentElement.style.setProperty("font-size", "32px"));
  const photos = demo(page, "Settings").getByRole("switch", { name: "Photos for the client" });
  /** The room left at each end of the track. */
  const room = () =>
    photos.evaluate((track: HTMLElement) => {
      const thumb = getComputedStyle(track, "::before");
      const start = parseFloat(thumb.left) + (parseFloat(thumb.translate) || 0);
      return [start, track.offsetWidth - start - parseFloat(thumb.width)].map(Math.round);
    });
  await expect.poll(async () => (await room())[1]).toBe(2);
  await photos.scrollIntoViewIfNeeded();
  const box = (await photos.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height / 2);
  await page.mouse.down();
  // Half-way across, and the thumb is with the hand.
  await page.mouse.move(box.x + box.width * 0.7 - (box.width - box.height) / 2, box.y + box.height / 2, { steps: 6 });
  await expect.poll(() => photos.evaluate((track) => Math.round(Number(getComputedStyle(track).getPropertyValue("--bisel-at")) * 10))).toBeGreaterThan(3);
  await page.mouse.move(box.x - box.width, box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(photos).not.toBeChecked();
  await expect.poll(async () => (await room())[0]).toBe(2);
});

test("a button with only an icon takes the shape of the others", async ({ page }) => {
  await open(page, "/components/event-calendar");
  await page.evaluate(() => document.documentElement.style.setProperty("--bisel-radius-control", "10px"));
  const calendar = page.locator("[data-demo]").first();
  for (const name of ["Today", "Previous month", "Next month"]) await expect(calendar.getByRole("button", { name }).first()).toHaveCSS("border-top-left-radius", "10px");
});

const everything = async (page: Page) => {
  await open(page, "/components/form");
  const form = page.getByRole("form", { name: "Every control" });
  await form.scrollIntoViewIfNeeded();
  const sent = async () => {
    await form.getByRole("button", { name: "Send", exact: true }).click();
    const list = page.locator('dl[aria-label="What was sent"]');
    await expect(list.locator("dt").first()).toBeVisible();
    return list.evaluate((element) => [...element.children].map((row) => [...row.children].map((cell) => cell.textContent).join("=")));
  };
  return { form, sent };
};

test("a field's label leads to what's in it, whether that has an id of its own or not", async ({ page }) => {
  const { form } = await everything(page);
  for (const [label, id] of [["Title", /^job-title$/], ["Price", /^_/]] as const) {
    const field = form.getByRole("textbox", { name: label, exact: true });
    await expect(field).toHaveAttribute("id", id);
    await form.getByText(label, { exact: true }).click();
    await expect(field).toBeFocused();
  }
});

test("each choice sends one value under its field's name, and goes back when the form is reset", async ({ page }) => {
  const { form, sent } = await everything(page);
  const mine = (all: string[]) => all.filter((each) => /^(colour|kind|delivery|updates|assembly|_)/.test(each));
  const first = ["colour=#c98a3d", "kind=new", "delivery=van", "updates=on"];
  expect(mine(await sent())).toEqual(first);

  const kind = form.getByRole("radiogroup", { name: "Kind" });
  await kind.getByRole("radio", { name: "Repair" }).click();
  await form.getByRole("radio", { name: "Collected" }).check();
  await form.getByRole("switch", { name: "Send photos as it goes" }).click();
  await form.getByRole("checkbox", { name: "Assemble it on site" }).check();
  // The field's label leads to the code of the colour.
  await form.getByText("Colour", { exact: true }).click();
  const code = form.getByRole("textbox", { name: "Colour" });
  await expect(code).toBeFocused();
  await code.fill("#1f6fa3");
  await code.press("Tab");
  await expect.poll(async () => mine(await sent())).toEqual(["colour=#1f6fa3", "kind=repair", "delivery=pickup", "assembly=on"]);

  await form.getByRole("button", { name: "Reset" }).click();
  await expect(kind.getByRole("radio", { name: "New" })).toBeChecked();
  await expect(form.getByRole("radio", { name: "Our van" })).toBeChecked();
  await expect(code).toHaveValue("#c98a3d");
  await expect.poll(() => off(kind)).toBe(0);
  await expect.poll(async () => mine(await sent())).toEqual(first);
});

test("a fieldset that's off stops the hand as well as the keyboard", async ({ page }) => {
  const { form } = await everything(page);
  await form.getByRole("button", { name: "Switch the fields off" }).click();
  await expect(form.getByRole("button", { name: "Switch the fields on" })).toBeVisible();
  const code = form.getByRole("textbox", { name: "Colour" });
  await expect(code).toBeDisabled();
  const updates = form.getByRole("switch", { name: "Send photos as it goes" });
  for (const [what, by] of [[form.locator(".bisel-color-area"), -60], [updates, -40], [form.getByRole("radio", { name: "New" }), 60]] as const) {
    await take(page, what, by);
    // Nothing is in a hand.
    await expect(page.locator("html")).not.toHaveAttribute("data-bisel-holding");
    await page.mouse.up();
  }
  await expect(code).toHaveValue("#c98a3d");
  await expect(updates).toBeChecked();
  await expect(form.getByRole("radio", { name: "New" })).toBeChecked();
  // What's written beside a control goes quiet with it.
  await expect(form.getByText("Send photos as it goes")).toHaveCSS("opacity", "1");
  expect(await form.getByText("Send photos as it goes").evaluate((words) => getComputedStyle(words.parentElement!).opacity)).toBe("0.6");
});
