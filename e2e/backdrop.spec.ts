import { expect, test, type Locator, type Page } from "@playwright/test";

const open = async (page: Page, path = "/components/backdrop/") => {
  await page.goto(`/bisel${path}`);
  await page.locator("html[data-ready]").waitFor();
};
/** Firefox draws nothing with WebGL on a computer without a graphics card. The others draw it themselves, slowly. */
const needsCard = async (page: Page, browserName: string) => test.skip(browserName === "firefox" && !(await page.evaluate(() => document.createElement("canvas").getContext("webgl2"))), "no WebGL here");
const demo = (page: Page, name: string) => page.locator(`[data-demo=${name}]`);
const drawn = async (canvas: Locator) => {
  await canvas.scrollIntoViewIfNeeded();
  // Without a graphics card the first picture of all ten takes seconds: each has its program to build.
  await expect(canvas).toHaveAttribute("data-drawn", { timeout: 15_000 });
};
/** Frames asked for by anyone on the page, and drawing contexts of the graphics card. */
const count = (page: Page) =>
  page.addInitScript(() => {
    const counted = Object.assign(window, { frames: 0, cards: 0 });
    const ask = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (draw) => {
      counted.frames++;
      return ask(draw);
    };
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      if (kind === "webgl2") counted.cards++;
      return get.call(this, kind, ...rest);
    } as typeof get;
  });
const framesIn = async (page: Page, time: number) => {
  await page.evaluate(() => void Object.assign(window, { frames: 0 }));
  await page.waitForTimeout(time);
  return page.evaluate(() => (window as unknown as { frames: number }).frames);
};
/** What's in a canvas: how bright it is on the whole, how much it varies, and how many of its dots pass a test. */
const look = (canvas: Locator, test = "false") =>
  canvas.evaluate((element: HTMLCanvasElement, test) => {
    const { data } = element.getContext("2d")!.getImageData(0, 0, element.width, element.height);
    const passes = new Function("r", "g", "b", `return ${test}`) as (r: number, g: number, b: number) => boolean;
    let [sum, squares, passed] = [0, 0, 0];
    for (let index = 0; index < data.length; index += 4) {
      const [r, g, b] = [data[index], data[index + 1], data[index + 2]];
      const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      sum += light;
      squares += light * light;
      if (passes(r, g, b)) passed++;
    }
    const all = data.length / 4;
    return { mean: sum / all, spread: Math.sqrt(Math.max(0, squares / all - (sum / all) ** 2)), passed: passed / all };
  }, test);

/** Hands us the one drawing context there is, a way to hold back programs that are being built, and one to have every picture come a frame late. */
const meddle = (page: Page) =>
  page.addInitScript(() => {
    const at = Object.assign(window, { card: null as WebGL2RenderingContext | null, building: false, late: undefined as boolean | undefined, turn: false });
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      const context = get.call(this, kind, ...rest);
      if (kind === "webgl2") at.card = context as unknown as WebGL2RenderingContext;
      return context;
    } as typeof get;
    if (!window.WebGL2RenderingContext) return;
    const card = WebGL2RenderingContext.prototype;
    const { getProgramParameter: ask, clientWaitSync: wait, getExtension: extend } = card;
    // Not every browser can build on the side. Here they all say they can, so that they can be held back.
    card.getExtension = function (this: WebGL2RenderingContext, name: string) {
      return name === "KHR_parallel_shader_compile" ? {} : (extend as (name: string) => unknown).call(this, name);
    } as typeof extend;
    card.getProgramParameter = function (program, what) {
      return what === 37297 ? !at.building : ask.call(this, program, what);
    };
    card.clientWaitSync = function (...given) {
      // Once it's been said whether they're late, how busy this machine is with the other tests no longer counts.
      if (at.late === undefined) return wait.apply(this, given);
      return at.late && (at.turn = !at.turn) ? 37147 : 37146;
    };
  });
