import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { hidePads, makePad } from "./pad.js";

const [PHONE, DESK] = [{ width: 390, height: 844 }, { width: 1280, height: 800 }];
/** For what the day itself takes. A machine without a graphics card can be half a minute over its first picture, and the count waits for it. */
const LONG = { timeout: 45_000 };
/* The address says which day it is, where in it somebody has already got to, and whether there's no time to lose: "#seed=2&gentle&at=-70&hurry". */
const open = async (page: Page, hash = "", size = DESK) => {
  await page.setViewportSize(size);
  await page.goto(`/bisel/samples/apogee/${hash}`);
  await page.locator("html[data-ready]").waitFor();
};
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
const time = (page: Page) => page.getByRole("timer");
/** The one button for whatever there's to do now. */
const act = (page: Page) => page.locator(".apogee-act");
const bar = (page: Page) => page.locator(".apogee-bar");
/** Presses it, once it says that. What comes within a third of a second of a new word on it was meant for the one before, and isn't heard. */
const doNow = async (page: Page, label: string | RegExp) => {
  await expect(act(page)).toContainText(label, LONG);
  await page.waitForTimeout(400);
  await act(page).click();
};
const turnTo = (page: Page, name: string) => expect(async () => {
  await page.getByRole("radio", { name, exact: true }).click({ force: true });
  await expect(page.getByRole("radio", { name, exact: true })).toBeChecked({ timeout: 500 });
}).toPass();
/** What's read out to whoever can't see it. */
const says = (page: Page) => page.locator("p[role=status]");
const kept = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("bisel-apogee") ?? "null") as { flights: { ended: string; cause: string | null; rocket: string; seed: number }[]; rocket: string; cargo: Record<string, number> } | null);
/** Lifts the cover, and throws what's under it. A press as soon as it's up doesn't count, on purpose. */
const flip = async (page: Page, name: string) => {
  const key = page.getByRole("switch", { name });
  await expect(async () => {
    // A press that was heard late mustn't be answered with one that takes it back.
    if (await key.isChecked()) return;
    await key.focus();
    await key.press("Space");
    await expect(key).toBeChecked({ timeout: 1500 });
  }).toPass();
};
const wide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test.beforeEach(({ page }) => hidePads(page));

test("the count starts, something goes wrong, and one button puts it right", async ({ page }) => {
  test.slow();
  // In no hurry, or the boat has gone by itself. The island keeps the count, whatever page of the console is open.
  await open(page, "#seed=2&gentle", PHONE);
  const island = page.locator(".apogee-island");
  await expect(island).toContainText("T−03:00");
  await doNow(page, "Start the count");
  await expect(island).toContainText("T−02:", LONG);
  await turnTo(page, "Rocket");
  await expect(page.getByRole("region", { name: "Tanks" })).toBeVisible();
  await doNow(page, "Sound the horn");
  await expect(act(page)).not.toContainText("Sound the horn");
  await turnTo(page, "Log");
  await expect(page.getByRole("log", { name: "The log" })).toContainText("Range: two on the horn.");
  await expect(island).toContainText("T−");
});

test("nothing moves under the hand, and a second press of the same isn't a press of the next", async ({ page }) => {
  test.slow();
  // Seconds before a boat, at the pace it comes with.
  await open(page, "#seed=2&gentle&at=-124");
  const hold = page.locator("[data-hold]");
  const pace = page.getByRole("radiogroup", { name: "How fast the count goes" });
  const place = async () => (await hold.boundingBox())!;
  /** How far it is from where it was. Less than two pixels is the machine, not the page. */
  const moved = async () => place().then(({ x, y }) => Math.hypot(x - at.x, y - at.y));
  await expect(pace.getByRole("radio", { name: "Four times as fast" })).toBeChecked();
  const at = await place();
  await doNow(page, "Carry on");
  expect(await moved()).toBeLessThan(2);
  await expect(act(page)).toContainText("Sound the horn", LONG);
  expect(await moved()).toBeLessThan(2);
  await page.waitForTimeout(400);
  const box = (await act(page).boundingBox())!;
  await act(page).dblclick();
  await expect(act(page)).not.toContainText("Sound the horn");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(pace.getByRole("radio", { name: "Four times as fast" })).toBeChecked();
  expect(await moved()).toBeLessThan(2);
  // Whoever pressed it by the keyboard still has it.
  await act(page).focus();
  await page.keyboard.press("h");
  await expect(bar(page)).toContainText("Holding.");
  await page.waitForTimeout(400);
  await page.keyboard.press("Enter");
  await expect(bar(page)).not.toContainText("Holding.");
  await expect(act(page)).toBeFocused();
});

