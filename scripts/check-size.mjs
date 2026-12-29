/*
 * What a page downloads for each of these, in kilobytes, minified and gzipped:
 * npm run check:size, after a build. React isn't counted. The limits are a
 * little above what they weigh now. When something is worth more, raise its own.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { rolldown } from "rolldown";

const LIMITS = {
  "styles.css": 37,
  // Only for a page that uses something from them.
  "loud.css": 36,
  "charts.css": 7,
  "*": 414,
  Button: 2.8,
  Input: 0.8,
  Table: 7.9,
  Menu: 6.9,
  Dialog: 7.6,
  Combobox: 6.6,
  CommandPalette: 9.9,
  DateInput: 12.9,
  LineChart: 9.5,
  Board: 14.8,
  Dock: 9.6,
  NavBar: 14.5,
  Island: 10.9,
  Backdrop: 6.9,
  Gauge: 5.7,
  Deck: 7.9,
  // Drawn on a canvas, with their own way through a lot of data.
  TimeChart: 33.5,
  PriceChart: 41,
  Sankey: 42,
  Treemap: 23.5,
  Atlas: 29.5,
  Web: 25,
  Overlaps: 22,
  Spans: 31,
  Flame: 37,
  Heatmap: 40.5,
  Scatter: 42.5,
  Horizon: 41.5,
  Distribution: 31.5,
};

const weigh = (code) => gzipSync(code, { level: 9 }).length / 1000;
/** What's left of Bisel when a page only wants one thing from it. */
async function weightOf(name) {
  if (name.endsWith(".css")) return weigh(readFileSync(`dist/${name}`));
  const page = name === "*" ? 'export * from "@bisel/react";' : `export { ${name} } from "@bisel/react";`;
  const bundle = await rolldown({
    input: "page",
    external: /^react(-dom)?(\/|$)/,
    platform: "browser",
    logLevel: "silent",
    plugins: [{ name: "page", resolveId: (id) => (id === "page" ? id : id === "@bisel/react" ? resolve("dist/index.js") : null), load: (id) => (id === "page" ? page : null) }],
  });
  const { output } = await bundle.generate({ format: "esm", minify: true });
  return weigh(output[0].code);
}

const weights = await Promise.all(Object.entries(LIMITS).map(async ([name, limit]) => ({ name, limit, weight: await weightOf(name) })));
for (const { name, limit, weight } of weights) console.log(`${weight > limit ? "✗" : " "} ${(name === "*" ? "everything" : name).padEnd(14)} ${weight.toFixed(1).padStart(6)} of ${limit} kB`);
if (weights.some(({ limit, weight }) => weight > limit)) process.exit(1);
