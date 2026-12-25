/*
 * How long the built site takes to be there: npm run bench:load, after
 * npm run build:site. An ordinary phone on a slow connection: 1.6 megabits a
 * second, 150 ms there and back, and a processor four times slower than this
 * one. Files go out zipped, as they do from where the site is published.
 *
 * --site another/folder measures another build. --save and --against compare,
 * as in run.mjs. --repeats 3 for a figure to go by. --detail says what was
 * downloaded and which tasks held the page up.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

import { middle, option, print } from "./open.mjs";
import { serve } from "./site.mjs";

const args = process.argv.slice(2);
const detail = args.includes("--detail") && args.splice(args.indexOf("--detail"), 1).length > 0;
const [save, against, site, port, repeats = 1] = ["save", "against", "site", "port", "repeats"].map((name) => option(args, name));
/** One of each kind: the front page, a quiet component, the heaviest one, and a whole application. */
const PAGES = args.length ? args : ["/", "/components/button", "/components/price-chart", "/samples/nocturne"];
const served = await serve(site, port);
const browser = await chromium.launch();
async function load(path) {
  // With nothing kept from the time before.
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const devtools = await context.newCDPSession(page);
  await devtools.send("Network.enable");
  await devtools.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await devtools.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const files = new Map();
  devtools.on("Network.responseReceived", ({ requestId, response }) => files.set(requestId, { url: response.url, bytes: 0 }));
  devtools.on("Network.loadingFinished", ({ requestId, encodedDataLength }) => files.has(requestId) && (files.get(requestId).bytes = encodedDataLength));
  await page.addInitScript(() => {
    const seen = (window.seen = { lcp: 0, shift: 0, tasks: [] });
    new PerformanceObserver((list) => list.getEntries().forEach((each) => (seen.lcp = each.startTime))).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((list) => list.getEntries().forEach((each) => (seen.shift += each.hadRecentInput ? 0 : each.value))).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((list) => list.getEntries().forEach((each) => seen.tasks.push([each.startTime, each.duration]))).observe({ type: "longtask", buffered: true });
  });
  await page.goto(`${served.url}${path}`, { waitUntil: "load" });
  // Answering is when React has taken the page over: its own mark on what it drew.
  const answers = await page.evaluate(() => new Promise((done) => {
    const look = () => (Object.keys(document.getElementById("root").firstElementChild ?? {}).some((key) => key.startsWith("__react")) ? done(performance.now()) : setTimeout(look, 20));
    look();
  }));
  // What an effect starts, or a chart draws, comes after that.
  await page.waitForTimeout(1200);
  const { fcp, lcp, shift, tasks } = await page.evaluate(() => ({ ...window.seen, fcp: performance.getEntriesByName("first-contentful-paint")[0].startTime }));
  await context.close();
  const own = [...files.values()].filter((each) => each.bytes);
  const sum = (test) => own.filter((each) => test.test(each.url)).reduce((all, each) => all + each.bytes / 1000, 0);
  if (detail) {
    console.log(`${path}\n  held up: ${tasks.map(([at, long]) => `${Math.round(long)} at ${Math.round(at)}`).join(", ") || "nothing"}`);
    for (const { url, bytes } of own.toSorted((one, other) => other.bytes - one.bytes).slice(0, 12)) console.log(`  ${(bytes / 1000).toFixed(1).padStart(7)} kB  ${new URL(url).pathname}`);
  }
  return {
    first: fcp,
    largest: lcp,
    answers,
    held: tasks.filter(([at]) => at >= fcp).reduce((all, [, long]) => all + Math.max(0, long - 50), 0),
    shift: shift * 1000,
    script: sum(/\.js$/),
    style: sum(/\.css$/),
    page: sum(/\/$|\/bisel[^.]*$/),
    all: sum(/./),
    files: own.length,
  };
}

const results = {};
for (const path of PAGES) {
  const rounds = [];
  // One at a time: they'd take the processor from each other.
  for (let round = 0; round < Number(repeats); round++) rounds.push(await load(path));
  results[path] = Object.fromEntries(Object.keys(rounds[0]).map((key) => [key, middle(rounds.map((round) => round[key]))]));
}
console.log("Milliseconds on a phone with a slow connection. first: something to see. largest: the largest thing there. answers: it can be used.");
console.log("held: for how long, after the first, a tap would have waited. shift: how much moved by itself, in thousandths. The rest in kB, as downloaded.\n");
print(results, ["first", "largest", "answers", "held", "shift", "script", "style", "page", "all", "files"], against && JSON.parse(readFileSync(against, "utf8")), ["files"]);
if (save) writeFileSync(save, JSON.stringify(results, null, 1));
await browser.close();
await served.close();
