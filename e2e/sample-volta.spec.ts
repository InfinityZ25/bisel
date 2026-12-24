import { expect as sharp, test, type Page } from "@playwright/test";

/** Each place in the car is a file of its own, and a busy machine takes its time over that. */
const expect = sharp.configure({ timeout: 15_000 });
/** The car out of its garage. `?at=` borrows one that's a good way along, `?fast` makes twelve minutes of a minute. */
const open = async (page: Page, where = "") => {
  await page.goto(`/bisel/samples/volta/${where}`);
  await page.locator("html[data-ready]").waitFor();
};
const speed = async (page: Page) => Number(await page.getByRole("meter", { name: "Speed" }).getAttribute("aria-valuenow"));
const doors = (page: Page) => page.getByRole("navigation", { name: "The rest of the car" });
test.slow();
const wide = { width: 1280, height: 800 };
const kept = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("bisel-volta") ?? "null"));

test.describe("at the wheel", () => {
  test.use({ viewport: wide });

  test("it goes for as long as the pedal's held, says nothing more about it, and stands where it was left", async ({ page }) => {
    await open(page);
    await expect(page.getByText("Hold the wide pedal")).toBeVisible();
    const pedal = page.getByRole("button", { name: "Accelerator" });
    await pedal.hover();
    await page.mouse.down();
    await expect.poll(() => speed(page)).toBeGreaterThan(25);
    await page.mouse.up();
    await expect(page.getByText("Hold the wide pedal")).toHaveCount(0);
    // Let go, it slows down by itself and gives some of it back.
    await expect(page.getByText(/^Giving back \d+ kW$/)).toBeAttached();
    await page.locator("body").press("Shift");
    await page.keyboard.down("ArrowDown");
    await expect.poll(() => speed(page)).toBe(0);
    await page.keyboard.up("ArrowDown");
    await expect.poll(async () => (await kept(page))?.at).toBeGreaterThan(10);
    const { at } = await kept(page);
    await page.reload();
    await expect(page.getByRole("button", { name: "Accelerator" })).toBeVisible();
    await expect(page.getByText("Hold the wide pedal")).toHaveCount(0);
    expect((await kept(page)).at).toBeCloseTo(at, 0);
  });

  test("it drives itself to the charger, fills up, and comes to a bill", async ({ page }) => {
    await open(page, "?at=10200&fast");
    await page.getByRole("button", { name: "Let it drive" }).click();
    await expect(page.getByRole("button", { name: "It’s driving" })).toHaveAttribute("aria-pressed", "true");
    const plug = page.getByRole("button", { name: "Plug in at Tamsin Cross" });
    await plug.click({ timeout: 60_000 });
    await expect(page.getByRole("heading", { name: /^(Charging|All done)$/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: "All done" })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText(/^€[1-9]\d*\.\d\d$/).first()).toBeVisible();
    // On the cable it goes nowhere, and says why.
    await page.getByRole("button", { name: "Let it drive" }).click();
    await expect(page.getByText("It’s still plugged in.").first()).toBeAttached();
    await page.getByRole("button", { name: "Unplug" }).click();
    await expect(page.getByRole("heading", { name: "Pell Harbour" })).toBeVisible();
  });

  test("how it drives changes all of it, by hand or by key, and it's kept", async ({ page }) => {
    await open(page);
    const look = () => page.evaluate(() => ["--bisel-hue", "--bisel-round"].map((name) => getComputedStyle(document.documentElement).getPropertyValue(name)).join());
    await expect.poll(look).toMatch(/^\s*128,/);
    const before = await look();
    await page.getByRole("radio", { name: "Storm" }).click();
    await expect.poll(look).not.toBe(before);
    const storm = await look();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("radio", { name: "Glide" })).toBeChecked();
    await expect.poll(look).not.toBe(storm);
    await expect(page.locator("html[data-volta-sweep]")).toHaveCount(0);
    // The light by hand: chosen on the glass's edge, given back in the panel.
    const strip = (await page.locator(".volta-strip").boundingBox())!;
    await page.mouse.move(strip.x + strip.width * 0.5, strip.y + strip.height / 2);
    await page.mouse.down();
    await page.mouse.move(strip.x + strip.width * 0.6, strip.y + strip.height / 2, { steps: 6 });
    await page.mouse.up();
    await doors(page).getByRole("button", { name: "Light" }).click();
    await expect(page.getByText(/^Yours, a kind of /)).toBeVisible();
    await expect.poll(async () => (await kept(page)).light.hue).toBeGreaterThan(190);
    await page.reload();
    await expect(page.getByRole("radio", { name: "Glide" })).toBeChecked();
    await page.getByRole("button", { name: "The car’s own" }).click();
    await expect(page.getByText("The car’s own, which goes with how it drives")).toBeVisible();
  });

  test("after a press on Storm the arrows are the feet, and what says so has a shadow of its own shape", async ({ page }) => {
    await open(page);
    await expect(page.getByRole("button", { name: "Accelerator" })).toBeVisible();
    const storm = page.getByRole("radio", { name: "Storm" });
    await storm.click();
    await expect(storm).toBeChecked();
    await expect(page.locator(".volta-notch").getByText("Storm. Hold on to your tea.").first()).toBeAttached();
    // Without a clip-path it's a grey slab across the sky.
    const shadows = page.locator(".volta-notch .bisel-island-cast");
    await expect.poll(() => shadows.evaluateAll((all) => all.map((each) => (each as HTMLElement).style.clipPath.slice(0, 4)))).toEqual(["path", "path"]);
    await expect(page.locator("html[data-volta-sweep]")).toHaveCount(0);
    await page.keyboard.down("ArrowUp");
    await expect.poll(() => speed(page)).toBeGreaterThan(10);
    await page.keyboard.up("ArrowUp");
    await expect(storm).toBeChecked();
  });

  test("asleep there's the time and how far it is, and a touch of the glass is morning", async ({ page }) => {
    await open(page, "?at=2200&speed=70");
    const asleep = page.locator(".volta-asleep");
    // Whoever presses twice meant the first one. Both in the page itself: a slow machine's second press would be a real one.
    await expect(page.getByRole("button", { name: "Nod off" })).toBeEnabled();
    await page.evaluate(async () => {
      [...document.querySelectorAll("button")].find((each) => each.textContent === "Nod off")!.click();
      for (let tries = 0; tries < 50; tries++) {
        const glass = document.querySelector(".volta-wake");
        if (glass) return void glass.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
        await new Promise((next) => setTimeout(next, 4));
      }
    });
    await expect(asleep).toContainText("Lantern Way");
    await expect(asleep).toBeVisible();
    await page.waitForTimeout(700);
    await page.locator(".volta-wake").click({ position: { x: 40, y: 200 } });
    await expect(asleep).toHaveCount(0);
    await expect(page.getByText(/^Rise and shine\./).first()).toBeAttached();
    // Close to the charger there's no sleeping, and it says why.
    await open(page, "?at=10500&speed=40");
    await expect(page.getByRole("button", { name: "Nod off" })).toBeDisabled();
    await expect(page.getByText(/Stay up$/)).toBeVisible();
  });

  test("under a hill it's night in here, and day again past it", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await open(page, "?at=8180&speed=100");
    const inside = page.locator("main.volta[data-appearance=dark]");
    await expect(inside).toHaveCount(1);
    await expect(inside).toHaveCount(0, { timeout: 40_000 });
  });

  test("what plays is in reach however low the glass is, and what pops up stays off the shelf", async ({ page }) => {
    for (const [width, height] of [[1280, 640], [1366, 700], [820, 1180]]) {
      await page.setViewportSize({ width, height });
      await open(page, "#music");
      const play = page.locator(".volta-panel").getByRole("button", { name: "Play", exact: true });
      await expect(play).toBeVisible();
      const inside = () => page.evaluate(() => {
        const [panel, play] = [".volta-panel", ".volta-play"].map((name) => document.querySelector(name)!.getBoundingClientRect());
        return play.top >= panel.top && play.bottom <= panel.bottom && play.left >= panel.left && play.right <= panel.right;
      });
      await expect.poll(inside).toBe(true);
    }
    await page.setViewportSize(wide);
    await open(page);
    await page.getByRole("button", { name: "Change" }).click();
    await page.getByRole("button", { name: /^Upper Marrow/ }).click();
    const toast = page.locator(".bisel-toast").first();
    await expect(toast).toBeVisible();
    const shelf = (await page.locator(".volta-strip").boundingBox())!;
    await expect.poll(async () => { const box = (await toast.boundingBox())!; return box.y + box.height <= shelf.y && box.x + box.width < (await page.locator(".volta-panel").boundingBox())!.x; }).toBe(true);
  });

  test("another place to go can be thought better of, and an empty battery isn't the end", async ({ page }) => {
    await page.addInitScript(() => localStorage.getItem("bisel-volta") ?? localStorage.setItem("bisel-volta", JSON.stringify({ version: 1, at: 2500, energy: 0.004, met: true })));
    await open(page, "?fast");
    await page.getByRole("button", { name: "Change" }).click();
    await page.getByRole("button", { name: /^Upper Marrow/ }).click();
    await expect(page.getByRole("heading", { name: "Upper Marrow" })).toBeVisible();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByRole("heading", { name: "Pell Harbour" })).toBeVisible();
    await page.getByRole("button", { name: "Let it drive" }).click();
    const van = page.getByRole("button", { name: "Call the van" });
    await expect(van).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText("That’s the battery empty.").first()).toBeAttached();
    await van.click();
    await expect(page.getByText(/· 10 %/)).toBeVisible();
    await expect(van).toHaveCount(0);
  });

  test("a door opens where it's pressed, and the car won't leave or lock like that", async ({ page }) => {
    await open(page, "#car");
    const door = page.getByRole("button", { name: "Front left door" });
    await door.focus();
    await page.keyboard.press("Enter");
    await expect(door).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".volta-panel").getByText("The front left door is open.")).toBeVisible();
    await page.getByRole("button", { name: "Let it drive" }).click();
    await expect(page.getByText("The front left door is open. It won’t go like that.").first()).toBeAttached();
    expect(await speed(page)).toBe(0);
    await page.getByRole("button", { name: "Lock", exact: true }).click();
    await page.getByRole("button", { name: "Shut and lock" }).click();
    await expect(page.getByRole("button", { name: "Locked" })).toBeVisible();
    await expect(door).toHaveAttribute("aria-pressed", "false");
  });

  test("the air goes where it's drawn to, by hand and by arrows", async ({ page }) => {
    await open(page, "#air");
    const [before] = (await page.getByRole("heading", { name: "Air" }).waitFor(), [(await kept(page))?.air?.aims?.[0] ?? { x: 0.27, y: 0.62 }]);
    const mine = page.locator(".volta-aim").first();
    await mine.focus();
    for (let press = 0; press < 4; press++) await page.keyboard.press("ArrowUp");
    await expect.poll(async () => (await kept(page))?.air.aims[0].y).toBeLessThan(before.y - 0.05);
    const box = (await mine.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 40, { steps: 5 });
    await page.mouse.up();
    await expect.poll(async () => (await kept(page))?.air.aims[0].x).toBeGreaterThan(before.x + 0.05);
  });

  test("somebody's rung, talks, and is hung up on; a record plays without a sound", async ({ page }) => {
    await open(page, "#people");
    await page.getByRole("button", { name: "Ring Edda Crane" }).click();
    await expect(page.getByText("Oh good, I was about to ring you.").first()).toBeVisible({ timeout: 15_000 });
    await page.locator(".volta-panel").getByRole("button", { name: "Hang up" }).click();
    await expect(page.getByText(/^Talked for \d+ s$/)).toBeVisible();
    await doors(page).getByRole("button", { name: "Music" }).click();
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await expect(page.getByRole("button", { name: /^Playing / })).toBeVisible();
    await expect(page.getByText(/^0:0[2-9]$/).first()).toBeVisible();
  });
});

