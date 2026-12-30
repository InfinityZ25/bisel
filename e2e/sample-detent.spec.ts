import { expect, test, type Page } from "@playwright/test";

// Not larger than it has to be: without a graphics card every dot is the processor's work.
const open = async (page: Page, hash = "", size = { width: 1080, height: 640 }) => {
  await page.setViewportSize(size);
  await page.goto(`/bisel/samples/detent/${hash}`);
  await page.locator("html[data-ready]").waitFor();
  // The bench comes a moment after the page. Drawn by the processor, the moment is longer.
  test.slow();
  await expect(figure(page, 1)).not.toHaveText("–", { timeout: 45_000 });
};
const figure = (page: Page, nth: number) => page.locator(".detent-figures dd").nth(nth - 1);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const bench = (page: Page) => page.getByRole("application");
const blind = (page: Page) => page.getByText("This browser can’t draw it");
/** Firefox has no WebGL on a machine without a screen, and what isn't drawn can't be taken hold of. The others have to draw it. */
const handless = async (page: Page, browserName: string) => test.skip(browserName === "firefox" && await blind(page).isVisible(), "nothing is drawn here");
/** Whether anything is drawn in the next while. */
const draws = (page: Page) => page.evaluate(() => new Promise<boolean>((done) => {
  let frames = 0;
  const own = window.requestAnimationFrame;
  window.requestAnimationFrame = (call) => {
    frames++;
    return own(call);
  };
  setTimeout(() => {
    window.requestAnimationFrame = own;
    done(frames > 0);
  }, 400);
}));

test("the watch ticks, stops in a hand, and goes on when it's let go", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lever escapement");
  await expect.poll(async () => Number(await figure(page, 1).textContent()), { timeout: 45_000 }).toBeGreaterThan(0);
  await button(page, "Hold it").click();
  await expect(button(page, "Let it go")).toBeVisible();
  // Held, it's a photograph: nothing is drawn, and the figures stand.
  await expect.poll(() => draws(page), { timeout: 15_000 }).toBe(false);
  const ticks = await figure(page, 1).textContent();
  await page.waitForTimeout(300);
  await expect(figure(page, 1)).toHaveText(ticks!);
  await button(page, "Let it go").click();
  await expect.poll(async () => Number(await figure(page, 1).textContent()), { timeout: 45_000 }).toBeGreaterThan(Number(ticks));
});

test("the balance is turned with the arrow keys, and says where it is", async ({ page }) => {
  await open(page);
  await bench(page).focus();
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowRight");
  await expect(button(page, "Let it go")).toBeVisible();
  await expect(figure(page, 3)).toHaveText("5°");
  await page.keyboard.press("Shift+ArrowLeft");
  await expect(figure(page, 3)).toHaveText("−25°");
  await expect(page.locator(".detent").getByRole("status")).toContainText(/Held at -?\d+ degrees/);
  await page.keyboard.press("Space");
  await expect(button(page, "Hold it")).toBeVisible();
});

test("the crank is taken by hand, and the motor gives way", async ({ page, browserName }) => {
  await open(page, "#gear");
  await handless(page, browserName);
  const motor = page.getByRole("switch", { name: "Motor" });
  await expect(motor).toBeChecked();
  const box = (await bench(page).boundingBox())!;
  // Anywhere on the ring will do. The machine is in the middle of what the panel leaves free.
  const [x, y] = [box.x + (box.width - 340) / 2, box.y + box.height * 0.4];
  await page.mouse.move(x - 120, y);
  await page.mouse.down();
  await expect(motor).not.toBeChecked();
  const before = await figure(page, 1).textContent();
  for (let i = 0; i <= 6; i++) await page.mouse.move(x - Math.cos((i / 6) * Math.PI) * 120, y - Math.sin((i / 6) * Math.PI) * 60);
  await page.mouse.up();
  await expect(figure(page, 1)).not.toHaveText(before!);
  // Left alone it stays where it was put.
  await expect.poll(() => draws(page), { timeout: 15_000 }).toBe(false);
  await expect(motor).not.toBeChecked();
});