/** Whether the page has a real graphics card to draw with. Without one nobody can say what's in time. */
const real = (page: Page) =>
  page.evaluate(() => {
    const card = document.createElement("canvas").getContext("webgl2");
    const about = card?.getExtension("WEBGL_debug_renderer_info");
    return Boolean(card) && !/swiftshader|llvmpipe|software/i.test(String(card!.getParameter(about ? about.UNMASKED_RENDERER_WEBGL : card!.RENDERER)));
  });
/** One number for all that's in it, to see whether anything changed. */
const shows = (canvas: Locator) =>
  canvas.evaluate((element: HTMLCanvasElement) => {
    const { data } = element.getContext("2d")!.getImageData(0, 0, element.width, element.height);
    let sum = 0;
    for (let index = 0; index < data.length; index++) sum = (sum * 31 + data[index]) | 0;
    return sum;
  });
/** What's in it, small, and how far the brightest change is from what it was. */
const sketch = (canvas: Locator, before?: number[]) =>
  canvas.evaluate((element: HTMLCanvasElement, before) => {
    const small = Object.assign(document.createElement("canvas"), { width: 120, height: 84 }).getContext("2d")!;
    small.imageSmoothingQuality = "high";
    small.drawImage(element, 0, 0, 120, 84);
    const dots = [...small.getImageData(0, 0, 120, 84).data].filter((_, index) => index % 4 === 1);
    return { dots, change: before ? Math.max(...dots.map((dot, index) => Math.abs(dot - before[index]))) : 0 };
  }, before);

const names = ["aurora", "water", "silk", "field", "stars", "ember", "rain", "paper", "topo", "city"];

test("eleven at once are drawn through one context, and none of them once they're out of view", async ({ page, browserName }) => {
  await needsCard(page, browserName);
  await count(page);
  await open(page);
  const all = demo(page, "Places").locator("canvas");
  await expect(all).toHaveCount(11);
  for (const canvas of await all.all()) await drawn(canvas);
  for (const canvas of await all.all()) expect((await look(canvas)).spread).toBeGreaterThan(0.4);
  expect(await page.evaluate(() => (window as unknown as { cards: number }).cards)).toBe(1);

  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  // Those already asked for are finished first, which takes a slow computer a moment.
  await expect.poll(() => framesIn(page, 600), { timeout: 15_000 }).toBeLessThanOrEqual(2);
});

