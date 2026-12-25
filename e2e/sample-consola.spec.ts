import { expect, test, type Locator, type Page } from "@playwright/test";

/** Straight to a place of it. `pace` is how much quicker its own clock goes: nobody has time to wait for a download here. */
const open = async (page: Page, hash = "#shelf", pace = 1) => {
  await page.goto(`/bisel/samples/consola/${pace > 1 ? `?pace=${pace}` : ""}${hash}`);
  await page.locator("html[data-ready]").waitFor();
};
const light = (page: Page) => page.locator(":focus");
const chosen = (page: Page) => page.locator(".con-shelf [aria-current]");
const hand = (page: Page) => page.getByRole("dialog", { name: /in your hand$/ });
const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
/** As if they'd left it like this: who sits there, what's in the queue. */
const remember = (page: Page, more: object = {}, vera: object = {}) => page.addInitScript((save) => localStorage.getItem("bisel-consola") ?? localStorage.setItem("bisel-consola", save), JSON.stringify({ version: 1, started: true, who: "vera", jobs: [], players: { vera: { last: "home", ...vera } }, ...more }));
/** All of the ring that's drawn, or nothing while it's out. */
const ring = (page: Page) => page.locator(".con-ring").evaluate((ring) => {
  if (!ring.hasAttribute("data-shown")) return null;
  const all = [...ring.children].map((part) => part.getBoundingClientRect());
  const [left, top, right, bottom] = [Math.min(...all.map((each) => each.left)), Math.min(...all.map((each) => each.top)), Math.max(...all.map((each) => each.right)), Math.max(...all.map((each) => each.bottom))];
  return { left, top, right, bottom };
});

test("the first evening can be skipped, somebody sits down, and next time it knows them", async ({ page }) => {
  // How often the whole page has faded into another colour since it was loaded.
  await page.addInitScript(() => {
    Object.assign(window, { fades: 0 });
    const start = document.startViewTransition?.bind(document);
    if (start) document.startViewTransition = ((...how: Parameters<typeof start>) => ((window as unknown as { fades: number }).fades++, start(...how))) as typeof start;
  });
  await open(page, "");
  await expect(page.getByRole("heading", { name: "Consola" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Skip" })).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.getByRole("heading", { name: "Who’s playing?" })).toBeVisible();
  // The light is on somebody, and stays on whoever it's moved to while the room changes round them.
  await expect(light(page)).toHaveAccessibleName(/^Vera/);
  const before = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--bisel-hue"));
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(light(page)).toHaveAccessibleName(/^Nan/);
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--bisel-hue"))).not.toBe(before);
  await expect(light(page)).toHaveAccessibleName(/^Nan/);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: /^Nan\. Somebody else/ })).toBeVisible();
  await expect(light(page)).toHaveAttribute("data-place");
  const hers = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--bisel-hue"));
  await page.reload();
  await expect(page.getByRole("button", { name: /^Nan\. Somebody else/ })).toBeVisible();
  // It's in her colour from the start, and not in somebody else's first.
  expect(await page.evaluate(() => [getComputedStyle(document.documentElement).getPropertyValue("--bisel-hue"), (window as unknown as { fades: number }).fades])).toEqual([hers, 0]);
});