test("the gear comes apart, and there's no turning it until it's back together", async ({ page }) => {
  await open(page, "#gear");
  await button(page, "Take it apart").click();
  await expect(figure(page, 3)).toHaveText("0 of 60", { timeout: 20_000 });
  await expect(page.getByRole("switch", { name: "Motor" })).toBeDisabled();
  await expect(page.getByRole("slider", { name: "Pulled apart" })).toHaveValue("100");
  await button(page, "Put it back").click();
  await expect(figure(page, 3)).toHaveText("40 of 60", { timeout: 20_000 });
});

test("each machine and each part has an address, and the way back works", async ({ page }) => {
  await open(page, "#gear/cup");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Strain wave gear");
  await expect(page.getByText("Thin bronze with 60 teeth outside.")).toBeVisible();
  await page.locator("summary", { hasText: /^Ring$/ }).click();
  await expect(page).toHaveURL(/#gear\/ring$/);
  await expect(page.getByText("Thin bronze with 60 teeth outside.")).toBeHidden();
  await bench(page).focus();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/#gear$/);
  await expect(page.getByText("Stiff, bolted down")).toBeHidden();
  await page.getByRole("radio", { name: "Ball" }).check({ force: true });
  await expect(page).toHaveURL(/#ball$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ball on six legs");
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Strain wave gear");
});

test("the ball goes where the plate is pressed, and stops there", async ({ page, browserName }) => {
  await open(page, "#ball");
  await handless(page, browserName);
  await expect(page.getByRole("radio", { name: "An eight" })).toBeChecked();
  const box = (await bench(page).boundingBox())!;
  await page.mouse.click(box.x + (box.width - 340) / 2 + 60, box.y + box.height * 0.27);
  await expect(page.getByRole("radio", { name: "My hand" })).toBeChecked();
  // The simulation advances at most 50 ms per frame, even with software rendering.
  await expect(figure(page, 2)).toHaveText("0 cm", { timeout: 45_000 });
  await bench(page).focus();
  await page.keyboard.press("Home");
  await expect(page.locator(".detent").getByRole("status")).toHaveText("The ball goes to the middle");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".detent").getByRole("status")).toHaveText("The ball goes 10 centimetres right of the middle");
});

test("without WebGL it says so, and everything but the picture works", async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) => unknown;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind.startsWith("webgl") ? null : get.call(this, kind, ...rest);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await open(page, "#ball");
  await expect(blind(page)).toBeVisible();
  // The machine goes on, and the arrow keys still move it.
  await bench(page).focus();
  await page.keyboard.press("Home");
  await expect(page.getByRole("radio", { name: "My hand" })).toBeChecked();
  await expect(page.locator(".detent").getByRole("status")).toHaveText("The ball goes to the middle");
  await expect(figure(page, 2)).toHaveText("0 cm", { timeout: 30_000 });
  // A hand can't take what it can't see.
  await page.getByRole("radio", { name: "Gear" }).check({ force: true });
  const box = (await bench(page).boundingBox())!;
  await page.mouse.click(box.x + (box.width - 340) / 2 - 120, box.y + box.height * 0.4);
  await expect(page.getByRole("switch", { name: "Motor" })).toBeChecked();
});

test("with less motion all three are still until somebody starts them", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await expect(button(page, "Let it go")).toBeVisible();
  await expect(figure(page, 1)).toHaveText("1");
  await expect.poll(() => draws(page)).toBe(false);
  await page.getByRole("radio", { name: "Gear" }).check({ force: true });
  await expect(page.getByRole("switch", { name: "Motor" })).not.toBeChecked();
  await expect(figure(page, 1)).toHaveText("0.00");
  // Taken apart, it's simply apart.
  await button(page, "Take it apart").click();
  await expect(figure(page, 3)).toHaveText("0 of 60");
});

test("on a phone the bench is above, what's pressed below, and nothing scrolls sideways", async ({ page }) => {
  for (const size of [{ width: 390, height: 844 }, { width: 320, height: 640 }, { width: 844, height: 390 }]) {
    await open(page, "#watch", size);
    await expect(button(page, "Hold it")).toBeInViewport({ ratio: 1 });
    const wide = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    expect(wide[0]).toBeLessThanOrEqual(wide[1]);
    const [tools, which] = await Promise.all([page.locator(".detent-tools").boundingBox(), page.locator(".detent-which").boundingBox()]);
    expect(tools!.y).toBeGreaterThan(which!.y + which!.height);
  }
});
