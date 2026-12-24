import { expect, test, type Page } from "@playwright/test";

import { defaultTheme, themeCode } from "../src/lib/theme.js";

const open = async (page: Page, path = "/themes/") => {
  await page.goto(`/bisel${path}`);
  await page.locator("html[data-ready]").waitFor();
};
const knob = (page: Page, name: string) => page.evaluate((each) => getComputedStyle(document.documentElement).getPropertyValue(`--bisel-${each}`).trim(), name);
const code = (page: Page) => page.locator("[data-code]").innerText();
const dot = (page: Page, name: string) => page.getByRole("group", { name: "Colour wheel" }).getByRole("slider", { name });
/** Where an element's middle is. */
const middle = async (page: Page, name: string) => {
  const box = (await dot(page, name).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
/** Until one theme has finished turning into the next. On the way its paper is a number; at the end it can be the main colour's. */
const settled = (page: Page) => expect.poll(async () => (await knob(page, "radius-control")) + (await knob(page, "hue"))).toMatch(/^(999|10|5|0)px\d+$/);

test("the main colour is dragged round the wheel, and the others keep their distance", async ({ page }) => {
  await open(page);
  const wheel = (await page.getByRole("group", { name: "Colour wheel" }).boundingBox())!;
  const [cx, cy] = [wheel.x + wheel.width / 2, wheel.y + wheel.height / 2];
  const from = await middle(page, "Main colour");
  const highlight = await middle(page, "Highlight");
  await page.mouse.move(from.x + 3, from.y - 2);
  await page.mouse.down();
  // To the right of the middle: a quarter of a turn from the top.
  await page.mouse.move(cx + 90, cy + 4, { steps: 8 });
  await expect(dot(page, "Main colour")).toHaveAttribute("aria-valuenow", /^9[2-6]$/);
  // It stays under the pointer where it was taken.
  const now = await middle(page, "Main colour");
  expect(Math.hypot(now.x - (cx + 87), now.y - (cy + 6))).toBeLessThan(5);
  await page.mouse.up();
  expect(await knob(page, "highlight-turn")).toBe("60");
  const moved = await middle(page, "Highlight");
  expect(Math.hypot(moved.x - highlight.x, moved.y - highlight.y)).toBeGreaterThan(60);
  await expect(dot(page, "Highlight")).toHaveAttribute("aria-valuetext", /green, turned 60 degrees/);
  // A drag is one step, however many colours it went through.
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(dot(page, "Main colour")).toHaveAttribute("aria-valuenow", "241");
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});

test("the highlight is turned by hand, and stops at the rules on its way", async ({ page }) => {
  await open(page);
  const wheel = (await page.getByRole("group", { name: "Colour wheel" }).boundingBox())!;
  const [cx, cy] = [wheel.x + wheel.width / 2, wheel.y + wheel.height / 2];
  const from = await middle(page, "Highlight");
  const at = (degrees: number) => [cx + Math.sin((degrees * Math.PI) / 180) * 100, cy - Math.cos((degrees * Math.PI) / 180) * 100] as const;
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(...at(241 + 123), { steps: 6 });
  await page.mouse.up();
  await expect(dot(page, "Highlight")).toHaveAttribute("aria-valuenow", "120");
  expect(await knob(page, "hue")).toBe("241");
  expect(await knob(page, "third-turn")).toBe("180");
  // Its own angles, until they're the angles of a rule.
  await expect(page.getByRole("radiogroup", { name: "Harmony" }).getByRole("radio", { checked: true })).toHaveCount(0);
  await page.getByRole("radiogroup", { name: "Harmony" }).getByRole("radio", { name: "Triangle" }).check();
  await expect.poll(() => knob(page, "third-turn")).toBe("240");
});

test("the wheel is worked from the keyboard", async ({ page }) => {
  await open(page);
  await dot(page, "Main colour").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  await expect(dot(page, "Main colour")).toHaveAttribute("aria-valuetext", "blue, 252 degrees, strength 0.11");
  await page.keyboard.press("ArrowDown");
  await expect(dot(page, "Main colour")).toHaveAttribute("aria-valuetext", "blue, 252 degrees, strength 0.105");
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowRight");
  await expect(dot(page, "Highlight")).toHaveAttribute("aria-valuenow", "65");
});

test("shuffling leaves what's locked alone, and can be undone and done again", async ({ page }) => {
  await open(page);
  const first = await code(page);
  await page.getByRole("button", { name: "Keep the main colour when shuffling" }).click();
  await page.getByRole("button", { name: "Keep the edge when shuffling" }).click();
  const seen = new Set([first]);
  for (let index = 0; index < 4; index++) {
    await page.getByRole("button", { name: "Shuffle", exact: true }).click();
    seen.add(await code(page));
    await expect(dot(page, "Main colour")).toHaveAttribute("aria-valuenow", "241");
    await expect(page.getByRole("radiogroup", { name: "Edge" }).getByRole("radio", { name: "Bevel" })).toBeChecked();
  }
  expect(seen.size).toBeGreaterThan(3);
  const last = await code(page);
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => code(page)).not.toBe(last);
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect.poll(() => code(page)).toBe(last);
});

test("one theme turns into the next instead of jumping", async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const all: number[] = ((window as unknown as { hues: number[] }).hues = []);
    new MutationObserver(() => all.push(Number(document.documentElement.style.getPropertyValue("--bisel-hue")))).observe(document.documentElement, { attributeFilter: ["style"] });
  });
  await page.getByRole("button", { name: /Marea/ }).click();
  await settled(page);
  const hues = await page.evaluate(() => (window as unknown as { hues: number[] }).hues);
  expect(hues.at(-1)).toBe(205);
  // How many steps there are is up to how fast the machine draws. That there are some isn't.
  expect(new Set(hues.filter((hue) => hue > 205.5 && hue < 240.5)).size).toBeGreaterThan(1);
  expect(hues.every((hue, index) => !index || hue <= hues[index - 1])).toBe(true);
});

