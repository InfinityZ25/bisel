import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/* The site's own menu, where there's no room for the list at the side. */

const visit = async (page: Page, path: string) => {
  await page.goto(`/bisel${path}`);
  await page.locator("html[data-ready]").waitFor();
};
const menu = (page: Page) => page.getByRole("dialog", { name: "Menu" });
const pages = (page: Page) => menu(page).getByRole("tabpanel");
/** Open, and no longer on its way. */
const opened = async (page: Page) => {
  await expect(menu(page)).toBeVisible();
  await menu(page).evaluate((sheet) => Promise.all(sheet.getAnimations({ subtree: true }).filter((each) => each.timeline instanceof DocumentTimeline).map((each) => each.finished.catch(() => {}))));
};
const open = async (page: Page) => {
  await page.getByRole("button", { name: "Open the menu" }).tap();
  await opened(page);
};
const top = async (page: Page) => (await menu(page).boundingBox())!.y;

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true });

  test("the menu opens where you are, and what's near is one press away", async ({ page }) => {
    await visit(page, "/components/overlaps/");
    await page.evaluate(() => scrollTo(0, 500));
    await open(page);
    await expect(menu(page).getByRole("tab", { selected: true })).toHaveText("Charts");
    const here = pages(page).locator("[aria-current=page]");
    await expect(here).toHaveText("Overlaps");
    for (const name of ["Web", "Overlaps", "Spans", "Crossfilter"]) await expect(pages(page).getByRole("link", { name, exact: true })).toBeInViewport({ ratio: 1 });
    await pages(page).getByRole("link", { name: "Crossfilter" }).tap();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Crossfilter");
    await expect(page).toHaveURL(/\/components\/crossfilter\/?$/);
    await expect(menu(page)).toHaveCount(0);
    // It's read from its start, and a screen reader goes on from there.
    await expect(page.locator("#main")).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await open(page);
    await expect(pages(page).locator("[aria-current=page]")).toHaveText("Crossfilter");
    // Where you are already there's nothing to wait for.
    await pages(page).locator("[aria-current=page]").tap();
    await expect(menu(page)).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Crossfilter");
  });

  test("opened as soon as the page is there, it stays open on a phone that draws slowly", async ({ page }) => {
    await page.addInitScript(() => {
      const soon = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (then) => soon(() => setTimeout(() => then(performance.now()), 400));
    });
    await visit(page, "/components/overlaps/");
    await page.getByRole("button", { name: "Open the menu" }).tap();
    await expect(menu(page)).toBeVisible();
    await page.waitForTimeout(1500);
    await expect(menu(page)).toBeVisible();
  });

  test("another group is one press away, and says which one you came from", async ({ page }) => {
    await visit(page, "/components/overlaps/");
    await open(page);
    await menu(page).getByRole("tab", { name: "Forms" }).tap();
    await expect(page.getByRole("tabpanel", { name: "Forms" })).toBeVisible();
    await expect(menu(page).getByRole("tab", { name: /^Charts ?, you’re here$/ })).toBeVisible();
    await expect(pages(page).getByRole("link").first()).toBeInViewport({ ratio: 1 });
    await pages(page).getByRole("link", { name: "PIN input" }).tap();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("PIN input");
    await expect(menu(page)).toHaveCount(0);
  });

  test("the site's four places are under the thumb, whatever the page", async ({ page }) => {
    await visit(page, "/");
    for (const [name, path, title] of [["Samples", "samples", "Samples"], ["Themes", "themes", "Themes"], ["Components", "components", "Components"], ["Docs", "docs/start", "Getting started"]]) {
      await open(page);
      const place = menu(page).getByRole("navigation", { name: "Site" }).getByRole("link", { name });
      const { y, height } = (await place.boundingBox())!;
      expect(y + height).toBeGreaterThan(664 - 60);
      await place.tap();
      await expect(page).toHaveURL(new RegExp(`/bisel/${path}/?$`));
      await expect(page.getByRole("heading", { level: 1 })).toContainText(title);
      await expect(menu(page)).toHaveCount(0);
    }
    await open(page);
    await expect(menu(page).getByRole("navigation", { name: "Site" }).locator("[aria-current=page]")).toHaveText("Docs");
  });

  test("a page is found by name, or by what it does, and Enter goes to the nearest", async ({ page }) => {
    await visit(page, "/samples/");
    await page.getByRole("button", { name: "Search", exact: true }).tap();
    const field = menu(page).getByRole("searchbox", { name: "Find a page" });
    await expect(field).toBeFocused();
    await field.fill("b");
    const found = menu(page).getByRole("list", { name: "Pages found" });
    await expect(found.getByRole("link").first()).toHaveAccessibleName(/^Button/);
    await field.fill("nothing at all");
    await expect(menu(page).getByRole("status")).toHaveText("No pages");
    await expect(menu(page).getByText("Nothing is called that")).toBeVisible();
    // Emptied, it's the groups again.
    await field.fill("");
    await expect(pages(page)).toBeVisible();
    await field.fill("crossf");
    await expect(found.getByRole("link").first()).toHaveAccessibleName(/^Crossfilter/);
    await field.press("Enter");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Crossfilter");
    await expect(menu(page)).toHaveCount(0);
  });

  test("the page behind keeps its place, and is there again once the menu has gone", async ({ page, isMobile }) => {
    test.skip(isMobile, "There's no wheel on a phone.");
    await visit(page, "/components/overlaps/");
    await page.evaluate(() => scrollTo(0, 300));
    await open(page);
    await page.mouse.move(250, 400);
    await page.mouse.wheel(0, 900);
    await page.mouse.move(195, 4);
    await page.mouse.wheel(0, 900);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    expect(await page.evaluate(() => scrollY)).toBe(300);
    await menu(page).getByRole("button", { name: "Close the menu" }).tap();
    await expect(menu(page)).toHaveCount(0);
    expect(await page.evaluate(() => scrollY)).toBe(300);
    await page.mouse.move(195, 400);
    await page.mouse.wheel(0, 200);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(300);
  });

  test("from the keyboard: it starts where you are, the arrows go through the groups, Escape gives the focus back", async ({ page }) => {
    await visit(page, "/components/overlaps/");
    const button = page.getByRole("button", { name: "Open the menu" });
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(pages(page).getByRole("link", { name: "Overlaps" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu(page)).toHaveCount(0);
    await expect(button).toBeFocused();
    await page.keyboard.press("Enter");
    const group = (name: string | RegExp) => menu(page).getByRole("tab", { name });
    await group("Charts").focus();
    await page.keyboard.press("ArrowDown");
    await expect(group("Instruments")).toBeFocused();
    await expect(page.getByRole("tabpanel", { name: "Instruments" })).toBeVisible();
    await page.keyboard.press("Home");
    await expect(group("Guides")).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(group("Layout")).toBeFocused();
    await expect(group("Layout")).toHaveAttribute("aria-selected", "true");
    // One stop for all the groups. What's in the one that's shown comes next.
    await pages(page).getByRole("link", { name: "Splitter" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Splitter");
    await expect(page.locator("#main")).toBeFocused();
  });

  test("a screen reader hears what it is, where you are and what else there is", async ({ page }) => {
    await visit(page, "/components/overlaps/");
    await expect(page.getByRole("button", { name: "Open the menu" })).toHaveAttribute("aria-haspopup", "dialog");
    await open(page);
    await expect(menu(page)).toMatchAriaSnapshot(`
      - dialog "Menu":
        - searchbox "Find a page"
        - button "Close the menu"
        - navigation "Documentation":
          - tablist "Groups":
            - tab "Guides"
            - tab "Actions"
            - tab "Forms"
            - tab "Content"
            - tab "Charts" [selected]
            - tab "Instruments"
          - tabpanel "Charts":
            - list:
              - listitem:
                - link "Overlaps"
        - navigation "Site":
          - list:
            - listitem:
              - link "Docs"
            - listitem:
              - link "Components"
            - listitem:
              - link "Samples"
            - listitem:
              - link "Themes"
    `);
    // The page behind isn't there to be read.
    expect(await menu(page).evaluate((sheet) => sheet.matches(":modal"))).toBe(true);
  });

  test("going back with it open takes it away, and the page is where it was left", async ({ page }) => {
    await visit(page, "/components/overlaps/");
    await page.evaluate(() => scrollTo(0, 420));
    await open(page);
    await pages(page).getByRole("link", { name: "Web", exact: true }).tap();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Web");
    await expect(menu(page)).toHaveCount(0);
    await open(page);
    await page.goBack();
    await expect(menu(page)).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Overlaps");
    await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(420);
  });

  test("what the bar has no room for is still there: light and dark in the menu, the language with the themes", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await visit(page, "/components/date-input/");
    await open(page);
    await menu(page).getByRole("button", { name: /^Appearance/ }).tap();
    await page.getByRole("menuitemcheckbox", { name: "Dark" }).tap();
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe("dark");
    // The three were over the menu, and only they have gone.
    await expect(page.getByRole("menuitemcheckbox", { name: "Dark" })).toHaveCount(0);
    await expect(menu(page)).toBeVisible();
    await menu(page).getByRole("link", { name: "Themes" }).tap();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Themes");
    const spanish = page.getByRole("radio", { name: "Español" });
    // The page is a little shorter once it's been scrolled that far, and what's under the finger moves away from it.
    await expect(async () => {
      await spanish.tap();
      await expect(spanish).toBeChecked({ timeout: 1000 });
    }).toPass();
    await visit(page, "/components/date-input/");
    await expect(page.locator('[data-demo="Input"]').getByRole("textbox")).toHaveValue("19/02/2027");
  });

  test("a page that's slow to come doesn't hold the menu", async ({ page }) => {
    await visit(page, "/components/overlaps/");
    await open(page);
    let send = () => {};
    const held = new Promise<void>((done) => (send = done));
    await page.route(/\/assets\/.*\.js/, async (route) => {
      await held;
      await route.continue();
    });
    const link = pages(page).getByRole("link", { name: "Crossfilter" });
    await link.tap();
    // It has been heard, though there's nothing to show for it yet.
    await expect(menu(page).locator("[role=tabpanel] [aria-current=page]").or(page.locator("html:not(:has(dialog[open]))"))).toBeVisible();
    await expect(menu(page)).toHaveCount(0);
    // Opened again meanwhile it's for somewhere else, and the page that comes at last leaves it open.
    await open(page);
    send();
    await expect(page.locator("h1")).toHaveText("Crossfilter");
    await expect(pages(page).locator("[aria-current=page]")).toHaveText("Crossfilter");
    await page.waitForTimeout(200);
    await expect(menu(page)).toBeVisible();
    await pages(page).getByRole("link", { name: "Spans" }).tap();
    await expect(page.locator("h1")).toHaveText("Spans");
    await expect(menu(page)).toHaveCount(0);
  });

  test("it passes axe, on the pages and on what's found, light and dark", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "The same rules, and the same page.");
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await visit(page, "/components/overlaps/");
      await open(page);
      const check = async () => expect((await new AxeBuilder({ page }).include("dialog[open]").analyze()).violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(" ")}`)).toEqual([]);
      await check();
      await menu(page).getByRole("searchbox").fill("bar");
      await expect(menu(page).getByRole("list", { name: "Pages found" })).toBeVisible();
      await check();
    }
  });
});

test.describe("under a finger", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "Only Chromium can be told where the fingers are.");
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });

  /** A finger that goes from one place to another in steps, and stays down until it's lifted. */
  const finger = async (page: Page) => {
    const hand = await page.context().newCDPSession(page);
    const send = (type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) => hand.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    return {
      async pull(x: number, y: number, by: number, steps = 10) {
        await send("touchStart", x, y);
        for (let step = 1; step <= steps; step++) {
          await send("touchMove", x, y + (by * step) / steps);
          await page.evaluate(() => new Promise(requestAnimationFrame));
        }
      },
      lift: () => send("touchEnd"),
    };
  };

  test("everything in it is as high as a finger needs", async ({ page }) => {
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 568 });
      await visit(page, "/components/overlaps/");
      await open(page);
      const heights = await menu(page).locator("a, [role=tab], [data-sheet-handle] > :has(input), [data-sheet-handle] > button").evaluateAll((all) => all.filter((each) => !each.hasAttribute("data-sheet-grabber") && each.getClientRects().length).map((each) => [each.getAttribute("aria-label") ?? each.textContent, Math.round(each.getBoundingClientRect().height)] as const));
      expect(heights.length).toBeGreaterThan(30);
      expect(heights.filter(([, height]) => height < 44)).toEqual([]);
      // Nothing in it is cut off, and none of it scrolls sideways.
      expect(await menu(page).evaluate((sheet) => [...sheet.querySelectorAll<HTMLElement>("a, [role=tab], [role=tabpanel], [role=tablist]")].filter((each) => each.scrollWidth > each.clientWidth).map((each) => each.textContent))).toEqual([]);
    }
  });

  test("pulled down by a list that's at its start, the menu follows and goes", async ({ page }) => {
    await visit(page, "/components/overlaps/");
    await open(page);
    await menu(page).getByRole("tab", { name: "Forms" }).tap();
    await opened(page);
    const [hand, rest] = [await finger(page), await top(page)];
    await hand.pull(250, 260, 160);
    expect(await top(page)).toBeGreaterThan(rest + 120);
    // Held still and let go of there, it hasn't gone half-way: it comes back, and nothing has been pressed.
    await page.waitForTimeout(120);
    await hand.lift();
    await expect.poll(() => top(page)).toBe(rest);
    await expect(page.getByRole("tabpanel", { name: "Forms" })).toBeVisible();
    await expect(page).toHaveURL(/overlaps/);
    await hand.pull(250, 200, 420);
    await hand.lift();
    await expect(menu(page)).toHaveCount(0);
    await expect(page).toHaveURL(/overlaps/);
  });

  test("a list that isn't at its start scrolls, and the menu stays", async ({ page }) => {
    await visit(page, "/components/overlaps/");
    await open(page);
    const [hand, rest] = [await finger(page), await top(page)];
    const scrolled = () => pages(page).evaluate((list) => list.scrollTop);
    const before = await scrolled();
    expect(before).toBeGreaterThan(60);
    await hand.pull(250, 260, 80);
    await expect.poll(scrolled).toBeLessThan(before - 40);
    expect(await top(page)).toBe(rest);
    await hand.lift();
    // Nor does pulling up from its start do anything but scroll it.
    await menu(page).getByRole("tab", { name: "Forms" }).tap();
    await opened(page);
    await hand.pull(250, 400, -120);
    await expect.poll(scrolled).toBeGreaterThan(60);
    expect(await top(page)).toBe(rest);
    await hand.lift();
  });
});

test("a list only fades where there's more of it", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await visit(page, "/docs/start/");
  test.skip(!(await page.evaluate(() => CSS.supports("animation-timeline: scroll()"))), "It's cut clean here.");
  const list = page.locator("[data-docs-nav]");
  const fades = () => list.evaluate(async (each) => {
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    return ["start", "end"].map((side) => parseFloat(getComputedStyle(each).getPropertyValue(`--bisel-fade-${side}`)));
  });
  expect(await fades()).toEqual([0, 24]);
  await list.evaluate((each) => each.scrollTo(0, 300));
  expect(await fades()).toEqual([24, 24]);
  await list.evaluate((each) => each.scrollTo(0, each.scrollHeight));
  expect(await fades()).toEqual([24, 0]);
});

test("where the list stands at the side there's no menu, and one that's open goes", async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 800 });
  await visit(page, "/components/overlaps/");
  await page.getByRole("button", { name: "Open the menu" }).click();
  await expect(menu(page)).toBeVisible();
  // It has the edge of the window here, and the page is still beside it.
  expect((await menu(page).boundingBox())!.width).toBeLessThan(400);
  // The same pages, in the same order, as in the list at the side.
  const all: (string | null)[] = [];
  for (const group of await menu(page).getByRole("tab").all()) {
    await group.click();
    await expect(group).toHaveAttribute("aria-selected", "true");
    all.push(...(await pages(page).last().getByRole("link").evaluateAll((links) => links.map((link) => link.getAttribute("href")))));
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(menu(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open the menu" })).toBeHidden();
  const side = page.getByRole("navigation", { name: "Documentation" });
  await expect(side.locator("[aria-current=page]")).toHaveText("Overlaps");
  expect(await side.getByRole("link").evaluateAll((links) => links.map((link) => link.getAttribute("href")))).toEqual(all);
});