test("on a phone they're asked where they can be seen, and then it's the button's turn", async ({ page }) => {
  test.slow();
  await open(page, "#seed=4&rocket=needle&gentle&at=-21", PHONE);
  await turnTo(page, "Keys");
  await doNow(page, "Carry on");
  await doNow(page, "Ask the room");
  await expect(page.getByRole("radio", { name: "Room", exact: true })).toBeChecked();
  await expect(bar(page)).toContainText("Weather?");
  // The last answer is only there for a second, which a slow computer may not look in.
  await expect(bar(page)).toContainText(/Guidance: go\.|All six are go\./, LONG);
  await expect(page.getByRole("radio", { name: "Keys", exact: true })).toBeChecked(LONG);
  await expect(page.locator(".apogee-lid")).toBeInViewport({ ratio: 1 });
});

test("somebody changes their mind in the last ten seconds, and it can still be stopped", async ({ page }) => {
  await open(page, "#seed=2&at=-9.9");
  await doNow(page, "Carry on");
  await expect(bar(page)).toContainText("Weather: no go.", LONG);
  await expect(says(page)).toContainText("Weather: no go.");
  await doNow(page, "Hold the count");
  await expect(says(page)).toContainText("Held. Back to T−00:45.");
  await expect(time(page)).toHaveAccessibleName("T−00:45");
  await expect(bar(page)).toContainText("Holding.");
});

test("a pad does all of it, and its lowest button is whatever there is to do now", async ({ page }) => {
  test.slow();
  const pad = await makePad(page);
  await open(page, "#seed=2&gentle&at=-70&hurry");
  await pad.plug();
  /** What A says it does, once it says so, and then A. */
  const now = async (label: string) => {
    await expect(act(page)).toContainText(label, LONG);
    await page.waitForTimeout(400);
    await pad.press("a");
  };
  /** A switch under a cover takes two: one for the cover. And then the light's off it again. */
  const thrown = async (name: string) => {
    await expect(page.getByRole("switch", { name })).toBeFocused();
    await expect(page.locator("[data-lit]")).toHaveCount(1);
    await expect(async () => {
      if (!(await page.getByRole("switch", { name }).isChecked())) await pad.press("a");
      await expect(page.getByRole("switch", { name })).toBeChecked({ timeout: 900 });
    }).toPass();
    await expect(page.locator("[data-lit]")).toHaveCount(0);
  };
  await now("Carry on");
  // What's printed on it is said on the buttons, once what was there before has gone.
  await expect(act(page).locator("kbd")).toHaveCount(1);
  await expect(act(page).locator("kbd")).toHaveText("A");
  await expect(page.locator("[data-hold] kbd")).toHaveText("Y");
  await now("To the switches");
  await thrown("Pressure");
  await now("To the switches");
  await thrown("Own power");
  await now("Ask the room");
  await now("To the button");
  await expect(page.locator(".apogee-lid")).toBeFocused();
  await pad.press("a");
  await expect(page.getByRole("button", { name: "Launch", exact: true })).toBeFocused();
  await page.waitForTimeout(400);
  await pad.press("a");
  await expect(says(page)).toContainText(/going|Ignition|Liftoff|T−/i, LONG);
  await expect(page.locator(".apogee-desk")).toHaveAttribute("data-part", "flight", LONG);
  expect(await pad.shook()).toBeGreaterThan(4);
});