test("a theme is still there after a reload, before anything is painted", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: /Musgo/ }).click();
  await settled(page);
  const mine = await code(page);
  await expect.poll(() => new URL(page.url()).searchParams.get("theme")).toBe(mine);
  // On another page, with the address bare, and before the script has come.
  await page.route("**/*.js", (route) => route.abort());
  await page.goto("/bisel/components/button/");
  expect(await knob(page, "hue")).toBe("138");
  expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain("Georgia");
});

test("a code brings a theme to someone else", async ({ page, browser }) => {
  await open(page);
  await page.getByRole("button", { name: /Imprenta/ }).click();
  await settled(page);
  const theirs = await code(page);
  const looks = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const canvas = await looks();

  const context = await browser.newContext();
  const other = await context.newPage();
  await open(other);
  // Pasted, in small letters.
  await other.getByRole("button", { name: "Share" }).click();
  await other.getByRole("textbox", { name: "Got a code?" }).fill(theirs.slice(0, 8));
  await other.keyboard.press("Enter");
  await expect(other.getByText("That isn’t a whole code")).toBeVisible();
  await other.getByRole("textbox", { name: "Got a code?" }).fill(theirs.toLowerCase());
  await expect.poll(() => code(other)).toBe(theirs);
  await expect.poll(() => other.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(canvas);
  await context.close();
});

test("a link is only tried on, until it's kept", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: /Barro/ }).click();
  await settled(page);
  const mine = await code(page);
  await page.goto("about:blank");
  await open(page, "/themes/?theme=46Z0T-0H259-51T2X");
  await expect(page.locator("html")).not.toHaveAttribute("data-waiting");
  await expect(page.getByText("You’re trying on the theme from the link")).toBeVisible();
  expect(await knob(page, "hue")).toBe("241");
  expect(await page.evaluate(() => (JSON.parse(localStorage.getItem("bisel-site-theme")!) as { code: string }).code)).toBe(mine);
  await page.getByRole("button", { name: "Back to mine" }).click();
  await expect.poll(() => code(page)).toBe(mine);
  await expect(page.getByText("You’re trying on the theme from the link")).toBeHidden();
});

