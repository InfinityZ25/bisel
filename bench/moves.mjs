/*
 * What components cost while something is being done to them: npm run bench:moves.
 * The processor is slowed down four times, to about an ordinary phone, and the
 * question is whether each frame is done in time for a screen that shows 120 a
 * second. It takes the same arguments as run.mjs. Three browsers share the list
 * out, which is good enough to find what's slow, and makes the heaviest up to a
 * fifth slower than they are. For a figure to go by, name a few moves and say
 * --pages 1 --repeats 3. --detail shows every frame, and what the time went on.
 * --profile says which functions the script's part of it was. --card has the
 * graphics card draw, as it does for people: without it what's drawn on a canvas
 * is painted by the page's own thread, and counted as paint.
 *
 * npm run bench:threads doesn't time anything. It lists the animations the page's
 * own thread has to move, which stop whenever the page is busy, and fails when
 * there's one threads.json doesn't know, three times in a row. --write takes the
 * new ones.
 */
import { readFileSync, writeFileSync } from "node:fs";

import { middle, open, option, print } from "./open.mjs";
import { FRAME, animations, costs, frames, portion, restyled, traced } from "./trace.mjs";

const args = process.argv.slice(2);
const flag = (name) => args.includes(name) && args.splice(args.indexOf(name), 1).length > 0;
const [threads, write, detail, profile, card] = [flag("--threads"), flag("--write"), flag("--detail"), flag("--profile"), flag("--card")];
const [save, against, dist, port, repeats = 1, pages = threads ? 5 : 3] = ["save", "against", "dist", "port", "repeats", "pages"].map((name) => option(args, name));
const KNOWN = `${import.meta.dirname}/threads.json`;
const bench = await open({ dist, port: Number(port ?? 4180), named: profile, card });

const DESK = { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false };
const PHONE = { width: 390, height: 844, deviceScaleFactor: 3, mobile: true };