test("the arrows go along the shelf, knock against its end, and never leave the light on nothing", async ({ page }) => {
  await open(page);
  await expect(chosen(page)).toBeVisible();
  const names = await page.locator(".con-shelf button").evaluateAll((all) => all.map((each) => each.getAttribute("aria-label")));
  expect(names.length).toBeGreaterThan(8);
  await expect(light(page)).toHaveAttribute("aria-current", "true");
  const at = names.indexOf(await chosen(page).getAttribute("aria-label"));
  await page.keyboard.press("ArrowRight");
  await expect(light(page)).toHaveAccessibleName(names[at + 1]!);
  for (let steps = names.length; steps > at; steps--) await page.keyboard.press("ArrowRight");
  await expect(light(page)).toHaveAccessibleName(names.at(-1)!);
  await expect(chosen(page)).toHaveAccessibleName(names.at(-1)!);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(names.at(-1)!.split(",")[0]);
  // Down to the machine's own keys, along them, and back up to the same cartridge.
  await page.keyboard.press("ArrowDown");
  await expect(places(page).locator(":focus")).toBeVisible();
  await page.keyboard.press("ArrowUp");
  await expect(light(page)).toHaveAccessibleName(names.at(-1)!);
  // A press on nothing doesn't lose it either.
  await page.mouse.click(900, 200);
  await expect(light(page)).toHaveAccessibleName(names.at(-1)!);
  // A place opens with the light in it, and Escape brings it back to where it was.
  for (const name of ["Trophies", "Shop", "Pictures"]) {
    await places(page).getByRole("button", { name }).press("Enter");
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(page.locator(".con-place :focus")).toBeVisible();
  }
  await page.keyboard.press("Escape");
  await expect(light(page)).toHaveAccessibleName(names.at(-1)!);
  // Whoever clicks twice to be sure doesn't shut what they've opened.
  await page.getByRole("button", { name: "Quick settings" }).dblclick();
  await page.waitForTimeout(500);
  await expect(page.getByRole("dialog", { name: "Quick settings" })).toBeVisible();
});

test("one is taken, turned over, put back, taken again and pushed in, and the machine opens it", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: /^Tern,/ }).click();
  await expect(chosen(page)).toHaveAccessibleName(/^Tern,/);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect(hand(page)).toHaveAccessibleName("Tern, in your hand");
  await expect(light(page)).toHaveText("Play");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(light(page)).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(hand(page)).toHaveCount(0);
  await expect(light(page)).toHaveAccessibleName(/^Tern,/);
  await page.keyboard.press("Enter");
  await expect(light(page)).toHaveText("Play");
  await page.keyboard.press("Enter");
  // While it goes in the light is out: there's nothing where it stood.
  await expect.poll(() => ring(page), { intervals: [30] }).toBeNull();
  await expect(page).toHaveURL(/\/samples\/money\/$/, { timeout: 30_000 });
  // It's still in the slot when they come back.
  await page.goBack();
  await expect(page.getByRole("button", { name: "Take Tern out of the slot" })).toBeVisible();
  await expect(page.locator('.con-held[data-where="slot"]')).toHaveCount(1);
  // And that's where the light is, round as much of it as looks out.
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowRight");
  await expect(light(page)).toHaveAccessibleName(/^Tern,.*in the slot$/);
  await expect(async () => {
    const [drawn, peek] = [await ring(page), (await page.locator('[data-ring-name="slot"]').boundingBox())!];
    for (const [side, value] of [["left", peek.x], ["top", peek.y], ["right", peek.x + peek.width], ["bottom", peek.y + peek.height]] as const) expect(Math.abs(drawn![side] - value)).toBeLessThan(12);
  }).toPass({ timeout: 5000 });
  await page.getByRole("button", { name: "Take Tern out of the slot" }).click();
  await expect(page.locator(".con-held")).toHaveCount(0);
});

test("whoever goes somewhere else has put back what was in their hand", async ({ page }) => {
  await open(page);
  // Before there's a light, Enter is for nobody.
  await expect(light(page)).toHaveAccessibleName(/^Nido,/);
  for (const name of ["Friends", "Shop"]) {
    await page.keyboard.press("Enter");
    await expect(hand(page)).toBeVisible();
    await places(page).getByRole("button", { name }).click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(hand(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Put it back" })).toHaveCount(0);
    await places(page).getByRole("button", { name: "Shelf" }).click();
    await expect(light(page)).toHaveAccessibleName(/^Nido,/);
    await expect(page.locator(".con-held")).toHaveCount(0);
  }
});

test("until it has opened it can be called off, and nobody is torn out of where they went", async ({ page }) => {
  await remember(page);
  await open(page);
  const back = async () => {
    await expect(page.locator(".con-held")).toHaveCount(0, { timeout: 5000 });
    await expect(light(page)).toHaveAccessibleName(/^Nido,/);
  };
  await expect(light(page)).toHaveAccessibleName(/^Nido,/);
  await page.keyboard.press("Enter");
  await expect(light(page)).toHaveText("Play");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(150);
  await page.keyboard.press("Escape");
  await back();
  await page.keyboard.press("Enter");
  await expect(light(page)).toHaveText("Play");
  await page.keyboard.press("Enter");
  // At once: it only takes a second to go in, and a slow machine's mouse needs longer than that.
  await places(page).getByRole("button", { name: "Shop" }).evaluate((key: HTMLElement) => key.click());
  await page.waitForTimeout(3500);
  await expect(page.getByRole("heading", { level: 1, name: "Shop" })).toBeVisible();
  await expect(page).toHaveURL(/#shop$/);
  // It never went in, and nobody says it did.
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /out of the slot$/ })).toHaveCount(0);
});

