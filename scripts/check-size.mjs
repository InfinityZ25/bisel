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
  "styles.css": 35.5,
  "*": 143,
  Button: 7.6,
  Input: 5.8,
  Table: 14.6,
  Menu: 13.2,
  Dialog: 16.6,
  Combobox: 15.7,
  DateInput: 20.6,
  LineChart: 17.5,
  Board: 23.5,
};

const weigh = (code) => gzipSync(code, { level: 9 }).length / 1000;
/** What's left of Bisel when a page only wants one thing from it. */
async function weightOf(name) {
  if (name.endsWith(".css")) return weigh(readFileSync(`dist/${name}`));
  const page = name === "*" ? 'export * from "bisel";' : `export { ${name} } from "bisel";`;
  const bundle = await rolldown({
    input: "page",
    external: /^react(-dom)?(\/|$)/,
    platform: "browser",
    logLevel: "silent",
    plugins: [{ name: "page", resolveId: (id) => (id === "page" ? id : id === "bisel" ? resolve("dist/index.js") : null), load: (id) => (id === "page" ? page : null) }],
  });
  const { output } = await bundle.generate({ format: "esm", minify: true });
  return weigh(output[0].code);
}

const weights = await Promise.all(Object.entries(LIMITS).map(async ([name, limit]) => ({ name, limit, weight: await weightOf(name) })));
for (const { name, limit, weight } of weights) console.log(`${weight > limit ? "✗" : " "} ${(name === "*" ? "everything" : name).padEnd(12)} ${weight.toFixed(1).padStart(6)} of ${limit} kB`);
if (weights.some(({ limit, weight }) => weight > limit)) process.exit(1);
