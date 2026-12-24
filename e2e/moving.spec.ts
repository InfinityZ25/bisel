import { expect, test, type Locator, type Page } from "@playwright/test";

/*
 * Things that are moved by hand or change place: caught half-way, pressed in
 * the middle of something, on a window that has changed size, in a narrow one.
 * What has to happen on a given frame is done from inside the page, so it holds
 * on a slow machine too, by a pointer of its own that the real one can't disturb.
 */
const open = async (page: Page, path: string) => {
  await page.goto(`/bisel${path}/`);
  await page.locator("html[data-ready]").waitFor();
};
const demo = async (page: Page, name: string) => {
  const found = page.locator(`[data-demo="${name}"]`);
  await found.evaluate((element) => element.scrollIntoView({ block: "center" }));
  return found;
};
const boxOf = async (locator: Locator) => (await locator.boundingBox())!;
const card = (board: Locator, name: string) => board.locator("[data-card]", { hasText: name });
const column = (board: Locator, id: string) => board.locator(`[data-column="${id}"]`);
/** Two frames: whatever watches sizes has heard of the new one. */
const twoFrames = (page: Page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

/** Takes a card by its text and holds it over a column, still. */
const carry = async (page: Page, board: Locator, name: string, to: string, down = 200) => {
  const from = await boxOf(card(board, name));
  const there = await boxOf(column(board, to));
  await page.mouse.move(from.x + 40, from.y + 12);
  await page.mouse.down();
  await page.mouse.move(there.x + 80, there.y + down, { steps: 8 });
};

test("a card on its way down stays in sight when another is pressed", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "/components/board");
  const board = await demo(page, "Jobs");
  await carry(page, board, "Window seat", "shop", 420);
  const seen = board.evaluate(async (element) => {
    const frame = () => new Promise(requestAnimationFrame);
    const ghosts = () => element.querySelectorAll(".bisel-card-ghost");
    while (!element.querySelector(".bisel-card-ghost[data-landing]")) await frame();
    const other = [...element.querySelectorAll<HTMLElement>("[data-card]")].find((each) => each.textContent?.includes("Alder"))!;
    const press = { bubbles: true, button: 0, pointerId: 5, pointerType: "mouse", isPrimary: true, clientX: 10, clientY: 10 };
    other.dispatchEvent(new PointerEvent("pointerdown", press));
    other.dispatchEvent(new PointerEvent("pointerup", press));
    const after = ghosts().length;
    // From here to the end there's always one of the two: the copy, or the card.
    let gaps = 0;
    while (ghosts().length) {
      await frame();
      const faint = [...element.querySelectorAll("[data-card]")].some((each) => Number(getComputedStyle(each).opacity) < 0.9);
      if (faint && !ghosts().length) gaps += 1;
    }
    return { after, gaps };
  });
  await page.mouse.up();
  expect(await seen).toEqual({ after: 1, gaps: 0 });
  await expect(column(board, "shop").getByText("Window seat")).toBeVisible();
});

test("a card is caught on its way down and taken somewhere else", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "/components/board");
  const board = await demo(page, "Jobs");
  await carry(page, board, "Window seat", "shop", 420);
  const caught = board.evaluate(async (element) => {
    while (!element.querySelector(".bisel-card-ghost[data-landing]")) await new Promise(requestAnimationFrame);
    const ghost = element.querySelector<HTMLElement>(".bisel-card-ghost")!;
    const { x, y } = ghost.getBoundingClientRect();
    const send = (type: string, clientX: number, clientY: number, target: EventTarget = document) => target.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 5, pointerType: "mouse", isPrimary: true, clientX, clientY }));
    send("pointerdown", x + 20, y + 20, ghost);
    const quoted = element.querySelector('[data-column="quoted"]')!.getBoundingClientRect();
    send("pointermove", quoted.x + 60, quoted.y + 200);
    for (let frame = 0; frame < 40; frame += 1) await new Promise(requestAnimationFrame);
    const now = ghost.getBoundingClientRect();
    const off = Math.hypot(now.x + 20 - quoted.x - 60, now.y + 20 - quoted.y - 200);
    send("pointerup", quoted.x + 60, quoted.y + 200);
    return off;
  });
  await page.mouse.up();
  // In the hand again, at the distance it was caught at.
  expect(await caught).toBeLessThan(6);
  await expect(column(board, "quoted").getByText("Window seat")).toBeVisible();
  await expect(board.locator(".bisel-card-ghost")).toHaveCount(0);
  await expect(board.locator("[data-dragging], [data-flying]")).toHaveCount(0);
});

