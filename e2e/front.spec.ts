import { expect, test, type Page } from "@playwright/test";

const open = async (page: Page, path = "/") => {
  await page.goto(`/bisel${path}`);
  await page.locator("html[data-ready]").waitFor();
};
const knob = (page: Page, name: string) => page.evaluate((each) => getComputedStyle(document.documentElement).getPropertyValue(each).trim(), `--bisel-${name}`);

test("the dial takes the whole site up to eleven, and back", async ({ page }) => {
  await open(page);
  const dial = page.getByRole("slider", { name: "Loudness" });
  await expect(dial).toHaveAttribute("aria-valuetext", "0, Quiet");
  expect(await knob(page, "glow")).toBe("0");

  await dial.focus();
  for (let step = 0; step < 6; step++) await page.keyboard.press("ArrowRight");
  await expect(page.getByText("What’s lit lights what’s round it.")).toBeVisible();
  await expect.poll(() => knob(page, "glow")).toBe("0.5");
  expect(await knob(page, "clear")).toBe("1");

  // As loud as it gets, and it's still a button.
  await page.getByRole("button", { name: "Straight to eleven" }).click();
  await expect(dial).toHaveValue("11");
  await expect.poll(() => knob(page, "glow")).toBe("2");
  for (let press = 0; press < 3; press++) await page.getByRole("button", { name: "Press me" }).click();
  await expect(page.getByRole("button", { name: "Press me" })).toBeEnabled();

  // The rest of the site wears it, and so does the next visit.
  await page.getByRole("link", { name: "See the components" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Components" })).toBeVisible();
  expect(await knob(page, "glow")).toBe("2");
  await open(page);
  await expect(dial).toHaveValue("11");
  await page.getByRole("button", { name: "Quiet again" }).click();
  await expect.poll(() => knob(page, "glow")).toBe("0");
  expect(await knob(page, "clear")).toBe("0");
});

test("turned by hand, it goes a step at a time", async ({ page }) => {
  await open(page);
  const dial = page.getByRole("slider", { name: "Loudness" });
  const box = (await page.locator(".bisel-dial").filter({ has: dial }).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 60, { steps: 6 });
  await page.mouse.up();
  await expect(dial).toHaveValue("3");
  await expect(page.getByText("Things swing a little past where they stop.")).toBeVisible();
  // One turn is one thing to undo, however many steps it took.
  await page.getByRole("navigation", { name: "Site" }).getByRole("link", { name: "Themes" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => knob(page, "sun")).toBe("0");
});

for (const width of [320, 375, 402, 700])
  test(`however loud, at ${width} pixels nothing under the dial moves`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await open(page);
    const dial = page.getByRole("slider", { name: "Loudness" });
    await dial.focus();
    const heights = new Set<number>();
    for (let level = 0; level <= 11; level++) {
      await expect(dial).toHaveValue(String(level));
      heights.add(await page.locator("[data-demo=loud]").evaluate((card) => (card as HTMLElement).offsetHeight));
      await page.keyboard.press("ArrowRight");
    }
    expect([...heights]).toHaveLength(1);
  });

test("under a hand only what's seen is dressed, and the page takes it over once the hand has gone", async ({ page }) => {
  await open(page);
  const box = (await page.locator(".bisel-dial").filter({ has: page.getByRole("slider", { name: "Loudness" }) }).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.evaluate(() => {
    const told = ((window as unknown as { told: string[] }).told = []) as string[];
    // Written there, Safari works out every element on the page again: a quarter of a second.
    new MutationObserver(() => told.push(document.documentElement.style.getPropertyValue("--bisel-glow"))).observe(document.documentElement, { attributeFilter: ["style"] });
  });
  const told = () => page.evaluate(() => (window as unknown as { told: string[] }).told);
  // What's large holds a lot, and is given its look without wearing the theme.
  const well = page.locator("main .well").first();
  const before = await well.evaluate((element) => getComputedStyle(element).boxShadow);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y - 20, { steps: 12 });
  await expect(page.locator("header[data-dressed]")).toHaveCount(1);
  if ((await well.boundingBox())!.y < page.viewportSize()!.height) await expect.poll(() => well.evaluate((element) => getComputedStyle(element).boxShadow)).not.toBe(before);
  expect(await told()).toEqual([]);
  await page.mouse.up();
  // It leaves nothing behind, and looks as it did in the hand.
  await expect(page.locator("[data-dressed], [data-lent]")).toHaveCount(0);
  expect(await told()).toHaveLength(1);
  expect(await well.getAttribute("style")).toBeFalsy();
  expect(await page.evaluate(() => Object.entries((JSON.parse(localStorage.getItem("bisel-site-theme")!) as { vars: Record<string, string> }).vars).filter(([name, value]) => document.documentElement.style.getPropertyValue(name) !== value))).toEqual([]);
});

test("the engine room answers to the lever, and the page to the switch", async ({ page }) => {
  await open(page);
  await page.getByRole("heading", { name: "And it has a loud side" }).scrollIntoViewIfNeeded();
  const room = page.locator("[data-demo=engine-room]");
  await room.scrollIntoViewIfNeeded();
  const steam = async () => Number(await room.getByRole("meter", { name: "Steam" }).getAttribute("aria-valuenow"));
  const before = await steam();
  await expect(async () => {
    await room.getByRole("slider", { name: "Order to the engine" }).focus();
    await page.keyboard.press("End");
    await expect(room.getByRole("slider", { name: "Order to the engine" })).toHaveAttribute("aria-valuetext", "Full", { timeout: 500 });
  }).toPass();
  await expect.poll(steam, { timeout: 30_000 }).toBeGreaterThan(12);
  expect(before).toBeLessThan(12);
  await expect(room.getByText("Too much steam").first()).toBeVisible();

  // Once for the glass and once for the switch. Twice in a hurry is only once.
  const vent = room.getByRole("switch", { name: "Let off steam" });
  await vent.press("Space");
  await expect(vent).not.toBeChecked();
  await page.waitForTimeout(600);
  await vent.press("Space");
  await expect(vent).toBeChecked();
  await expect.poll(steam, { timeout: 15_000 }).toBeLessThan(8);
});
