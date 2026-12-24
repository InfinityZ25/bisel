/*
 * What components cost while something is being done to them: npm run bench:moves.
 * The processor is slowed down four times, to about an ordinary phone. It takes
 * the same arguments as run.mjs.
 */
import { readFileSync, writeFileSync } from "node:fs";

import { open, option, print } from "./open.mjs";

const args = process.argv.slice(2);
const [save, against, dist, port] = ["save", "against", "dist", "port"].map((name) => option(args, name));
const { page, devtools, metrics, close } = await open({ dist, port: Number(port ?? 4180) });

const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done())));
const centre = async (selector, at = 0) => {
  const box = await page.locator(selector).nth(at).boundingBox();
  return [box.x + box.width / 2, box.y + box.height / 2];
};
/** Presses, goes through each place in so many steps, a frame each, and lets go. */
const drag = async (from, places, steps = 12) => {
  await page.mouse.move(...from);
  await page.mouse.down();
  await glide(from, places, steps);
  await page.mouse.up();
};
const glide = async (from, places, steps = 12) => {
  let [x, y] = from;
  for (const [toX, toY] of places) {
    for (let step = 1; step <= steps; step++) {
      await page.mouse.move(x + ((toX - x) * step) / steps, y + ((toY - y) * step) / steps);
      await frame();
    }
    [x, y] = [toX, toY];
  }
};
const type = async (text) => {
  for (const letter of text) {
    await page.keyboard.press(letter);
    await frame();
  }
};
const press = async (selector, at) => {
  await page.locator(selector).nth(at).click({ force: true });
  await frame();
};

/** By the start of its name, and how many moves it makes. */
const scripts = {
  "Board, dragging over": async () => drag(await centre("[data-card]", 1), [[640, 300], [1100, 400], [300, 300]]),
  "Board, dragging into": async () => drag(await centre("[data-card]", 1), [[640, 300], [640, 700], [130, 400]]),
  SortableList: async () => drag(await centre("li button", 2), [[60, 400], [60, 700], [60, 200]]),
  "Table, choosing": async () => {
    for (let row = 1; row < 13; row++) await press("input[type=checkbox]", row);
  },
  "Table, sorting": async () => {
    for (let turn = 0; turn < 6; turn++) await press("thead button", turn % 2);
  },
  Tree: async () => {
    for (let turn = 0; turn < 8; turn++) await press("[role=treeitem][aria-level='1'] svg", 0);
  },
  Combobox: async () => {
    await page.locator("input").first().focus();
    await type("walnut 13");
    for (let letter = 0; letter < 9; letter++) await type(["Backspace"]);
  },
  "CommandPalette, typing": async () => {
    await type("walnut 13");
    for (let letter = 0; letter < 9; letter++) await type(["Backspace"]);
  },
  "CommandPalette, arrows": async () => {
    for (let turn = 0; turn < 24; turn++) await type(["ArrowDown"]);
  },
  Slider: async () => drag(await centre(".bisel-slider-thumb"), [[900, 20], [200, 20], [600, 20]]),
  Dial: async () => {
    const [x, y] = await centre("[role=slider], .bisel-dial");
    await drag([x, y - 20], [[x + 40, y], [x, y + 40], [x - 40, y]]);
  },
  Splitter: async () => drag([640, 300], [[900, 300], [400, 300], [640, 300]]),
  LineChart: async () => {
    await page.mouse.move(100, 150);
    await glide([100, 150], [[1100, 120], [200, 160], [700, 150]]);
  },
  ColorPicker: async () => {
    const [x, y] = await centre("canvas");
    await drag([x, y], [[x + 60, y - 30], [x - 60, y + 30]]);
    await drag(await centre(".bisel-color-rail .bisel-slider-thumb"), [[x + 60, y + 90], [x - 60, y + 90]]);
  },
  Rating: async () => glide([5, 12], [[130, 12], [10, 12], [90, 12]]),
  Segmented: async () => {
    for (let turn = 1; turn < 13; turn++) await press("[role=radio]", turn % 4);
  },
  Tabs: async () => {
    for (let turn = 1; turn < 13; turn++) await press("[role=tab]", turn % 4);
  },
  Calendar: async () => {
    for (let turn = 1; turn < 9; turn++) await press("button:has(> svg)", turn % 3 ? 1 : 0);
  },
  Carousel: async () => drag([700, 150], [[300, 150], [900, 150], [200, 150]]),
  SwipeRow: async () => drag([700, 60], [[600, 60], [400, 60], [650, 60]]),
  Tooltips: async () => glide([5, 100], [[800, 100], [20, 100]], 30),
  Menu: async () => {
    for (let turn = 0; turn < 10; turn++) await press("button", 0);
  },
  Switch: async () => {
    for (let turn = 0; turn < 40; turn++) await page.keyboard.press(turn ? "Space" : "Tab");
  },
  Toasts: async () => {
    for (let turn = 0; turn < 8; turn++) await press("button", 0);
  },
  Dock: async () => {
    const [x, y] = await centre("nav, [role=toolbar], .bisel-dock");
    await glide([x - 420, y], [[x + 420, y], [x - 300, y], [x + 200, y]], 24);
  },
  Tilt: async () => glide([30, 200], [[1250, 260], [200, 380], [900, 120]], 24),
  LitGroup: async () => glide([30, 60], [[1250, 400], [60, 700], [1100, 100]], 24),
  Deck: async () => {
    for (let turn = 0; turn < 6; turn++) {
      await drag([640, 300], [[640 + (turn % 2 ? -260 : 260), 330]], 8);
      for (let still = 0; still < 14; still++) await frame();
    }
  },
  CoverFlow: async () => {
    await page.mouse.move(640, 120);
    for (let turn = 0; turn < 40; turn++) {
      await page.mouse.wheel(turn < 25 ? 90 : -90, 0);
      await frame();
    }
  },
  Island: async () => {
    // It comes in from over the page.
    for (let still = 0; still < 40; still++) await frame();
    for (let turn = 0; turn < 4; turn++) {
      if (turn % 2) await page.keyboard.press("Escape");
      else await page.locator("[data-bisel-island] button, .bisel-island button").first().click({ force: true });
      for (let still = 0; still < 30; still++) await frame();
    }
  },
  Lever: async () => {
    const [x, y] = await centre(".bisel-lever-grip");
    await drag([x, y], [[x, y - 90], [x, y + 90], [x, y - 40]]);
  },
  RadialMenu: async () => drag([640, 400], [[646, 340], [740, 400], [640, 500], [540, 400], [640, 300]], 14),
  Scene: async () => glide([30, 300], [[1250, 200], [100, 500], [900, 100]], 24),
  burst: async () => {
    for (let turn = 0; turn < 6; turn++) {
      await press("button", 0);
      for (let still = 0; still < 20; still++) await frame();
    }
  },
  TimeChart: async () => readAndPull(),
  PriceChart: async () => readAndPull(),
  Sankey: async () => glideOver(),
  Treemap: async () => glideOver(),
};
/** Reads along the biggest canvas, then pulls it to and fro. */
async function readAndPull() {
  const [x, y] = await biggest();
  await glide([x - 400, y], [[x + 400, y - 40], [x - 200, y + 40]]);
  await drag([x, y], [[x + 300, y], [x - 300, y], [x, y]]);
}
async function glideOver() {
  const [x, y] = await biggest();
  await glide([x - 450, y - 150], [[x + 450, y + 150], [x - 400, y + 100], [x + 300, y - 150]], 20);
}
const biggest = () => page.evaluate(() => {
  const [box] = [...document.querySelectorAll("canvas")].map((canvas) => canvas.getBoundingClientRect()).sort((one, other) => other.width * other.height - one.width * one.height);
  return [box.x + box.width / 2, box.y + box.height / 2];
});

