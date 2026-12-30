/*
 * Photographs demos of the gallery, in light and dark, on a phone and on a
 * tablet. What it photographs is the web build: near to a device, but not one.
 *
 *   npm run shoot                              every demo there is
 *   npm run shoot -- button switch --out /tmp/x
 *   npm run shoot -- button --scheme dark --width 390 --after 90
 *   npm run shoot -- sheet --tap open-seat     presses that first
 *   npm run shoot -- field --locale es --text 2 --dir rtl --still
 *   npm run shoot -- button --detail few       with the edges a phone draws
 *   npm run shoot -- button --twin             beside the web's own, and what differs
 *
 * --after is how many milliseconds to wait once it's there, or once it has been
 * pressed, to catch something on its way. --tap takes a testID, or several with
 * commas between them. --width goes down to 320. The gallery is exported once for each state of the source, so a
 * second run starts at once, and two people shooting at a time don't get in each
 * other's way.
 *
 * --twin draws the same demo a second time with the web's components in the place
 * of these (example/twin.js), and lays the two side by side with a third picture
 * of what differs. The root has to be built. Letters always differ a little in
 * their smoothing. Whatever has moved, or has another edge, is seen at once.
 */
import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve } from "node:path";
import { parseArgs } from "node:util";

import { example, exportGallery, fromRoot, library } from "./expo.mjs";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: "string", default: resolve(library, ".shots") },
    scheme: { type: "string", default: "light,dark" },
    width: { type: "string", default: "390,820" },
    after: { type: "string", default: "700" },
    tap: { type: "string", default: "" },
    locale: { type: "string" },
    dir: { type: "string" },
    text: { type: "string" },
    still: { type: "boolean", default: false },
    detail: { type: "string" },
    twin: { type: "boolean", default: false },
  },
});
const out = resolve(process.env.INIT_CWD ?? ".", values.out);
const schemes = values.scheme.split(",");
const widths = values.width.split(",").map(Number);
const taps = values.tap.split(",").filter(Boolean);
/** How someone has their phone, for the address, and to tell one picture from another. */
const wants = Object.entries({ locale: values.locale, dir: values.dir, text: values.text, detail: values.detail, still: values.still ? "" : undefined }).filter(([, value]) => value !== undefined);
const asked = wants.map(([name, value]) => `&${name}=${value}`).join("");
const kind = [...wants.map(([name, value]) => (name === "text" ? `text${value}` : value || name)), ...taps].map((each) => `-${each}`).join("");
/** How tall the screen is that a width belongs to. */
const heightOf = (width) => (width < 600 ? 844 : 1180);

/** All that the picture depends on, as a few letters. */
function stateOfSource(twin) {
  const hash = createHash("sha1");
  const read = (folder) => {
    for (const entry of readdirSync(folder, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (["dist", "ios", "android", "node_modules"].includes(entry.name) || entry.name.startsWith(".")) continue;
      const path = join(folder, entry.name);
      if (entry.isDirectory()) read(path);
      else hash.update(path).update(readFileSync(path));
    }
  };
  read(resolve(library, "src"));
  read(example);
  if (twin) read(resolve(library, "../../dist"));
  return `${hash.update(readFileSync(resolve(library, "package-lock.json"))).digest("hex").slice(0, 10)}${twin ? "-web" : ""}`;
}

function exported(twin) {
  const shelf = resolve(example, "dist/web");
  const site = join(shelf, stateOfSource(twin));
  mkdirSync(shelf, { recursive: true });
  // Those of an hour ago are nobody's any more.
  for (const old of readdirSync(shelf)) if (join(shelf, old) !== site && Date.now() - statSync(join(shelf, old)).mtimeMs > 3_600_000) rmSync(join(shelf, old), { recursive: true, force: true });
  if (existsSync(site)) return site;
  // Made to one side and moved in whole, so nobody ever sees half of one.
  const making = join(shelf, `making-${randomUUID().slice(0, 8)}`);
  exportGallery(["web"], making, { twin });
  try {
    renameSync(making, site);
  } catch (error) {
    if (!existsSync(site)) throw error;
    rmSync(making, { recursive: true, force: true });
  }
  return site;
}

const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".ttf": "font/ttf", ".png": "image/png", ".ico": "image/x-icon", ".svg": "image/svg+xml" };

/** `head` goes into the page itself: what's measured as it's first drawn needs its styles by then. */
function serve(site, head = "") {
  const server = createServer((request, response) => {
    const path = join(site, decodeURIComponent(new URL(request.url, "http://localhost").pathname));
    const file = path.startsWith(site) && existsSync(path) && statSync(path).isFile() ? path : join(site, "index.html");
    response.setHeader("content-type", types[extname(file)] ?? "application/octet-stream");
    response.end(head && file.endsWith(".html") ? readFileSync(file, "utf8").replace("</head>", () => `${head}</head>`) : readFileSync(file));
  });
  return new Promise((done) => server.listen(0, "127.0.0.1", () => done({ url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() })));
}