test("the seal on what's in the hand is foil, whichever pages have been seen before", async ({ page }) => {
  await remember(page);
  await open(page);
  await expect(light(page)).toHaveAccessibleName(/^Nido,/);
  await page.keyboard.press("Enter");
  const foil = hand(page).page().locator(".con-seal > :first-child").first();
  await expect(foil).toBeVisible();
  expect(await foil.evaluate((each: HTMLElement) => each.offsetWidth)).toBeGreaterThan(20);
  expect(await foil.evaluate((each) => getComputedStyle(each).backgroundImage)).toContain("conic-gradient");
});

test("the machine's edge runs the whole shelf, by hand and by key", async ({ page }) => {
  await remember(page);
  await open(page);
  const edge = page.getByRole("slider", { name: "Along the shelf" });
  await expect(edge).toHaveAttribute("aria-valuetext", /^Nido, 4 of \d+$/);
  const count = Number(await edge.getAttribute("aria-valuemax"));
  const [first, last] = [(await edge.locator("i").first().boundingBox())!, (await edge.locator("i").last().boundingBox())!];
  await page.mouse.move(first.x + first.width / 2, first.y + 6);
  await page.mouse.down();
  await expect(edge).toHaveAttribute("aria-valuenow", "1");
  await page.mouse.move(last.x + last.width / 2, last.y + 6, { steps: 12 });
  await expect(edge).toHaveAttribute("aria-valuenow", String(count));
  await page.mouse.up();
  await expect(chosen(page)).toHaveAccessibleName(/^Wrap,/);
  await edge.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(edge).toHaveAttribute("aria-valuetext", `Overhang, ${count - 1} of ${count}`);
  await page.keyboard.press("Home");
  await expect(edge).toHaveAttribute("aria-valuenow", "1");
});

test("a pad does everything the keys do, and shakes in the hand", async ({ page }) => {
  await page.addInitScript(() => {
    const pad = { connected: true, index: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })), vibrationActuator: { playEffect: async () => void (window as unknown as { shook: number }).shook++ } };
    Object.assign(window, { pad, shook: 0 });
    navigator.getGamepads = () => [pad] as unknown as Gamepad[];
  });
  await open(page);
  await expect(chosen(page)).toBeVisible();
  const press = async (button: number) => {
    const set = (down: boolean) => page.evaluate(([button, down]) => void ((window as unknown as { pad: { buttons: { pressed: boolean }[] } }).pad.buttons[button as number].pressed = down as boolean), [button, down] as const);
    await set(true);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    await set(false);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  };
  await page.evaluate(() => dispatchEvent(new Event("gamepadconnected")));
  const before = await chosen(page).getAttribute("aria-label");
  await press(15);
  await expect(chosen(page)).not.toHaveAccessibleName(before!);
  // What it says now is what's written on what they're holding.
  await expect(page.locator(".con-status kbd").first()).toHaveText("A");
  await press(0);
  await expect(hand(page)).toBeVisible();
  await press(3);
  await expect(hand(page).getByRole("button", { name: "Turn it over" })).toHaveAttribute("aria-pressed", "true");
  await press(1);
  await expect(hand(page)).toHaveCount(0);
  await press(9);
  await expect(page.getByRole("dialog", { name: "Quick settings" })).toBeVisible();
  await press(1);
  await expect(page.getByRole("dialog", { name: "Quick settings" })).toBeHidden();
  expect(await page.evaluate(() => (window as unknown as { shook: number }).shook)).toBeGreaterThan(1);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("a thumb throws the shelf along and plays what's there", async ({ page }) => {
    await open(page);
    const title = page.getByRole("heading", { level: 1 });
    const first = await title.textContent();
    const box = (await chosen(page).boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 260, y, { steps: 6 });
    await page.mouse.up();
    await expect(title).not.toHaveText(first!);
    // Let go, it hasn't been pressed: nothing is in the hand.
    await expect(hand(page)).toHaveCount(0);
    await chosen(page).tap();
    await expect(hand(page)).toBeVisible();
    // The way back on a phone is the way out of the hand, by a button that's under the thumb.
    await page.getByRole("button", { name: "Put it back" }).tap();
    await expect(hand(page)).toHaveCount(0);
    for (const name of ["Friends", "Trophies", "Shop", "Pictures", "Queue"]) {
      await places(page).getByRole("button", { name }).tap();
      await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
      for (const width of [320, 390]) {
        await page.setViewportSize({ width, height: 844 });
        await expect.poll(() => page.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll(".con-place, .con-job, .con-friend")].map((each) => each.scrollWidth - each.clientWidth))), { message: `${name} at ${width}` }).toBeLessThanOrEqual(0);
      }
    }
    await page.goBack();
    await expect(chosen(page)).toBeVisible();
    await page.getByRole("button", { name: /^Play / }).tap();
    await expect(page).not.toHaveURL(/consola/, { timeout: 30_000 });
  });
});

