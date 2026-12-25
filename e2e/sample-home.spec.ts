import { expect, test, type Locator, type Page } from "@playwright/test";

const open = async (page: Page, hash = "") => {
  await page.goto(`/bisel/samples/home/${hash}`);
  await page.locator("html[data-ready]").waitFor();
  await page.locator(".nido-flat canvas[data-painted]").waitFor();
};
const lamp = (page: Page, id: string) => page.locator(`[data-lamp="${id}"]`);
const place = async (it: Locator) => {
  const box = (await it.boundingBox())!;
  return { ...box, x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
/** How light the floor is at a place on the plan, from 0 to 255. */
const light = (page: Page, x: number, y: number) =>
  page.locator(".nido-flat canvas").evaluate((canvas: HTMLCanvasElement, [x, y]) => {
    const [red, green, blue] = canvas.getContext("2d")!.getImageData((x / 1120) * canvas.width, (y / 872) * canvas.height, 1, 1).data;
    return (red + green + blue) / 3;
  }, [x, y] as const);
const zoom = (page: Page) => page.locator(".nido-flat").evaluate((flat) => new DOMMatrixReadOnly(getComputedStyle(flat).transform).a);
const time = (page: Page) => page.getByRole("slider", { name: "Time of day" });
const scene = (page: Page, name: string) => page.getByRole("listitem").getByRole("button", { name: new RegExp(`^${name}`) });

test("a lamp lights its room, dims under the hand and agrees with its slider", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await open(page);
  const mirror = lamp(page, "mirror");
  const dark = await light(page, 640, 760);
  await mirror.click();
  await expect(mirror).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => light(page, 640, 760)).toBeGreaterThan(dark + 30);

  await page.goto("/bisel/samples/home/#kitchen");
  const slider = page.getByRole("slider", { name: "Over the table, brightness" });
  await expect(slider).toHaveValue("85");
  // Gone in, and still: not still because it hasn't begun.
  await expect.poll(async () => { const from = await zoom(page); await page.waitForTimeout(60); return from > 1.05 && from === (await zoom(page)); }).toBe(true);
  const { x, y } = await place(lamp(page, "table"));
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 80, { steps: 6 });
  await expect(slider).toHaveValue("35");
  // Past the end it waits, and turns when the hand does.
  await page.mouse.move(x, y + 300, { steps: 4 });
  await expect(slider).toHaveValue("0");
  await page.mouse.move(x, y + 268, { steps: 4 });
  await page.mouse.up();
  await expect(slider).toHaveValue("20");
  // Letting go of it isn't a press.
  await expect(lamp(page, "table")).toHaveAttribute("aria-pressed", "true");
  await slider.press("End");
  await expect(lamp(page, "table")).toContainText("100 %");
});

