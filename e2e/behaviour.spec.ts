import { expect, test, type Page } from "@playwright/test";

const open = async (page: Page, path: string) => {
  await page.goto(`/bisel${path.replace(/(?=#|$)/, "/")}`);
  await page.locator("html[data-ready]").waitFor();
};
const demo = (page: Page, name: string) => page.locator(`[data-demo="${name}"]`);

test("a menu opens on its first entry from the keyboard and gives the focus back", async ({ page }) => {
  await open(page, "/components/menu");
  const button = demo(page, "Actions").getByRole("button", { name: "Job actions" });
  await button.focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Edit" })).toBeFocused();
  await page.keyboard.press("d");
  await expect(page.getByRole("menuitem", { name: "Duplicate" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(button).toBeFocused();
});

test("Escape closes what was opened last, one thing at a time", async ({ page }) => {
  await open(page, "/example#jobs");
  await page.getByRole("button", { name: "Oak bookcase", exact: true }).click();
  const panel = page.getByRole("dialog", { name: "Oak bookcase" });
  await panel.getByRole("button", { name: "More", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: "Delete…" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menuitem", { name: "Delete…" })).toHaveCount(0);
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
});

test("a card can be dragged by its title, and the next click counts", async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 900 });
  await open(page, "/example#jobs");
  const card = page.getByRole("button", { name: "Alder dining table", exact: true });
  const from = (await card.boundingBox())!;
  const to = (await page.locator('[data-column="shop"]').boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + 8);
  await page.mouse.down();
  await page.mouse.move(from.x + 60, from.y + 20, { steps: 4 });
  await page.mouse.move(to.x + to.width / 2, to.y + 200, { steps: 10 });
  // Let go at once, before the screen has caught up with the pointer.
  await page.mouse.up();
  await expect(page.locator('[data-column="shop"]').getByText("Alder dining table")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Garden gate", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Garden gate" })).toBeVisible();
});

test("a card lands where it was let go on a computer that can't keep up", async ({ page }) => {
  await page.addInitScript(() => {
    window.requestAnimationFrame = (paint) => window.setTimeout(() => paint(performance.now()), 250);
    window.cancelAnimationFrame = (id) => window.clearTimeout(id);
  });
  await page.setViewportSize({ width: 1500, height: 900 });
  await open(page, "/example#jobs");
  const from = (await page.getByRole("button", { name: "Alder dining table", exact: true }).boundingBox())!;
  const to = (await page.locator('[data-column="shop"]').boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + 8);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + 200, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator('[data-column="shop"]').getByText("Alder dining table")).toBeVisible();
});

test("a card moves with Alt and an arrow", async ({ page }) => {
  await open(page, "/components/board");
  const board = demo(page, "Jobs");
  await board.getByRole("button", { name: "Alder dining table", exact: true }).focus();
  await page.keyboard.press("Alt+ArrowRight");
  await expect(board.locator('[data-column="shop"]').getByText("Alder dining table")).toBeVisible();
  await expect(board.getByRole("button", { name: "Alder dining table", exact: true })).toBeFocused();
});

test("a form says what's wrong under each field and sends each value once", async ({ page }) => {
  await open(page, "/example#jobs");
  await page.getByRole("button", { name: "New job" }).click();
  const panel = page.getByRole("dialog", { name: "New job" });
  await panel.getByRole("button", { name: "Add the job" }).click();
  await expect(panel.getByText("This one is needed")).toHaveCount(3);
  await expect(panel.getByLabel("Piece")).toBeFocused();
  await panel.getByLabel("Piece").fill("Cherry box");
  await panel.getByLabel("Client").fill("Tomás Vidal");
  await panel.getByLabel("Price").fill("1.250,5");
  await panel.getByLabel("Promised for").fill("03/01/2027");
  expect(await panel.locator("form").evaluate((form: HTMLFormElement) => [...new FormData(form)])).toEqual([["piece", "Cherry box"], ["client", "Tomás Vidal"], ["timber", "Oak"], ["price", "1250.5"], ["due", "2027-03-01"]]);
  await panel.getByRole("button", { name: "Add the job" }).click();
  await expect(page.getByRole("button", { name: "Cherry box", exact: true })).toBeVisible();
  await expect(page.locator("[data-toast]").getByText("Cherry box added")).toBeVisible();
});

test("a combobox filters as it's typed, whatever the accents", async ({ page }) => {
  await open(page, "/components/select");
  const field = demo(page, "Searchable").getByRole("combobox");
  await field.click();
  await field.fill("tomas");
  await expect(page.getByRole("listbox").last().getByRole("option")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(field).toHaveValue("Tomás Vidal");
});

test("the language changes the words and the dates", async ({ page }) => {
  await open(page, "/components/date-input");
  await expect(demo(page, "Input").getByRole("textbox")).toHaveValue("02/19/2027");
  await page.getByRole("button", { name: "Theme" }).click();
  await page.getByRole("radio", { name: "Español" }).click();
  await expect(demo(page, "Input").getByRole("textbox")).toHaveValue("19/02/2027");
  await page.reload();
  await page.locator("html[data-ready]").waitFor();
  await expect(demo(page, "Input").getByRole("textbox")).toHaveValue("19/02/2027");
});

test("light or dark is remembered and applied before the page shows", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await open(page, "/components/page-header");
  await demo(page, "Appearance").getByRole("radio", { name: "Dark" }).click();
  await page.goto("/bisel/", { waitUntil: "commit" });
  await page.locator("body").waitFor();
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe("dark");
});

test("under a finger every control in the button page is at least 44 pixels", async ({ browser, browserName }) => {
  test.skip(browserName === "webkit", "Only Chromium emulates a coarse pointer.");
  const context = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await open(page, "/components/button");
  for (const button of await demo(page, "Sizes").getByRole("button").all()) expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await context.close();
});

test("with reduced motion nothing sinks", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "/components/button");
  const button = demo(page, "Variants").getByRole("button").first();
  const box = (await button.boundingBox())!;
  await page.mouse.move(box.x + 10, box.y + 10);
  await page.mouse.down();
  await page.waitForTimeout(200);
  expect((await button.boundingBox())!.width).toBeCloseTo(box.width, 1);
  await page.mouse.up();
});

test("going back from a place on the page is going back to where it was read", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await open(page, "/components/button");
  await page.evaluate(() => scrollTo(0, 700));
  await page.getByRole("navigation", { name: "On this page" }).getByRole("link", { name: "Props" }).click();
  await expect(page).toHaveURL(/#props$/);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(1000);
  await page.goBack();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(700);
});

test("an address that doesn't exist says so and leads somewhere", async ({ page, request }) => {
  // GitHub Pages answers with 404.html. The preview doesn't, so it's put in its place here.
  const body = await (await request.get("/bisel/404.html")).text();
  await page.route("**/bisel/nowhere/", (route) => route.fulfill({ status: 404, contentType: "text/html", body }));
  await open(page, "/nowhere");
  await expect(page).toHaveTitle(/Not found/);
  await page.getByRole("main").getByRole("link").first().click();
  await expect(page).not.toHaveURL(/nowhere/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
