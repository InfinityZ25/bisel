/*
 * Bisel's own browser tests, from ../../e2e, on its component pages made of
 * elements. Some of them can't pass on these pages even with React, which
 * aren't the site's, so each is run on both, and what counts is what passes
 * with React and not with elements.
 *
 *     npm run e2e                  # all of them: a quarter of an hour
 *     npm run e2e -- menu dock     # those files
 *
 * What's known not to pass is in parity/known.json, and why. The rest fails this.
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, resolve } from "node:path";

import { root } from "./build.mjs";
import { build, results } from "./parity/build.mjs";

const repository = resolve(root, "../..");
const asked = process.argv.slice(2).filter((each) => !each.startsWith("--"));
/** The tests that only open pages of components. */
const files = readdirSync(`${repository}/e2e`).filter((file) => file.endsWith(".spec.ts") && (asked.length ? asked.includes(file.slice(0, -8)) : !/^(?:sample-|pages|agents|front|site-menu|themes|comparison|trials)/.test(file) && readFileSync(`${repository}/e2e/${file}`, "utf8").includes("/components/")));

const types = { ".js": "text/javascript", ".css": "text/css" };
const pageOf = (kind) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, viewport-fit=cover"><title>Bisel</title><link rel="stylesheet" href="/${kind}.css"><script type="module" src="/${kind}.js"></script></head><body class="bg-canvas"><div id="app"></div></body></html>`;
/** The pages, where those tests look for them. */
const site = (kind) => new Promise((done) => {
  const server = createServer((asked, answer) => {
    const path = new URL(asked.url, "http://localhost").pathname;
    const file = `${results}${path}`;
    const body = path.startsWith("/bisel/components/") ? pageOf(kind) : types[extname(path)] && existsSync(file) ? readFileSync(file) : null;
    answer.writeHead(body === null ? 404 : 200, { "content-type": types[extname(path)] ?? "text/html" });
    answer.end(body ?? "");
  });
  server.listen(0, "127.0.0.1", () => done(server));
});

async function run(kind) {
  const server = await site(kind);
  const out = `${results}/e2e-${kind}.json`;
  const config = `${results}/e2e-${kind}.config.mjs`;
  writeFileSync(config, `export default ${JSON.stringify({
    testDir: `${repository}/e2e`, outputDir: `${results}/e2e-${kind}`, fullyParallel: true, workers: Number(process.env.WORKERS ?? 4), timeout: 20_000, expect: { timeout: 5_000 },
    reporter: [["json", { outputFile: out }]], use: { baseURL: `http://127.0.0.1:${server.address().port}`, viewport: { width: 1280, height: 720 } },
    projects: [{ name: "chromium", use: { browserName: "chromium" } }],
  }, null, 1)};\n`);
  await new Promise((done) => spawn(`${repository}/node_modules/.bin/playwright`, ["test", "-c", config, ...files], { cwd: repository, stdio: ["ignore", "ignore", "inherit"] }).on("exit", done));
  server.close();
  return read(out);
}
/** Each test by its name: whether it passed, was left out, and what it said. */
function read(file) {
  const found = new Map();
  const walk = (suite, of) => {
    for (const each of suite.specs ?? []) {
      const [test] = each.tests;
      const said = (test.results.at(-1)?.error?.message ?? "").replace(/\u001b\[\d+m/g, "").split("\n").slice(0, 7).join(" | ");
      found.set(`${of} › ${each.title}`, { ok: each.ok && test.status !== "skipped", said: said.slice(0, 420) });
    }
    for (const each of suite.suites ?? []) walk(each, of);
  };
  for (const suite of JSON.parse(readFileSync(file, "utf8")).suites) walk(suite, suite.file);
  return found;
}

if (!process.argv.includes("--built")) await build();
const [react, elements] = [await run("react"), await run("elements")];
const known = JSON.parse(readFileSync(`${root}/scripts/parity/known.json`, "utf8"));
const good = [...react].filter(([, { ok }]) => ok).map(([name]) => name);
const broken = good.filter((name) => !elements.get(name)?.ok);
console.log(`${react.size} tests: ${good.length} pass with React on these pages, and ${good.length - broken.length} of those with elements.`);
for (const name of broken) console.log(`\n${known[name] ? "known" : "✗"}  ${name}\n   ${known[name] ?? elements.get(name)?.said}`);
const mended = Object.keys(known).filter((name) => good.includes(name) && !broken.includes(name));
if (mended.length) console.log(`\nThese pass now, so take them out of known.json:\n   ${mended.join("\n   ")}`);
if (broken.some((name) => !known[name])) process.exit(1);