test("rooms have an address, and the way in can be turned round", async ({ page }) => {
  await open(page);
  await page.locator('[data-room="living"]').click({ position: { x: 30, y: 120 } });
  await expect(page).toHaveURL(/#living$/);
  await expect.poll(() => zoom(page)).toBeGreaterThan(1.05);
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/#flat$/);
  await expect.poll(() => zoom(page)).toBe(1);
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Living room" })).toBeVisible();
  await expect.poll(() => zoom(page)).toBeGreaterThan(1.4);
  await page.getByRole("button", { name: "The whole flat" }).click();
  await expect(page.getByRole("heading", { name: "Scenes" })).toBeVisible();

  // From the keyboard it's simply there.
  await page.locator('[data-room="bedroom"]').focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#bedroom$/);
  const there = await zoom(page);
  expect(there).toBeGreaterThan(1.4);
  await page.waitForTimeout(80);
  expect(await zoom(page)).toBe(there);
});

test("a scene takes everything with it, and one undo brings it back", async ({ page }) => {
  await open(page);
  await scene(page, "Film").click();
  await expect(scene(page, "Film")).toHaveAttribute("aria-pressed", "true");
  await expect(lamp(page, "table")).toHaveAttribute("aria-pressed", "false");
  await expect(lamp(page, "shelf")).toContainText("38 %");
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
  await scene(page, "Night").click();
  await expect(lamp(page, "vera")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(lamp(page, "vera")).toHaveAttribute("aria-pressed", "false");
  await expect(lamp(page, "table")).toContainText("40 %");

  await lamp(page, "reading").click();
  await page.getByRole("button", { name: "Keep this one" }).click();
  await page.getByRole("button", { name: "Keep", exact: true }).click();
  await expect(page.getByText("Give it a name first.")).toBeVisible();
  await page.getByLabel("What is it for?").fill("Homework");
  await page.keyboard.press("Enter");
  await expect(scene(page, "Homework")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Remove Homework" }).click();
  await expect(scene(page, "Homework")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(scene(page, "Homework")).toBeVisible();
});

test("the sun goes along the day with the hand and the light goes with it", async ({ page }) => {
  await open(page);
  const morning = await light(page, 600, 300);
  const [sun, day] = [await place(page.locator(".nido-sun")), (await page.locator(".nido-day > div").boundingBox())!];
  await page.mouse.move(sun.x, sun.y);
  await page.mouse.down();
  await page.mouse.move(day.x + (day.width * 22) / 24, sun.y, { steps: 8 });
  expect((await place(page.locator(".nido-sun"))).x).toBeCloseTo(day.x + (day.width * 22) / 24, -1);
  await expect.poll(() => light(page, 600, 300)).toBeLessThan(morning - 60);
  await page.waitForTimeout(120);
  await page.mouse.up();
  await expect(time(page)).toHaveAttribute("aria-valuetext", "22:00, after dark");
  await page.getByRole("button", { name: "Back to 09:40" }).click();
  await expect(time(page)).toHaveAttribute("aria-valuetext", "09:40, sun in the east");
  await expect.poll(async () => Math.abs((await light(page, 600, 300)) - morning)).toBeLessThan(2);
  await time(page).press("ArrowRight");
  await expect(time(page)).toHaveAttribute("aria-valuetext", "09:45, sun in the east");
});

test("a blind stays under the hand, and its keys pull it down", async ({ page }) => {
  await open(page, "#living");
  const [blind, cloth] = [page.getByRole("slider", { name: /how far down/ }), page.locator(".nido-cloth")];
  const foot = async () => { const box = (await cloth.boundingBox())!; return box.y + box.height; };
  const { x, y } = await place(cloth.locator("..").locator(".."));
  const from = await foot();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 90, { steps: 5 });
  await expect.poll(async () => Math.round((await foot()) - from)).toBe(90);
  await page.waitForTimeout(120);
  await page.mouse.up();
  await expect(blind).toHaveValue(/^(39|4[0-3])$/);
  await blind.press("ArrowDown");
  await expect(blind).toHaveValue(/^4[4-8]$/);
  await blind.press("End");
  await expect(blind).toHaveAttribute("aria-valuetext", "Down");
});

test("the bell rings, and whoever is let in is at home", async ({ page }) => {
  await page.clock.install();
  await open(page);
  await page.getByRole("heading", { name: "Nido" }).click();
  await page.clock.fastForward(15_000);
  const bar = page.getByRole("group", { name: "Going on now" });
  await expect(bar).toContainText("Elsa is at the door");
  await bar.getByRole("button", { name: "Answer" }).click();
  await bar.getByRole("button", { name: "Hold to let her in" }).hover();
  await page.mouse.down();
  await expect(bar).toContainText("The door’s open");
  await page.mouse.up();
  await expect(page.getByText("Vera, Lia and Elsa")).toBeVisible();
  await expect(bar.getByRole("button", { name: "Pause" })).toBeVisible();
});

for (const late of [0, 200]) test(`the page is told how high the bar is once, and not all the way there${late ? ", however late its frames are" : ""}`, async ({ page }) => {
  // A machine that's slow to draw: whoever asks for a frame gets it this much later, and timers run out in between.
  if (late) await page.addInitScript((late) => {
    const ask = window.requestAnimationFrame.bind(window);
    const wanted = new Set<number>();
    let [next, last] = [0, 0];
    window.requestAnimationFrame = (call) => {
      const mine = ++last;
      wanted.add(mine);
      const given = (now: number) => {
        if (!wanted.delete(mine)) return;
        next = Math.max(next, performance.now() + late);
        call(now);
      };
      setTimeout(() => ask(given), Math.max(0, next - performance.now()));
      return mine;
    };
    window.cancelAnimationFrame = (mine) => void wanted.delete(mine);
  }, late);
  await open(page);
  const bar = page.getByRole("group", { name: "Going on now" });
  const before = (await bar.boundingBox())!.height;
  await page.evaluate(() => {
    const page = window as unknown as { seen: number };
    page.seen = 0;
    new MutationObserver(() => page.seen++).observe(document.documentElement, { attributeFilter: ["style"] });
  });
  await page.getByRole("button", { name: "Set a timer" }).click();
  await expect.poll(async () => (await bar.boundingBox())!.height).toBeGreaterThan(before + 40);
  const space = () => page.evaluate(() => Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--bisel-bar-space")));
  // As high as it is, and 8 pixels to breathe.
  await expect.poll(async () => Math.round(await space() - (await bar.boundingBox())!.height), { timeout: 15_000 }).toBe(8);
  expect(await space()).toBeGreaterThan(before + 40);
  expect(await page.evaluate(() => (window as unknown as { seen: number }).seen)).toBeLessThan(3);
});

test("a timer is set on wheels, counts, and waits for the door to say it's done", async ({ page }) => {
  await page.clock.install();
  await open(page);
  await page.getByRole("button", { name: "Set a timer" }).click();
  await page.getByRole("listbox", { name: "Minutes" }).press("ArrowDown");
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("button", { name: "Back to the music" }).click();
  await expect(page.getByRole("button", { name: /^Timer, 8:5\d left/ })).toBeVisible();
  // Meanwhile somebody rings.
  await page.clock.runFor(9 * 60_000);
  await expect(page.getByRole("group", { name: "Going on now" })).toContainText("Elsa is at the door");
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByText("Time’s up", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByRole("button", { name: "Set a timer" })).toBeVisible();
});

test("on a phone a room is a sheet under its part of the plan", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await open(page);
  await page.locator('[data-room="kitchen"]').tap({ position: { x: 20, y: 70 } });
  const sheet = page.getByRole("dialog", { name: "Kitchen" });
  await expect(sheet).toBeVisible();
  await expect.poll(async () => { const [top, table] = [(await sheet.boundingBox())!.y, await place(lamp(page, "table"))]; return table.y > 44 && table.y < top; }).toBe(true);
  await sheet.getByRole("button", { name: "Worktop" }).tap();
  await expect(lamp(page, "worktop")).toHaveAttribute("aria-pressed", "false");
  await page.touchscreen.tap(200, 90);
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/#flat$/);
  await page.close();
});