test("a pad's stick is the lever, and its light goes round the hangar", async ({ page }) => {
  test.slow();
  const pad = await makePad(page);
  await open(page, "#seed=4&gentle&rocket=needle&at=20");
  await pad.plug();
  const lever = page.getByRole("slider", { name: "Engines" });
  const at = () => lever.inputValue().then(Number);
  await pad.press("a");
  const before = await at();
  await pad.lean(0, 1);
  await expect.poll(at, LONG).toBeLessThan(before);
  await pad.lean(0, 0);
  const eased = await at();
  await pad.press("rt");
  await expect.poll(at, LONG).toBeGreaterThan(eased);
  await pad.press("view");
  await expect(page.getByRole("heading", { level: 1, name: "The hangar" })).toBeVisible();
  // It comes up on what there is to do, and goes from there to the one that stands beside it.
  await expect(page.locator("[data-lit]")).toHaveText("Roll it out");
  await pad.press("left");
  const lit = page.locator("[data-lit] input[type=radio]");
  await expect(lit).toBeFocused();
  await pad.press("a");
  await expect(lit).toBeChecked();
  const which = await lit.inputValue();
  await pad.press("b");
  await expect(page.getByRole("heading", { level: 1, name: "The hangar" })).toHaveCount(0);
  expect((await kept(page))!.rocket).toBe(which);
  // A hand on the mouse, and it's out.
  await pad.press("right");
  await expect(page.locator("[data-lit]")).toHaveCount(1);
  await page.mouse.move(400, 300);
  await page.mouse.move(420, 300);
  await expect(page.locator("[data-lit]")).toHaveCount(0);
});

test("the lever's there from the first second, and the arrows are it", async ({ page }) => {
  await open(page, "#seed=4&gentle&rocket=needle&at=20", PHONE);
  const lever = page.getByRole("slider", { name: "Engines" });
  await expect(lever).toBeInViewport({ ratio: 0.9 });
  await expect(page.getByRole("meter", { name: "Load" })).toBeInViewport({ ratio: 0.9 });
  await doNow(page, "Carry on");
  await expect(lever).toHaveValue("100");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(lever).toHaveValue("90");
  await page.keyboard.press("ArrowUp");
  await expect(lever).toHaveValue("95");
});

test("whoever leaves half way finds it as they left it, and is asked before it's given up", async ({ page }) => {
  test.slow();
  await open(page, "#seed=4&gentle&rocket=needle");
  await doNow(page, "Start the count");
  await expect(time(page)).not.toHaveAccessibleName("T−03:00", LONG);
  await page.keyboard.press("h");
  await expect(bar(page)).toContainText("Holding.");
  const at = (await time(page).getAttribute("aria-label"))!;
  await page.evaluate(() => history.replaceState(null, "", location.pathname));
  await page.reload();
  await page.locator("html[data-ready]").waitFor();
  await expect(bar(page)).toContainText(`Needle is at ${at}.`);
  await button(page, "The hangar").click();
  const waiting = page.getByRole("region", { name: "Under way" });
  await expect(waiting).toContainText(at);
  await button(page, "Back to it").click();
  await doNow(page, "Carry on");
  await expect(bar(page)).toContainText("Holding.");

  await button(page, "The hangar").click();
  await page.getByText("Short, broad and slow").first().click();
  await expect(page.getByRole("radio", { name: /Anvil/ })).toBeChecked();
  await button(page, "Roll it out").click();
  const asked = page.locator("dialog[open]");
  await expect(asked).toContainText("Needle is still on the pad.");
  await button(page, "Keep it").click();
  await expect(asked).toBeHidden();
  await expect(waiting).toBeVisible();
  await button(page, "Roll it out").click();
  await button(page, "Scrub it, roll out Anvil").click();
  await expect(bar(page)).toContainText("Anvil is on the pad.");
  expect((await kept(page))!.flights).toMatchObject([{ ended: "scrubbed", rocket: "needle", seed: 4 }]);
});

