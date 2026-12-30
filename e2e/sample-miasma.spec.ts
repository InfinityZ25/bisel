import { expect, test, type Page } from "@playwright/test";

const open = async (page: Page, hash = "", size = { width: 1440, height: 900 }) => {
  await page.setViewportSize(size);
  await page.goto(`/bisel/samples/miasma/${hash}`);
  await page.locator("html[data-ready]").waitFor();
  await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
};
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const order = (page: Page) => page.getByRole("region", { name: "Closure order" });
const suspected = (page: Page) => page.getByRole("region", { name: "Suspected" });
const map = (page: Page) => page.getByRole("application", { name: /in each ward/ }).first();

test("the eight questions lead to the ice house, and signing spares thousands", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  await open(page);
  for (const question of ["Where are they?", "Is it the fountain?", "Is it one illness?", "Where’s the smaller one?", "And the larger?", "When did they catch it?", "What do the nine have in common?", "Will you sign it?"]) {
    await expect(page.getByRole("heading", { name: question })).toBeVisible();
    if (question === "Is it the fountain?") await expect(suspected(page)).toContainText("It isn’t this.");
    if (question !== "Will you sign it?") await button(page, "Next").click();
  }
  await expect(suspected(page)).toContainText("Nearly all of them");
  const sign = order(page).getByRole("button", { name: "Hold to sign" });
  const box = (await sign.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  // As long as it's held the map says what's coming.
  await expect(page.getByRole("heading", { name: "Still to fall ill" })).toBeVisible();
  await expect(order(page)).toContainText(/2,\d{3} won’t fall ill/);
  await page.mouse.up();
  await expect(order(page)).toContainText("Tern Hill stays lit");
  await expect(order(page).locator(".miasma-stamp")).toHaveCSS("animation-name", "miasma-stamp");
  await button(page, "Take it back").click();
  await expect(sign).toBeVisible();
  expect(errors).toEqual([]);
});

test("let go of too soon nothing is signed, and the map says again what it did", async ({ page }) => {
  await open(page, "#sign");
  const sign = order(page).getByRole("button", { name: "Hold to sign" });
  const box = (await sign.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(page.getByRole("heading", { name: "Still to fall ill" })).toBeVisible();
  await page.mouse.up();
  await expect(page.getByRole("heading", { name: "Ill so far" })).toBeVisible();
  await expect(sign).toBeVisible();
});

test("the wrong place can be signed from the keyboard, and nobody is spared", async ({ page }) => {
  await open(page, "#fountain");
  const sign = order(page).getByRole("button", { name: "Hold to sign" });
  await sign.focus();
  await page.keyboard.down("Enter");
  await expect(order(page)).toContainText("Nobody is spared");
  await page.keyboard.up("Enter");
});

test("a ward that's picked on the map has its name at the top, and everything else is of it", async ({ page }) => {
  await open(page);
  await expect(page.getByText(/2,\d{3} known to be ill/)).toBeVisible();
  await map(page).focus();
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/^\s*\d{2,3} of 2,\d{3} ill/)).toBeVisible();
  await page.getByRole("banner").or(page.locator("header")).getByRole("button", { name: /Remove/ }).first().click();
  await expect(page.getByText(/2,\d{3} known to be ill/)).toBeVisible();
});

test("whoever is suspected can be looked for by name", async ({ page }) => {
  await open(page);
  await suspected(page).getByRole("combobox").fill("floe");
  await page.getByRole("option", { name: /Floe Ice House/ }).click();
  await expect(order(page)).toContainText("Floe Ice House");
  await expect(order(page).getByRole("button", { name: "Hold to sign" })).toBeEnabled();
});

for (const [width, height] of [[320, 640], [390, 780], [820, 1100], [780, 360], [1024, 640], [1440, 780], [2560, 1300]] as const)
  test(`nothing sticks out at ${width} by ${height}, whichever question is asked`, async ({ page }) => {
    await open(page, "#nine", { width, height });
    const clues = { nine: "places", when: "timing", share: "supply", two: "illness" };
    for (const id of ["nine", "when", "share", "two", "signed"] as const) {
      await page.evaluate((to) => (location.hash = to), id);
      if (id === "signed") await expect(order(page).locator(".miasma-stamp")).toHaveCSS("animation-name", "none");
      else await expect(page.locator(`[data-clue="${clues[id]}"] .miasma-view:not(:empty)`)).toBeVisible();
      expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]), id).toEqual([width, height]);
    }
  });

test("on a phone signing is on the same page as the map", async ({ page }) => {
  await open(page, "", { width: 390, height: 780 });
  const places = page.getByRole("navigation", { name: "Places" });
  await places.getByText("Clues").click();
  await expect(page.getByRole("radiogroup", { name: "Look at" })).toBeVisible();
  await places.getByText("Order").click();
  await expect(order(page)).toBeVisible();
  await expect(map(page)).toBeVisible();
});

for (const [width, height] of [[402, 700], [320, 568], [844, 390]])
  test(`in a hand, at ${width} by ${height}, the end of every page is clear of the bar`, async ({ page }) => {
    await open(page, "#sign", { width, height });
    const places = page.getByRole("navigation", { name: "Places" });
    for (const place of ["Town", "Clues", "Order"]) {
      await places.getByText(place, { exact: true }).click();
      await expect(places.getByRole("button", { name: place })).toHaveAttribute("aria-current", /.+/);
      const over = await places.evaluate(async (bar) => {
        const scroller = [...document.querySelectorAll<HTMLElement>("#bisel-main div")].find((each) => getComputedStyle(each).overflowY === "auto")!;
        // Charts say how high they are a frame or two after they've come.
        for (let frame = 0; frame < 20; frame += 1) {
          scroller.scrollTo(0, scroller.scrollHeight);
          await new Promise(requestAnimationFrame);
        }
        return scroller.firstElementChild!.lastElementChild!.getBoundingClientRect().bottom - bar.getBoundingClientRect().top;
      });
      expect(over, place).toBeLessThanOrEqual(-8);
    }
    // Every corner of it, and not only its middle.
    const hidden = await order(page).getByRole("button", { name: "Hold to sign" }).evaluate((sign) => {
      const { left, right, top, bottom } = sign.getBoundingClientRect();
      return [[left + 6, top + 6], [right - 6, top + 6], [left + 6, bottom - 6], [right - 6, bottom - 6]].filter(([x, y]) => !sign.contains(document.elementFromPoint(x, y))).length;
    });
    expect(hidden).toBe(0);
  });

test("the map is there in the first picture of its page", async ({ page }) => {
  await open(page, "", { width: 402, height: 700 });
  const places = page.getByRole("navigation", { name: "Places" });
  await places.getByText("Clues", { exact: true }).click();
  await expect(page.getByRole("radiogroup", { name: "Look at" })).toBeVisible();
  const drawn = await places.getByRole("button", { name: "Order" }).evaluate((button) => new Promise<boolean>((done) => {
    (button as HTMLElement).click();
    // What's asked for in a frame comes once that frame has been painted, and before the next.
    requestAnimationFrame(() => {
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = () => {
        const canvas = document.querySelector<HTMLCanvasElement>(".miasma-town canvas")!;
        done(canvas.width > 0 && canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data.some(Boolean));
      };
      port2.postMessage(0);
    });
  }));
  expect(drawn).toBe(true);
});