test("whoever asked for less movement gets the same place, still", async ({ page, browserName }) => {
  await needsCard(page, browserName);
  await count(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  const back = demo(page, "Places").locator("canvas").first();
  await drawn(back);
  await page.waitForTimeout(1500);
  expect((await look(back)).spread).toBeGreaterThan(1);
  expect(await framesIn(page, 600)).toBeLessThanOrEqual(2);
  // Something that lands makes no waves either.
  const box = (await back.boundingBox())!;
  const before = await shows(back);
  await page.mouse.click(box.x + box.width / 2, box.y + 60);
  await page.waitForTimeout(300);
  expect(await shows(back)).toBe(before);
});

test("follows the page from light to dark, and an island keeps its own", async ({ page, browserName }) => {
  await needsCard(page, browserName);
  await page.emulateMedia({ colorScheme: "light" });
  await open(page);
  const back = demo(page, "Places").locator("canvas").first();
  await drawn(back);
  expect((await look(back)).mean).toBeGreaterThan(200);
  await page.evaluate(() => document.documentElement.setAttribute("data-appearance", "dark"));
  await expect.poll(async () => (await look(back)).mean).toBeLessThan(90);
  await page.evaluate(() => document.documentElement.setAttribute("data-appearance", "light"));
  await expect.poll(async () => (await look(back)).mean).toBeGreaterThan(200);
  await page.evaluate(() => document.documentElement.removeAttribute("data-appearance"));
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(async () => (await look(back)).mean).toBeLessThan(90);

  const [day, night] = await demo(page, "DayAndNight").locator("canvas").all();
  await drawn(day);
  await drawn(night);
  const lights = [(await look(day)).mean, (await look(night)).mean].sort((a, b) => a - b);
  expect(lights[0]).toBeLessThan(60);
  expect(lights[1]).toBeGreaterThan(200);
});

test("a stone that lands sends a wave through the pins", async ({ page, browserName }) => {
  await needsCard(page, browserName);
  await page.emulateMedia({ colorScheme: "dark" });
  await open(page);
  const landing = demo(page, "Landing");
  const pins = landing.locator("canvas").first();
  await drawn(pins);
  // Where a wave is they turn to the second colour, which nothing else here has.
  const violet = "r > 110 && r > g + 14 && b > g + 30";
  expect((await look(pins, violet)).passed).toBe(0);
  const box = (await pins.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect.poll(async () => (await look(pins, violet)).passed, { intervals: [60] }).toBeGreaterThan(0.0005);
  await expect(landing.locator("span.size-0")).toHaveCount(1);
  await expect.poll(async () => (await look(pins, violet)).passed, { timeout: 20_000 }).toBe(0);
  await landing.getByRole("button", { name: "Drop one" }).focus();
  await page.keyboard.press("Enter");
  await expect(landing.locator("span.size-0")).toHaveCount(2);
});

test("words on the quiet side can be read, on all ten, in light and in dark", async ({ page, browserName }) => {
  await needsCard(page, browserName);
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  const places = demo(page, "Places");
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    for (const name of names) {
      await places.getByText(name, { exact: true }).click();
      await expect(places.locator("h3")).toHaveCount(1);
      // The last picture has gone, and this one is there.
      await expect(places.locator(".bisel-backdrop").first().locator("canvas")).toHaveCount(1);
      await drawn(places.locator("canvas").first());
      await page.waitForTimeout(400);
      const worst = await places.evaluate((place) => {
        const canvas = place.querySelector("canvas")!;
        const box = canvas.getBoundingClientRect();
        const dot = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!;
        const light = (dots: Uint8ClampedArray) => [...dots].slice(0, 3).map((part) => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4)).reduce((sum, part, index) => sum + part * [0.2126, 0.7152, 0.0722][index], 0);
        return Math.min(...[...place.querySelectorAll("h3, h3 + p")].map((words) => {
          const range = document.createRange();
          range.selectNodeContents(words);
          const at = range.getBoundingClientRect();
          const scale = canvas.width / box.width;
          const { data } = canvas.getContext("2d")!.getImageData((at.x - box.x) * scale, (at.y - box.y) * scale, at.width * scale, at.height * scale);
          dot.fillStyle = getComputedStyle(words).color;
          dot.fillRect(0, 0, 1, 1);
          const ink = light(dot.getImageData(0, 0, 1, 1).data);
          const ratios = Array.from({ length: data.length / 4 }, (_, index) => light(data.subarray(index * 4, index * 4 + 4))).map((ground) => (Math.max(ground, ink) + 0.05) / (Math.min(ground, ink) + 0.05)).sort((a, b) => a - b);
          // Large words need three to one, and the rest four and a half. One dot in two hundred may be a star.
          return ratios[Math.floor(ratios.length / 200)] / (words.matches("h3") ? 3 : 4.5);
        }));
      });
      expect.soft(worst, `${name}, ${colorScheme}`).toBeGreaterThanOrEqual(1);
    }
  }
});

test("without a graphics card it's a still, and nothing goes wrong", async ({ page }) => {
  const said: string[] = [];
  page.on("pageerror", (error) => said.push(error.message));
  await count(page);
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind === "webgl2" ? null : get.call(this, kind, ...rest);
    } as typeof get;
  });
  await open(page);
  const layer = demo(page, "Places").locator(".bisel-backdrop").first();
  await expect(layer).toHaveCSS("background-image", /gradient/);
  await expect(layer.locator("canvas")).toHaveCSS("opacity", "0");
  await demo(page, "Places").getByText("silk", { exact: true }).click();
  await layer.click({ force: true, position: { x: 40, y: 40 } });
  await page.waitForTimeout(800);
  expect(await framesIn(page, 500)).toBeLessThanOrEqual(2);
  expect(said).toEqual([]);
});