test("from the poll to orbit without a mouse, and it's written down", async ({ page }) => {
  test.slow();
  await open(page, "#seed=2&gentle&at=-62&hurry");
  await act(page).focus();
  await page.waitForTimeout(400);
  await page.keyboard.press("Enter");
  // Nobody threw the switches, so it waits for them.
  await expect(bar(page)).toContainText("Press the tanks.", LONG);
  const lid = page.locator(".apogee-lid");
  await expect(lid).toHaveAttribute("aria-disabled", "true");
  await flip(page, "Pressure");
  await flip(page, "Own power");
  await expect(bar(page)).toContainText("Everyone looks ready.", LONG);
  await page.keyboard.press("p");
  // Each of the six takes its time to answer, in a hurry or not.
  await expect(bar(page)).toContainText("It’s yours.", LONG);
  await expect(time(page)).toHaveAccessibleName("T−00:10");
  await expect(lid).not.toHaveAttribute("aria-disabled");
  await lid.focus();
  await page.keyboard.press("Enter");
  await expect(button(page, "Launch")).toBeFocused();
  await expect(async () => {
    if (await button(page, "Launch").isVisible()) await page.keyboard.press("Enter");
    await expect(button(page, "Launch")).toBeHidden({ timeout: 700 });
  }).toPass();
  await expect(says(page)).toContainText("In orbit", { timeout: 100_000 });
  // There's somewhere to go from here. The report's still to be had, beside it.
  await expect(act(page)).toContainText("Go aboard", LONG);
  await page.waitForTimeout(400);
  await button(page, "Read the report").click();
  await expect(page).toHaveURL(/#flight-1$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("In orbit");
  await expect(page.getByRole("img", { name: /The way up of flight 1/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Go aboard Wren" })).toHaveAttribute("href", "#aboard");
  expect((await kept(page))!.flights).toMatchObject([{ ended: "orbit", cause: null, rocket: "thimble", seed: 2 }]);
});

test("H holds and goes on, and scrubbing takes a second and leaves a page in the book", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text: string) => void Object.assign(window, { copied: text }) } }));
  await open(page, "#seed=2&gentle&at=-100");
  await doNow(page, "Carry on");
  await page.waitForTimeout(400);
  await page.keyboard.press("h");
  await expect(bar(page)).toContainText("Holding.");
  const at = await time(page).getAttribute("aria-label");
  await page.waitForTimeout(700);
  await expect(time(page)).toHaveAccessibleName(at!);
  await page.keyboard.press("h");
  await expect(time(page)).not.toHaveAccessibleName(at!);

  const scrub = button(page, /^Scrub/);
  // A press isn't enough.
  await scrub.click();
  await expect(scrub).toBeEnabled();
  await scrub.hover();
  await page.mouse.down();
  await expect(act(page)).toContainText("Read the report");
  await page.mouse.up();
  await doNow(page, "Read the report");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("It stayed on the ground.");
  // Somebody else can have the same day, and is told how this one went.
  await button(page, "Send this day").click();
  await expect(button(page, "Address copied")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toMatch(/\/samples\/apogee\/#seed=2&rocket=thimble&cargo=120&gentle&theirs=scrubbed:\d+$/);
  await page.getByRole("link", { name: "The hangar" }).click();
  await expect(page.getByRole("link", { name: /It stayed on the ground/ })).toBeVisible();
  // The same day again is the same day: the same boat, from the top.
  await page.goBack();
  await button(page, "Same day again").click();
  await expect(time(page)).toHaveAccessibleName("T−03:00");
  expect((await kept(page))!.flights).toHaveLength(1);
});

test("it can be ended in the air, on purpose and from under a cover, and it says so", async ({ page }) => {
  await open(page, "#seed=4&gentle&rocket=anvil&at=30");
  await doNow(page, "Carry on");
  await expect(bar(page)).toContainText("First stage.");
  await page.getByRole("switch", { name: "End it" }).focus();
  await flip(page, "End it");
  await expect(bar(page)).toContainText("Lost at");
  await expect(says(page)).toContainText("You ended it");
  await doNow(page, "Read the report");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Lost after 0:3");
  await expect(page.getByText("You ended it yourself, which is what the switch is for.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
});

test("by day the room goes dark on the way up, and it's only lent", async ({ page }) => {
  test.slow();
  await page.emulateMedia({ colorScheme: "light" });
  await open(page, "#seed=2&gentle&at=40&hurry");
  const html = page.locator("html");
  await expect(html).not.toHaveAttribute("data-appearance", "dark");
  await doNow(page, "Carry on");
  await expect(html).toHaveAttribute("data-appearance", "dark", LONG);
  // The site's own switch says the same, on the way there and on the way back.
  await expect(button(page, /^Appearance: Dark/)).toBeVisible();
  await button(page, "The hangar").click();
  await expect(page.getByRole("heading", { level: 1, name: "The hangar" })).toBeVisible();
  await expect(html).not.toHaveAttribute("data-appearance", "dark", LONG);
  await expect(button(page, /^Appearance: System/)).toBeVisible();
  await page.reload();
  await expect(html).not.toHaveAttribute("data-appearance", "dark");
});

test("the hangar: empty at first, three that differ, and it knows which one you left on the pad", async ({ page }) => {
  // Whatever was in there before isn't its own.
  await page.addInitScript(() => sessionStorage.getItem("been") ?? (sessionStorage.setItem("been", "1"), localStorage.setItem("bisel-apogee", '{"version":1,"flights":[{"id":"x"}],"rocket":"teapot","cargo":7}')));
  await open(page, "#hangar", PHONE);
  await expect(page.getByText("Nothing has flown yet.")).toBeVisible();
  await expect(page.getByRole("radio", { name: /Thimble/ })).toBeChecked();
  await page.getByRole("radio", { name: /Thimble/ }).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: /Anvil/ })).toBeChecked();
  await expect(page.getByRole("heading", { name: "Anvil" })).toBeVisible();
  await page.getByRole("slider", { name: "Cargo" }).focus();
  await page.keyboard.press("End");
  await expect(page.getByText("It’s a lot.")).toBeVisible();
  await button(page, "Roll it out").click();
  await expect(bar(page)).toContainText("Anvil is on the pad.");
  const { rocket, cargo } = (await kept(page))!;
  expect([rocket, cargo]).toEqual(["anvil", { anvil: 1750 }]);
  await page.reload();
  await expect(bar(page)).toContainText("Anvil is on the pad.");
  // How it sounds and shakes is fetched when it's asked for.
  await button(page, "Sound, light and shaking").click();
  await expect(page.getByRole("slider", { name: "Shake" })).toBeInViewport();
});

