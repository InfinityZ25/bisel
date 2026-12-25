/*
 * What a frame costs on whole pages, in Safari's engine: npm run bench:pages,
 * after npm run build:site. The other benchmarks show one component on an empty
 * page, in Chromium. What's quick there can stall on a page with thousands of
 * elements, and in an engine that goes about its styles in another way.
 *
 * It turns the dial on the front page, opens the bar in Nido, and then presses
 * what can be pressed on the pages named, or on the liveliest of the samples.
 * A kind of page can be named as well: components, samples or pages.
 *
 * --chrome does it in Chromium. --site another/folder measures another build.
 * --save and --against compare, as in run.mjs. --worst 40 lists more presses.
 * --pages 3 looks at three at a time, which is quicker and finds the worst, but
 * they take the processor from each other.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium, webkit } from "@playwright/test";

import { option, print } from "./open.mjs";
import { serve } from "./site.mjs";
import { FRAME, portion } from "./trace.mjs";

const args = process.argv.slice(2);
const chrome = args.includes("--chrome") && args.splice(args.indexOf("--chrome"), 1).length > 0;
const [save, against, site, port = 4182, worst = 12, pages = 1] = ["save", "against", "site", "port", "worst", "pages"].map((name) => option(args, name));
const served = await serve(site, port);
/** Presses on one page: enough to have been all over it. */
const MOST = 26;

const within = (kind) => readdirSync(`${served.folder}/${kind}`, { withFileTypes: true }).filter((each) => each.isDirectory()).map((each) => `/${kind}/${each.name}`);
const paths = args.length ? args.flatMap((arg) => (arg.startsWith("/") ? [arg] : within(arg))) : ["/samples/volta", "/samples/shop", "/samples/studio", "/samples/inbox"];

const browser = await (chrome ? chromium : webkit).launch();

async function visit(path) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 850 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(`${served.url}${path === "/" ? "/" : `${path.replace(/\/$/, "")}/`}`);
  await page.locator("html[data-ready]").waitFor({ timeout: 20000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const seen = (window.seen = { work: [], gaps: [], root: 0 });
    let last = 0;
    // From the start of a frame until all it asked for is worked out: a message waits its turn behind the styles, the layout and the painting.
    const each = (now) => {
      if (last) seen.gaps.push(now - last);
      last = now;
      const from = performance.now();
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = () => (port1.close(), seen.work.push(performance.now() - from));
      port2.postMessage(null);
      requestAnimationFrame(each);
    };
    requestAnimationFrame(each);
    // What's written on the root is everybody's: Safari goes over every element on the page again.
    new MutationObserver(() => (seen.root += 1)).observe(document.documentElement, { attributeFilter: ["style", "class"] });
    window.pressed = () =>
      [...document.querySelectorAll("main button, main summary, main input:is([type=checkbox], [type=radio]), main :is([role=switch], [role=tab], [role=radio], [role=slider]), dialog[open] button, .bisel-toolbar button")].filter((one) => !one.disabled && !one.closest("[inert], [aria-hidden=true], pre") && one.getClientRects().length);
  });
  return { page, context };
}
/** Does it, and gives back what the frames were like meanwhile. */
async function during(page, does) {
  await page.evaluate(() => Object.assign(window.seen, { work: [], gaps: [], root: 0 }));
  await does();
  return page.evaluate(() => ({ ...window.seen }));
}
const sum = ({ work, gaps, root }) => ({
  shown: gaps.length ? 1000 / (gaps.reduce((all, gap) => all + gap, 0) / gaps.length) : 0,
  frame: portion(work, 0.5),
  p95: portion(work, 0.95),
  worst: Math.max(0, ...work),
  late: (work.filter((spent) => spent > FRAME).length / Math.max(1, work.length)) * 100,
  root,
});