test.describe("a small phone", () => {
  test.use({ hasTouch: true });
  for (const [width, height] of [[320, 568], [360, 640], [390, 844]]) {
    test(`what's going on covers nobody and nothing at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      // One comes down at once and is announced, while the other is still on its way.
      await remember(page, { jobs: [{ id: "update", name: "Consola 2.1", size: 184, done: 150, who: "vera" }, { id: "room-stars", name: "No street lamps", size: 340, done: 0, who: "vera" }] });
      await open(page);
      // One that's only just coming, or as good as gone, can't be seen yet and covers nothing. While it changes it goes over the name that's coming back beside it.
      const met = () => page.evaluate(async () => {
        // Until then it moves a little in every picture, however long those take: the same in three of them, it's still.
        for (let [same, before] = [0, ""]; same < 3; ) {
          await new Promise(requestAnimationFrame);
          const body = document.querySelector<HTMLElement>(".con-island .bisel-island-body")!;
          const { x, width } = body.getBoundingClientRect();
          const now = [x, width, body.style.clipPath, document.querySelector(".con-bar[data-said]") !== null].join();
          [same, before] = [now === before ? same + 1 : 0, now];
        }
        const said = [...document.querySelectorAll(".con-island .bisel-island-face")].filter((each) => each.checkVisibility({ visibilityProperty: true }) && Number(getComputedStyle(each).opacity) > 0.2).map((each) => each.getBoundingClientRect()).filter(({ width }) => width > 0);
        return [...document.querySelectorAll(".con-bar button")].filter((each) => {
          const { left, right } = each.getBoundingClientRect();
          return said.some((face) => left < face.right && right > face.left);
        }).map((each) => each.getAttribute("aria-label"));
      });
      const said = page.locator(".con-bar[data-said]");
      await expect(said).toHaveCount(1, { timeout: 15_000 });
      for (let look = 0; look < 4; look++) {
        expect(await met()).toEqual([]);
        await page.waitForTimeout(250);
      }
      await expect(said).toHaveCount(0, { timeout: 15_000 });
      expect(await met()).toEqual([]);
    });
  }

  // The last is what Safari leaves of an iPhone with its tabs showing.
  for (const [width, height] of [[568, 320], [667, 375], [874, 292]]) {
    test(`lying down at ${width} by ${height} there's room for all of it`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await remember(page);
      await open(page);
      const inside = async (what: Locator) => {
        for (const box of await what.evaluateAll((all) => all.map((each) => each.getBoundingClientRect().toJSON()))) {
          expect(box.left).toBeGreaterThanOrEqual(0);
          expect(box.right).toBeLessThanOrEqual(width);
          expect(box.bottom).toBeLessThanOrEqual(height);
        }
      };
      const bar = (await page.locator(".con-me").boundingBox())!;
      expect((await chosen(page).boundingBox())!.y).toBeGreaterThan(bar.y + bar.height / 2);
      await page.keyboard.press("Enter");
      await expect(hand(page)).toBeVisible();
      await inside(hand(page).getByRole("button"));
      await page.keyboard.press("Escape");
      await expect(hand(page)).toHaveCount(0);
      await page.locator(".con-me").click();
      const people = page.locator(".con-person");
      await expect(people).toHaveCount(4);
      await inside(people);
      // Each name is on its own card.
      expect(await people.evaluateAll((all) => all.every((each) => [...each.querySelectorAll("b")].every((name) => name.getBoundingClientRect().bottom < each.getBoundingClientRect().bottom)))).toBe(true);
    });
  }

  test("the light goes up with the sheet that's made larger", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await remember(page);
    await open(page);
    await page.getByRole("button", { name: "Quick settings" }).press("Enter");
    const grip = page.getByRole("dialog", { name: "Quick settings" }).getByRole("button", { name: "Change height" });
    await grip.press("Enter");
    await expect.poll(async () => (await grip.boundingBox())!.y).toBeLessThan(120);
    await expect.poll(async () => Math.abs((await ring(page))!.top - (await grip.boundingBox())!.y)).toBeLessThan(12);
  });

  test("put down, it comes to rest, and asks for nothing until it's touched again", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      const ask = window.requestAnimationFrame.bind(window);
      Object.assign(window, { frames: 0 });
      window.requestAnimationFrame = (then) => ((window as unknown as { frames: number }).frames++, ask(then));
    });
    await remember(page);
    await open(page);
    await expect(chosen(page)).toBeVisible();
    const asked = (milliseconds: number) => page.evaluate(async (milliseconds) => {
      const own = window as unknown as { frames: number };
      const before = own.frames;
      await new Promise((done) => setTimeout(done, milliseconds));
      return own.frames - before;
    }, milliseconds);
    await expect.poll(() => asked(1000), { timeout: 25_000, intervals: [500] }).toBeLessThan(4);
    const frames = () => page.evaluate(() => (window as unknown as { frames: number }).frames);
    const before = await frames();
    await chosen(page).tap();
    await expect(hand(page)).toBeVisible();
    await expect.poll(async () => (await frames()) - before).toBeGreaterThan(8);
  });
});