/** Everything on the console that hangs out of the plate it's on, or is cut short. */
const loose = (page: Page) =>
  page.evaluate(() => {
    const wrong: string[] = [];
    for (const plate of document.querySelectorAll<HTMLElement>(".apogee-plate")) {
      const box = plate.getBoundingClientRect();
      if (!box.width) continue;
      for (const it of plate.querySelectorAll<HTMLElement>("figure, figcaption, .bisel-guard, .bisel-lever, .bisel-vessel, .apogee-reads, .apogee-launch, dl > div")) {
        const at = it.getBoundingClientRect();
        if (!at.width) continue;
        const by = Math.max(at.bottom - box.bottom, box.top - at.top, at.right - box.right, box.left - at.left);
        if (by > 1) wrong.push(`${plate.dataset.panel}: ${it.textContent || it.className} by ${Math.round(by)}`);
      }
    }
    return wrong;
  });

test("nothing on any page of it hangs over the edge, on the smallest phones and lying down", async ({ page }) => {
  test.slow();
  for (const [hash, pages] of [["#seed=4&rocket=needle&gentle&at=-100", ["Room", "Rocket", "Keys", "Log"]], ["#seed=4&rocket=needle&gentle&at=-10", ["Keys"]], ["#seed=4&rocket=needle&gentle&at=44", ["Fly", "Keys", "Tape"]], ["#seed=4&rocket=needle&gentle&at=330", ["Fly"]], ["#seed=4&rocket=needle&gentle&at=4200", ["Fly"]]] as const) {
    await open(page, hash);
    // There's the least room for the keys when they're what it's about: the line above them is two, and says how long there is.
    if (hash.endsWith("=-10")) {
      for (const label of ["Carry on", "Ask the room"]) await doNow(page, label);
      await expect(act(page)).toContainText("To the button", LONG);
    }
    for (const [width, height] of [[390, 664], [375, 667], [360, 640], [320, 568], [844, 390], [667, 375]]) {
      await page.setViewportSize({ width, height });
      for (const name of pages) {
        // Lying down there are two pages, and what's on them has its own names.
        const tab = page.getByRole("radio", { name, exact: true });
        if (await tab.isVisible()) await turnTo(page, name);
        else await turnTo(page, name === "Room" || name === "Keys" ? /at=-/.test(hash) ? "The room and the keys" : "The keys and the tape" : /at=-/.test(hash) ? "The rocket and the log" : "The lever and the dials");
        // The dials are made anew for a room of another size.
        await expect.poll(() => loose(page), { message: `${name} at ${width}x${height}` }).toEqual([]);
        await expect.poll(() => wide(page), { message: `${name} at ${width}` }).toBeLessThanOrEqual(0);
      }
      // Nor is the clock over what's beside it, at its longest an hour and ten minutes up.
      await expect.poll(() => page.evaluate(() => {
        const clock = document.querySelector(".apogee-island button")!.getBoundingClientRect();
        return [...document.querySelectorAll(".apogee-top button")].map((it) => it.getBoundingClientRect()).filter((it) => it.width && it.left < clock.right && it.right > clock.left).length;
      }), { message: `the clock at ${width}` }).toBe(0);
    }
  }
});

