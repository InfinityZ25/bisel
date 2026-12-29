/*
 * Holds every example of Bisel up against itself: drawn by React, and with
 * custom elements in place of its components. Compares the pictures, what a
 * screen reader is told, and what each complained about.
 *
 *     npm run parity                    # all of them: some minutes
 *     npm run parity -- menu dock/Bar   # those whose names begin so
 *     npm run parity -- --self aura     # React's against React's: what differs then is only noise
 *
 * What differs is in results/parity/shots, twice, and in results/parity/parity.json.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

import { build, results } from "./parity/build.mjs";
import { serve } from "./serve.mjs";

/** More than this share of the pixels, in percent, and it's another picture. Two of React's differ by less. */
const NOISE = 0.05;
/** Red, green and blue together: less than this can't be seen. */
const HAIR = 24;
const WIDE = 1000;
const TALL = 900;
/** What takes longer has gone round in circles. */
const STUCK_MS = 20_000;

const only = process.argv.slice(2).filter((each) => !each.startsWith("--"));
if (!process.argv.includes("--built")) await build();
const shots = `${results}/shots`;
rmSync(shots, { recursive: true, force: true });
mkdirSync(shots, { recursive: true });
const server = await serve();
const browser = await chromium.launch();

/** Its clock and its dice are the same for both. */
async function open(kind) {
  const context = await browser.newContext({ viewport: { width: WIDE, height: TALL }, reducedMotion: "reduce" });
  await context.addInitScript(() => {
    let seed = 7;
    Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    window.reseed = () => { seed = 7; };
  });
  const page = await context.newPage();
  await page.clock.install({ time: new Date("2026-03-04T10:00:00Z") });
  const said = [];
  page.on("pageerror", (error) => said.push(`page: ${error.message}\n${(error.stack ?? "").split("\n").slice(1, 5).join("\n")}`));
  // Not what the graphics card thinks of it.
  page.on("console", (message) => ["error", "warning"].includes(message.type()) && !message.text().includes("GL Driver Message") && said.push(`console: ${message.text().slice(0, 500)}`));
  await page.goto(`${server.url}/results/parity/${kind}.html`);
  await page.waitForFunction(() => window.ready);
  return { page, said, kind };
}
const within = (promise, what) => Promise.race([promise, new Promise((_, no) => setTimeout(() => no(new Error(`${what} took too long`)), STUCK_MS))]);

async function draw({ page, said }, name) {
  said.length = 0;
  await page.evaluate((which) => { window.reseed(); window.scrollTo(0, 0); window.show(which); }, name);
  await page.clock.runFor(1500);
  await page.waitForTimeout(60);
  const box = await page.locator("#app").boundingBox();
  const shot = await page.screenshot({ clip: { x: 0, y: 0, width: WIDE, height: Math.min(TALL, Math.ceil(box.height)) } });
  const aria = await page.locator("#app").ariaSnapshot({ timeout: 4000 }).catch(String);
  return { shot, aria, said: [...said] };
}

const table = await browser.newPage();
/** The share of the pixels that differ. When they aren't even as tall, by how much, below zero. */
const differ = (one, other) => table.evaluate(async ([a, b, hair]) => {
  const read = async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const context = new OffscreenCanvas(image.width, image.height).getContext("2d");
    context.drawImage(image, 0, 0);
    return context.getImageData(0, 0, image.width, image.height);
  };
  const [x, y] = [await read(a), await read(b)];
  if (x.height !== y.height) return -Math.abs(x.height - y.height);
  let off = 0;
  for (let at = 0; at < x.data.length; at += 4) if (Math.abs(x.data[at] - y.data[at]) + Math.abs(x.data[at + 1] - y.data[at + 1]) + Math.abs(x.data[at + 2] - y.data[at + 2]) > hair) off += 1;
  return (off / (x.data.length / 4)) * 100;
}, [one.toString("base64"), other.toString("base64"), HAIR]);

const pages = [await open("react"), await open(process.argv.includes("--self") ? "react" : "elements")];
const names = (await pages[0].page.evaluate(() => window.demos)).filter((name) => !only.length || only.some((each) => name.startsWith(each)));
const found = [];
for (const name of names) {
  try {
    const react = await within(draw(pages[0], name), "React");
    const elements = await within(draw(pages[1], name), "elements");
    const off = await differ(react.shot, elements.shot);
    const aria = react.aria === elements.aria;
    const said = elements.said.filter((each) => !react.said.includes(each));
    const looks = Math.abs(off) < NOISE;
    found.push({ name, off, looks, aria, said, same: looks && aria && !said.length });
    if (found.at(-1).same) continue;
    const file = `${shots}/${name.replace("/", "-")}`;
    writeFileSync(`${file}-react.png`, react.shot);
    writeFileSync(`${file}-elements.png`, elements.shot);
    if (!aria) writeFileSync(`${file}.txt`, `${react.aria}\n=========\n${elements.aria}`);
    console.log(`${name}  ${off < 0 ? `${-off} pixels taller or shorter` : `${off.toFixed(2)}%`}${aria ? "" : "  aria"}${said.length ? `  ${said[0].slice(0, 260)}` : ""}`);
  } catch (error) {
    found.push({ name, off: 100, looks: false, aria: false, said: [String(error)], same: false });
    console.log(`${name}  ${String(error).slice(0, 200)}`);
    // A page that's stuck is no use to the next.
    for (const at of [0, 1]) {
      await Promise.race([pages[at].page.context().close(), new Promise((done) => setTimeout(done, 3000))]);
      pages[at] = await open(pages[at].kind);
    }
  }
}
const count = (what) => found.filter(what).length;
console.log(`\n${found.length} examples: ${count((each) => each.same)} the same in every way, ${count((each) => each.looks)} to look at, ${count((each) => each.aria)} to a screen reader, ${count((each) => each.said.length)} complained`);
writeFileSync(`${results}/parity.json`, JSON.stringify(found, null, 1));
await browser.close();
server.close();