test("a wall is tried on, bought, comes down the line and hangs", async ({ page }) => {
  await open(page, "#shop", 6);
  await page.getByRole("button", { name: "Hang Contours for a moment" }).click();
  await page.getByRole("button", { name: "Take it down again" }).click();
  const ware = page.getByRole("listitem").filter({ hasText: "Contours" });
  await ware.getByRole("button", { name: "Hold to buy" }).hover();
  await page.mouse.down();
  await expect(ware.getByRole("button", { name: "Hold to buy" })).toHaveCount(0);
  await page.mouse.up();
  // What it cost is gone, and it's there as soon as it has come down.
  await expect(page.getByRole("button", { name: /^Vera\. Somebody else/ })).toContainText("80");
  await ware.getByRole("button", { name: "Use it" }).click();
  await expect(ware.getByRole("button", { name: "In use" })).toBeDisabled();
  // It hangs there the next evening too.
  await open(page, "#shop", 6);
  await expect(page.getByRole("listitem").filter({ hasText: "Contours" }).getByRole("button", { name: "In use" })).toBeVisible();
});

test("friends come when they're asked, or say why not, and it's over when they leave", async ({ page }) => {
  await open(page, "#friends", 5);
  await page.getByRole("button", { name: "Ask Ines along" }).click();
  await page.getByRole("region", { name: "Friends" }).getByRole("button", { name: "Ask Pilar along" }).click();
  await expect(page.getByRole("button", { name: "Show Ines out" })).toBeVisible();
  await expect(page.getByRole("meter", { name: "Ines Falk’s voice" })).toBeVisible();
  const friends = page.getByRole("region", { name: "Friends" });
  await expect(friends.getByText("“After dinner. It’s always after dinner.”")).toBeVisible();
  await expect(friends.getByRole("button", { name: "Ask Pilar along" })).toBeVisible();
  await page.getByRole("button", { name: "Leave", exact: true }).first().click();
  await expect(page.getByText("Nobody to talk to yet")).toBeVisible();
});