test("the still goes once there's a picture over all of it, and stays gone when the place changes", async ({ page, browserName }) => {
  await needsCard(page, browserName);
  await open(page);
  const places = demo(page, "Places");
  const layer = places.locator(".bisel-backdrop").first();
  await drawn(layer.locator("canvas").first());
  // Under a picture nobody sees it, and Safari would paint it again whenever the theme moves.
  await expect(layer).toHaveCSS("background-image", "none");
  await expect(layer.locator("canvas").first()).toHaveCSS("opacity", "1");
  await places.getByText("silk", { exact: true }).click();
  await expect(layer.locator("canvas")).toHaveCount(1);
  await expect(layer).toHaveCSS("background-image", "none");
});

test("behind the page it's in front of the page's own colour, and stays put", async ({ page, browserName }) => {
  await needsCard(page, browserName);
  await page.emulateMedia({ colorScheme: "light" });
  await open(page);
  const chooser = demo(page, "BehindThePage");
  await chooser.scrollIntoViewIfNeeded();
  await chooser.getByText("Map", { exact: true }).click();
  const layer = page.locator("body > .bisel-backdrop");
  await drawn(layer.locator("canvas"));
  await expect(page.locator("body")).toHaveCSS("isolation", "isolate");
  await page.evaluate(() => scrollBy(0, -400));
  const box = (await layer.boundingBox())!;
  expect(Math.round(box.y)).toBe(0);
  expect(box.height).toBeGreaterThanOrEqual(page.viewportSize()!.height);
  await chooser.scrollIntoViewIfNeeded();
  await chooser.getByText("Nothing", { exact: true }).click();
  await expect(layer).toHaveCount(0);
  await expect(page.locator("body")).toHaveCSS("isolation", "auto");
});

test("the start is the top where there's no room beside the words, and on the right in Arabic", async ({ page, browserName }) => {
  await needsCard(page, browserName);
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await open(page);
  const box = demo(page, "Quiet");
  const canvas = box.locator("canvas").first();
  await drawn(canvas);
  /** How much there is to see in each half. */
  const halves = () => canvas.evaluate((element: HTMLCanvasElement) => {
    const { width, height } = element;
    const context = element.getContext("2d")!;
    const varied = (x: number, y: number, w: number, h: number) => {
      const { data } = context.getImageData(x, y, w, h);
      let [sum, squares] = [0, 0];
      for (let index = 0; index < data.length; index += 4) {
        sum += data[index];
        squares += data[index] ** 2;
      }
      return Math.sqrt(squares / (data.length / 4) - (sum / (data.length / 4)) ** 2);
    };
    const [a, b] = [Math.floor(width / 3), Math.floor(height / 3)];
    return { left: varied(0, 0, a, height), right: varied(width - a, 0, a, height), top: varied(0, 0, width, b), bottom: varied(0, height - b, width, b) };
  });
  let seen = await halves();
  expect(seen.left).toBeLessThan(seen.right / 2);
  await page.evaluate(() => document.documentElement.setAttribute("dir", "rtl"));
  await expect.poll(async () => { const { left, right } = await halves(); return right < left / 2; }).toBe(true);
  await page.evaluate(() => document.documentElement.removeAttribute("dir"));
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => { seen = await halves(); return seen.top < seen.bottom / 2; }).toBe(true);
});

test("on a narrow phone nothing sticks out, and with forced colours there's only the words", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.emulateMedia({ forcedColors: "active" });
  if (await page.evaluate(() => matchMedia("(forced-colors: active)").matches)) await expect(demo(page, "Places").locator(".bisel-backdrop").first()).toBeHidden();
  await expect(demo(page, "Places").getByRole("heading")).toBeVisible();
});