const site = exported(false);
const twinSite = values.twin && exported(true);
const { chromium } = fromRoot("@playwright/test");
const server = await serve(site);
/* The web's styles, and its letters: a stylesheet can't know where an app has them. */
const font = twinSite && readFileSync(fromRoot.resolve("@fontsource-variable/geist/files/geist-latin-wght-normal.woff2")).toString("base64");
const styles = twinSite && `@font-face{font-family:"Geist Variable";font-weight:100 900;src:url(data:font/woff2;base64,${font})} ${["styles.css", "loud.css", "charts.css"].map((file) => readFileSync(resolve(library, "../../dist", file), "utf8")).join("\n")} body{font:400 14px/22px "Geist Variable";color:var(--bisel-ink)}`;
const twin = twinSite && (await serve(twinSite, `<style>${styles}</style>`));
const browser = await chromium.launch();
const wrong = [];

/** One demo as someone has their phone, from either of the two. */
async function photograph({ url }, { slug, width, scheme }, shot, web) {
  const context = await browser.newContext({ viewport: { width, height: heightOf(width) }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme });
  const page = await context.newPage();
  // What the web says of itself is for the web to mend.
  if (!web) {
    page.on("pageerror", (error) => wrong.push(`${shot}: ${error.message}`));
    page.on("console", (message) => message.type() === "error" && wrong.push(`${shot}: ${message.text()}`));
  }
  if (web) await page.addInitScript((appearance) => document.addEventListener("readystatechange", () => (document.documentElement.dataset.appearance = appearance)), scheme);
  await page.goto(`${url}?demo=${slug}&scheme=${scheme}${asked}`);
  const scroller = page.getByTestId("page");
  await scroller.waitFor();
  await page.evaluate(() => document.fonts.ready);
  // The page scrolls inside of itself, so the screen is made as tall as what's on it.
  const hidden = await scroller.evaluate((element) => element.scrollHeight - element.clientHeight);
  // Something that covers it is as tall as a phone, and has to be seen so.
  if (hidden > 0 && !taps.length) await page.setViewportSize({ width, height: Math.min(6000, heightOf(width) + hidden) });
  for (const [index, id] of taps.entries()) {
    if (index) await page.waitForTimeout(700);
    await page.getByTestId(id).tap();
  }
  await page.waitForTimeout(Number(values.after));
  const beyond = await scroller.evaluate((element) => {
    // What's in a row that scrolls, or behind a clip, isn't lost.
    const kept = ({ parentElement: around }) => around !== element && (getComputedStyle(around).overflowX !== "visible" || kept(around));
    return [...element.querySelectorAll("*")].filter((each) => each.getBoundingClientRect().right > innerWidth + 1 && each !== element && !kept(each)).length;
  });
  if (beyond && !web) console.warn(`${shot}: ${beyond} things reach past the side of the screen`);
  const path = join(out, `${shot}.png`);
  await page.screenshot({ path });
  await context.close();
  return path;
}

/** The two, and between them what isn't the same, made stronger so that it can be seen. */
async function beside(paths, to) {
  const page = await browser.newPage();
  const [one, other] = paths.map((path) => `data:image/png;base64,${readFileSync(path).toString("base64")}`);
  await page.setContent(`<!doctype html><style>body{margin:0;background:#808080;display:flex;gap:16px;align-items:flex-start;width:max-content}div{position:relative;isolation:isolate;display:flex;filter:brightness(4)}div img+img{position:absolute;left:0;top:0;mix-blend-mode:difference}</style><img src="${one}"><div><img src="${one}"><img src="${other}"></div><img src="${other}">`);
  await page.waitForFunction(() => [...document.images].every((image) => image.complete));
  await page.setViewportSize(await page.evaluate(() => ({ width: document.body.offsetWidth, height: document.body.offsetHeight })));
  await page.screenshot({ path: to });
  await page.close();
}

try {
  const list = await browser.newPage();
  await list.goto(server.url);
  await list.getByTestId("gallery").waitFor();
  const known = await list.locator('[data-testid^="demo-"]').evaluateAll((rows) => rows.map((row) => row.dataset.testid.slice("demo-".length)));
  await list.close();

  const unknown = positionals.filter((slug) => !known.includes(slug));
  if (unknown.length) throw new Error(`No demo called ${unknown.join(", ")}. There's ${known.join(", ")}.`);

  mkdirSync(out, { recursive: true });
  for (const slug of positionals.length ? positionals : known)
    for (const width of widths)
      for (const scheme of schemes) {
        const shot = `${slug}-${scheme}-${width}${kind}`;
        const own = await photograph(server, { slug, width, scheme }, shot);
        console.log(own);
        if (!twin) continue;
        const theirs = await photograph(twin, { slug, width, scheme }, `${shot}-web`, true);
        await beside([own, theirs], join(out, `${shot}-beside.png`));
        console.log(join(out, `${shot}-beside.png`));
      }
} catch (error) {
  wrong.push(error.message);
} finally {
  await browser.close();
  server.close();
  if (twin) twin.close();
}
for (const each of new Set(wrong)) console.error(each);
process.exit(wrong.length ? 1 : 0);