test("whatever the one button says, it can be read", async ({ page }) => {
  await open(page, "#seed=2&gentle&at=-60", PHONE);
  // Everything it can say, or there'd be a day it took a whole flight to see.
  const labels = ["Start the count", "Carry on", "Hold the count", "Back to full", "Part them", "To the far side", "Read the report", "Go aboard", "See which", "To the switches", "Go on", "See the room", "To the button", "Ask the room", "Sound the horn", "Cycle the vent", "Open the bleed", "New battery", "Leave out A", "Listen to A"];
  for (const width of [320, 360, 375, 390, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 700 });
    const cut = await act(page).evaluate((button, all) => {
      const before = button.firstChild!.textContent;
      const out = all.filter((label) => ((button.firstChild!.textContent = label), button.scrollWidth > button.clientWidth || button.scrollHeight > button.clientHeight));
      button.firstChild!.textContent = before;
      return out;
    }, labels);
    expect(cut, `at ${width}`).toEqual([]);
  }
});

test("it fits wherever it's opened, and what's pressed is large enough for a thumb", async ({ page }) => {
  await open(page, "#seed=2&gentle&at=-15", PHONE);
  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [768, 1024], [1280, 640], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    expect(await wide(page), `at ${width}`).toBeLessThanOrEqual(0);
    // The clock, or the island on a phone, and the hold: always there.
    await expect(button(page, /^Hold/)).toBeInViewport({ ratio: 1 });
    await expect(act(page)).toBeInViewport({ ratio: 1 });
  }
  await page.setViewportSize(PHONE);
  await turnTo(page, "Keys");
  await expect(page.locator(".apogee-lid")).toBeInViewport({ ratio: 1 });
  for (const it of [page.locator(".apogee-lid"), act(page), button(page, "The hangar")]) expect(await it.boundingBox().then((box) => Math.min(box!.width, box!.height))).toBeGreaterThanOrEqual(36);
});

test("standing still it costs nothing, held still it doesn't shake, and it can be read", async ({ page }) => {
  test.slow();
  const noise: string[] = [];
  page.on("pageerror", ({ message }) => noise.push(message));
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
  await page.addInitScript(() => {
    const ask = requestAnimationFrame.bind(window);
    let asked = 0;
    window.requestAnimationFrame = (what) => (asked++, ask(what));
    Object.assign(window, { asked: () => asked });
  });
  await open(page, "#ascent");
  await expect(time(page)).toHaveAccessibleName("T+00:02");
  await page.waitForTimeout(1500);
  const asked = () => page.evaluate(() => (window as unknown as { asked: () => number }).asked());
  const before = await asked();
  await page.waitForTimeout(600);
  expect((await asked()) - before).toBeLessThan(4);
  await doNow(page, "Carry on");
  await page.waitForTimeout(500);
  expect(await page.locator(".apogee-stage").evaluate((stage) => getComputedStyle(stage).transform)).toBe("none");

  // Its title is put there when the site's built. Nothing halfway from one colour to another while it's looked at.
  await page.addStyleTag({ content: "*, ::before, ::after { transition: none !important; animation: none !important }" });
  for (const [hash, colorScheme] of [["#seed=3&rocket=needle&at=-70", "light"], ["#seed=3&at=-70", "dark"], ["#seed=4&gentle&at=30", "light"], ["#hangar", "light"], ["#hangar", "dark"], ["#flight-404", "light"]] as const) {
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme });
    await page.evaluate((to) => (location.hash = to), hash);
    await page.waitForTimeout(400);
    const { violations } = await new AxeBuilder({ page }).disableRules("document-title").analyze();
    expect(violations.map(({ id, nodes }) => `${hash} ${colorScheme} ${id}: ${nodes.slice(0, 3).map(({ target, any }) => `${target.join(" ")} ${any[0]?.message ?? ""}`).join(" | ")}`)).toEqual([]);
  }
  expect(noise).toEqual([]);
});
