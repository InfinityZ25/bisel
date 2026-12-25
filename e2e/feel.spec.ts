import { expect, test, type Locator, type Page } from "@playwright/test";

/* What the guide puts in the console. Everything here goes through that, so it's the published code that's tested. */
type Feel = Pick<typeof import("../src/index.js"), "arm" | "burst" | "celebrate" | "collect" | "glowScreen" | "jolt" | "launch" | "refuse" | "ripple" | "setFeel" | "setSoundKit" | "shake" | "shakeScreen" | "shine" | "sound">;
declare global {
  interface Window {
    feel: Feel;
    /** What has been heard, by name. */
    heard: string[];
    clock: number;
    desk: OfflineAudioContext;
  }
}

const open = async (page: Page, feel: Partial<Record<"sound" | "shake" | "glow" | "sparks" | "touch", number>> = {}) => {
  await page.addInitScript((kept) => localStorage.getItem("bisel-feel") ?? localStorage.setItem("bisel-feel", kept), JSON.stringify(feel));
  await page.goto("/bisel/docs/feel/");
  await page.locator("html[data-ready]").waitFor();
  await page.waitForFunction(() => window.feel);
};
const above = (page: Page) => page.locator("[data-above]");

const names = ["tap", "press", "release", "on", "off", "tick", "detent", "open", "close", "slide", "pop", "drop", "whoosh", "good", "bad", "warn", "notice", "coin", "sparkle", "level", "thud", "boom", "alarm", "count", "go"] as const;

test.describe("sound", () => {
  for (const kit of ["felt", "glass", "wood", "metal", "arcade"] as const)
    test(`all of ${kit}, as it leaves the speakers`, async ({ page }) => {
      test.slow();
      const APART = 3.4;
      // The desk is played into a file instead: the same graph, by a clock that's moved by hand.
      await page.addInitScript((seconds) => {
        window.clock = 0;
        const Offline = window.OfflineAudioContext;
        window.AudioContext = class extends Offline {
          constructor() {
            super(2, 44100 * seconds, 44100);
            window.desk = this as unknown as OfflineAudioContext;
          }
          get state() { return "running" as const; }
          get currentTime() { return window.clock; }
          resume() { return Promise.resolve(); }
          suspend() { return Promise.resolve(); }
        } as unknown as typeof AudioContext;
        Object.defineProperty(navigator, "userActivation", { value: { hasBeenActive: true, isActive: true } });
      }, names.length * APART + 1);
      await open(page, { sound: 1 });
      const rows = await page.evaluate(async ([kit, names, APART]) => {
        names.forEach((name, index) => {
          window.clock = 0.5 + index * APART;
          window.feel.sound(name, { kit });
        });
        const out = await OfflineAudioContext.prototype.startRendering.call(window.desk);
        const [left, right] = [out.getChannelData(0), out.getChannelData(1)];
        const rate = out.sampleRate;
        return names.map((name, index) => {
          const from = Math.round((0.5 + index * APART) * rate);
          const part = left.subarray(from - 200, from + (APART - 0.2) * rate);
          let [peak, sum, end, jump] = [0, 0, 0, 0];
          part.forEach((sample, at) => {
            peak = Math.max(peak, Math.abs(sample), Math.abs(right[from - 200 + at]));
            sum += sample;
            if (at > part.length - rate / 20) end = Math.max(end, Math.abs(sample));
            // From before it's played to just after: it may rise fast, and not at once.
            if (at && at < 208) jump = Math.max(jump, Math.abs(sample - part[at - 1]));
          });
          return { name, peak: 20 * Math.log10(peak), still: Math.abs(sum / part.length), end, jump };
        });
      }, [kit, names, APART] as const);
      for (const { name, peak, still, end, jump } of rows) {
        expect(peak, `${name} peaks`).toBeLessThan(-6);
        expect(peak, `${name} is there`).toBeGreaterThan(-40);
        expect(still, `${name} leaves nothing to one side`).toBeLessThan(0.001);
        expect(end, `${name} dies away`).toBeLessThan(0.0005);
        expect(jump, `${name} starts without a click`).toBeLessThan(0.05);
      }
    });

  test("makes nothing at all until somebody turns it on", async ({ page }) => {
    await page.addInitScript(() => {
      const Real = window.AudioContext;
      window.heard = [];
      window.AudioContext = class extends Real {
        constructor(...given: ConstructorParameters<typeof AudioContext>) {
          super(...given);
          window.heard.push("made");
        }
      };
    });
    await open(page);
    await page.getByRole("button", { name: "A desk bell" }).click();
    await page.evaluate(() => window.feel.celebrate());
    expect(await page.evaluate(() => window.heard)).toEqual([]);
    await page.getByRole("button", { name: "Turn the sound on" }).first().click();
    expect(await page.evaluate(() => window.heard)).toEqual(["made"]);
  });

  test("comes on by itself for a pad, which is only there to be heard, and stays off once it's turned off", async ({ page }) => {
    await open(page);
    const level = () => page.evaluate(() => JSON.parse(localStorage.getItem("bisel-feel")!).sound);
    const bar = page.locator("div:has(> [data-demo] [data-pad])").first();
    await expect(bar.getByText("The sound is off")).toBeVisible();
    await page.locator("[data-pad=coin]").click();
    await expect(bar.getByText("The sound is on")).toBeVisible();
    expect(await level()).toBe(0.6);
    await bar.getByRole("button", { name: "Turn it off" }).click();
    await page.locator("[data-pad=drop]").click();
    await expect(bar.getByText("The sound is off")).toBeVisible();
    expect(await level()).toBe(0);
  });

  test("has everything ready by the time the first one is asked for", async ({ page }) => {
    await page.addInitScript(() => {
      window.heard = [];
      const Real = window.AudioContext;
      window.AudioContext = class extends Real {
        constructor(...given: ConstructorParameters<typeof AudioContext>) {
          super(...given);
          window.heard.push("desk");
        }
      };
      const cut = BaseAudioContext.prototype.createBuffer;
      BaseAudioContext.prototype.createBuffer = function (...given) {
        window.heard.push("buffer");
        return cut.apply(this, given);
      };
      const read = CanvasRenderingContext2D.prototype.getImageData;
      CanvasRenderingContext2D.prototype.getImageData = function (...given: Parameters<typeof read>) {
        window.heard.push("pixels");
        return read.apply(this, given);
      };
    });
    await open(page, { sound: 0.5 });
    expect(await page.evaluate(() => window.heard)).toEqual([]);
    // It takes a gesture, and nothing has to be heard for it.
    await page.locator("article h1").click();
    await expect.poll(() => page.evaluate(() => window.heard[0])).toBe("desk");
    // One is worked out for whoever is waiting, and the other two when there's nothing else to do.
    expect(await page.evaluate(() => {
      window.heard = [];
      window.feel.sound("coin", { kit: "glass" });
      return window.heard;
    })).toEqual(["buffer"]);
    await expect.poll(() => page.evaluate(() => window.heard)).toEqual(["buffer", "buffer", "buffer"]);
    // What colour a tone is isn't asked of a canvas, which has to wait for the graphics card.
    expect(await page.evaluate(() => {
      window.heard = [];
      window.feel.glowScreen({ tone: "good" });
      window.feel.ripple({ x: 300, y: 300 }, { tone: "third" });
      return window.heard;
    })).toEqual([]);
  });

  test("held from the keyboard stays up until it's let go", async ({ page }) => {
    await open(page, { sound: 0.5 });
    const engine = page.locator("section", { has: page.locator("#held") }).getByRole("slider", { name: "Engine" });
    await engine.press("End");
    await page.waitForTimeout(400);
    await expect(engine).toHaveValue("1");
    await engine.press("Escape");
    await expect(engine).toHaveValue("0");
    await engine.press("End");
    await page.keyboard.press("Tab");
    await expect(engine).toHaveValue("0");
  });

  test("turned on or off, moves nothing on the page", async ({ page }) => {
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await open(page);
      const places = () => page.locator("article h2, [data-pad=coin]").evaluateAll((all) => all.map((each) => Math.round(each.getBoundingClientRect().top + scrollY)));
      const before = await places();
      // By keyboard: Safari doesn't move the focus to a button that's clicked.
      await page.getByRole("button", { name: "Turn it on" }).first().press("Enter");
      await expect(page.getByRole("button", { name: "Turn it off" }).first()).toBeFocused();
      expect(await places()).toEqual(before);
      await page.keyboard.press("Enter");
      await page.getByRole("button", { name: "Turn the sound on" }).first().press("Enter");
      expect(await places()).toEqual(before);
      // The large button has gone, and the small one is there for whoever was on it.
      await expect(page.getByRole("button", { name: "Turn the sound off" }).first()).toBeFocused();
      await page.evaluate(() => localStorage.clear());
    }
  });
});