test("one card after another, without waiting for the first to land", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "/components/board");
  const board = await demo(page, "Jobs");
  // Each is taken from wherever it has got to: the others are still closing up.
  await board.evaluate(async (element) => {
    const frame = () => new Promise(requestAnimationFrame);
    for (const name of ["Window seat", "Twelve school stools", "Oak bookcase"]) {
      const card = [...element.querySelectorAll<HTMLElement>("[data-card]")].find((each) => each.textContent?.includes(name))!;
      const send = (type: string, clientX: number, clientY: number, target: EventTarget = document) => target.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 5, pointerType: "mouse", isPrimary: true, clientX, clientY }));
      const { x, y } = card.getBoundingClientRect();
      const quoted = element.querySelector('[data-column="quoted"]')!.getBoundingClientRect();
      send("pointerdown", x + 40, y + 12, card);
      for (let step = 1; step <= 8; step += 1) {
        send("pointermove", x + 40 + ((quoted.x + 40 - x) * step) / 8, y + 12 + ((quoted.y + 288 - y) * step) / 8);
        await frame();
      }
      send("pointerup", quoted.x + 80, quoted.y + 300);
      await frame();
    }
  });
  await expect(column(board, "quoted").locator("[data-card]")).toHaveCount(4);
  await expect(board.locator(".bisel-card-ghost")).toHaveCount(0);
  await expect(board.locator("[data-dragging], [data-flying]")).toHaveCount(0);
});

test("another pointer doesn't take a card out of the hand, and Escape doesn't open it", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "/components/board");
  const board = await demo(page, "Jobs");
  const from = await boxOf(card(board, "Window seat"));
  await page.mouse.move(from.x + 40, from.y + 12);
  await page.mouse.down();
  await page.mouse.move(from.x + 60, from.y + 32, { steps: 4 });
  const ghost = board.locator(".bisel-card-ghost");
  await expect.poll(async () => Math.round((await boxOf(ghost)).x - from.x)).toBeGreaterThan(15);
  await page.evaluate(() => {
    for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel"]) document.body.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 77, pointerType: "touch", clientX: 900, clientY: 700 }));
  });
  await twoFrames(page);
  expect((await boxOf(ghost)).x - from.x).toBeLessThan(40);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(ghost).toHaveCount(0);
  // Opened, this card says its number in a toast.
  const opened = page.getByText("Noémie Laurent · JOB-0145", { exact: true });
  await expect(opened).toHaveCount(0);
  await page.mouse.click(from.x + 40, from.y + 12);
  await expect(opened).toBeVisible();
});

test("a card moved up or down with the keys says where it is", async ({ page }) => {
  await open(page, "/components/board");
  const board = await demo(page, "Ordered");
  const actions = card(board, "Window seat").getByRole("button", { name: "Actions: Window seat" });
  await actions.focus();
  await page.keyboard.press("Alt+ArrowDown");
  await expect(column(board, "enquiry").locator("h4")).toHaveText(["Twelve school stools", "Window seat"]);
  await expect(board.getByRole("status")).toHaveText("Place 2 of 2");
  await expect(actions).toBeFocused();
});

test("on a phone a board's column has all its edges, and its buttons keep the focus at the end", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, "/components/board");
  const board = await demo(page, "Jobs");
  const room = await boxOf(board.locator(".bisel-board"));
  const first = await boxOf(column(board, "enquiry"));
  // The last 24 pixels fade out, to say there's more that way.
  expect(first.x + first.width).toBeLessThanOrEqual(room.x + room.width - 24);
  expect((await boxOf(column(board, "quoted"))).x).toBeLessThan(room.x + room.width);
  const next = board.getByRole("button", { name: "Next column" });
  await next.focus();
  await expect(async () => {
    await page.keyboard.press("Enter");
    await expect(next).toHaveAttribute("aria-disabled", "true", { timeout: 200 });
  }).toPass();
  await expect(next).toBeFocused();
});

