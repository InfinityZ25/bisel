/*
 * What a page downloads for each of these, in kilobytes, minified and gzipped:
 * npm run check:size, after a build. An element by itself brings the host and
 * its Preact, about half of what Button weighs here, and the next one doesn't
 * again. The limits are a little above what they weigh now. When something is
 * worth more, raise its own, and say in the commit what for.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { rolldown } from "rolldown";

const root = resolve(import.meta.dirname, "..");
const LIMITS = {
  "styles.css": 40,
  // Only for a page that uses something from them.
  "loud.css": 37,
  "charts.css": 7.5,
  // One file, for a script tag.
  "bisel-elements.js": 510,
  // What the page imports, by the names it has in the package.
  button: 18,
  "button input field switch": 22.5,
  dialog: 23.5,
  menu: 22.5,
  table: 24,
  "date-input": 28.5,
  "line-chart": 25,
  dock: 25.5,
  // Functions, by themselves. No element comes along.
  "{ shake }": 1.8,
  "{ sound }": 4.2,
  // It draws at once, and that's Preact's to do: an element on the page has it already.
  "{ setAppearance }": 10.5,
  "{ toast }": 11.5,
};

const weigh = (code) => gzipSync(code, { level: 9 }).length / 1000;
export async function bundle(page) {
  const made = await rolldown({
    input: "page",
    platform: "browser",
    logLevel: "silent",
    // By its own name, so that what package.json says of it counts: its exports, and which files do something when they're imported.
    plugins: [{ name: "page", resolveId: (id) => (id === "page" ? `${root}/page.js` : null), load: (id) => (id === `${root}/page.js` ? { code: page, moduleSideEffects: true } : null) }],
  });
  const { output } = await made.generate({ format: "esm", minify: true });
  return output[0].code;
}
async function weightOf(name) {
  if (/\.(?:css|js)$/.test(name)) return weigh(readFileSync(`${root}/dist/${name}`));
  if (name.startsWith("{")) return weigh(await bundle(`export ${name} from "@bisel/elements/functions.js";`));
  return weigh(await bundle(name.split(" ").map((each) => `import "@bisel/elements/${each}.js";`).join("\n")));
}

if (process.argv[1] === import.meta.filename) {
  const weights = await Promise.all(Object.entries(LIMITS).map(async ([name, limit]) => ({ name, limit, weight: await weightOf(name) })));
  for (const { name, limit, weight } of weights) console.log(`${weight > limit ? "✗" : " "} ${name.padEnd(26)} ${weight.toFixed(1).padStart(6)} of ${limit} kB`);
  if (weights.some(({ limit, weight }) => weight > limit)) process.exit(1);
}
