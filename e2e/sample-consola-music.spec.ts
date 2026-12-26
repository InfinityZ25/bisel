import { expect, test, type Page } from "@playwright/test";

import { setOut, songOf } from "../site/samples/consola/songs.js";
import { songs } from "../site/samples/consola/songs/all.js";
import { hold } from "./clock.js";

/** Straight into one of the two games with music, with Vera on the sofa. */
const open = async (page: Page, game: "plectrum" | "spinet", vera: object = {}) => {
  // From one to the other it's another visit, and not a step on the same page.
  await page.goto("about:blank");
  await page.addInitScript((save) => localStorage.getItem("bisel-consola") ?? localStorage.setItem("bisel-consola", save), JSON.stringify({ version: 1, started: true, who: "vera", jobs: [], players: { vera: { last: "home", ...vera } } }));
  // The clock is ours before there's a page. Taken over later, there may be a picture the game has asked for already, and on a slow machine nothing more is drawn until that comes.
  await page.clock.install();
  await page.goto(`/bisel/samples/consola/#${game}`);
  await page.locator("html[data-ready]").waitFor();
  await expect(page.locator("[data-song]")).toHaveCount(game === "plectrum" ? songs.length : 3);
  // How large it is it hears from the browser, in a picture of the browser's own that no clock of ours brings on. Before that it has nothing to draw on.
  await expect.poll(() => page.locator(game === "plectrum" ? ".ple-road" : ".spi-paper").evaluate((canvas: HTMLCanvasElement) => canvas.width)).not.toBe(300);
};
const kept = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("bisel-consola")!).players.vera);
/** Until the picture after this one: time stands still, and only what's sent goes. */
const go = (page: Page, seconds: number) => page.clock.runFor(Math.round(seconds * 1000));

/** All but the last of it in one step: without a graphics card each picture takes its time, and nothing goes by how many there were. */
const skip = async (page: Page, seconds: number) => {
  await page.clock.fastForward(Math.round(seconds * 1000) - 40);
  await go(page, 0.04);
};

/* ---- Plectrum ---- */
const kettle = setOut(songOf("kettle")!, "medium");
/** From the press that starts it until its first bar: it's counted in, and there's a breath before that. */
const COUNTED = 4 * kettle.beat + 0.35;
const letters = ["KeyD", "KeyF", "KeyJ", "KeyK", "KeyL"];
const lane = (page: Page, index: number) => page.locator(`.ple-key[data-lane="${index}"]`);
const points = (page: Page) => page.locator(".con-points");
/** Starts the first song with the clock in our hands. Gives back a way to go on to a second of it. */
const begin = async (page: Page) => {
  await hold(page);
  await page.getByRole("button", { name: /^Kettle Weather/ }).focus();
  await page.keyboard.press("Enter");
  await expect(lane(page, 0)).toBeFocused();
  // The first picture of it.
  await page.clock.runFor(20);
  let at = 0.02 - COUNTED;
  return async (second: number) => {
    const left = Math.round((second - at) * 1000);
    if (left > 60) await page.clock.fastForward(left - 40);
    await page.clock.runFor(Math.min(left, 40));
    at += left / 1000;
  };
};

test("a note counts when it's struck as it gets there, by its place on any keyboard", async ({ page }) => {
  await open(page, "plectrum");
  const until = await begin(page);
  await expect(page.locator(".con-counting")).toHaveText("4");
  for (const [index, note] of kettle.notes.slice(0, 3).entries()) {
    await until(note.at);
    await page.keyboard.down(letters[note.lane]);
    await expect(lane(page, note.lane)).toHaveAttribute("data-down");
    await expect(points(page)).toHaveText(String((index + 1) * 100));
    await page.keyboard.up(letters[note.lane]);
    await expect(lane(page, note.lane)).not.toHaveAttribute("data-down");
  }
  await expect(page.locator(".con-counting")).toHaveCount(0);
  await expect(page.locator(".ple-notches [data-on]")).toHaveCount(3);
  // One that nobody struck, and the row is over. What there was stays.
  await until(kettle.notes[3].at + 0.3);
  await expect(page.locator(".ple-notches [data-on]")).toHaveCount(0);
  await expect(points(page)).toHaveText("300");
});