try {
  const names = Object.keys(scripts).filter((name) => !args.length || args.some((arg) => name.toLowerCase().startsWith(arg.toLowerCase())));
  const results = {};
  // Once at full speed, for the browser to warm up, and once to measure.
  for (const measured of [false, true]) {
    await devtools.send("Emulation.setCPUThrottlingRate", { rate: measured ? 4 : 1 });
    for (const start of names) {
      const name = await page.evaluate((each) => window.moves.find((one) => one.startsWith(each)), start);
      await page.mouse.move(1, 790);
      await page.evaluate((each) => window.steps.mount(each), name);
      await page.waitForTimeout(measured ? 250 : 30);
      await page.evaluate(() => window.steps.watch());
      const before = await metrics();
      await scripts[start]();
      const after = await metrics();
      const { longest, frames } = await page.evaluate(() => window.steps.watched());
      const spent = (key) => (after[key] - before[key]) * 1000;
      if (measured) results[name] = { script: spent("ScriptDuration") / frames, style: spent("RecalcStyleDuration") / frames, layout: spent("LayoutDuration") / frames, all: spent("TaskDuration") / frames, longest, layouts: after.LayoutCount - before.LayoutCount, frames };
      await page.evaluate(() => window.steps.unmount());
      await page.waitForTimeout(20);
    }
  }
  console.log("Milliseconds a frame, with the processor slowed down four times. A frame has 16.7. longest: the longest wait between two frames.\n");
  print(results, ["script", "style", "layout", "all", "longest", "layouts", "frames"], against && JSON.parse(readFileSync(against, "utf8")), ["layouts", "frames"]);
  if (save) writeFileSync(save, JSON.stringify(results, null, 1));
} finally {
  await close();
}
process.exit(0);
