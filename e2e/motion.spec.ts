import { expect, test, type Locator, type Page } from "@playwright/test";

const open = async (page: Page, path: string) => {
  await page.goto(`/bisel${path.replace(/(?=#|$)/, "/")}`.replace("//", "/"));
  await page.locator("html[data-ready]").waitFor();
};
const demo = (page: Page, name: string) => page.locator(`[data-demo="${name}"]`);

test("a card in the hand stays under the pointer on a page that has scrolled", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await open(page, "");
  const board = demo(page, "board");
  await board.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
  const card = board.locator("[data-card]", { hasText: "Alder dining table" });
  const from = (await card.boundingBox())!;
  await page.mouse.move(from.x + 60, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(from.x + 160, from.y + 110, { steps: 6 });
  const held = page.locator(".bisel-card-ghost");
  await expect.poll(async () => Math.round((await held.boundingBox())!.x - from.x)).toBe(100);
  await expect.poll(async () => Math.round((await held.boundingBox())!.y - from.y)).toBe(100);
  // What it can go to says so; where it came from keeps its place.
  await expect(board.locator('[data-column="delivered"]')).toHaveAttribute("data-takes", "true");
  await expect(board.locator('[data-column="delivered"]').getByText("Drop here")).toBeVisible();
  await expect(board.locator('[data-column="quoted"]')).not.toHaveAttribute("data-takes", "true");
  await expect(card).toHaveAttribute("data-dragging", "true");
  const shop = (await board.locator('[data-column="shop"]').boundingBox())!;
  await page.mouse.move(shop.x + 80, shop.y + 300, { steps: 6 });
  await expect(board.locator('[data-column="shop"]')).toHaveAttribute("data-over", "true");
  await page.keyboard.press("Escape");
  await expect(held).toHaveCount(0);
  await expect(board.locator('[data-column="quoted"]').getByText("Alder dining table")).toBeVisible();
  await page.mouse.up();
});

test("a right click on a card opens its menu there", async ({ page }) => {
  await open(page, "/components/board");
  const card = demo(page, "Jobs").locator("[data-card]", { hasText: "Window seat" });
  const box = (await card.boundingBox())!;
  await page.mouse.click(box.x + 40, box.y + 60, { button: "right" });
  const menu = page.getByRole("menu", { name: "Actions: Window seat" });
  await expect(menu).toBeVisible();
  const at = (await menu.boundingBox())!;
  expect(Math.abs(at.x - box.x - 40)).toBeLessThan(6);
  await menu.getByRole("menuitem", { name: "Delivered" }).click();
  await expect(demo(page, "Jobs").locator('[data-column="delivered"]').getByText("Window seat")).toBeVisible();
});