/** Knows every sound by its buffer: they're kept, so the one that's played is the one that was learnt. */
async function listen(page: Page) {
  await page.addInitScript(() => {
    const known = new Map<AudioBuffer | null, string>();
    const start = AudioBufferSourceNode.prototype.start;
    let learning = "";
    window.heard = [];
    // The second and the third of each are made when the page has a moment. It has one straight away.
    window.requestIdleCallback = (work) => (work({ didTimeout: false, timeRemaining: () => 50 }), 0);
    // A machine without a sound card never gets its context going. What's asked of it is all that matters here.
    Object.defineProperty(BaseAudioContext.prototype, "state", { get: () => "running" });
    Object.defineProperty(BaseAudioContext.prototype, "currentTime", { get: () => performance.now() / 1000 });
    Object.assign(window, {
      learn: (names: readonly string[]) => {
        for (const name of names)
          for (let turn = 0; turn < 9; turn++) {
            learning = name;
            // One after another, or the second would be the first still going.
            window.feel.sound(name as "tap", { volume: 0.01, delay: turn * 40 });
          }
        learning = "";
      },
    });
    AudioBufferSourceNode.prototype.start = function (...given: Parameters<AudioBufferSourceNode["start"]>) {
      if (learning) known.set(this.buffer, learning);
      else window.heard.push(known.get(this.buffer) ?? "?");
      return start.apply(this, given);
    };
  });
}
const heardAfter = async (page: Page, act: () => Promise<unknown>) => {
  await page.waitForTimeout(80);
  await page.evaluate(() => (window.heard = []));
  await act();
  await page.waitForTimeout(150);
  return page.evaluate(() => window.heard);
};

test.describe("a soundscape", () => {
  test.beforeEach(async ({ page }) => {
    await listen(page);
    await open(page, { sound: 0.5 });
    await page.locator("#soundscape").scrollIntoViewIfNeeded();
    // The first press lets the page make a sound at all.
    await page.locator("#soundscape").click();
    await page.evaluate((names) => (window as unknown as { learn: (names: readonly string[]) => void }).learn(names), names);
    await page.waitForTimeout(500);
  });

  test("hears what every control does", async ({ page }) => {
    const part = page.locator("section", { has: page.locator("#soundscape") });
    expect(await heardAfter(page, () => part.getByRole("switch", { name: "Dust bag" }).click())).toEqual(["off"]);
    expect(await heardAfter(page, () => part.getByRole("switch", { name: "Dust bag" }).press("Space"))).toEqual(["on"]);
    expect(await heardAfter(page, () => part.getByRole("checkbox", { name: "Gloves on" }).click())).toEqual(["tap"]);
    expect(await heardAfter(page, () => part.getByRole("tab", { name: "Sand" }).click())).toEqual(["slide"]);
    expect(await heardAfter(page, () => part.getByRole("tab", { name: "Sand" }).click())).toEqual([]);
    expect(await heardAfter(page, () => part.getByRole("slider", { name: "Speed of the saw" }).press("End"))).toEqual(["detent"]);
    expect(await heardAfter(page, () => part.getByRole("button", { name: "Cut the oak" }).click())).toEqual(["press", "release", "good"]);
  });

  test("hears menus, dialogs and toasts open and close", async ({ page }) => {
    const part = page.locator("section", { has: page.locator("#soundscape") });
    // It opens on the way down or on the way up, as the browser has it.
    expect((await heardAfter(page, () => part.getByRole("button", { name: "More", exact: true }).click())).sort()).toEqual(["open", "press", "release"]);
    expect(await heardAfter(page, () => page.keyboard.press("Escape"))).toEqual(["close"]);
    expect(await heardAfter(page, () => part.getByRole("button", { name: "Open a dialog" }).click())).toEqual(["press", "release", "open"]);
    await page.waitForTimeout(300);
    expect((await heardAfter(page, () => page.getByRole("dialog").getByRole("button", { name: "Not yet" }).click())).filter((name) => name === "close")).toHaveLength(1);
    await part.getByRole("button", { name: "More", exact: true }).click();
    expect(await heardAfter(page, () => page.getByRole("menuitem", { name: "Start the saw" }).click())).toContain("bad");
  });

  test("leaves alone what asks for something else, or for quiet", async ({ page }) => {
    await page.evaluate(() => {
      const box = document.createElement("div");
      box.style.cssText = "position:fixed;inset:auto auto 0 0;z-index:90";
      box.innerHTML = '<button data-sound="coin">Pay</button><span data-sound="none"><button>Hush</button></span><button disabled>Off</button>';
      document.body.append(box);
    });
    expect(await heardAfter(page, () => page.getByRole("button", { name: "Pay", exact: true }).click())).toEqual(["coin"]);
    expect(await heardAfter(page, () => page.getByRole("button", { name: "Hush" }).click())).toEqual([]);
    expect(await heardAfter(page, () => page.getByRole("button", { name: "Off", exact: true }).click({ force: true }))).toEqual([]);
  });

  test("only types out loud when it's asked to", async ({ page }) => {
    const part = page.locator("section", { has: page.locator("#soundscape") });
    const note = part.getByLabel("Note for the workshop");
    await note.click();
    expect(await heardAfter(page, () => note.pressSequentially("oak", { delay: 40 }))).toEqual([]);
    await part.getByRole("switch", { name: "A sound for every letter" }).click();
    await note.click();
    expect(await heardAfter(page, () => note.pressSequentially("oak", { delay: 40 }))).toEqual(["tick", "tick", "tick"]);
  });
});