test("a hand that shakes makes no flashes", async ({ page, browserName }) => {
  await needsCard(page, browserName);
  test.slow();
  await open(page);
  const places = demo(page, "Places");
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    for (const name of ["silk", "topo", "aurora"]) {
      await places.getByText(name, { exact: true }).click();
      await expect(places.locator(".bisel-backdrop").first().locator("canvas")).toHaveCount(1);
      await drawn(places.locator("canvas").first());
      // Back and forth four times a second for three. A flash is a tenth of full brightness there and back, and three a second is the most there may be of them anywhere large.
      const flashing = await places.locator("canvas").first().evaluate((canvas: HTMLCanvasElement) => new Promise<number>((done) => {
        const [across, down] = [48, 32];
        const small = Object.assign(document.createElement("canvas"), { width: across, height: down }).getContext("2d", { willReadFrequently: true })!;
        const box = canvas.getBoundingClientRect();
        const straight = (value: number) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4);
        const seen: number[][] = [];
        const began = performance.now();
        const step = () => {
          const time = (performance.now() - began) / 1000;
          dispatchEvent(new PointerEvent("pointermove", { clientX: box.x + box.width * (0.5 + 0.35 * Math.sin(time * 8 * Math.PI)), clientY: box.y + box.height / 2, isPrimary: true, pointerType: "mouse" }));
          small.drawImage(canvas, 0, 0, across, down);
          const { data } = small.getImageData(0, 0, across, down);
          seen.push(Array.from({ length: across * down }, (_, index) => 0.2126 * straight(data[index * 4]) + 0.7152 * straight(data[index * 4 + 1]) + 0.0722 * straight(data[index * 4 + 2])));
          if (time < 3) return requestAnimationFrame(step);
          const restless = seen[0].filter((first, index) => {
            let [low, high, way, turns] = [first, first, 0, 0];
            for (const { [index]: now } of seen) {
              if (way >= 0) {
                high = Math.max(high, now);
                if (high - now >= 0.1 && now < 0.8) [way, low, turns] = [-1, now, turns + 1];
              }
              if (way <= 0) {
                low = Math.min(low, now);
                if (now - low >= 0.1 && low < 0.8) [way, high, turns] = [1, now, turns + 1];
              }
            }
            return turns / 2 / 3 > 3;
          });
          done(restless.length / seen[0].length);
        };
        step();
      }));
      expect.soft(flashing, `${name}, ${colorScheme}`).toBeLessThan(0.15);
    }
  }
});

test("another place comes up under the last one, however long it takes to build", async ({ page, browserName }) => {
  await needsCard(page, browserName);
  await meddle(page);
  // Nothing else on the page may have built it already.
  await page.addInitScript(() => addEventListener("DOMContentLoaded", () => document.head.append(Object.assign(document.createElement("style"), { textContent: "[data-demo=Places], [data-demo=Quiet] { display: none }" }))));
  await open(page);
  const landing = demo(page, "Landing");
  const layer = landing.locator(".bisel-backdrop");
  await drawn(layer.locator("canvas"));
  await page.evaluate(() => void Object.assign(window, { building: true }));
  await landing.getByText("Water", { exact: true }).click();
  await expect(layer.locator("canvas")).toHaveCount(2);
  await page.waitForTimeout(900);
  await expect(layer.locator("canvas").nth(1)).toHaveCSS("opacity", "1");
  expect((await look(layer.locator("canvas").nth(1))).spread).toBeGreaterThan(0.4);
  await page.evaluate(() => void Object.assign(window, { building: false }));
  await expect(layer.locator("canvas")).toHaveCount(1);
  expect((await look(layer.locator("canvas"))).spread).toBeGreaterThan(1);
});