test("on an ordered board a card lands between two others", async ({ page }) => {
  await open(page, "/components/board");
  const board = demo(page, "Ordered");
  await board.scrollIntoViewIfNeeded();
  const from = (await board.locator("[data-card]", { hasText: "Alder dining table" }).boundingBox())!;
  const below = (await board.locator("[data-card]", { hasText: "Walnut writing desk" }).boundingBox())!;
  await page.mouse.move(from.x + 40, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(below.x + 40, below.y + 12, { steps: 12 });
  await page.mouse.up();
  await expect(board.locator('[data-column="shop"] [data-card] h4')).toHaveText(["Oak bookcase", "Alder dining table", "Walnut writing desk"]);
});

test("a slider goes where it's pressed, follows the hand and answers the keys", async ({ page }) => {
  await open(page, "/components/slider");
  const slider = demo(page, "Basic").getByRole("slider");
  await slider.scrollIntoViewIfNeeded();
  const box = (await slider.boundingBox())!;
  const at = (share: number) => box.x + 10 + (box.width - 20) * share;
  await page.mouse.move(at(0.5), box.y + 12);
  await page.mouse.move(at(0.8), box.y + 12);
  await page.mouse.down();
  await expect(slider).toHaveValue("72");
  await page.mouse.move(at(0.2), box.y + 40, { steps: 5 });
  await expect(slider).toHaveValue("18");
  await page.mouse.move(at(-0.4), box.y + 12, { steps: 5 });
  await expect(slider).toHaveValue("0");
  await page.mouse.up();
  await expect(slider).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("PageUp");
  expect(Number(await slider.inputValue())).toBeGreaterThan(5);
  await page.keyboard.press("End");
  await expect(slider).toHaveValue("90");
  // The thumb is drawn where the value is, with nothing left over from the pull past the end.
  const thumb = demo(page, "Basic").locator(".bisel-slider-thumb");
  await expect.poll(async () => Math.round((await thumb.boundingBox())!.x + 10 - at(1))).toBe(0);
});

test("the two ends of a range meet but never cross", async ({ page }) => {
  await open(page, "/components/slider");
  const range = demo(page, "Range");
  await range.scrollIntoViewIfNeeded();
  const [low, high] = [range.getByRole("slider", { name: "Price: from" }), range.getByRole("slider", { name: "Price: to" })];
  const thumb = (await range.locator(".bisel-slider-thumb").first().boundingBox())!;
  await page.mouse.move(thumb.x + 10, thumb.y + 10);
  await page.mouse.down();
  await page.mouse.move(thumb.x + 400, thumb.y + 10, { steps: 8 });
  await page.mouse.up();
  await expect(low).toHaveValue("3200");
  await expect(high).toHaveValue("3400");
});

/** Where each digit of a figure stands while it's plain text. */
const digitsOf = (figure: Locator) =>
  figure.evaluate((element) => {
    const text = element.querySelector(".bisel-ticker-face")!.firstChild as Text;
    return [...text.data].flatMap((char, index) => {
      if (!/\d/.test(char)) return [];
      const range = document.createRange();
      range.setStart(text, index);
      range.setEnd(text, index + 1);
      const { x, y, width, height } = range.getBoundingClientRect();
      return [{ x, y, width, height }];
    });
  });

test("a ticker is plain text until it turns, and reads as its number while it does", async ({ page }) => {
  await page.clock.install();
  await open(page, "/components/ticker");
  const figure = demo(page, "Basic").locator(".bisel-ticker").first();
  await expect(figure.locator("*")).toHaveCount(1);
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.getByRole("button", { name: "Get paid" }).click();
  await expect(figure.locator("> span").first()).toHaveText("$3,153.25");
  await expect(figure.locator(".bisel-digit")).toHaveCount(6);
  await figure.evaluate((element) => Promise.all(element.getAnimations({ subtree: true }).map((motion) => motion.finished)));
  const turned = await figure.locator(".bisel-digit").evaluateAll((digits) => digits.map((digit) => digit.getBoundingClientRect().x));
  // Its text takes over from the digits without anything moving. Safari only says to the pixel.
  await page.clock.runFor(700);
  await expect(figure.locator("*")).toHaveCount(1);
  await expect(figure).toHaveText("$3,153.25");
  (await digitsOf(figure)).forEach(({ x }, index) => expect(Math.abs(x - turned[index])).toBeLessThan(1));
});

test("no digit goes missing on the way, as the window shows it", async ({ page, browserName }) => {
  test.skip(browserName === "firefox", "Its recording leaves out words all over the page now and then.");
  await page.setViewportSize({ width: 1000, height: 700 });
  await open(page, "/components/ticker");
  const figure = demo(page, "Basic").locator(".bisel-ticker").first();
  await figure.scrollIntoViewIfNeeded();
  const frames: string[] = [];
  // Filmed, because a screenshot is drawn afresh: what a graphics card leaves out is there again.
  await page.screencast.start({ size: { width: 1000, height: 700 }, quality: 90, onFrame: ({ data }) => { frames.push(data.toString("base64")); } });
  for (const name of ["Get paid", "Get paid", "Spend"]) {
    await page.getByRole("button", { name }).click();
    await page.waitForTimeout(800);
  }
  await page.screencast.stop();
  // Four figures and two decimals, all the way through.
  const cells = await digitsOf(figure);
  expect(cells).toHaveLength(6);
  const missing = await page.evaluate(async ({ frames, cells }) => {
    const found: string[] = [];
    for (const [index, frame] of frames.entries()) {
      const picture = new Image();
      picture.src = `data:image/jpeg;base64,${frame}`;
      await picture.decode();
      const canvas = Object.assign(document.createElement("canvas"), { width: 1000, height: 700 }).getContext("2d")!;
      canvas.drawImage(picture, 0, 0, 1000, 700);
      cells.forEach(({ x, y, width, height }, digit) => {
        const { data } = canvas.getImageData(x, y, width, height);
        let dark = 0;
        for (let at = 0; at < data.length; at += 4) if (data[at] < 110) dark += 1;
        if (dark < 12) found.push(`digit ${digit} in picture ${index} of ${frames.length}`);
      });
    }
    return found;
  }, { frames, cells });
  expect(frames.length).toBeGreaterThan(5);
  expect(missing).toEqual([]);
});

test("what's revealed makes room and then isn't there", async ({ page }) => {
  await open(page, "/components/reveal");
  const card = demo(page, "Basic");
  await card.getByRole("switch").click();
  await expect(card.getByRole("textbox")).toBeVisible();
  await card.getByRole("switch").click();
  await expect(card.getByRole("textbox")).toHaveCount(0);
});

test("a browser that never takes its picture of the page doesn't keep the change waiting", async ({ page }) => {
  await page.addInitScript(() => {
    if (!document.startViewTransition) return;
    document.startViewTransition = () => {
      let over = () => {};
      const never = new Promise<void>(() => {});
      return { ready: never, updateCallbackDone: never, finished: new Promise<void>((done) => (over = done)), skipTransition: () => over() } as unknown as ViewTransition;
    };
  });
  await open(page, "/components/page-header");
  await demo(page, "Appearance").getByRole("radio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "dark");
  await expect(page.locator("html")).not.toHaveAttribute("data-bisel-spreading");
});

test("what goes from page to page by itself doesn't both stay and scroll", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 700 });
  await open(page, "/components/filter-bar");
  // Safari draws nothing of such a thing while one page turns into the next, once it's scrolled far. Playwright's own Safari leaves out more than that, so it's the cause that's looked for and not the picture.
  const lost = () =>
    [...document.querySelectorAll<HTMLElement>("[data-travels]")].filter((each) => {
      const scrolls = (element: Element) => /auto|scroll/.test(getComputedStyle(element).overflowY) && element.scrollHeight > element.clientHeight;
      return /sticky|fixed/.test(getComputedStyle(each).position) && [each, ...each.querySelectorAll("*")].some(scrolls);
    }).map((each) => each.style.getPropertyValue("--travels"));
  expect(await page.evaluate(lost)).toEqual([]);

  // And the list still stays where it was left, with the page that was chosen marked in it.
  const list = page.locator("[data-docs-nav]");
  // A late font swap can move the scroll anchor between the two readings in Firefox.
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const top = await list.evaluate((element) => element.scrollTop);
  expect(top).toBeGreaterThan(300);
  await list.getByRole("link", { name: "File upload" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "File upload" })).toBeVisible();
  await expect(list.getByRole("link", { name: "File upload" })).toHaveAttribute("aria-current", "page");
  expect(await list.evaluate((element) => element.scrollTop)).toBe(top);
  await page.evaluate(() => scrollTo(0, 600));
  await expect.poll(() => list.evaluate((element) => Math.round(element.getBoundingClientRect().top))).toBe(64);
});