test.describe("in a pocket", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("it's locked, warmed up, found and got into, all with one thumb", async ({ page }) => {
    // The car's drawn in the round, and where there's no graphics card that takes its time.
    test.setTimeout(150_000);
    await open(page);
    await expect(page.getByRole("button", { name: "Get in and drive" })).toBeVisible();
    await page.getByRole("button", { name: "Lock", exact: true }).click();
    await expect(page.getByText(/^Locked, on /)).toBeVisible();
    const slide = page.getByRole("button", { name: "Slide to unlock" });
    const { x, y, width, height } = (await slide.boundingBox())!;
    await page.mouse.move(x + 26, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(x + width - 8, y + height / 2, { steps: 12 });
    await page.mouse.up();
    await expect(page.getByRole("button", { name: "Get in and drive" })).toBeVisible();
    const tabs = page.getByRole("navigation", { name: "Volta" });
    await tabs.getByRole("button", { name: "Climate" }).click();
    await expect(page.getByText(/^(Warming up|Cooling down)\. About \d+ min\.$|^Ready when you are\.$/)).toBeVisible();
    await tabs.getByRole("button", { name: "Where" }).click();
    await expect(page.getByText(/four minutes’ walk from you/)).toBeVisible();
    await tabs.getByRole("button", { name: "Charge" }).click();
    await page.getByRole("button", { name: "Plug in" }).click();
    await expect(page.getByRole("button", { name: "Unplug" })).toBeVisible();
    await page.getByRole("button", { name: "Unplug" }).click();
    await tabs.getByRole("button", { name: "Car" }).click();
    await page.getByRole("button", { name: "Get in and drive" }).click();
    await expect(page.getByRole("button", { name: "Accelerator" })).toBeVisible();
    await page.getByRole("button", { name: "The rest of the car" }).click();
    await expect(page.getByRole("dialog").getByRole("heading", { name: "Pell Harbour" })).toBeVisible();
  });
});

