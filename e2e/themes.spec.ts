import { expect, test, type Page } from "@playwright/test";

import { defaultTheme, themeCode } from "../src/lib/theme.js";

const open = async (page: Page, path = "/themes/") => {
  await page.goto(`/bisel${path}`);
  await page.locator("html[data-ready]").waitFor();
};
/** As it's worn by what's seen: under a hand that's before the page itself does. */
const knob = (page: Page, name: string) => page.evaluate((each) => getComputedStyle(document.querySelector("header[data-dressed]") ?? document.documentElement).getPropertyValue(`--bisel-${each}`).trim(), name);
const code = (page: Page) => page.locator("[data-code]").innerText();
const dot = (page: Page, name: string) => page.getByRole("group", { name: "Colour wheel" }).getByRole("slider", { name });
/** Where an element's middle is. */
const middle = async (page: Page, name: string) => {
  const box = (await dot(page, name).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
/** Until what's seen is dressed in what was chosen. */
const dressed = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(() => {
        const { vars } = JSON.parse(localStorage.getItem("bisel-site-theme") ?? "{}") as { vars?: Record<string, string> };
        const { style } = document.querySelector<HTMLElement>("header[data-dressed]") ?? document.documentElement;
        return Boolean(vars) && Object.entries(vars!).every(([name, value]) => style.getPropertyValue(name) === value);
      }),
    )
    .toBe(true);
/** And all the rest of the page as well, and the picture of what it wore before has gone. */
const settled = async (page: Page) => {
  await dressed(page);
  await expect(page.locator("[data-dressed]")).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveAttribute("data-melting");
};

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
  // It stays under the pointer where it was taken, as soon as the page is painted.
  await expect
    .poll(async () => {
      const now = await middle(page, "Main colour");
      return Math.hypot(now.x - (cx + 87), now.y - (cy + 6));
    })
    .toBeLessThan(5);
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

type Seen = { hues: string[]; faded: number };
test("one theme fades into the next, and the page is dressed only once for it", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await open(page);
  await page.evaluate(() => {
    const seen: Seen = ((window as unknown as { seen: Seen }).seen = { hues: [], faded: 0 });
    new MutationObserver((changes) => {
      const root = document.documentElement;
      const hue = root.style.getPropertyValue("--bisel-hue");
      if (seen.hues.at(-1) !== hue) seen.hues.push(hue);
      if (changes.some(({ attributeName }) => attributeName === "data-melting") && "melting" in root.dataset) seen.faded++;
    }).observe(document.documentElement, { attributeFilter: ["style", "data-melting"] });
  });
  const seen = () => page.evaluate(() => ({ ...(window as unknown as { seen: Seen }).seen, able: "startViewTransition" in document }));
  await page.getByRole("button", { name: /Marea/ }).click();
  await settled(page);
  const once = await seen();
  // From blue straight to sea water: every colour on the way would be one more time that everything's worked out.
  expect(once.hues.at(-1)).toBe("205");
  expect(once.hues.filter((hue) => hue && hue !== "241")).toEqual(["205"]);
  expect(once.faded).toBe(once.able ? 1 : 0);
  // One on top of another, the last one wins and nobody complains.
  for (let index = 0; index < 4; index++) await page.getByRole("button", { name: "Shuffle", exact: true }).click();
  await page.getByRole("button", { name: /Musgo/ }).click();
  await settled(page);
  expect(await knob(page, "hue")).toBe("138");
  expect(errors).toEqual([]);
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

for (const [size, viewport] of Object.entries({ "a laptop": { width: 1280, height: 800 }, "a phone": { width: 390, height: 844 } })) test(`over a sample, light and dark can be read and chosen on ${size}`, async ({ page }) => {
  await page.setViewportSize(viewport);
  await page.emulateMedia({ colorScheme: "dark" });
  await open(page, "/samples/detent/");
  const button = page.getByRole("button", { name: /^Appearance/ });
  // One of the small ones in the bar. What opens from it isn't.
  expect((await button.boundingBox())!.width).toBeLessThanOrEqual(40);
  await button.click();
  for (const name of ["System", "Light", "Dark"]) {
    const words = page.getByRole("menuitemcheckbox", { name }).getByText(name, { exact: true });
    await expect.poll(async () => (await words.boundingBox())!.width, { message: `${name} has room` }).toBeGreaterThan(40);
  }
  await page.getByRole("menuitemcheckbox", { name: "Light" }).click();
  await expect(page.getByRole("button", { name: "Appearance: Light" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "light");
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

/** Fifteen letters and two dashes for a quiet theme, twenty and three for a loud one. */
const quiet = 17;
const loud = 23;

test("a shuffle is as loud as it's asked to be", async ({ page }) => {
  await open(page);
  const how = page.getByRole("radiogroup", { name: "How loud a shuffle can be" }).first();
  for (const [name, length] of [["Loud", loud], ["Quiet", quiet]] as const) {
    await how.getByRole("radio", { name }).check();
    for (let index = 0; index < 5; index++) {
      await page.getByRole("button", { name: "Shuffle", exact: true }).click();
      expect(await code(page), name).toHaveLength(length);
    }
  }
});

test("a theme is made of glass, and what floats does something to what's behind it", async ({ page }) => {
  await open(page);
  const behind = () => page.locator(".themes-bar").evaluate((element) => getComputedStyle(element).backdropFilter);
  expect(await behind()).toBe("none");
  const made = page.getByRole("radiogroup", { name: "Material" });
  await made.getByRole("radio", { name: "Glass" }).check();
  await expect.poll(() => knob(page, "clear")).toBe("1");
  expect(await behind()).toMatch(/^blur\(.+contrast/);
  expect(await code(page)).toHaveLength(loud);
  // Bent at its edge where a browser can, and good glass everywhere else.
  await made.getByRole("radio", { name: "Liquid" }).check();
  await expect.poll(() => knob(page, "bend")).toBe("1");
  expect(await behind()).toMatch(/^blur\(.+contrast/);
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(behind).toBe("none");
  expect(await code(page)).toHaveLength(quiet);
});

test("the light is moved with the arrows, and shadows fall the other way", async ({ page }) => {
  await open(page);
  /** How far the shadows of a card reach to the right, less how far to the left. */
  const lean = () =>
    page.locator(".themes-rest .lifted").first().evaluate((element) => {
      const falls = getComputedStyle(element).boxShadow.split(/,(?![^(]*\))/).filter((each) => !each.includes("inset"));
      return falls.reduce((sum, each) => sum + Number.parseFloat(/(-?[\d.]+)px/.exec(each.replace(/\([^)]*\)/g, ""))![1]), 0);
    });
  expect(await lean()).toBe(0);
  const sun = page.getByRole("slider", { name: "Where the light stands" });
  await sun.focus();
  await page.keyboard.press("ArrowRight");
  await expect(sun).toHaveAttribute("aria-valuetext", "A little to the right");
  await page.keyboard.press("End");
  await expect(sun).toHaveAttribute("aria-valuetext", "Low on the right");
  await expect.poll(lean).toBeLessThan(-3);
  await page.getByRole("radiogroup", { name: "Shadows" }).getByRole("radio", { name: "Long" }).check();
  await expect.poll(lean).toBeLessThan(-30);
});

/** The sky the sun is in, brought into view, and where in it a given place of the sun is. */
const sky = async (page: Page) => {
  const sun = page.getByRole("slider", { name: "Where the light stands" });
  // What's off screen isn't laid out until it's near, so the first look only gets close.
  await expect(async () => {
    await sun.evaluate((element) => element.scrollIntoView({ block: "center" }));
    const { y, height } = (await sun.boundingBox())!;
    expect(Math.abs(y + height / 2 - page.viewportSize()!.height / 2)).toBeLessThan(60);
  }).toPass();
  const box = (await sun.boundingBox())!;
  const shown = () => sun.evaluate((element) => Number(getComputedStyle(element.parentElement!).getPropertyValue("--bisel-sun")));
  return { sun, shown, at: (place: number): [number, number] => [box.x + box.width * (0.5 + 0.42 * place), box.y + 60] };
};

test("a press doesn't wait for one theme to have faded into the next", async ({ page }) => {
  await open(page);
  // So slow that whoever presses is always in the middle of it.
  await page.addStyleTag({ content: "::view-transition-old(root), ::view-transition-new(root) { animation-duration: 30s !important }" });
  /** With the mouse and nothing else: Playwright's own click waits until there's something under it. */
  const press = async (role: "button" | "radio", name: string) => {
    const box = (await page.getByRole(role, { name, exact: true }).first().boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };
  const seen = new Set([await code(page)]);
  for (let index = 0; index < 4; index++) {
    await press("button", "Shuffle");
    await dressed(page);
    seen.add(await code(page));
  }
  expect(seen.size).toBe(5);
  await press("radio", "Loud");
  await expect(page.getByRole("radio", { name: "Loud", exact: true }).first()).toBeChecked();
});

test("the sun goes with the hand from the first pixel, and settles on a quarter", async ({ page }) => {
  await open(page);
  const { sun, shown, at } = await sky(page);
  const [x, y] = at(0);
  // Taken a little beside it, that's how far from the hand it stays.
  await page.mouse.move(x + 7, y);
  await page.mouse.down();
  expect(await shown()).toBe(0);
  const wide = at(1)[0] - x;
  for (const far of [2, 4, 6]) {
    await page.mouse.move(x + 7 + far, y);
    await expect.poll(shown).toBeCloseTo(far / wide, 2);
  }
  // Not a place a theme can hold, so it isn't one yet. The page is lit from there all the same.
  await expect(sun).toHaveValue("0");
  await expect.poll(async () => Number(await knob(page, "sun"))).toBeCloseTo(6 / wide, 2);
  await page.mouse.move(x + 7 + wide * 0.7, y, { steps: 6 });
  await page.waitForTimeout(150);
  await page.mouse.up();
  await expect.poll(shown).toBe(0.75);
  await expect(sun).toHaveAttribute("aria-valuetext", "Far to the right");
  await expect.poll(() => knob(page, "sun")).toBe("0.75");
  // However far it went, it's one step.
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(sun).toHaveValue("0");
  await expect.poll(shown).toBe(0);
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});

test("long shadows need a low sun, so they bring one", async ({ page }) => {
  await open(page);
  const cast = page.getByRole("radiogroup", { name: "Shadows" });
  const { sun } = await sky(page);
  await cast.getByRole("radio", { name: "Long" }).check();
  await expect.poll(async () => Math.abs(Number(await sun.inputValue()))).toBe(0.75);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(sun).toHaveValue("0");
  await expect(cast.getByRole("radio", { name: "Soft" })).toBeChecked();
  // One that's low already stays where it is.
  await sun.focus();
  await page.keyboard.press("Home");
  await cast.getByRole("radio", { name: "Long" }).check();
  await expect(sun).toHaveValue("-1");
});

test("there's nothing to blur behind something solid", async ({ page }) => {
  await open(page);
  const blur = page.getByRole("slider", { name: "Blur" });
  await expect(blur).toBeDisabled();
  await page.getByRole("radiogroup", { name: "Material" }).getByRole("radio", { name: "Frosted" }).check();
  await expect(blur).toBeEnabled();
});

test("liquid bends what's behind its edges inwards, and leaves the middle alone", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Only Chromium can bend what's behind something. The others have glass.");
  await open(page);
  // Behind it, a picture in which every pixel says where it is. What's seen through the pane then says where it came from.
  const [left, top, wide, high] = [50, 50, 300, 200];
  await page.evaluate(
    ([left, top, wide, high]) => {
      const canvas = Object.assign(document.createElement("canvas"), { width: 512, height: 512 });
      canvas.style.cssText = "position:fixed;left:0;top:0;z-index:2147483646";
      const context = canvas.getContext("2d")!;
      const picture = context.createImageData(512, 512);
      for (let index = 0; index < 512 * 512; index++) picture.data.set([(index % 512) & 255, (index >> 9) & 255, ((index % 512) >> 8) * 128 + (index >> 17) * 32, 255], index * 4);
      context.putImageData(picture, 0, 0);
      const pane = document.createElement("div");
      // The lens and nothing else: no blur, no tone.
      pane.style.cssText = `position:fixed;z-index:2147483647;left:${left}px;top:${top}px;width:${wide}px;height:${high}px;backdrop-filter:${getComputedStyle(document.documentElement).getPropertyValue("--bisel-lens")}`;
      document.body.append(canvas, pane);
    },
    [left, top, wide, high],
  );
  const shot = (await page.screenshot({ scale: "css" })).toString("base64");
  /** How far to the right, and how far down, what's seen at each place comes from. */
  const moved = await page.evaluate(
    async ([shot, places]) => {
      const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${shot}`)).blob());
      const context = new OffscreenCanvas(picture.width, picture.height).getContext("2d")!;
      context.drawImage(picture, 0, 0);
      return places.map(([x, y]) => {
        const [red, green, blue] = context.getImageData(x, y, 1, 1).data;
        return [red + (blue >> 7) * 256 - x, green + ((blue >> 5) & 1) * 256 - y];
      });
    },
    [shot, [[left + wide / 2, top + high / 2], [left + 2, top + high / 2], [left + wide - 3, top + high / 2], [left + wide / 2, top + 2], [left + wide / 2, top + high - 3], [left + 30, top + high / 2]]] as const,
  );
  const [middle, start, end, above, below, inside] = moved;
  expect(Math.max(...middle.map(Math.abs), ...inside.map(Math.abs))).toBeLessThanOrEqual(1);
  expect(start[0]).toBeGreaterThan(15);
  expect(end[0]).toBeLessThan(-15);
  expect(above[1]).toBeGreaterThan(15);
  expect(below[1]).toBeLessThan(-15);
  // And as far on one side as on the other.
  expect(Math.abs(start[0] + end[0])).toBeLessThan(4);
  expect(Math.abs(above[1] + below[1])).toBeLessThan(4);
});

test("what's lit gives light, and only once it's asked to", async ({ page }) => {
  await open(page);
  const shuffle = page.getByRole("button", { name: "Shuffle", exact: true });
  /** The softest of its shadows. */
  const reach = () =>
    shuffle.evaluate((element) =>
      Math.max(
        ...getComputedStyle(element)
          .boxShadow.split(/,(?![^(]*\))/)
          .map((each) => Number.parseFloat(each.replace(/\([^)]*\)/g, "").match(/-?[\d.]+px/g)?.[2] ?? "0")),
      ),
    );
  expect(await reach()).toBeLessThan(12);
  const glow = page.getByRole("slider", { name: "Glow from what’s lit" });
  await glow.focus();
  await page.keyboard.press("End");
  await expect(glow).toHaveAttribute("aria-valuetext", "Blazing, 2×");
  await expect.poll(reach).toBeGreaterThan(80);
});

test("asking for less wins over any theme", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: /Abismo/ }).click();
  await expect.poll(() => knob(page, "clear")).toBe("1");
  expect(await knob(page, "lively")).toBe("1");
  await page.emulateMedia({ reducedMotion: "reduce", contrast: "more" });
  expect(await knob(page, "lively")).toBe("0");
  expect(await knob(page, "clear")).toBe("0");
  expect(await page.locator(".themes-bar").evaluate((element) => getComputedStyle(element).backdropFilter)).toBe("none");
  // Nothing shines on somebody's own colours. Safari has none to ask for.
  await page.emulateMedia({ reducedMotion: null, contrast: null, forcedColors: "active" });
  if (await page.evaluate(() => matchMedia("(forced-colors: active)").matches)) {
    expect(await knob(page, "glow")).toBe("0");
    expect(await knob(page, "clear")).toBe("0");
  }
});