/** What a hand does on one page. */
function handOn(page, devtools) {
  // Straight to the browser: what a test library does in the page to find and to wait would be counted with the page's own work.
  const ask = async (expression) => (await devtools.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.value;
  const frame = () => ask("new Promise((done) => requestAnimationFrame(() => done()))");
  const wait = (time) => page.waitForTimeout(time);
  const centre = async (selector, at = 0) => {
    const box = await ask(`(() => { const box = [...document.querySelectorAll(${JSON.stringify(selector)})].at(${at})?.getBoundingClientRect(); return box && [box.x + box.width / 2, box.y + box.height / 2]; })()`);
    if (!box) throw new Error(`Nothing on the page is ${selector}, number ${at}`);
    return box;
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
  /** Presses, goes through each place in so many steps, a frame each, and lets go. */
  const drag = async (from, places, steps = 12) => {
    await page.mouse.move(...from);
    await page.mouse.down();
    await glide(from, places, steps);
    await page.mouse.up();
  };
  const type = async (text) => {
    for (const letter of text) {
      await page.keyboard.press(letter);
      await frame();
    }
  };
  const press = async (selector, at = 0, still = 0) => {
    await page.mouse.click(...(await centre(selector, at)));
    await (still ? wait(still) : frame());
  };
  /** So many presses of its own button, each left to finish. */
  const go = (times, still = 520) => async () => {
    for (let turn = 0; turn < times; turn++) await press("[data-go]", 0, still);
  };
  const biggest = () => ask("(() => { const [box] = [...document.querySelectorAll('canvas')].map((canvas) => canvas.getBoundingClientRect()).sort((one, other) => other.width * other.height - one.width * one.height); return [box.x + box.width / 2, box.y + box.height / 2]; })()");
  /** Reads along the biggest canvas, then pulls it to and fro. */
  const readAndPull = async () => {
    const [x, y] = await biggest();
    await glide([x - 400, y], [[x + 400, y - 40], [x - 200, y + 40]]);
    await drag([x, y], [[x + 300, y], [x - 300, y], [x, y]]);
  };
  const glideOver = async () => {
    const [x, y] = await biggest();
    await glide([x - 450, y - 150], [[x + 450, y + 150], [x - 400, y + 100], [x + 300, y - 150]], 20);
  };
  const wheel = async (turns, by) => {
    for (let turn = 0; turn < turns; turn++) {
      await page.mouse.wheel(...by(turn));
      await frame();
    }
  };
  return { page, frame, wait, centre, glide, drag, type, press, go, readAndPull, glideOver, wheel };
}

/** By the start of its name, and what's done to it. */
const scripts = {
  "Board, dragging over": async ({ drag, centre }) => drag(await centre("[data-card]", 1), [[640, 300], [1100, 400], [300, 300]]),
  "Board, dragging into": async ({ drag, centre }) => drag(await centre("[data-card]", 1), [[640, 300], [640, 700], [130, 400]]),
  SortableList: async ({ drag, centre }) => drag(await centre("li button", 2), [[60, 400], [60, 700], [60, 200]]),
  "Table, choosing": async ({ press }) => {
    for (let row = 1; row < 13; row++) await press("input[type=checkbox]", row, 60);
  },
  "Table, sorting": async ({ press }) => {
    for (let turn = 0; turn < 6; turn++) await press("thead button", turn % 2, 260);
  },
  Tree: async ({ press }) => {
    for (let turn = 0; turn < 6; turn++) await press("[role=treeitem][aria-level='1'] svg", 0, 260);
  },
  Combobox: async ({ page, type }) => {
    await page.locator("input").first().focus();
    await type("walnut 13");
    for (let letter = 0; letter < 9; letter++) await type(["Backspace"]);
  },
  "CommandPalette, typing": async ({ type }) => {
    await type("walnut 13");
    for (let letter = 0; letter < 9; letter++) await type(["Backspace"]);
  },
  "CommandPalette, arrows": async ({ type }) => {
    for (let turn = 0; turn < 24; turn++) await type(["ArrowDown"]);
  },
  Slider: async ({ drag, centre }) => drag(await centre(".bisel-slider-thumb"), [[900, 20], [200, 20], [600, 20]]),
  Dial: async ({ drag, centre }) => {
    const [x, y] = await centre("[role=slider], .bisel-dial");
    await drag([x, y - 20], [[x + 40, y], [x, y + 40], [x - 40, y]]);
  },
  Splitter: async ({ drag }) => drag([640, 300], [[900, 300], [400, 300], [640, 300]]),
  "LineChart, reading": async ({ page, glide }) => {
    await page.mouse.move(100, 150);
    await glide([100, 150], [[1100, 120], [200, 160], [700, 150]]);
  },
  ColorPicker: async ({ drag, centre }) => {
    const [x, y] = await centre("canvas");
    await drag([x, y], [[x + 60, y - 30], [x - 60, y + 30]]);
    await drag(await centre(".bisel-color-rail .bisel-slider-thumb"), [[x + 60, y + 90], [x - 60, y + 90]]);
  },
  Rating: async ({ glide }) => glide([5, 12], [[130, 12], [10, 12], [90, 12]]),
  Segmented: async ({ press }) => {
    for (let turn = 1; turn < 7; turn++) await press("[role=radio]", turn % 4, 360);
  },
  Tabs: async ({ press }) => {
    for (let turn = 1; turn < 7; turn++) await press("[role=tab]", turn % 4, 360);
  },
  Calendar: async ({ press }) => {
    for (let turn = 1; turn < 7; turn++) await press("button:has(> svg)", turn % 3 ? 1 : 0, 360);
  },
  Carousel: async ({ drag }) => drag([700, 150], [[300, 150], [900, 150], [200, 150]]),
  SwipeRow: async ({ drag }) => drag([700, 60], [[600, 60], [400, 60], [650, 60]]),
  Tooltips: async ({ glide }) => glide([5, 100], [[800, 100], [20, 100]], 30),
  Menu: async ({ press }) => {
    for (let turn = 0; turn < 6; turn++) await press("button", 0, 360);
  },
  Switch: async ({ page, wait }) => {
    for (let turn = 0; turn < 20; turn++) {
      await page.keyboard.press(turn ? "Space" : "Tab");
      await wait(40);
    }
  },
  Toasts: async ({ press }) => {
    for (let turn = 0; turn < 5; turn++) await press("button", 0, 300);
  },
  Dock: async ({ glide, centre }) => {
    const [x, y] = await centre("nav, [role=toolbar], .bisel-dock");
    await glide([x - 420, y], [[x + 420, y], [x - 300, y], [x + 200, y]], 24);
  },
  Tilt: async ({ glide }) => glide([30, 200], [[1250, 260], [200, 380], [900, 120]], 24),
  LitGroup: async ({ glide }) => glide([30, 60], [[1250, 400], [60, 700], [1100, 100]], 24),
  Deck: async ({ drag, wait }) => {
    for (let turn = 0; turn < 6; turn++) {
      await drag([640, 300], [[640 + (turn % 2 ? -260 : 260), 330]], 8);
      await wait(240);
    }
  },
  CoverFlow: async ({ page, wheel }) => {
    await page.mouse.move(640, 120);
    await wheel(40, (turn) => [turn < 25 ? 90 : -90, 0]);
  },
  Island: async ({ page, wait, press }) => {
    // It comes in from over the page.
    await wait(660);
    for (let turn = 0; turn < 4; turn++) {
      if (turn % 2) await page.keyboard.press("Escape");
      else await press("[data-bisel-island] button, .bisel-island button");
      await wait(500);
    }
  },
  Lever: async ({ drag, centre }) => {
    const [x, y] = await centre(".bisel-lever-grip");
    await drag([x, y], [[x, y - 90], [x, y + 90], [x, y - 40]]);
  },
  RadialMenu: async ({ drag }) => drag([640, 400], [[646, 340], [740, 400], [640, 500], [540, 400], [640, 300]], 14),
  Scene: async ({ glide }) => glide([30, 300], [[1250, 200], [100, 500], [900, 100]], 24),
  burst: async ({ press }) => {
    for (let turn = 0; turn < 6; turn++) await press("button", 0, 330);
  },
  TimeChart: async ({ readAndPull }) => readAndPull(),
  PriceChart: async ({ readAndPull }) => readAndPull(),
  Sankey: async ({ glideOver }) => glideOver(),
  Treemap: async ({ glideOver }) => glideOver(),
  Atlas: async ({ glideOver }) => glideOver(),
  "Web, pulling": { at: "once", does: ({ wait }) => wait(1700) },
  "Web, pointing": {
    // It has to have been pulled into place first, or this would be about that.
    before: ({ wait }) => wait(4500),
    does: ({ glideOver }) => glideOver(),
  },
  Overlaps: async ({ glideOver }) => glideOver(),
  Spans: async ({ readAndPull }) => readAndPull(),
  "Dialog, opening": async ({ press }) => {
    for (let turn = 0; turn < 3; turn++) {
      await press("[data-go]", 0, 520);
      await press("dialog[open] button", 0, 260);
    }
  },
  "Dialog, a sheet": {
    on: PHONE,
    async does({ page, drag, press, centre, wait }) {
      for (let turn = 0; turn < 2; turn++) {
        await press("[data-go]", 0, 520);
        const [x, y] = await centre("dialog[open] [data-sheet-handle]");
        await drag([x, y], [[x, y + 90], [x, y - 20], [x, y + 60]], 10);
        await wait(340);
        await page.mouse.click(195, 12);
        await wait(320);
      }
    },
  },
  Popover: async ({ press }) => {
    for (let turn = 0; turn < 6; turn++) await press("button", 0, 360);
  },
  DateInput: async ({ page, press, wait }) => {
    for (let turn = 0; turn < 3; turn++) {
      await press("button", 0, 420);
      await page.mouse.click(1200, 700);
      await wait(260);
    }
  },
  Accordion: async ({ press }) => {
    for (let turn = 0; turn < 5; turn++) await press("summary", turn % 3, 460);
  },
  Reveal: ({ go }) => go(4)(),
  AutoSize: ({ go }) => go(4)(),
  Rearrange: ({ go }) => go(4)(),
  AppShell: async ({ press }) => {
    for (let turn = 0; turn < 4; turn++) await press("[aria-keyshortcuts='[']", 0, 460);
  },
  Rail: async ({ press }) => {
    for (let turn = 0; turn < 4; turn++) await press("nav button.bisel-rail-place", -1, 520);
  },
  "NavBar, scrolling": async ({ page, wheel }) => {
    await page.mouse.move(640, 500);
    await wheel(50, (turn) => [0, turn < 32 ? 60 : -70]);
  },
  "NavBar, along": async ({ glide, press, centre, page, wait }) => {
    await press("header button", 0, 400);
    const [from, to] = [await centre("header button", 0), await centre("header button", 2)];
    await glide(from, [to, from, to], 14);
    await wait(300);
    await page.mouse.click(1200, 740);
    await wait(260);
  },
  "TabBar, a lamp": async (hand) => tabs(hand),
  "TabBar, a drop": async (hand) => tabs(hand),
  "TabBar, cut": async (hand) => tabs(hand),
  MobileNav: ({ go }) => go(5, 420)(),
  FloatingBar: ({ go }) => go(5)(),
  Ticker: ({ go }) => go(4, 620)(),
  Progress: ({ go }) => go(4, 620)(),
  Gauge: ({ go }) => go(4, 700)(),
  BarChart: ({ go }) => go(4, 560)(),
  "LineChart, other": ({ go }) => go(4, 560)(),
  Checkbox: async ({ press }) => {
    for (let turn = 0; turn < 6; turn++) await press("input[type=checkbox]", turn, 160);
    for (let turn = 1; turn < 6; turn++) await press("input[type=radio]", turn, 220);
  },
  NumberStepper: async ({ press }) => {
    for (let turn = 0; turn < 6; turn++) await press("button", turn % 3 ? 1 : 0, 300);
  },
  PinInput: async ({ page, type, wait }) => {
    await page.locator("input").first().focus();
    for (const digit of "418302") {
      await type([digit]);
      await wait(90);
    }
    await wait(300);
  },
  HoldButton: async ({ page, centre, wait }) => {
    await page.mouse.move(...(await centre("button")));
    await page.mouse.down();
    await wait(700);
    await page.mouse.up();
    await wait(300);
  },
  SlideTo: async ({ drag, wait }) => {
    await drag([24, 24], [[200, 24], [90, 24], [160, 24]], 14);
    await wait(500);
  },
  WheelPicker: async ({ page, drag, centre, wait }) => {
    const [x, y] = await centre(".bisel-wheel");
    await drag([x, y], [[x, y - 90]], 6);
    await wait(900);
    await page.mouse.move(1, 790);
  },
  Flip: async ({ page, wait }) => {
    for (let turn = 0; turn < 3; turn++) {
      await page.mouse.click(200, 130);
      await wait(700);
    }
  },
  Vessel: ({ go }) => go(3, 700)(),
  Lightbox: async ({ page, wait }) => {
    for (let turn = 0; turn < 2; turn++) {
      await page.mouse.click(310, 75);
      await wait(620);
      await page.mouse.click(12, 400);
      await wait(520);
    }
  },
  Appearance: ({ go }) => go(2, 800)(),
};
async function tabs({ press }) {
  for (let turn = 1; turn < 7; turn++) await press("nav a, nav button", [2, 1, 3, 0][turn % 4], 420);
}

/** By the beginning of its name, or by the whole of it as it's printed. */
const asked = (name, arg) => name.toLowerCase().startsWith(arg.toLowerCase()) || arg.toLowerCase().startsWith(name.toLowerCase());
const names = Object.keys(scripts).filter((name) => !args.length || args.some((arg) => asked(name, arg)));
for (const arg of args) if (!names.some((name) => asked(name, arg))) throw new Error(`Nothing that's measured begins with "${arg}".`);
/** Does one of them, and gives back what the browser did meanwhile. */
async function doing(hand, devtools, start, slower) {
  const { page } = hand;
  // `before` is what isn't measured. "once" has it measured from when it comes, and not once it's there.
  const { on = DESK, at, before, does = scripts[start] } = scripts[start];
  await devtools.send("Emulation.setDeviceMetricsOverride", on);
  await devtools.send("Emulation.setCPUThrottlingRate", { rate: slower });
  const name = await page.evaluate((each) => window.moves.find((one) => one.startsWith(each)), start);
  await page.mouse.move(1, on.height - 10);
  const mount = () => page.evaluate((each) => window.steps.mount(each), name);
  if (at !== "once") {
    await mount();
    await page.waitForTimeout(slower > 1 ? 300 : 120);
    await before?.(hand);
  }
  await page.evaluate(() => gc());
  const events = await traced(devtools, async () => {
    if (at === "once") await mount();
    await does(hand);
    await page.waitForTimeout(slower > 1 ? 350 : 150);
  });
  await page.evaluate(() => window.steps.unmount());
  await page.waitForTimeout(20);
  return { name, events };
}

try {
  if (threads) await listThreads();
  else if (profile) await functions();
  else await time();
} finally {
  await bench.close();
}
process.exit();

/** Shares the moves out between so many pages, and gives back what each came to, in their own order. */
async function shared(measure, which = names) {
  const found = {};
  const left = [...which];
  await Promise.all(
    Array.from({ length: Math.min(Number(pages), left.length) }, async (_, index) => {
      const { page, devtools } = index ? await bench.another() : bench;
      const hand = handOn(page, devtools);
      for (let start = left.shift(); start; start = left.shift()) {
        try {
          const [name, result] = await measure((slower) => doing(hand, devtools, start, slower), devtools);
          found[name] = result;
        } catch (error) {
          console.error(`${start}: ${error.message}`);
          process.exitCode = 1;
          await page.evaluate(() => window.steps.unmount());
        }
      }
    }),
  );
  return Object.fromEntries((await bench.page.evaluate(() => window.moves)).filter((name) => found[name]).map((name) => [name, found[name]]));
}

async function time() {
  const results = await shared(async (once) => {
    // At full speed first, for the browser to warm up.
    const { name } = await once(1);
    const rounds = [];
    for (let round = 0; round < Number(repeats); round++) {
      const { events } = await once(4);
      const { work, longest, script, style, layout, paint, raster } = frames(events);
      const each = Math.max(1, work.length);
      rounds.push({ frame: portion(work, 0.5), p95: portion(work, 0.95), worst: Math.max(0, ...work), late: (work.filter((spent) => spent > FRAME).length / each) * 100, script: script / each, style: style / each, layout: layout / each, paint: paint / each, raster: raster / each, frames: work.length });
      const what = (found, share) => found.filter(([, spent]) => spent / share >= 0.05).slice(0, 14).map(([kind, spent]) => `${kind} ${(spent / share).toFixed(1)}`).join(", ");
      if (detail) console.log(`${name}\n  each: ${work.map((spent) => spent.toFixed(0)).join(" ")}\n  on average: ${what(costs(events), each)}\n  the longest: ${what(costs(events, longest), 1)}\n  elements styled at a time: ${restyled(events).join(" ")}`);
    }
    return [name, Object.fromEntries(Object.keys(rounds[0]).map((key) => [key, middle(rounds.map((round) => round[key]))]))];
  });
  console.log(`Milliseconds of the page's own thread behind each frame, with the processor slowed down four times. At 120 a second there are ${FRAME.toFixed(1)}.`);
  console.log("frame: the middle one. p95: one in twenty takes longer. late: how many in a hundred take longer than there is. The rest is what they're made of, on average. raster is on other threads.\n");
  print(results, ["frame", "p95", "worst", "late", "script", "style", "layout", "paint", "raster", "frames"], against && JSON.parse(readFileSync(against, "utf8")), ["frames"]);
  if (save) writeFileSync(save, JSON.stringify(results, null, 1));
}

/** Which functions the time in script went on, each without what it called. */
async function functions() {
  const all = await shared(async (once, devtools) => {
    await once(1);
    await devtools.send("Profiler.enable");
    await devtools.send("Profiler.setSamplingInterval", { interval: 200 });
    await devtools.send("Profiler.start");
    const { name } = await once(1);
    const { nodes, samples, timeDeltas } = (await devtools.send("Profiler.stop")).profile;
    const known = new Map(nodes.map((node) => [node.id, node.callFrame]));
    const spent = new Map();
    samples.forEach((id, index) => {
      const { functionName, lineNumber } = known.get(id);
      if (/^\((idle|program|root)\)$/.test(functionName)) return;
      const key = `${functionName || "(anonymous)"}:${lineNumber + 1}`;
      spent.set(key, (spent.get(key) ?? 0) + timeDeltas[index] / 1000);
    });
    return [name, [...spent].sort(([, one], [, other]) => other - one).slice(0, 16).map(([what, time]) => `${time.toFixed(1).padStart(8)}  ${what}`)];
  });
  for (const [name, lines] of Object.entries(all)) console.log(`${name}\n${lines.join("\n")}\n`);
}

async function listThreads() {
  const look = async (once) => {
    const { name, events } = await once(1);
    return [name, own(events)];
  };
  const now = await shared(look);
  if (write) return writeFileSync(KNOWN, `{\n${Object.entries({ ...(args.length ? JSON.parse(readFileSync(KNOWN, "utf8")) : {}), ...now }).map(([name, each]) => `  ${JSON.stringify(name)}: ${JSON.stringify(each)}`).join(",\n")}\n}\n`);
  if (detail) return console.log(Object.entries(now).map(([name, each]) => `${name}\n${each.map((one) => `    ${one}\n`).join("")}`).join(""));
  const known = JSON.parse(readFileSync(KNOWN, "utf8"));
  const strange = (found) => Object.entries(found).flatMap(([name, each]) => each.filter((one) => !known[name]?.includes(one)).map((one) => `${name}: ${one}`));
  // What belongs to a move is there each time. A colour that happened to be changing under the mouse isn't.
  let more = strange(now);
  for (let again = 0; again < 2 && more.length; again++) {
    const seen = strange(await shared(look, names.filter((name) => more.some((one) => one.startsWith(name)))));
    more = more.filter((one) => seen.includes(one));
  }
  console.log(more.length ? `The page's own thread has to move these, and didn't before:\n  ${more.join("\n  ")}` : `${names.length} moves leave no more to the page's own thread than they did`);
  if (more.length) process.exitCode = 1;
}

/** What the page's thread moves itself, by the element's own class and the property. */
function own(events) {
  const each = animations(events).filter(({ why }) => why.length).map(({ node, name, why, properties }) => {
    const tag = node.split(" ")[0].toLowerCase();
    const [said] = node.match(/bisel-[\w-]+/) ?? [];
    return `${said ? `.${said}` : tag}: ${name || properties.join(", ") || "from a script"}${why.includes("property") ? "" : ` (${why.join(", ")})`}`;
  });
  return [...new Set(each)].sort();
}