test("after the window changes, what hasn't moved stays where it is", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await open(page, "/components/rearrange");
  const grid = await demo(page, "Basic");
  await page.setViewportSize({ width: 520, height: 860 });
  await twoFrames(page);
  await page.mouse.move(5, 5);
  const moving = await grid.evaluate(async (element) => {
    const before = new Set(element.querySelectorAll("li"));
    [...element.querySelectorAll("button")].find((each) => each.textContent?.includes("Add one"))!.click();
    while (element.querySelectorAll("li").length === before.size) await new Promise(requestAnimationFrame);
    const order = [...element.querySelectorAll("li")];
    const come = order.findIndex((each) => !before.has(each));
    return order.slice(0, come).filter((each) => getComputedStyle(each).translate !== "none").length;
  });
  expect(moving).toBe(0);
});

test("a pane pressed while it shuts goes on shutting", async ({ page }) => {
  await open(page, "/components/splitter");
  const list = await demo(page, "List");
  const handle = list.getByRole("separator");
  const at = await boxOf(handle);
  const edge = (await boxOf(list.locator(".bisel-splitter"))).x;
  await page.mouse.move(at.x, at.y + 40);
  await page.mouse.down();
  await page.mouse.move(edge + 80, at.y + 40, { steps: 4 });
  const pressed = list.evaluate(async (element) => {
    const pane = element.querySelector<HTMLElement>("[data-pane]")!;
    const bar = element.querySelector<HTMLElement>("[data-handle]")!;
    while (pane.offsetWidth > 70 || bar.hasAttribute("data-held")) await new Promise(requestAnimationFrame);
    const width = pane.offsetWidth;
    const press = { bubbles: true, button: 0, pointerId: 5, pointerType: "mouse", isPrimary: true, clientX: bar.getBoundingClientRect().x, clientY: 0 };
    bar.dispatchEvent(new PointerEvent("pointerdown", press));
    bar.dispatchEvent(new PointerEvent("pointerup", press));
    return width;
  });
  await page.mouse.move(edge + 10, at.y + 40);
  await page.mouse.up();
  await pressed;
  await expect.poll(() => list.locator("[data-pane]").first().evaluate((pane) => (pane as HTMLElement).offsetWidth)).toBe(0);
  await expect(handle).toHaveAttribute("aria-valuenow", "0");
});

test("three panes fit in a phone, each with all of what it holds", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await open(page, "/components/splitter");
  const panes = (await demo(page, "Three")).locator(".bisel-splitter").first().locator("> [data-pane]");
  await expect.poll(() => panes.evaluateAll((all) => all.map((pane) => (pane.firstElementChild as HTMLElement).offsetWidth - (pane as HTMLElement).offsetWidth))).toEqual([0, 0, 0]);
  expect(Math.min(...(await panes.evaluateAll((all) => all.map((pane) => (pane as HTMLElement).offsetWidth))))).toBeGreaterThan(50);
});

test("a carousel caught on its way back from its end doesn't jump", async ({ page }) => {
  await open(page, "/components/carousel");
  const pictures = await demo(page, "Pictures");
  const jump = await pictures.locator(".bisel-carousel-scroller").evaluate(async (scroller) => {
    const frame = () => new Promise(requestAnimationFrame);
    const { x, y } = scroller.getBoundingClientRect();
    const send = (type: string, by: number, target: EventTarget = scroller) => target.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 5, pointerType: "mouse", isPrimary: true, clientX: x + 100 + by, clientY: y + 40 }));
    const drawn = () => parseFloat(getComputedStyle(scroller.firstElementChild!).translate) || 0;
    send("pointerdown", 0);
    for (const by of [40, 120, 220, 300]) {
      send("pointermove", by, window);
      await frame();
    }
    const pulled = drawn();
    send("pointercancel", 300, window);
    while (drawn() > pulled * 0.8) await frame();
    const before = drawn();
    send("pointerdown", 0);
    send("pointermove", 1, window);
    const after = drawn();
    send("pointerup", 1, window);
    return { before, by: Math.abs(after - before) };
  });
  expect(jump.before).toBeGreaterThan(10);
  expect(jump.by).toBeLessThan(2);
});