/** Owns the time: nothing on the page gets any older until it's told to. So there can be a picture of every moment, however slow the computer is. */
async function ownTheTime(page: Page) {
  await page.clock.install();
  await page.addInitScript(() => {
    const going = new Map<Animation, number>();
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...given: Parameters<Element["animate"]>) {
      const animation = animate.apply(this, given);
      animation.pause();
      going.set(animation, performance.now());
      return animation;
    };
    setInterval(() => going.forEach((began, animation) => {
      if (animation.playState === "idle" || animation.playState === "finished") return void going.delete(animation);
      const at = performance.now() - began;
      if (at < Number(animation.effect!.getComputedTiming().endTime)) animation.currentTime = at;
      else animation.finish();
    }), 10);
  });
}

/**
 * Asks for something again and again for three seconds, and measures what comes
 * of it in the picture itself, in tiles of ten pixels. A change is a tenth of
 * all the light a screen can give, in the way the rule about seizures counts it.
 */
async function attack(page: Page, every: number, ask: (turn: number) => void) {
  const STEP = 40;
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.evaluate((ask) => Object.assign(window, { ask: new Function(`return ${ask}`)() }), ask.toString());
  const pictures: string[] = [];
  for (let time = 0, turn = 0; time < 3200; time += STEP) {
    if (time < 2600) for (; turn * every <= time; turn++) await page.evaluate((turn) => (window as unknown as { ask: (turn: number) => void }).ask(turn), turn);
    await page.clock.runFor(STEP);
    pictures.push((await page.screenshot({ scale: "css" })).toString("base64"));
  }
  const reader = await page.context().newPage();
  const seen = await reader.evaluate(async ([pictures, STEP]) => {
    const straight = Array.from({ length: 256 }, (_, value) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4));
    let tiles: { light: number[]; red: number[] }[] = [];
    for (const picture of pictures) {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${picture}`)).blob());
      const pen = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height }).getContext("2d")!;
      pen.drawImage(image, 0, 0);
      const { data, width, height } = pen.getImageData(0, 0, image.width, image.height);
      const across = Math.floor(width / 10);
      tiles = tiles.length ? tiles : Array.from({ length: across * Math.floor(height / 10) }, () => ({ light: [], red: [] }));
      tiles.forEach((tile, index) => {
        const [left, top] = [(index % across) * 10, Math.floor(index / across) * 10];
        const sum = [0, 0, 0];
        for (let y = top; y < top + 10; y += 2) for (let x = left; x < left + 10; x += 2) for (const each of [0, 1, 2]) sum[each] += straight[data[(y * width + x) * 4 + each]] / 25;
        tile.light.push(0.2126 * sum[0] + 0.7152 * sum[1] + 0.0722 * sum[2]);
        tile.red.push(sum[0] > 0.1 ? sum[0] / (sum[0] + sum[1] + sum[2]) : 0);
      });
    }
    // Each time one starts to get brighter or darker by that much, the first time too. The most of them in any one second.
    const changes = tiles.map(({ light }) => {
      const turns: number[] = [];
      let [way, extreme] = [0, light[0]];
      light.forEach((now, at) => {
        if (way > 0 ? now > extreme : way < 0 && now < extreme) extreme = now;
        else if (Math.abs(now - extreme) > 0.1 && Math.min(now, extreme) < 0.8) {
          turns.push(at * STEP);
          way = Math.sign(now - extreme);
          extreme = now;
        }
      });
      return Math.max(0, ...turns.map((from) => turns.filter((time) => time >= from && time < from + 1000).length));
    });
    const share = (few: number) => changes.filter((count) => count > few).length / tiles.length;
    return { most: Math.max(...changes), lit: share(0), overThree: share(3), red: tiles.filter(({ red }) => Math.max(...red) > 0.8).length / tiles.length };
  }, [pictures, STEP] as const);
  await reader.close();
  return seen;
}

test.describe("it can't flash, whatever it's asked", () => {
  test.use({ viewport: { width: 1000, height: 700 } });
  test.beforeEach(async ({ page }) => {
    test.slow();
    await ownTheTime(page);
  });
  /** Cards from side to side, which is more than any one of them. */
  const deal = (page: Page, count: number) =>
    page.evaluate((count) => {
      document.body.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:16px;padding:16px">${'<div class="lifted" data-card style="width:148px;height:148px;border-radius:14px"></div>'.repeat(count)}</div>`;
    }, count);

  for (const [name, colorScheme, every, cards, ask] of [
    ["red, all over", "dark", 60, 0, () => window.feel.glowScreen({ tone: "rgb(255 0 0)", strength: 1, duration: 120 })],
    ["one colour after another", "dark", 60, 0, (turn: number) => window.feel.glowScreen({ tone: ["bad", "white", "good"][turn % 3], strength: 1, duration: 120, from: (["edges", "middle"] as const)[turn % 2] })],
    ["from side to side, on paper", "light", 100, 0, (turn: number) => window.feel.glowScreen({ tone: "ink", strength: 1, duration: 120, from: (["start", "end"] as const)[turn % 2] })],
    ["put on and off", "dark", 260, 0, () => {
      const own = window as unknown as { off?: () => void };
      own.off = own.off ? void own.off() : window.feel.glowScreen({ tone: "white", strength: 1, hold: true, breathe: 200 });
    }],
    ["every card at once", "dark", 200, 24, () => document.querySelectorAll<HTMLElement>("[data-card]").forEach((card) => window.feel.shine(card, { tone: "white", strength: 1, duration: 110 }))],
    ["one card after another", "dark", 20, 24, (turn: number) => window.feel.shine(document.querySelectorAll<HTMLElement>("[data-card]")[(turn * 7) % 24], { tone: "white", strength: 1, duration: 110 })],
    ["cards and the screen in turn", "dark", 100, 24, (turn: number) => (turn % 2 ? window.feel.glowScreen({ tone: "white", strength: 1, duration: 90 }) : document.querySelectorAll<HTMLElement>("[data-card]").forEach((card) => window.feel.shine(card, { tone: "white", strength: 1, duration: 90 })))],
    ["rings", "dark", 200, 24, () => { for (let ring = 0; ring < 8; ring++) window.feel.ripple({ x: 300 + (ring % 4) * 130, y: 280 + (ring % 2) * 140 }, { tone: "white", strength: 1 }); }],
    ["rings of ink on paper", "light", 100, 24, (turn: number) => window.feel.ripple({ x: 300 + (turn % 4) * 130, y: 350 }, { tone: "ink", strength: 1 })],
  ] as const)
    test(name, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await open(page);
      if (cards) await deal(page, cards);
      const { lit, overThree, red } = await attack(page, every, ask);
      expect(lit, "there's light at all").toBeGreaterThan(0.01);
      // Three hundredths of this screen are a quarter of what the eye sees sharply, and less than that is held to be safe.
      expect(overThree, "changes more than three times in a second").toBeLessThan(0.03);
      expect(red, "is a pure red").toBeLessThan(0.01);
    });

  test("one small thing may light up again sooner, three times in a second at the most", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await open(page);
    await deal(page, 1);
    const { most } = await attack(page, 50, () => window.feel.shine(document.querySelector<HTMLElement>("[data-card]"), { tone: "white", strength: 1, duration: 110 }));
    expect(most).toBeGreaterThan(2);
    expect(most).toBeLessThanOrEqual(6);
  });
});