test("on a phone nothing stands in front of the speed, and every word is whole", async ({ page }) => {
  for (const [width, height] of [[360, 640], [320, 568], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await open(page);
    await page.evaluate(() => localStorage.removeItem("bisel-volta"));
    await page.reload();
    await page.getByRole("button", { name: "Get in and drive" }).click();
    await expect(page.locator("canvas[data-ready]")).toBeVisible();
    const over = () => page.evaluate(() => {
      const figure = document.querySelector(".volta-figure")!.getBoundingClientRect();
      if (figure.height < 60) return ["no figure"];
      return [".volta-next", ".volta-limit", ".volta-battery", ".volta-first", ".volta-strip"].filter((name) => {
        const box = document.querySelector(name)?.getBoundingClientRect();
        return box && box.left < figure.right && box.right > figure.left && box.top < figure.bottom && box.bottom > figure.top;
      });
    });
    await expect.poll(over).toEqual([]);
    await page.getByRole("button", { name: "Let it drive" }).click();
    await expect.poll(() => speed(page)).toBeGreaterThan(20);
    expect(await over()).toEqual([]);
    expect(await page.locator(".volta-hands .truncate").evaluateAll((all) => all.filter((each) => each.scrollWidth > each.clientWidth).map((each) => each.textContent))).toEqual([]);
    for (const name of ["Brake", "Accelerator", "Driving", "Get out"]) await expect(page.getByRole("button", { name, exact: true })).toBeInViewport({ ratio: 1 });
  }
});

test("nothing it was told before can stop it, and nothing sticks out at any size", async ({ page }) => {
  const errors: string[] = [];
  // Going on to the next size while a file's still coming isn't a fault of the page's.
  page.on("pageerror", ({ message }) => /dynamically imported|module script/.test(message) || errors.push(message));
  await page.addInitScript(() => localStorage.setItem("bisel-volta", JSON.stringify({ version: 1, route: "atlantis", at: "far", energy: null, air: [], seats: "both", open: ["wings"], light: { hue: "loud" }, track: 1e9 })));
  for (const [width, height] of [[1920, 1000], [1280, 640], [1024, 700], [820, 1180], [844, 390], [390, 844], [320, 640]]) {
    await page.setViewportSize({ width, height });
    await open(page);
    await expect(page.getByRole("button", { name: width < 768 ? "Get in and drive" : "Accelerator" })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
  expect(errors).toEqual([]);
});

test("standing still it does nothing at all", async ({ page }) => {
  await page.setViewportSize(wide);
  await page.addInitScript(() => {
    const ask = window.requestAnimationFrame.bind(window);
    Object.assign(window, { asked: 0 });
    window.requestAnimationFrame = (then) => ((window as unknown as { asked: number }).asked++, ask(then));
  });
  await open(page, "#car");
  await expect(page.getByRole("button", { name: "Front left door" })).toBeAttached();
  const asked = () => page.evaluate(() => (window as unknown as { asked: number }).asked);
  await expect.poll(async () => { const before = await asked(); await page.waitForTimeout(700); return (await asked()) - before; }, { timeout: 25_000 }).toBe(0);
});