test("a press the browser takes away leaves the edge between two pictures at its value", async ({ page }) => {
  await open(page, "/components/compare");
  const compare = (await demo(page, "Oiled")).locator(".bisel-compare");
  await compare.evaluate((element) => {
    const { x, y, width } = element.getBoundingClientRect();
    for (const type of ["pointerdown", "pointercancel"]) element.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 5, pointerType: "mouse", isPrimary: true, clientX: x + width * 0.8, clientY: y + 20 }));
  });
  await expect(compare.getByRole("slider")).toHaveValue("80");
  await expect.poll(() => compare.evaluate((element) => Math.round(parseFloat((element as HTMLElement).style.getPropertyValue("--at"))))).toBe(80);
});

test("a figure is never squeezed, however narrow the screen", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, "/components/ticker");
  const figures = (await demo(page, "Formats")).locator(".bisel-ticker");
  const widths = () => figures.evaluateAll((all) => all.map((figure) => Math.round(figure.getBoundingClientRect().width * 10) / 10));
  const roomy = await widths();
  await page.setViewportSize({ width: 320, height: 800 });
  await twoFrames(page);
  expect(await widths()).toEqual(roomy);
});

test("in a narrow table a row starts where the table's title does", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, "/components/table");
  const jobs = await demo(page, "Records");
  const title = await boxOf(jobs.getByRole("heading", { name: "Jobs" }));
  const row = await boxOf(jobs.locator("[data-narrow] [data-row-open]").first());
  expect(Math.abs(row.x - title.x)).toBeLessThan(1);
});

test("the last page doesn't drop the focus, and rows chosen with the keys join at once", async ({ page }) => {
  await open(page, "/components/table");
  const pages = await demo(page, "Pages");
  const next = pages.getByRole("button", { name: "Next page" });
  await next.focus();
  for (let press = 0; press < 12; press += 1) await page.keyboard.press("Enter");
  await expect(pages.locator("[aria-current=page]")).toHaveAccessibleName("Page 12 of 12");
  await expect(next).toBeFocused();
  await expect(next).toHaveAttribute("aria-disabled", "true");
  const table = await demo(page, "Selection");
  await table.locator("[data-wide] tbody").getByRole("checkbox").first().focus();
  await page.keyboard.press("Space");
  expect(await page.evaluate(() => document.getAnimations().filter((each) => ((each.effect as KeyframeEffect).target as Element | null)?.matches(".bisel-row-face")).length)).toBe(0);
  await expect(table.locator("[data-wide] tbody tr").first()).toHaveAttribute("data-run", "first");
});

test("a finger scrolls the page over a board, and one that rests on a card takes it", async ({ browser, browserName }) => {
  test.skip(browserName !== "chromium", "Only Chromium can be told where the fingers are.");
  const context = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await open(page, "/components/board");
  const board = await demo(page, "Jobs");
  const fingers = await context.newCDPSession(page);
  const finger = (type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) => fingers.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }] });
  const from = await boxOf(card(board, "Window seat"));
  const [x, y] = [from.x + 130, from.y + 40];
  const before = await page.evaluate(() => scrollY);
  await finger("touchStart", x, y);
  for (const by of [15, 30, 45, 60, 75]) await finger("touchMove", x, y - by);
  await finger("touchEnd");
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before + 30);
  await demo(page, "Jobs");
  let still = -1;
  await expect.poll(async () => still === (still = (await boxOf(card(board, "Window seat"))).y)).toBe(true);
  const y2 = still + 40;

  const ghost = board.locator(".bisel-card-ghost");
  await finger("touchStart", x, y2);
  await expect(ghost).toHaveCount(1);
  const edge = (await boxOf(board.locator(".bisel-board"))).x + (await boxOf(board.locator(".bisel-board"))).width - 10;
  await finger("touchMove", x + 40, y2 + 10);
  await finger("touchMove", edge, y2 + 20);
  await expect(async () => expect((await boxOf(column(board, "quoted"))).x).toBeLessThan(120)).toPass();
  await finger("touchMove", 200, y2 + 20);
  await expect(board.locator("[data-over]")).toHaveCount(1);
  const over = await board.locator("[data-over]").getAttribute("data-column");
  await finger("touchEnd");
  await expect(ghost).toHaveCount(0);
  await expect(column(board, over!).getByText("Window seat")).toBeVisible();
  // The page stayed where it was, and the column came to the middle.
  await expect.poll(async () => { const { x: left, width } = await boxOf(column(board, over!)); return Math.abs(left + width / 2 - 195); }).toBeLessThan(6);
  await context.close();
});