test("what it gave up while the card was busy it takes back", async ({ page, browserName }) => {
  await needsCard(page, browserName);
  await meddle(page);
  await open(page);
  test.skip(!(await real(page)), "no graphics card here");
  const canvas = demo(page, "Landing").locator("canvas").first();
  await drawn(canvas);
  const wide = () => canvas.evaluate((element: HTMLCanvasElement) => element.width);
  const full = await canvas.evaluate((element: HTMLCanvasElement) => Math.ceil(element.clientWidth * Math.min(devicePixelRatio, 2)));
  await page.evaluate(() => void Object.assign(window, { late: false }));
  const able = await expect.poll(wide, { timeout: 30_000 }).toBe(full).then(() => true, () => false);
  // Safari's engine doesn't say what draws for it, and without a graphics card it never keeps up.
  test.skip(!able && browserName === "webkit" && Boolean(process.env.CI || process.env.SLOW), "too slow a computer for all of it");
  expect(able, "it's as sharp as the screen").toBe(true);
  // Every picture is a frame late.
  await page.evaluate(() => void Object.assign(window, { late: true }));
  await expect.poll(wide, { intervals: [30], timeout: 10_000 }).toBeLessThan(full);
  await page.evaluate(() => void Object.assign(window, { late: false }));
  const again = await expect.poll(wide, { timeout: 40_000 }).toBe(full).then(() => true, () => false);
  test.skip(!again && browserName === "webkit" && Boolean(process.env.CI || process.env.SLOW), "too slow a computer for all of it");
  expect(again, "as sharp as the screen again").toBe(true);
});

test("held still it still answers the light, and with nothing of it there it rests", async ({ page, browserName }) => {
  await needsCard(page, browserName);
  await count(page);
  await page.addInitScript(() => addEventListener("DOMContentLoaded", () => document.head.append(Object.assign(document.createElement("style"), { textContent: "[data-demo=Places] { display: none }" }))));
  await open(page);
  const box = demo(page, "Quiet");
  const canvas = box.locator("canvas").first();
  await drawn(canvas);
  await box.getByRole("slider", { name: "Calm" }).focus();
  await page.keyboard.press("End");
  await page.mouse.move(2, 2);
  await expect.poll(() => framesIn(page, 500), { timeout: 15_000 }).toBeLessThanOrEqual(2);
  const still = await shows(canvas);
  const at = (await canvas.boundingBox())!;
  await page.mouse.move(at.x + at.width * 0.8, at.y + at.height * 0.6, { steps: 4 });
  await expect.poll(() => shows(canvas)).not.toBe(still);
  await box.getByRole("slider", { name: "Calm" }).focus();
  await page.keyboard.press("Home");
  await box.getByRole("slider", { name: "Strength" }).focus();
  await page.keyboard.press("Home");
  await page.mouse.move(2, 2);
  await expect.poll(async () => (await look(canvas)).spread).toBeLessThan(0.6);
  await expect.poll(() => framesIn(page, 500), { timeout: 15_000 }).toBeLessThanOrEqual(2);
});

test("a finger that scrolls past drops nothing, and one that taps does", async ({ browser, browserName, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, ...(browserName !== "firefox" && { isMobile: true }) });
  const page = await context.newPage();
  await open(page);
  const landing = demo(page, "Landing");
  const layer = landing.locator(".bisel-backdrop").first();
  const stones = landing.locator("span.size-0");
  await layer.evaluate((element) => element.scrollIntoView({ block: "center" }));
  let box = (await layer.boundingBox())!;
  if (browserName === "chromium") {
    const finger = await context.newCDPSession(page);
    const [x, y, from] = [box.x + box.width / 2, box.y + box.height * 0.7, await page.evaluate(() => scrollY)];
    await finger.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let step = 1; step <= 12; step++) await finger.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - step * 15 }] });
    await finger.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(from + 60);
    await page.waitForTimeout(300);
    await expect(stones).toHaveCount(0);
    await layer.evaluate((element) => element.scrollIntoView({ block: "center" }));
    box = (await layer.boundingBox())!;
  }
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await expect(stones).toHaveCount(1);
  await context.close();
});