/** From one end to the other and back, twice, as fast as a hand goes. */
async function turnTheDial() {
  const { page, context } = await visit("/");
  const box = await page.getByRole("slider", { name: "Loudness" }).boundingBox();
  const at = (turn) => {
    const angle = ((270 * turn - 135) * Math.PI) / 180;
    return [box.x + box.width / 2 + 45 * Math.sin(angle), box.y + box.height / 2 - 45 * Math.cos(angle)];
  };
  await page.mouse.move(...at(0));
  const seen = await during(page, async () => {
    await page.mouse.down();
    for (let step = 1; step <= 160; step++) {
      await page.mouse.move(...at(1 - Math.abs(1 - (step % 80) / 40)));
      await page.waitForTimeout(8);
    }
    await page.mouse.up();
    await page.waitForTimeout(500);
  });
  await context.close();
  return sum(seen);
}
/** The bar at the foot of the page, from what it says at rest to what it opens, and back. */
async function openTheBar() {
  const { page, context } = await visit("/samples/home");
  const seen = await during(page, async () => {
    for (let turn = 0; turn < 6; turn++) {
      // The bar comes to lie over it.
      await page.getByRole("button", { name: "Front door" }).first().evaluate((button) => button.click());
      await page.waitForTimeout(450);
    }
  });
  await context.close();
  return sum(seen);
}

const presses = [];
async function pressAll(path) {
  const { page, context } = await visit(path);
  const all = { work: [], gaps: [], root: 0 };
  const count = await page.evaluate(() => window.pressed().length);
  for (let index = 0; index < Math.min(MOST, count); index++) {
    const found = await page.evaluate(async (at) => {
      const one = window.pressed()[at];
      if (!one) return null;
      one.scrollIntoView({ block: "center", behavior: "instant" });
      await new Promise((done) => setTimeout(done, 160));
      const box = one.getBoundingClientRect();
      const said = (one.getAttribute("aria-label") || one.textContent || one.className).trim().replace(/\s+/g, " ").slice(0, 32);
      return { x: box.x + box.width / 2, y: box.y + box.height / 2, name: [one.closest("[data-demo]")?.dataset.demo, said].filter(Boolean).join(", ") };
    }, Math.floor(index * Math.max(1, count / MOST)));
    if (!found) continue;
    const seen = await during(page, async () => {
      await page.mouse.move(found.x, found.y, { steps: 3 });
      await page.mouse.down();
      await page.waitForTimeout(40);
      await page.mouse.up();
      await page.waitForTimeout(500);
    }).catch(() => null);
    // It led to another page.
    if (!seen || !new URL(page.url()).pathname.startsWith(`/bisel${path.replace(/\/$/, "")}`)) break;
    for (const key of ["work", "gaps"]) all[key].push(...seen[key]);
    all.root += seen.root;
    presses.push({ path, name: found.name, ...sum(seen) });
    await page.keyboard.press("Escape");
  }
  await context.close();
  return sum(all);
}

const results = {};
if (!args.length) {
  results["The dial, front page"] = await turnTheDial();
  results["The bar, Nido"] = await openTheBar();
}
const left = [...paths];
await Promise.all(
  Array.from({ length: Number(pages) }, async () => {
    for (let path = left.shift(); path; path = left.shift()) {
      try {
        results[path] = await pressAll(path);
      } catch (error) {
        console.error(`${path}: ${error.message.split("\n")[0]}`);
        process.exitCode = 1;
      }
    }
  }),
);
await browser.close();
await served.close();

console.log(`Milliseconds of work behind each frame on whole pages, in ${chrome ? "Chromium" : "Safari's engine"}. At 120 a second there are ${FRAME.toFixed(1)}.`);
console.log("shown: pictures a second. frame: the middle one. p95: one in twenty takes longer. late: how many in a hundred take longer than there is.");
console.log("root: how often something was written on the root while it moved, which makes the engine go over every element.\n");
print(results, ["shown", "frame", "p95", "worst", "late", "root"], against && JSON.parse(readFileSync(against, "utf8")), ["root"]);
console.log("\nThe longest, by what was pressed:");
for (const { path, name, worst: longest, late, root } of presses.toSorted((one, other) => other.worst - one.worst).slice(0, Number(worst))) console.log(`  ${longest.toFixed(0).padStart(4)}  ${late.toFixed(0).padStart(3)}% late  root ${String(root).padStart(2)}  ${path}: ${name}`);
if (save) writeFileSync(save, JSON.stringify(results, null, 1));
process.exit();