test("it stops for whoever has to answer the door, and counts them back in", async ({ page }) => {
  await open(page, "plectrum");
  const until = await begin(page);
  await until(kettle.notes[0].at);
  await page.keyboard.press(letters[kettle.notes[0].lane]);
  await expect(points(page)).toHaveText("100");
  await page.keyboard.press("Escape");
  const stopped = page.getByRole("dialog", { name: "Stopped" });
  await expect(stopped).toBeVisible();
  await expect(page.locator(":focus")).toHaveText("Carry on");
  // However long that takes, nothing goes by.
  await page.clock.fastForward(60_000);
  await page.keyboard.press("Enter");
  await expect(stopped).toHaveCount(0);
  await skip(page, 0.36);
  await expect(page.locator(".con-counting")).toHaveText("3");
  await skip(page, 3 * kettle.beat - 0.01 + kettle.notes[1].at - kettle.notes[0].at);
  await page.keyboard.press(letters[kettle.notes[1].lane]);
  await expect(points(page)).toHaveText("200");
  // Somebody goes to another tab: it waits for them as well, and the first Escape after that is the way out.
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(stopped).toBeVisible();
  await page.evaluate(() => {
    delete (document as unknown as { hidden?: boolean }).hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.resume();
  await page.keyboard.press("Escape");
  await expect(page.locator(".con-shelf [aria-current]")).toBeVisible();
  await expect(points(page)).toHaveCount(0);
});

/** A controller with shapes on it, and a way to press each of its buttons. */
const withPad = async (page: Page) => {
  await page.addInitScript(() => {
    const pad = { id: "DualSense Wireless Controller", mapping: "standard", connected: true, index: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    Object.assign(window, { pad });
    navigator.getGamepads = () => [pad] as unknown as Gamepad[];
  });
  return {
    connect: () => page.evaluate(() => dispatchEvent(new Event("gamepadconnected"))),
    /** From 0 to 1, as far as it's pressed. */
    async set(button: number, value: number) {
      await page.evaluate(([button, value]) => void Object.assign((window as unknown as { pad: { buttons: object[] } }).pad.buttons[button], { pressed: value > 0.5, value }), [button, value] as const);
      await go(page, 0.04);
    },
  };
};
/** L2, L1, R1, R2 and the lowest of the four, by the numbers a browser has for them. */
const [L2, L1, R1, R2, CROSS] = [6, 4, 5, 7, 0];

test("a pad plays it as well, with two fingers of each hand on its shoulders", async ({ page }) => {
  const { connect, set } = await withPad(page);
  await open(page, "plectrum");
  const until = await begin(page);
  await connect();
  const [first] = kettle.notes;
  await until(first.at);
  await set([L2, L1, R1, R2][first.lane], 1);
  await expect(lane(page, first.lane)).toHaveAttribute("data-down");
  await expect(points(page)).toHaveText("100");
  await expect(page.locator(".ple-key")).toHaveText(["L2", "L1", "R1", "R2"]);
  // Two at once, for a chord.
  await set([L2, L1, R1, R2][first.lane], 0);
  await set(L1, 1);
  await set(R1, 1);
  await expect(page.locator(".ple-key[data-down]")).toHaveCount(2);
  await set(L1, 0);
  await set(R1, 0);
  await expect(page.locator(".ple-key[data-down]")).toHaveCount(0);
  // A trigger doesn't have to go all the way, and one that a finger only rests on isn't pulled.
  await set(L2, 0.1);
  await expect(page.locator(".ple-key[data-down]")).toHaveCount(0);
  await set(L2, 0.4);
  await expect(lane(page, 0)).toHaveAttribute("data-down");
  await set(L2, 0.05);
  await expect(page.locator(".ple-key[data-down]")).toHaveCount(0);
  // There's no fifth string here, and a thumb that slips costs nobody the song.
  for (const button of [CROSS, 2, 3, 12, 14]) {
    await set(button, 1);
    await set(button, 0);
  }
  await expect(page.locator(".ple-key[data-down]")).toHaveCount(0);
  await expect(lane(page, 0)).toBeFocused();
  await set(1, 1);
  await expect(page.getByRole("dialog", { name: "Stopped" })).toBeVisible();
});

test("it has three strings, four or five, and a pad has a finger for each of them", async ({ page }) => {
  const { connect, set } = await withPad(page);
  await open(page, "plectrum", { songs: { "plectrum/kettle": 25240, "plectrum/kettle/hard": 310 } });
  const [easy, medium, hard] = ["Easy", "Medium", "Hard"].map((name) => page.getByRole("radio", { name }));
  const song = page.getByRole("button", { name: /^Kettle Weather/ });
  await expect(medium).toBeChecked();
  await expect(page.locator(".ple-key")).toHaveCount(4);
  await expect(song).toContainText("25,240");
  await easy.click();
  await expect(page.locator(".ple-key")).toHaveCount(3);
  await expect(page.getByRole("list", { name: "Songs on three strings" })).toBeVisible();
  // What somebody did on four isn't what they did on three.
  await expect(song).not.toContainText("25,240");
  // With a pad the shoulders go from one to the next, and stop at the last.
  await hold(page);
  await connect();
  for (let press = 0; press < 3; press++) {
    await set(R1, 1);
    await set(R1, 0);
  }
  await expect(hard).toBeChecked();
  await expect(song).toContainText("310");
  await expect(page.locator(".ple-key")).toHaveText(["L2", "L1", "R1", "R2", "Cross"]);
  await song.focus();
  await set(CROSS, 1);
  await expect(page.getByRole("group", { name: "Five strings" })).toBeVisible();
  await expect(lane(page, 0)).toBeFocused();
  await set(CROSS, 0);
  const { notes, beat } = setOut(songOf("kettle")!, "hard");
  const fifth = notes.find(({ lane, at }) => lane === 4 && notes.filter((note) => note.at === at).length === 1)!;
  // Since it began there have been two pictures of forty milliseconds.
  await skip(page, fifth.at + 4 * beat + 0.35 - 0.08);
  await set(CROSS, 1);
  await expect(lane(page, 4)).toHaveAttribute("data-down");
  await expect(points(page)).toHaveText("100");
  await set(CROSS, 0);
  await set(1, 1);
  await expect(page.getByRole("dialog", { name: "Stopped" })).toBeVisible();
  // It's how they like it, the next time as well.
  expect((await kept(page)).level).toBe("hard");
});

test("on three strings the song is the same and there's less of it to play, by the letters or the arrows", async ({ page }) => {
  await open(page, "plectrum", { level: "easy" });
  const { notes, long } = setOut(songOf("kettle")!, "easy");
  const until = await begin(page);
  await expect(page.locator(".ple-key")).toHaveText(["D", "F", "J"]);
  await expect(page.getByRole("button", { name: "The highest string" })).toHaveAttribute("data-lane", "2");
  await until(notes[0].at);
  await page.keyboard.press(["ArrowLeft", "ArrowDown", "ArrowUp"][notes[0].lane]);
  await expect(points(page)).toHaveText("100");
  // The keys of the other strings are nobody's, and spoil nothing.
  for (const key of ["KeyK", "KeyL", "ArrowRight", "Slash"]) await page.keyboard.press(key);
  await expect(page.locator(".ple-notches [data-on]")).toHaveCount(1);
  await expect(lane(page, 0)).toBeFocused();
  await until(long + 1.6);
  const over = page.getByRole("dialog", { name: "That’s the song" });
  await expect(over).toContainText(`1 of ${notes.length} notes on three strings`);
  const { songs } = await kept(page);
  expect(songs["plectrum/kettle/easy"]).toBe(100);
  expect(songs["plectrum/kettle"]).toBeUndefined();
});

test("what was done of a song is kept when it's over, and the next one to beat it is told so", async ({ page }) => {
  await open(page, "plectrum", { songs: { "plectrum/kettle": 90 } });
  await expect(page.getByRole("button", { name: /^Kettle Weather/ })).toContainText("90");
  const until = await begin(page);
  await until(kettle.notes[0].at);
  await page.keyboard.press(letters[kettle.notes[0].lane]);
  await expect(points(page)).toHaveText("100");
  await until(kettle.long + 1.6);
  const over = page.getByRole("dialog", { name: "That’s the song" });
  await expect(over).toContainText("100, and that’s your best");
  await expect(over).toContainText(`1 of ${kettle.notes.length} notes`);
  await expect(over.getByRole("listitem").first()).toContainText("Nan");
  await expect(page.locator(":focus")).toHaveText("Again");
  expect((await kept(page)).songs["plectrum/kettle"]).toBe(100);
  await over.getByRole("button", { name: "Songs" }).click();
  await expect(page.getByRole("button", { name: /^Kettle Weather/ })).toBeFocused();
});

test("nothing is heard until somebody asks for it", async ({ page }) => {
  await page.addInitScript(() => {
    const Own = window.AudioContext;
    Object.assign(window, { made: 0 });
    window.AudioContext = class extends Own {
      constructor(...how: ConstructorParameters<typeof AudioContext>) {
        super(...how);
        (window as unknown as { made: number }).made++;
      }
    };
  });
  const made = () => page.evaluate(() => (window as unknown as { made: number }).made);
  await open(page, "spinet");
  await page.getByRole("button", { name: "C 4", exact: true }).click();
  expect(await made()).toBe(0);
  await open(page, "plectrum");
  const ask = page.getByRole("button", { name: "Turn the sound on" });
  await page.getByRole("button", { name: /^The Lift/ }).click();
  await expect(points(page)).toHaveText("0");
  await page.keyboard.press("KeyD");
  expect(await made()).toBe(0);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Songs" }).click();
  await ask.click();
  await expect(page.getByText("You’ll hear it.")).toBeVisible();
  await expect.poll(made).toBe(1);
  await page.getByRole("button", { name: "Turn it off" }).click();
  await expect(ask).toBeVisible();
});

test.describe("with fingers", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  /** One finger, wherever it comes down. */
  const finger = (page: Page, id: number, type: "pointerdown" | "pointermove" | "pointerup", x: number, y: number) =>
    page.evaluate(([id, type, x, y]) => void (document.elementFromPoint(x, y) ?? document.body).dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: "touch", clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: type === "pointerup" ? 0 : 1 })), [id, type, x, y] as const);
  const middle = async (page: Page, what: string) => {
    const box = (await page.locator(what).boundingBox())!;
    return [box.x + box.width / 2, box.y + box.height * 0.8] as const;
  };

  for (const [how, size] of [["upright", { width: 390, height: 844 }], ["lying down", { width: 844, height: 390 }], ["on the smallest there is", { width: 320, height: 568 }]] as const)
    test(`both are played by several at once, ${how}`, async ({ page }) => {
      await page.setViewportSize(size);
      await open(page, "plectrum");
      await page.getByRole("button", { name: /^Kettle Weather/ }).click();
      const [one, two] = [await middle(page, '.ple-key[data-lane="0"]'), await middle(page, '.ple-key[data-lane="3"]')];
      await finger(page, 1, "pointerdown", ...one);
      // The other thumb is up on the road, on its own side of it.
      await finger(page, 2, "pointerdown", two[0], size.height * 0.6);
      await expect(page.locator(".ple-key[data-down]")).toHaveCount(2);
      await finger(page, 1, "pointerup", ...one);
      await expect(page.locator(".ple-key[data-down]")).toHaveCount(1);
      await expect(lane(page, 3)).toHaveAttribute("data-down");
      await finger(page, 2, "pointerup", 5, 5);
      await expect(page.locator(".ple-key[data-down]")).toHaveCount(0);

      await open(page, "spinet");
      const keys = page.locator(".spi-key");
      await expect(keys.first()).toBeVisible();
      const wide = await page.locator(".spi-key:not([data-black])").evaluateAll((all) => Math.min(...all.map((key) => key.getBoundingClientRect().width)));
      expect(wide).toBeGreaterThan(size.width < 360 ? 36 : 43);
      const [c, e] = [await middle(page, '[data-pitch="60"]'), await middle(page, '[data-pitch="64"]')];
      await finger(page, 1, "pointerdown", ...c);
      await finger(page, 2, "pointerdown", ...e);
      await expect(page.locator(".spi-key[data-down]")).toHaveCount(2);
      // One of them runs along the keys, and takes each it comes to.
      await finger(page, 2, "pointermove", ...(await middle(page, '[data-pitch="65"]')));
      await expect(page.locator('[data-pitch="65"]')).toHaveAttribute("data-down", "mine");
      await expect(page.locator('[data-pitch="64"]')).not.toHaveAttribute("data-down");
      await finger(page, 1, "pointerup", ...c);
      await finger(page, 2, "pointerup", ...e);
      await expect(page.locator(".spi-key[data-down]")).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
});

test("a phone that's turned has them as they'd be if it had always been held that way", async ({ page }) => {
  const upright = { width: 390, height: 844 };
  const lying = { width: 844, height: 390 };
  // How far the neck reaches at its foot, and how many keys there are and how wide.
  const shapes = {
    plectrum: () => page.locator(".ple-stage").evaluate((stage) => stage.style.getPropertyValue("--ple-medium")),
    spinet: () => page.locator(".spi").evaluate((all) => all.getAttribute("style")),
  };
  for (const game of ["plectrum", "spinet"] as const) {
    const own: (string | null)[] = [];
    for (const size of [upright, lying]) {
      await page.setViewportSize(size);
      await open(page, game);
      await expect.poll(shapes[game]).toBeTruthy();
      own.push(await shapes[game]());
    }
    expect(own[0]).not.toBe(own[1]);
    await page.setViewportSize(upright);
    await expect.poll(shapes[game]).toBe(own[0]);
    await page.setViewportSize(lying);
    await expect.poll(shapes[game]).toBe(own[1]);
  }
});

/* ---- Spinet ---- */
const next = (page: Page) => page.locator(".spi-key[data-next]");

test("a roll waits for the right key, and says which", async ({ page }) => {
  await open(page, "spinet");
  await expect(page.getByRole("button", { name: /^Crumbs on the Lid/ })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(next(page)).toHaveAccessibleName("E 4");
  await expect(next(page)).toBeFocused();
  await expect(page.locator(".spi").getByRole("status")).toHaveText("E 4");
  // Not that one. It's still waiting, and it'll be right the second time and not the first.
  await page.keyboard.press("KeyF");
  await expect(next(page)).toHaveAccessibleName("E 4");
  await page.keyboard.press("KeyD");
  await expect(next(page)).toHaveAccessibleName("G 4");
  await expect(page.getByText("of 1, right first time")).toBeVisible();
  await expect(page.locator(".con-points")).toHaveText("0");
  // By its letter, by the arrows from there, and with a mouse.
  await page.keyboard.press("KeyG");
  await expect(page.locator(".con-points")).toHaveText("1");
  await expect(next(page)).toHaveAccessibleName("E 4");
  await page.keyboard.press("Space");
  await expect(next(page)).toHaveAccessibleName("C 4");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("button", { name: "C 4", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(next(page)).toHaveAccessibleName("D 4");
  const box = (await next(page).boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.9);
  await expect(page.getByText("of 5, right first time")).toBeVisible();
  await expect(page.locator(".con-points")).toHaveText("4");
  // One step back is the rolls, and one more the shelf.
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /^Crumbs on the Lid/ })).toBeFocused();
  await expect(next(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator(".con-shelf [aria-current]")).toBeVisible();
});

test("by heart it plays a line, waits for it, and has one more", async ({ page }) => {
  await open(page, "spinet");
  await hold(page);
  await page.getByRole("radio", { name: "By heart" }).click();
  await page.getByRole("button", { name: /^Crumbs on the Lid/ }).click();
  await expect(page.getByText("Watch. 3 notes")).toBeVisible();
  // The first of them lights up as it's played: with the sound off that's all there is to go by.
  await skip(page, 1.1);
  await expect(page.getByRole("button", { name: "E 4", exact: true })).toHaveAttribute("data-down", "its");
  await skip(page, 4);
  await expect(page.getByText("Your turn. 0 of 3")).toBeVisible();
  await expect(page.locator(".spi-key[data-down]")).toHaveCount(0);
  for (const key of ["KeyD", "KeyG", "KeyD"]) await page.keyboard.press(key);
  await expect(page.getByText("Watch. 4 notes")).toBeVisible();
  await expect(page.locator(".con-points")).toHaveText("3");
  await skip(page, 6);
  await expect(page.getByText("Your turn. 0 of 4")).toBeVisible();
  await expect(page.locator(".spi-slips [data-out]")).toHaveCount(0);
  for (let slip = 1; slip <= 3; slip++) {
    await page.keyboard.press("KeyF");
    await expect(page.locator(".spi-slips [data-out]")).toHaveCount(slip);
    await skip(page, slip < 3 ? 6 : 1.3);
  }
  const over = page.getByRole("dialog", { name: "That’s it" });
  await expect(over).toContainText("3 notes by heart, and that’s your best");
  await expect(page.locator(":focus")).toHaveText("Again");
  expect((await kept(page)).songs["spinet/crumbs/heart"]).toBe(3);
});

test("what comes to mind is punched into the paper, and can be heard again", async ({ page }) => {
  await open(page, "spinet");
  await hold(page);
  await expect(page.getByRole("button", { name: "Play it back" })).toHaveCount(0);
  for (const key of ["KeyA", "KeyW", "KeyJ"]) {
    await page.keyboard.down(key);
    await skip(page, 0.3);
    await expect(page.locator(".spi-key[data-down]")).toHaveCount(1);
    await page.keyboard.up(key);
    await go(page, 0.1);
  }
  await page.getByRole("button", { name: "Play it back" }).click();
  await expect(page.locator(".spi-key[data-down]")).toHaveCount(0);
  await skip(page, 0.75);
  await expect(page.locator('[data-pitch="60"]')).toHaveAttribute("data-down", "its");
  await skip(page, 0.8);
  await expect(page.locator('[data-pitch="60"]')).not.toHaveAttribute("data-down");
  await expect(page.locator('[data-pitch="71"]')).toHaveAttribute("data-down", "its");
  await skip(page, 0.6);
  await expect(page.locator(".spi-key[data-down]")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Play it back" })).toBeVisible();
  // An octave up, by its letter and by its button.
  await expect(page.getByRole("button", { name: "C 4", exact: true })).toBeVisible();
  await page.keyboard.press("KeyX");
  await page.keyboard.down("KeyA");
  await expect(page.getByRole("button", { name: "C 5", exact: true })).toHaveAttribute("data-down", "mine");
  await page.keyboard.up("KeyA");
  await page.getByRole("button", { name: "An octave lower" }).click();
  await page.keyboard.down("KeyA");
  await expect(page.getByRole("button", { name: "C 4", exact: true })).toHaveAttribute("data-down", "mine");
  await page.keyboard.up("KeyA");
});

/** What a piece of a canvas looks like: where it begins and how big it is, in shares of the whole. */
const piece = (page: Page, what: string, ...place: [x: number, y: number, wide: number, tall: number]) => page.locator(what).evaluate((canvas: HTMLCanvasElement, [x, y, wide, tall]) => {
  const { width, height } = canvas;
  return [...canvas.getContext("2d")!.getImageData(Math.round(width * x), Math.round(height * y), Math.round(width * wide), Math.round(height * tall)).data].reduce((all, each, index) => (all * 31 + each * (index % 7)) % 1_000_003, 7);
}, place);

test("with less movement the strings are a sheet that lies still, and can be played all the same", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "plectrum");
  const until = await begin(page);
  // Well away from the line that shows where it is.
  const sheet = () => piece(page, ".ple-road", 0.55, 0.2, 0.03, 0.5);
  const [first] = kettle.notes;
  await until(-0.6);
  const before = await sheet();
  await until(first.at - 0.4);
  expect(await sheet()).toBe(before);
  // The first note begins the second line, and just then the first makes room for the third. With a picture every 16 ms, one has been drawn since.
  await until(first.at + 0.03);
  expect(await sheet()).not.toBe(before);
  await page.keyboard.press(letters[first.lane]);
  await expect(points(page)).toHaveText("100");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Stopped" })).toBeVisible();
});

test("with less movement the roll goes on in one step, and lies still until the next", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "spinet");
  await hold(page);
  // Above what lights up where a key is pressed.
  const paper = () => piece(page, ".spi-paper", 0.2, 0.2, 0.6, 0.4);
  const bare = await paper();
  await page.getByRole("button", { name: /^Crumbs on the Lid/ }).focus();
  await page.keyboard.press("Enter");
  await expect(next(page)).toHaveAccessibleName("E 4");
  // It's as wide as its keys, which are others now, and it hears of that as it did at first: from the browser.
  await expect.poll(paper).not.toBe(bare);
  await go(page, 1);
  const before = await paper();
  await page.keyboard.press("KeyD");
  await go(page, 0.04);
  const stepped = await paper();
  expect(stepped).not.toBe(before);
  await go(page, 0.7);
  expect(await paper()).toBe(stepped);
  await expect(next(page)).toHaveAccessibleName("G 4");
});

test("at rest neither of them does anything", async ({ page }) => {
  for (const game of ["plectrum", "spinet"] as const) {
    await open(page, game);
    await expect(page.locator("[data-song]").first()).toBeFocused();
    // Whatever has to come in has come in.
    await page.waitForTimeout(900);
    const pictures = await page.evaluate(async () => {
      const own = window.requestAnimationFrame;
      let asked = 0;
      window.requestAnimationFrame = (then) => (asked++, own(then));
      await new Promise((done) => setTimeout(done, 600));
      window.requestAnimationFrame = own;
      return asked;
    });
    expect(pictures, game).toBeLessThan(3);
  }
});