/** Two pictures of the same place, as how bright each point is, from 0 to 1. */
async function brightnessOf(page: Page, pictures: Buffer[]) {
  const reader = await page.context().newPage();
  const seen = await reader.evaluate(async (pictures) => {
    const out: { width: number; points: number[] }[] = [];
    for (const picture of pictures) {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${picture}`)).blob());
      const pen = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height }).getContext("2d")!;
      pen.drawImage(image, 0, 0);
      const { data } = pen.getImageData(0, 0, image.width, image.height);
      out.push({ width: image.width, points: Array.from({ length: data.length / 4 }, (_, at) => (data[at * 4] + data[at * 4 + 1] + data[at * 4 + 2]) / 765) });
    }
    return out;
  }, pictures.map((picture) => picture.toString("base64")));
  await reader.close();
  return seen;
}

test.describe("light", () => {
  test("round something that's only drawn follows it, and never its box", async ({ page }) => {
    await ownTheTime(page);
    await page.emulateMedia({ colorScheme: "dark" });
    await open(page);
    // A round thing in a square box: what lights up in the corners has mistaken one for the other.
    await page.evaluate(() => (document.body.innerHTML = '<div id="thing" style="position:absolute;left:100px;top:100px;width:200px;height:200px"><svg viewBox="0 0 200 200" width="200" height="200" style="display:block"><circle cx="100" cy="100" r="90" fill="#777"/></svg></div>'));
    await page.clock.pauseAt(Date.now() + 60_000);
    const clip = { x: 50, y: 50, width: 300, height: 300 };
    const before = await page.screenshot({ scale: "css", clip });
    await page.evaluate(() => window.feel.shine(document.querySelector<HTMLElement>("#thing"), { tone: "white", strength: 1, duration: 2000 }));
    await page.clock.runFor(200);
    const [dark, lit] = await brightnessOf(page, [before, await page.screenshot({ scale: "css", clip })]);
    /** How much brighter it got so far from the edge of the circle, on average and at the most. */
    const at = (from: number, to: number) => {
      const found = dark.points.map((was, index) => [Math.hypot((index % 300) - 149.5, Math.floor(index / 300) - 149.5) - 90, lit.points[index] - was]).filter(([far]) => far >= from && far < to).map(([, more]) => more);
      return { mean: found.reduce((sum, each) => sum + each, 0) / found.length, most: Math.max(...found) };
    };
    expect(at(2, 6).mean, "there's light along it").toBeGreaterThan(0.1);
    expect(at(36, 56).most, "and little of it in the corners").toBeLessThan(at(2, 6).mean / 3);
  });

  for (const [name, act] of [
    ["refused", (box: HTMLElement) => window.feel.refuse(box)],
    ["shaken, and hit again", (box: HTMLElement) => { window.feel.shake(box, { strength: 1 }); setTimeout(() => window.feel.shake(box, { strength: 1 }), 120); }],
    ["knocked from one side", (box: HTMLElement) => window.feel.jolt(box, 0, { strength: 1 })],
    ["on a screen that shakes", () => window.feel.shakeScreen({ strength: 1 })],
  ] as const)
    test(`stays round something that's ${name}`, async ({ page }) => {
      const look = () => page.evaluate(async (act) => {
        document.body.innerHTML = '<div style="padding:200px 300px"><div id="box" class="lifted" style="width:240px;height:120px;border-radius:14px"></div></div>';
        const box = document.querySelector<HTMLElement>("#box")!;
        const middle = (element: Element) => (({ x, y, width, height }) => [x + width / 2, y + height / 2])(element.getBoundingClientRect());
        const rest = middle(box);
        (new Function(`return ${act}`)() as (box: HTMLElement) => void)(box);
        window.feel.shine(box, { duration: 3000 });
        const held = document.querySelector("[data-above] > div > div")!;
        let [off, far] = [0, 0];
        // The first ones are for the two clocks to be set by one another, and so are those after another blow: it's off when it stays off.
        let last = [0, 0, 0];
        const began = performance.now();
        while (performance.now() - began < 700) {
          await new Promise(requestAnimationFrame);
          const [now, light] = [middle(box), middle(held)];
          far = Math.max(far, Math.hypot(now[0] - rest[0], now[1] - rest[1]));
          last = [...last.slice(1), Math.hypot(now[0] - light[0], now[1] - light[1])];
          off = Math.max(off, Math.min(...last));
        }
        return { off, far };
      }, act.toString());
      let seen = { off: 0, far: 0 };
      // It's over in under half a second, and a machine that draws a few frames in that may miss all of it: then it's done again.
      await expect(async () => {
        await open(page);
        seen = await look();
        expect(seen.far, "it was moved").toBeGreaterThan(2);
      }).toPass({ timeout: 15_000 });
      expect(seen.off, "the light isn't where it is").toBeLessThan(1);
    });

  test("asked for again, doesn't blink before the new one begins", async ({ page }) => {
    await open(page);
    const [before, after] = await page.evaluate(async () => {
      const ask = () => window.feel.glowScreen({ tone: "white", strength: 1, duration: 8000 });
      ask();
      const light = document.querySelector<HTMLElement>("[data-above] > div")!;
      const shining = () => Number(getComputedStyle(light).opacity);
      light.getAnimations()[0].currentTime = 110;
      const before = shining();
      ask();
      // A browser may put its beginning a little later than now. Here it's a lot later.
      const next = light.getAnimations()[0];
      await next.ready;
      next.startTime = Number(document.timeline.currentTime) + 5000;
      return [before, shining()];
    });
    expect(before).toBeGreaterThan(0.9);
    expect(Math.abs(after - before)).toBeLessThan(0.1);
  });

  test("goes out, and leaves nothing behind", async ({ page }) => {
    await open(page);
    const lights = await page.evaluate(() => {
      window.feel.shine(document.querySelector("h1"), { duration: 200 });
      window.feel.glowScreen({ from: "top", duration: 300 });
      return document.querySelectorAll("[data-above] > div").length;
    });
    expect(lights).toBe(2);
    await expect(above(page)).toHaveCount(0, { timeout: 9000 });
    const off = await page.evaluateHandle(() => window.feel.glowScreen({ hold: true }));
    await page.waitForTimeout(1500);
    await expect(above(page)).toHaveCount(1);
    await off.evaluate((off) => off());
    await expect(above(page)).toHaveCount(0);
  });

  test("falls over a dialog that's open, and never gets in the way of a click", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Open a dialog" }).click();
    await page.waitForTimeout(400);
    await page.evaluate(() => {
      window.feel.glowScreen({ hold: true });
      window.feel.burst({ x: 300, y: 300 }, { kind: "confetti" });
    });
    // The last thing put in the top layer is on top of it.
    expect(await page.evaluate(() => Boolean(document.querySelector("[data-above]")?.matches(":popover-open")))).toBe(true);
    await page.getByRole("dialog").getByRole("button", { name: "Not yet" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
});

test.describe("the screen shaking", () => {
  /** Shakes it as hard as it goes, and looks at some of what's on it a step at a time, however few frames there are. */
  const follow = (page: Page, selectors: string[]) =>
    page.evaluate(async (selectors) => {
      const boxOf = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const scroller = document.scrollingElement!;
      // What's still arriving isn't where it will be yet.
      const busy = () => selectors.some((selector) => document.querySelector(selector)!.getAnimations().some((each) => each.playState === "running"));
      for (let before = "", now = "-"; before !== now || busy(); now = JSON.stringify(selectors.map(boxOf))) {
        before = now;
        // On a slow computer that's less than a frame.
        await new Promise((done) => setTimeout(done, 150));
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      }
      // Room taken by a scrollbar, and where it stands.
      const sizes = () => [scroller.clientWidth, scroller.clientHeight, Math.round(scroller.scrollLeft), Math.round(scroller.scrollTop)].join();
      const [rest, size] = [selectors.map(boxOf), sizes()];
      const moving = () => document.getAnimations().filter((animation) => animation.id === "bisel-transform");
      window.feel.shakeScreen({ strength: 1 });
      const parts = moving();
      const far = selectors.map(() => 0);
      let [still, gap] = [true, 0];
      parts.forEach((part) => part.pause());
      for (let time = 0; time <= 860; time += 12) {
        parts.forEach((part) => (part.currentTime = time));
        selectors.forEach((selector, at) => {
          const box = boxOf(selector);
          far[at] = Math.max(far[at], Math.hypot(box.x - rest[at].x, box.y - rest[at].y));
          // What reaches from side to side goes on reaching.
          if (rest[at].left <= 0 && rest[at].right >= innerWidth) gap = Math.max(gap, box.left, innerWidth - box.right, rest[at].top <= 0 ? box.top : 0);
        });
        still &&= sizes() === size;
      }
      parts.forEach((part) => part.finish());
      await new Promise((done) => setTimeout(done, 200));
      return { far, still, gap, off: Math.max(...selectors.map((selector, at) => Math.hypot(boxOf(selector).x - rest[at].x, boxOf(selector).y - rest[at].y))), left: moving().length, held: document.documentElement.style.overflowX };
    }, selectors);
  /** Something that's fixed, deep in the page, as an app would have it. */
  const pin = (page: Page) =>
    page.evaluate(() => {
      const deep = document.createElement("div");
      deep.innerHTML = '<section><div id="pinned" style="position:fixed;inset:auto 16px 16px auto;width:120px;height:40px;background:teal">Pinned</div></section>';
      document.querySelector("article")!.append(deep);
    });

  for (const [name, size] of [["a desk", { width: 1280, height: 800 }], ["a phone", { width: 390, height: 844 }]] as const) {
    test(`on ${name}, scrolled: what's fixed shakes where it is, and nothing scrolls`, async ({ page }) => {
      await page.setViewportSize(size);
      await open(page);
      await pin(page);
      await page.evaluate(() => scrollTo(0, 1200));
      await page.waitForTimeout(200);
      const { far, still, off, left, gap, held } = await follow(page, ["#pinned", "header", "#sound"]);
      // A leap would be of hundreds. What's far from the middle moves most, as the screen turns and comes nearer.
      for (const each of far) expect(each).toBeLessThan(110);
      expect(Math.max(...far)).toBeGreaterThan(4);
      expect(still).toBe(true);
      expect(off, "it doesn't come back to where it was").toBeLessThan(0.6);
      expect(gap, "an edge shows").toBeLessThan(1);
      expect([left, held]).toEqual([0, ""]);
    });
  }

  test("with a dialog open, takes it along", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Open a dialog" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.waitForTimeout(100);
    const { far, off } = await follow(page, ["dialog[open]", "header"]);
    expect(far[0]).toBeGreaterThan(3);
    expect(far[0]).toBeLessThan(60);
    expect(off, "it doesn't come back to where it was").toBeLessThan(0.6);
  });

  test("in a shell that scrolls inside itself, keeps every part in its place", async ({ page }) => {
    await open(page);
    // A page of the site that is an app, reached without loading it again: the console comes along.
    await page.evaluate(() => {
      document.body.innerHTML = '<div id="shell" style="display:grid;grid-template:48px 1fr/200px 1fr;height:100vh"><div id="bar" style="grid-column:1/-1;background:teal"></div><div id="side" style="background:navy"></div><div id="main" style="overflow:auto"><div style="height:3000px">Long<div id="pinned" style="position:fixed;right:20px;bottom:20px;width:80px;height:40px;background:tomato"></div></div></div></div>';
      document.querySelector("#main")!.scrollTop = 700;
    });
    const { far, still, off, gap } = await follow(page, ["#bar", "#side", "#pinned"]);
    for (const each of far) expect(each).toBeLessThan(110);
    expect(still).toBe(true);
    expect(off, "it doesn't come back to where it was").toBeLessThan(0.6);
    expect(gap, "an edge shows").toBeLessThan(1);
    expect(await page.evaluate(() => document.querySelector("#main")!.scrollTop)).toBe(700);
  });

  test("on a long page moves only the pieces that are seen, and all of them alike", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await open(page);
    // Moved as one, all nine screens of it would be made a picture first. Safari takes a fifth of a second for that, at every blow.
    await page.evaluate(() => {
      document.body.innerHTML = `<header id="bar" style="position:sticky;top:0;height:60px;background:teal"></header>
        <main>
          <section id="first" style="height:300px;background:navy"></section>
          <section><div id="near" style="height:150px;background:olive"></div><div id="after" style="height:6000px"><div id="top" style="height:90px;background:tomato"></div></div></section>
        </main>`;
    });
    const targets = () => page.evaluate(() => {
      window.feel.shakeScreen({ strength: 1 });
      const all = document.getAnimations().filter((animation) => animation.id === "bisel-transform");
      const found = all.map((animation) => ((animation.effect as KeyframeEffect).target as HTMLElement).id);
      all.forEach((animation) => animation.finish());
      return found;
    });
    expect(await targets()).toEqual(["bar", "first", "near", "top"]);
    await page.waitForTimeout(200);
    const { far, still, off, left } = await follow(page, ["#bar", "#first", "#near", "#top"]);
    for (const each of far) expect(each).toBeGreaterThan(4);
    for (const each of far) expect(each).toBeLessThan(110);
    expect(still).toBe(true);
    expect(off, "it doesn't come back to where it was").toBeLessThan(0.6);
    expect(left).toBe(0);
    // Words of its own can't be moved without it, however long it is.
    await page.evaluate(() => document.querySelector("#after")!.prepend("Loose words"));
    expect(await targets()).toEqual(["bar", "first", "near", "after"]);
  });
});

test("the screen shakes in an AppShell, and it's as it was afterwards", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 520 });
  await open(page);
  // Without loading it again, so what the guide put in the console is still there.
  await page.evaluate(() => {
    history.pushState(null, "", "/bisel/samples/workshop/");
    dispatchEvent(new PopStateEvent("popstate"));
  });
  await page.locator("#bisel-main").waitFor();
  await page.waitForTimeout(700);
  const seen = await page.evaluate(async () => {
    const main = document.querySelector<HTMLElement>("#bisel-main")!;
    main.scrollTop = 120;
    const parts = [main, main.parentElement!, document.querySelector<HTMLElement>(".bisel-shell")!];
    const boxes = () => parts.map((part) => part.getBoundingClientRect()).map(({ x, y, width, height }) => [x, y, width, height].map((each) => Math.round(each * 10) / 10).join());
    const rest = boxes();
    const [scroll, wide] = [main.scrollTop, main.clientWidth];
    window.feel.shakeScreen({ strength: 1 });
    const moving = document.getAnimations().filter((animation) => animation.id === "bisel-transform");
    let [moved, still] = [false, true];
    moving.forEach((animation) => animation.pause());
    for (let time = 0; time <= 860; time += 20) {
      moving.forEach((animation) => (animation.currentTime = time));
      moved ||= boxes().join() !== rest.join();
      still &&= main.scrollTop === scroll && main.clientWidth === wide && !scrollX && !scrollY;
    }
    moving.forEach((animation) => animation.finish());
    await new Promise((done) => setTimeout(done, 200));
    return { scroll, moved, still, back: boxes().join() === rest.join() };
  });
  expect(seen).toEqual({ scroll: 120, moved: true, still: true, back: true });
});