test("a sample can be opened in a theme, and goes back to its own", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: /Chicle/ }).click();
  await settled(page);
  await page.getByRole("link", { name: "Bank" }).click();
  await page.getByRole("button", { name: "Your theme" }).click();
  expect(await knob(page, "hue")).toBe("350");
  await page.getByRole("radio", { name: "Its own look" }).check({ force: true });
  await expect.poll(() => knob(page, "hue")).toBe("300");
  // The address says no more than what's true.
  expect(new URL(page.url()).search).toBe("");
});

test("the samples wear your theme once you say so, from one to the next and after a reload", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  await open(page);
  await page.getByRole("button", { name: /Chicle/ }).click();
  await settled(page);
  await page.goto("/bisel/samples/");
  await page.locator("html[data-ready]").waitFor();
  await page.getByRole("radio", { name: "Your theme" }).check({ force: true });
  await page.getByRole("link", { name: "Nido" }).click();
  await expect(page.getByRole("button", { name: "Your theme" })).toBeVisible();
  await expect.poll(() => knob(page, "hue")).toBe("350");
  await page.getByRole("navigation", { name: "Samples" }).getByRole("link", { name: "Tern" }).click();
  await expect(page.getByRole("link", { name: "Tern" })).toHaveAttribute("aria-current", "page");
  await expect.poll(() => knob(page, "hue")).toBe("350");
  await page.reload();
  await page.locator("html[data-ready]").waitFor();
  await expect.poll(() => knob(page, "hue")).toBe("350");
  // Changed from the sample itself, it's the same theme everywhere.
  await page.getByRole("button", { name: "Your theme" }).click();
  await page.getByRole("slider", { name: "Main colour" }).fill("120");
  await expect.poll(() => knob(page, "hue")).toBe("120");
  await page.getByRole("radio", { name: "Its own look" }).check({ force: true });
  await expect.poll(() => knob(page, "hue")).toBe("300");
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Bisel, all samples" }).click();
  await expect.poll(() => knob(page, "hue")).toBe("120");
  await expect(page.getByRole("radio", { name: "Their own look" })).toBeChecked();
  expect(errors).toEqual([]);
});

test("a sample someone sent wears their theme, and it can become yours", async ({ page }) => {
  await page.goto(`/bisel/samples/shop/?theme=${themeCode({ ...defaultTheme, hue: 10 })}`);
  await page.locator("html[data-ready]").waitFor();
  await expect.poll(() => knob(page, "hue")).toBe("10");
  await page.getByRole("button", { name: "Theme from the link" }).click();
  await expect(page.getByRole("radiogroup", { name: "What it wears" }).getByRole("radio")).toHaveCount(3);
  await page.getByRole("button", { name: "Make it yours" }).click();
  await expect(page.getByRole("button", { name: "Your theme" })).toBeVisible();
  expect(new URL(page.url()).search).toBe("");
  await page.reload();
  await expect.poll(() => knob(page, "hue")).toBe("10");
});

test("a highlight that would read as wrong says so, and steps aside", async ({ page }) => {
  await open(page);
  const field = page.getByRole("textbox", { name: "From a brand colour" });
  // A blue whose neighbour at 60 degrees is fine, turned until its opposite is red.
  await field.fill("#00838f");
  await page.getByRole("radiogroup", { name: "Harmony" }).getByRole("radio", { name: "Opposite" }).check();
  await expect(page.getByText("The highlight is close to the red that means wrong")).toBeVisible();
  await page.getByRole("button", { name: "Turn it clear" }).click();
  await expect(page.getByText(/The highlight is close to/)).toBeHidden();
});