test("whoever is playing it already can be asked along from the shelf", async ({ page }) => {
  await remember(page);
  await open(page, "#shelf", 5);
  const pilar = page.getByRole("complementary", { name: "Pilar is playing this" });
  await expect(pilar).toContainText("Turning lights off");
  await pilar.getByRole("button", { name: "Ask Pilar along" }).click();
  await expect(pilar).toContainText("“After dinner. It’s always after dinner.”");
  // Down from there is the shelf again, and along it nobody goes with them.
  await page.keyboard.press("ArrowDown");
  await expect(light(page)).toHaveAccessibleName(/^Nido,/);
  await page.keyboard.press("ArrowRight");
  await expect(pilar).toHaveCount(0);
  // Her button goes away with the light on it. The light is on something else then, and never on nothing.
  await page.keyboard.press("ArrowLeft");
  await expect(pilar).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await expect(pilar).toHaveCount(0);
  await expect(light(page)).toBeVisible();
});

test("two of its own are played in the machine, and it keeps the score", async ({ page }) => {
  await open(page, "#overhang");
  const slab = page.getByRole("button", { name: /^Let it go/ });
  await expect(slab).toBeFocused();
  // Let go whenever, sooner or later it's past the one below.
  await expect(async () => {
    await page.keyboard.press("Space");
    await expect(page.getByRole("dialog", { name: "That’s it" })).toBeVisible({ timeout: 300 });
  }).toPass({ timeout: 15_000 });
  await expect(light(page)).toHaveText("Again");
  await page.keyboard.press("Enter");
  await expect(slab).toBeFocused();
  // It's all there is on the screen: no line goes round that.
  await expect.poll(() => ring(page)).toBeNull();
  await page.keyboard.press("Escape");
  await expect(slab).toHaveCount(0);
  await expect(chosen(page)).toBeVisible();

  await open(page, "#wrap");
  await page.reload();
  const bubble = page.getByRole("button", { name: "Row 1, bubble 1", exact: true });
  await expect(bubble).toBeFocused();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");
  await expect(page.getByText(/^2 of \d+ gone/)).toBeVisible();
});

test("the tower stays on the machine when a phone is turned", async ({ page }) => {
  const [upright, lying] = [{ width: 390, height: 844 }, { width: 844, height: 390 }];
  // Held upright the machine is tall, and goes down to make room for a tower. Lying down it has no need to.
  const down = () => page.locator(".con-home > .con-lower").evaluate((machine) => Math.round(new DOMMatrix(getComputedStyle(machine).transform).f));
  await page.setViewportSize(upright);
  await open(page, "#overhang");
  await expect.poll(down).toBeGreaterThan(60);
  await page.setViewportSize(lying);
  await expect.poll(down).toBe(0);
  await page.setViewportSize(upright);
  await expect.poll(down).toBeGreaterThan(60);
});

test("left alone it plays by itself, and whatever wakes it only wakes it", async ({ page }) => {
  await open(page, "#shelf", 12);
  await expect(page.getByText("Press anything")).toBeVisible({ timeout: 30_000 });
  // It takes one out and turns it round, and in the end it plays.
  await expect(page.locator('.con-held[data-where="hand"]')).toHaveCount(1, { timeout: 15_000 });
  await expect(page.getByText("The machine, on its own")).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press("Enter");
  await expect(page.getByText("Press anything")).toHaveCount(0);
  // The tower is theirs, as it stands, and the press that woke it has let nothing go.
  await expect(page.getByRole("button", { name: /^Let it go/ })).toBeFocused();
  await expect(page.getByRole("dialog", { name: "That’s it" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(light(page)).toHaveAttribute("data-place");
  // Put to bed by whoever has seen enough, at its own pace again.
  await open(page);
  await page.reload();
  await page.getByRole("switch", { name: "Consola" }).or(page.getByRole("button", { name: "Consola", exact: true })).click();
  const night = page.getByRole("dialog", { name: /^Asleep/ });
  await expect(night).toBeVisible();
  await expect(night.locator("time")).toHaveText(/^\d+:\d\d$/);
  await page.keyboard.press("Enter");
  await expect(night).toHaveCount(0);
});

test("with rubbish in its memory it starts from the first evening", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("bisel-consola", '{"version":1,"who":"nobody","players":7'));
  await open(page, "");
  await page.keyboard.press("Space");
  await expect(page.getByRole("heading", { name: "Who’s playing?" })).toBeVisible();
});