test.describe("sparks", () => {
  test("a ring is whole, all the way round", async ({ page }) => {
    await ownTheTime(page);
    await page.emulateMedia({ colorScheme: "dark" });
    await open(page);
    await page.evaluate(() => (document.body.innerHTML = ""));
    await page.clock.pauseAt(Date.now() + 60_000);
    const clip = { x: 100, y: 50, width: 600, height: 600 };
    const before = await page.screenshot({ scale: "css", clip });
    await page.evaluate(() => window.feel.ripple({ x: 400, y: 350 }, { tone: "white", strength: 1, reach: 280 }));
    await page.clock.runFor(260);
    const [dark, lit] = await brightnessOf(page, [before, await page.screenshot({ scale: "css", clip })]);
    const ways = Array.from({ length: 72 }, (_, turn) => {
      const [x, y] = [Math.cos((turn / 36) * Math.PI), Math.sin((turn / 36) * Math.PI)];
      return Math.max(...Array.from({ length: 280 }, (_, far) => {
        const index = Math.round(300 + y * far) * 600 + Math.round(300 + x * far);
        return lit.points[index] - dark.points[index];
      }));
    });
    expect(Math.max(...ways)).toBeGreaterThan(0.03);
    expect(Math.min(...ways) / Math.max(...ways)).toBeGreaterThan(0.6);
  });

  test("a rocket has fire under it for as long as it's seen to climb", async ({ page }) => {
    await ownTheTime(page);
    await open(page);
    await page.evaluate(() => (document.body.innerHTML = '<div id="ship" style="position:fixed;left:380px;bottom:40px;width:40px;height:80px;background:teal"></div>'));
    await page.clock.pauseAt(Date.now() + 60_000);
    /** Where its foot is, and how much there is on the canvas under it and down where it left from. */
    const look = () => page.evaluate(() => {
      const foot = document.querySelector("#ship")!.getBoundingClientRect().bottom;
      const canvas = document.querySelector<HTMLCanvasElement>("[data-above] canvas")!;
      const [across, down] = [canvas.width / innerWidth, canvas.height / innerHeight];
      const much = (top: number) => canvas.getContext("2d")!.getImageData(330 * across, top * down, 140 * across, 80 * down).data.reduce((sum, value, at) => sum + (at % 4 === 3 ? value : 0), 0);
      return { foot, under: much(foot - 10) };
    });
    await page.evaluate(() => {
      const ship = document.querySelector<HTMLElement>("#ship")!;
      window.feel.launch(ship);
      ship.animate({ transform: ["none", `translateY(${-innerHeight}px)`] }, { duration: 1100, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)", fill: "forwards" });
    });
    const feet: number[] = [];
    for (let time = 0; time < 900; time += 150) {
      await page.clock.runFor(150);
      const { foot, under } = await look();
      feet.push(foot);
      expect(under, `at ${time + 150} ms`).toBeGreaterThan(3000);
    }
    expect(feet[0] - feet.at(-1)!, "it did climb").toBeGreaterThan(200);
  });

  test("fly on one canvas, no finer than it needs, and take it with them", async ({ page }) => {
    await open(page);
    const canvas = await page.evaluate(async () => {
      Object.defineProperty(window, "devicePixelRatio", { value: 3, configurable: true });
      for (const kind of ["sparks", "confetti", "dust", "embers", "coins", "stars"] as const) window.feel.burst({ x: 400, y: 300 }, { kind });
      window.feel.ripple({ x: 400, y: 300 });
      await new Promise(requestAnimationFrame);
      const all = document.querySelectorAll<HTMLCanvasElement>("canvas");
      return { count: [...all].filter((each) => each.closest("[data-above]")).length, fine: [...all].at(-1)!.width / innerWidth };
    });
    expect(canvas.count).toBe(1);
    expect(canvas.fine).toBeLessThanOrEqual(2);
    await expect(above(page)).toHaveCount(0, { timeout: 9000 });
  });

  test("are over in the same time on a computer that's too slow for them", async ({ page }) => {
    await open(page);
    const took = await page.evaluate(async () => {
      // Five pictures a second is all it can do.
      const paint = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (step) => window.setTimeout(() => paint(step), 190);
      const began = performance.now();
      window.feel.burst({ x: 400, y: 300 }, { kind: "sparks" });
      while (document.querySelector("[data-above]") && performance.now() - began < 9000) await new Promise((done) => setTimeout(done, 50));
      return performance.now() - began;
    });
    expect(took).toBeLessThan(3000);
  });

  test("collect counts every one, whether they fly or not", async ({ page }) => {
    await open(page);
    const count = () => page.evaluate(() => new Promise<number>((done) => {
      let counted = 0;
      window.feel.collect({ x: 200, y: 400 }, 7, { to: { x: 600, y: 100 }, onArrive: () => (counted += 1) === 7 && setTimeout(() => done(counted), 200) });
    }));
    expect(await count()).toBe(7);
    await page.evaluate(() => window.feel.setFeel({ sparks: 0 }));
    expect(await count()).toBe(7);
  });
});

test.describe("for whoever asks for less", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("nothing shakes or flies, and the panel says why", async ({ page }) => {
    await open(page);
    const state = await page.evaluate(() => {
      window.feel.shakeScreen({ strength: 1 });
      window.feel.shake(document.querySelector("h1"));
      const flew = window.feel.burst({ x: 1, y: 1 });
      return { flew, moving: document.getAnimations().filter((animation) => animation.id.startsWith("bisel-")).length };
    });
    expect(state).toEqual({ flew: 0, moving: 0 });
    const panel = page.locator("section", { has: page.locator("#settings") });
    await expect(panel.getByText("Off, because your device asks for less movement")).toHaveCount(2);
    await expect(panel.getByRole("slider", { name: "Light" })).toBeVisible();
    await expect(panel.getByRole("slider", { name: "Shake" })).toHaveCount(0);
    // A light that stays doesn't breathe either.
    const breathing = await page.evaluate(() => {
      const off = window.feel.glowScreen({ hold: true, breathe: 12 });
      const endless = document.getAnimations().filter((animation) => animation.effect?.getTiming().iterations === Infinity && (animation.effect as KeyframeEffect).target?.closest("[data-above]")).length;
      off();
      return endless;
    });
    expect(breathing).toBe(0);
    // The hammer still lands, without falling.
    await page.getByRole("slider", { name: /hammer/ }).press("Enter");
    await expect(page.getByText(/^land\(hammer/)).toHaveText("land(hammer, 0.6)");
  });
});

test.describe("the settings", () => {
  test("answer a key once", async ({ page }) => {
    await listen(page);
    await open(page, { sound: 0.5 });
    const slider = page.locator("section", { has: page.locator("#settings") }).getByRole("slider", { name: "Sound" });
    await slider.press("ArrowLeft");
    await page.evaluate((names) => (window as unknown as { learn: (names: readonly string[]) => void }).learn(names), names);
    await page.waitForTimeout(500);
    expect(await heardAfter(page, () => slider.press("ArrowRight"))).toEqual(["tap"]);
    // By hand it's one as it's dragged, and the whole of it when it's let go.
    const box = (await slider.boundingBox())!;
    const heard = await heardAfter(page, () => page.mouse.click(box.x + box.width * 0.8, box.y + box.height / 2));
    expect([heard.at(-1), heard.filter((name) => name === "good").length]).toEqual(["good", 1]);
  });

  test("by keyboard, kept for the next visit, and told to the other tabs", async ({ page, context }) => {
    await open(page);
    const other = await context.newPage();
    await other.goto("/bisel/docs/feel/");
    await other.locator("html[data-ready]").waitFor();
    const panel = page.locator("section", { has: page.locator("#settings") });
    const slider = panel.getByRole("slider", { name: "Sound" });
    await expect(slider).toHaveAttribute("aria-valuetext", "Off");
    await slider.press("End");
    await expect(slider).toHaveAttribute("aria-valuetext", "100%");
    await expect(other.locator("section", { has: other.locator("#settings") }).getByRole("slider", { name: "Sound" })).toHaveAttribute("aria-valuetext", "100%");
    await page.reload();
    await expect(slider).toHaveAttribute("aria-valuetext", "100%");
  });

  test("the speaker button comes back as loud as it was", async ({ page }) => {
    await open(page, { sound: 0.35 });
    const off = page.getByRole("button", { name: "Turn the sound off" }).first();
    await off.click();
    const on = page.getByRole("button", { name: "Turn the sound on" }).last();
    await expect(on).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("bisel-feel")!).sound)).toBe(0);
    await on.click();
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("bisel-feel")!).sound)).toBe(0.35);
  });
});