test("paper keeps the mark of what lands on it, for a while", async ({ page, browserName }) => {
  await needsCard(page, browserName);
  await open(page);
  // Drawn as coarsely as it is without one, the grain itself changes more than this.
  test.skip(!(await real(page)), "no graphics card here");
  const places = demo(page, "Places");
  await places.getByText("paper", { exact: true }).click();
  await expect(places.locator(".bisel-backdrop").first().locator("canvas")).toHaveCount(1);
  const canvas = places.locator("canvas").first();
  await drawn(canvas);
  await page.mouse.move(2, 2);
  await page.waitForTimeout(500);
  const flat = (await sketch(canvas)).dots;
  await canvas.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const how = { clientX: box.x + box.width * 0.7, clientY: box.y + box.height * 0.3, bubbles: true, isPrimary: true, pointerType: "pen" };
    element.closest(".bisel-backdrop")!.parentElement!.dispatchEvent(new PointerEvent("pointerdown", how));
  });
  await page.evaluate(() => dispatchEvent(new PointerEvent("pointermove", { clientX: 2, clientY: 2, isPrimary: true, pointerType: "mouse" })));
  await expect.poll(async () => (await sketch(canvas, flat)).change, { intervals: [60] }).toBeGreaterThan(12);
  await expect.poll(async () => (await sketch(canvas, flat)).change, { timeout: 15_000 }).toBeLessThan(5);
});

test("comes back when the card was taken away, and saves a battery that's nearly empty", async ({ page, browserName }) => {
  await needsCard(page, browserName);
  await meddle(page);
  await count(page);
  await page.addInitScript(() => {
    const battery = Object.assign(window, { battery: { charging: true, level: 0.1, onchargingchange: () => {} } }).battery;
    Object.defineProperty(navigator, "getBattery", { value: async () => battery, configurable: true });
  });
  await open(page);
  const canvas = demo(page, "Places").locator("canvas").first();
  await drawn(canvas);
  await page.evaluate(async () => {
    const take = (window as unknown as { card: WebGL2RenderingContext }).card.getExtension("WEBGL_lose_context")!;
    take.loseContext();
    await new Promise((resolve) => setTimeout(resolve, 300));
    take.restoreContext();
  });
  const before = await shows(canvas);
  await expect.poll(() => shows(canvas), { timeout: 20_000 }).not.toBe(before);
  expect((await look(canvas)).spread).toBeGreaterThan(1);

  const plug = (charging: boolean) => page.evaluate((charging) => {
    const { battery } = window as unknown as { battery: { charging: boolean; onchargingchange: () => void } };
    battery.charging = charging;
    battery.onchargingchange();
  }, charging);
  await plug(false);
  await expect.poll(() => framesIn(page, 500), { timeout: 15_000 }).toBeLessThanOrEqual(2);
  await plug(true);
  // As if someone came back to the page: without a graphics card it may have given up by now, and it gets another go.
  await page.evaluate(() => void document.dispatchEvent(new Event("visibilitychange")));
  await expect.poll(() => framesIn(page, 500), { timeout: 15_000 }).toBeGreaterThan(4);
});

test("isn't asked for its colours because something round it moves", async ({ page, browserName }) => {
  await needsCard(page, browserName);
  await count(page);
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
  await open(page);
  const canvas = demo(page, "Places").locator("canvas").first();
  await drawn(canvas);
  await expect.poll(() => framesIn(page, 500), { timeout: 15_000 }).toBeLessThanOrEqual(2);
  await page.evaluate(async () => {
    Object.assign(window, { frames: 0 });
    const around = document.querySelector("main")!;
    for (let index = 0; index < 20; index++) {
      around.style.translate = `0 ${index % 2}px`;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    around.style.translate = "";
  });
  expect(await page.evaluate(() => (window as unknown as { frames: number }).frames)).toBeLessThanOrEqual(3);
  // A colour of the theme in the same place is another matter.
  const before = await shows(canvas);
  await page.evaluate(() => document.querySelector("main")!.style.setProperty("--bisel-lamp-accent", "oklch(0.7 0.18 150)"));
  await expect.poll(() => shows(canvas)).not.toBe(before);
});