test("a value behind a veil isn't in the page until it's asked for, and nothing beside it moves", async ({ page }) => {
  await open(page, "/components/veil");
  const card = demo(page, "Basic");
  const veil = card.locator(".bisel-veil");
  const line = card.locator("p");
  const after = () => line.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element.lastChild!);
    return range.getBoundingClientRect().x;
  });
  await expect(line).toHaveText("Signed in as  · Yearly plan");
  // What's drawn in its place has its shape and not its letters.
  const stand = await veil.locator(".bisel-veil-cover").getAttribute("data-stand-in");
  expect(stand).toMatch(/^\w{4}@\w{5}\.\w{7}$/);
  expect(stand).not.toBe("mara@alder.example");
  expect(await page.locator("main").evaluate((main) => [...main.querySelectorAll('[data-demo="Basic"] *')].some((each) => [...each.attributes].some(({ value }) => value.includes("mara@"))))).toBe(false);
  const before = await after();
  await veil.click();
  await expect(line).toHaveText("Signed in as mara@alder.example · Yearly plan");
  expect(Math.abs((await after()) - before)).toBeLessThan(0.5);
  await expect(card.getByRole("button", { name: "Hide the address" })).toBeAttached();
  await veil.click();
  await expect(line).toHaveText("Signed in as  · Yearly plan");
  expect(Math.abs((await after()) - before)).toBeLessThan(0.5);
});

test("from the keyboard a veil lifts at once, and keeps the focus", async ({ page }) => {
  await open(page, "/components/veil");
  const card = demo(page, "Basic");
  await card.getByRole("button", { name: "Show the address" }).focus();
  await page.keyboard.press("Space");
  // Nothing left behind to fade.
  await expect(card.locator(".bisel-turn")).toHaveCount(1);
  await expect(card.locator(".bisel-turn")).toHaveText("mara@alder.example");
  await expect(card.getByRole("button", { name: "Hide the address" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(card.getByRole("button", { name: "Show the address" })).toBeFocused();
  await expect(card.getByText("mara@alder.example")).toHaveCount(0);
});

test("a value that's shown can be selected without hiding it", async ({ page }) => {
  await open(page, "/components/veil");
  const veil = demo(page, "Key").locator(".bisel-veil");
  await veil.scrollIntoViewIfNeeded();
  await veil.click();
  await expect(veil).toHaveAttribute("data-shown", "true");
  await expect(veil.locator(".bisel-turn")).toHaveCount(1);
  const box = (await veil.boundingBox())!;
  await page.mouse.move(box.x + 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 80, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  expect(await page.evaluate(() => getSelection()!.toString())).toMatch(/^alder_l/);
  await expect(veil).toHaveAttribute("data-shown", "true");
  // The next press lets go of it and is an ordinary one.
  await page.evaluate(() => getSelection()!.removeAllRanges());
  await veil.click();
  await expect(veil).not.toHaveAttribute("data-shown");
});

test("one switch lifts them all, and then none is a button", async ({ page }) => {
  await open(page, "/components/veil");
  const card = demo(page, "Together");
  await expect(card.getByRole("button")).toHaveCount(0);
  await expect(card.getByText("Everyday, not shown")).toBeAttached();
  await card.locator(".bisel-veil").first().click();
  await expect(card.getByText("$4,218.60")).toHaveCount(0);
  await card.getByRole("switch").click();
  for (const balance of ["$4,218.60", "$12,930.00", "$7,405.25"]) await expect(card.getByText(balance)).toBeVisible();
  await expect(card.getByText("not shown")).toHaveCount(0);
});