test("the lamps are one choice, and the arrows go from one to the next", async ({ page }) => {
  await open(page);
  const lamps = page.getByRole("radiogroup", { name: "Tone" });
  await lamps.getByRole("radio", { name: "warn" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(lamps.getByRole("radio", { name: "bad" })).toBeChecked();
  await expect(lamps.getByRole("radio", { name: "bad" })).toBeFocused();
  // Safari doesn't go round from the last to the first.
  await page.keyboard.press("ArrowLeft");
  await expect(lamps.getByRole("radio", { name: "warn" })).toBeChecked();
  await expect(lamps.getByRole("radio", { checked: true })).toHaveCount(1);
});

test("what has been done can't be done twice, and the one who did it stays where they were", async ({ page }) => {
  await open(page);
  const part = page.locator("section", { has: page.locator("#moments") });
  for (const name of ["Mark as paid", "Empty the jar"]) {
    const button = part.getByRole("button", { name });
    await button.focus();
    const handle = await button.elementHandle();
    await page.keyboard.press("Enter");
    await expect.poll(() => handle!.getAttribute("aria-disabled")).toBe("true");
    expect(await handle!.evaluate((node) => document.activeElement === node)).toBe(true);
  }
  await expect(part.getByRole("status").filter({ hasText: "The invoice is paid" })).toHaveCount(1);
});

test("the hammer: lifted by hand it falls, and what it did is written down", async ({ page }) => {
  await open(page);
  const hammer = page.getByRole("slider", { name: /hammer/ });
  const box = (await hammer.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y - 60, { steps: 6 });
  await expect(hammer).not.toHaveAttribute("aria-valuenow", "0");
  await page.mouse.up();
  await expect(hammer).toHaveAttribute("aria-valuenow", "0");
  await expect(page.getByText(/^land\(hammer/)).not.toHaveText("land(hammer, 0.62)");
  await expect.poll(async () => Math.round((await hammer.boundingBox())!.y)).toBe(Math.round(box.y));
});

test.describe("what the hand feels", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  type Felt = { vibrated: number[][]; ticks: { id: string; trusted: boolean }[]; clicks: number };

  test("a phone with a motor plays the pattern", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "Only Chromium lets a page have the motor.");
    await page.addInitScript(() => {
      const felt = Object.assign(window, { vibrated: [] as unknown[] });
      Navigator.prototype.vibrate = (pattern) => felt.vibrated.push(pattern) > 0;
    });
    await open(page);
    await page.locator("#touch").scrollIntoViewIfNeeded();
    const part = page.locator("section", { has: page.locator("#touch") });
    await part.getByRole("button", { name: /^good/ }).tap();
    expect(await page.evaluate(() => (window as unknown as Felt).vibrated)).toEqual([[12, 70, 24]]);
  });

  test("an iPhone ticks once, for the finger that asked, and only then", async ({ page, browserName }) => {
    test.skip(browserName !== "webkit", "Only Safari has a switch that ticks.");
    // Safari ticks when a finger's own click gets to one of its switches. A script's click has been worth nothing since iOS 26.5.
    await page.addInitScript(() => {
      // Only Apple's builds have that switch. Anywhere else the machine plays the part, so that all we do for it is still tried.
      if (!("switch" in HTMLInputElement.prototype)) {
        Object.defineProperty(HTMLInputElement.prototype, "switch", { value: false });
        const ask = window.matchMedia.bind(window);
        window.matchMedia = (query) => ask(query === "(pointer: coarse)" ? "all" : query);
      }
      const felt = Object.assign(window, { ticks: [] as unknown[], clicks: 0 });
      addEventListener("click", (event) => {
        const box = event.target as HTMLInputElement;
        if (box.matches("input[switch]")) felt.ticks.push({ id: box.id, trusted: event.isTrusted });
      }, true);
      document.addEventListener("click", (event) => (event.target as Element).closest("#own-button") && felt.clicks++);
    });
    await open(page);
    /** A finger, and what came of it once the click it makes has been and gone. */
    const tapped = async (on: Locator) => {
      await on.tap();
      await page.waitForTimeout(150);
      // The rest of a pattern is a script's, for whoever has an older one.
      return page.evaluate(() => ({ ticks: (window as unknown as Felt).ticks.splice(0).filter(({ trusted }) => trusted), clicks: (window as unknown as Felt).clicks }));
    };
    const touched = page.locator("section", { has: page.locator("#touch") }).getByRole("button", { name: /^bad/ });
    expect((await tapped(touched)).ticks).toEqual([{ id: "bisel-felt", trusted: true }]);
    // Nothing of ours is left in it.
    await expect(touched.locator("label")).toHaveCount(0);

    await page.evaluate(() => {
      const quiet = Object.assign(document.createElement("button"), { id: "own-button", textContent: "Quiet" });
      quiet.style.cssText = "position:fixed;inset:200px auto auto 100px;padding:20px;z-index:99";
      quiet.dataset.sound = "none";
      document.body.append(quiet);
    });
    expect(await tapped(page.locator("#own-button"))).toEqual({ ticks: [], clicks: 1 });

    // A switch turns before it says so, so it's the switch itself that ticks.
    const { ticks } = await tapped(page.locator("section", { has: page.locator("#soundscape") }).getByText("Dust bag"));
    expect(ticks).toHaveLength(1);
    await expect(page.locator("input[switch]:not(#bisel-felt)")).toHaveCount(0);

    // Turned down, there's nothing.
    await page.evaluate(() => window.feel.setFeel({ touch: 0 }));
    expect((await tapped(touched)).ticks).toEqual([]);
  });
});
