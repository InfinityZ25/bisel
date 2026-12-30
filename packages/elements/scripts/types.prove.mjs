/*
 * Holds the types up to each framework's own checker: in src/types/proofs is a
 * right use of the elements, in which it may find nothing, and a wrong one, in
 * which it has to find every line that says `wrong:` and no other.
 *
 *     node scripts/types.prove.mjs             # all of it, but for the oldest
 *     node scripts/types.prove.mjs vue svelte
 *     node scripts/types.prove.mjs truth       # that all the types promise is there, in a browser
 *     node scripts/types.prove.mjs works       # that what we give Vue and Angular does what it says, after those two
 *     node scripts/types.prove.mjs lists       # that editors can read what's for them
 *     node scripts/types.prove.mjs oldest      # the oldest of each framework that package.json says will do
 *
 * The checkers are installed once, each in a folder of its own outside the
 * repository: PROOFS says where. SAY=1 shows what each mistake was called, and
 * DIST is another dist/ to hold up than the one that's there.
 */
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { stripVTControlCharacters } from "node:util";

import { exports as asked, fields, makes, peers } from "./types/exports.mjs";
import { install } from "./types/install.mjs";

const here = resolve(import.meta.dirname, "..");
const work = resolve(process.env.PROOFS ?? `${tmpdir()}/bisel-proofs`);
const TS = "typescript@~6.0";
const strict = { target: "ES2023", module: "ESNext", moduleResolution: "bundler", lib: ["ES2023", "DOM", "DOM.Iterable"], strict: true, exactOptionalPropertyTypes: true, noEmit: true, skipLibCheck: false, types: [] };
const tsc = ["tsc", "-p", ".", "--pretty", "false"];
const ng = (version) => ["core", "common", "compiler", "compiler-cli", "forms", "platform-browser", "platform-server"].map((each) => `@angular/${each}@${version}`);

const PROOFS = {
  plain: { needs: [TS], run: tsc, options: { module: "NodeNext", moduleResolution: "NodeNext" } },
  react: { needs: [TS, "react@19", "@types/react@19"], run: tsc, options: { jsx: "react-jsx" } },
  preact: { needs: [TS, "preact@11"], run: tsc, options: { jsx: "react-jsx", jsxImportSource: "preact" } },
  solid: { needs: [TS, "solid-js@2", "@solidjs/web@2"], run: tsc, options: { jsx: "preserve", jsxImportSource: "@solidjs/web" } },
  "solid-1": { needs: [TS, "solid-js@1"], run: tsc, options: { jsx: "preserve", jsxImportSource: "solid-js" } },
  vue: { needs: [TS, "vue@3", "vue-tsc@3"], run: ["vue-tsc", "-p", ".", "--pretty", "false"], options: {}, more: { vueCompilerOptions: { strictTemplates: true } } },
  angular: { needs: [TS, ...ng("22"), "rxjs@7"], run: ["ngc", "-p", "tsconfig.json"], options: { experimentalDecorators: true, exactOptionalPropertyTypes: false }, more: { angularCompilerOptions: { strictTemplates: true } } },
  astro: { needs: [TS, "astro@7", "@astrojs/check@0"], run: ["astro-check", "--root", ".", "--minimumFailingSeverity", "error"], options: { jsx: "preserve", skipLibCheck: true }, more: { extends: "astro/tsconfigs/strict" } },
  svelte: { needs: [TS, "svelte@5", "svelte-check@4"], run: ["svelte-check", "--tsconfig", "./tsconfig.json", "--output", "machine-verbose"], options: {} },
};

/** The oldest of each that package.json says will do, and what that one goes with. */
const OLDEST = {
  react: [TS, "react@19.0.0", "@types/react@19.0.0"],
  preact: [TS, "preact@10.29.0"],
  "solid-1": [TS, "solid-js@1.8.0"],
  vue: [TS, "vue@3.5.0", "vue-tsc@3"],
  angular: ["typescript@~5.8", ...ng("20.0.0"), "rxjs@7"],
  astro: ["typescript@~5.9", "astro@5.0.0", "@astrojs/check@0"],
  svelte: [TS, "svelte@5.0.0", "svelte-check@4"],
};
/** What only a newer one than that can read. */
const NEWER = { angular: ["page.ts", "server.ts"] };

/** The package as it'll be, or what's to be asked of it. */
function lay() {
  const at = `${work}/bisel-elements`;
  rmSync(at, { recursive: true, force: true });
  mkdirSync(at, { recursive: true });
  const itself = existsSync(`${here}/package.json`) ? JSON.parse(readFileSync(`${here}/package.json`, "utf8")) : { name: "@bisel/elements", type: "module" };
  const missing = Object.keys(asked).filter((name) => JSON.stringify(itself.exports?.[name]) !== JSON.stringify(asked[name]));
  for (const [name, value] of Object.entries(fields)) if (itself[name] !== value) missing.push(name);
  for (const name in peers) if (!itself.peerDependencies?.[name] || !itself.peerDependenciesMeta?.[name]?.optional) missing.push(`${name}, as a peer that may be missing`);
  for (const name in makes) if (!itself.devDependencies?.[name]) missing.push(`${name}, to build with`);
  if (missing.length) console.log(`package.json doesn't have yet what's in scripts/types/exports.mjs: ${missing.join("; ")}`);
  writeFileSync(`${at}/package.json`, JSON.stringify({ name: "@bisel/elements", version: itself.version ?? "0.0.0", type: "module", exports: { ...itself.exports, ...asked } }, null, 2));
  symlinkSync(process.env.DIST ? resolve(process.env.DIST) : `${here}/dist`, `${at}/dist`);
  return at;
}

function prove(framework, itself, old = false) {
  const { needs, run, options, more } = PROOFS[framework];
  const name = old ? `${framework}, the oldest` : framework;
  const at = `${work}/${old ? `${framework}-oldest` : framework}`;
  const from = `${here}/src/types/proofs/${framework}`;
  install(at, old ? OLDEST[framework] : needs);
  rmSync(`${at}/node_modules/@bisel/elements`, { recursive: true, force: true });
  mkdirSync(`${at}/node_modules/@bisel`, { recursive: true });
  symlinkSync(itself, `${at}/node_modules/@bisel/elements`);
  rmSync(`${at}/src`, { recursive: true, force: true });
  cpSync(from, `${at}/src`, { recursive: true });
  if (old) for (const file of NEWER[framework] ?? []) rmSync(`${at}/src/${file}`);
  for (const config of ["svelte.config.js"]) if (existsSync(`${at}/src/${config}`)) renameSync(`${at}/src/${config}`, `${at}/${config}`);
  // Found where it's linked and not where it is, or it would look for the framework beside itself.
  writeFileSync(`${at}/tsconfig.json`, JSON.stringify({ compilerOptions: { ...strict, preserveSymlinks: true, ...options }, include: ["src"], ...more }, null, 2));

  const began = performance.now();
  const { stdout, stderr } = spawnSync(`${at}/node_modules/.bin/${run[0]}`, run.slice(1), { cwd: at, encoding: "utf8", maxBuffer: 1 << 26 });
  const said = stripVTControlCharacters(`${stdout}\n${stderr}`);
  const found = new Map();
  for (const line of said.split("\n")) {
    const match = /"type":"ERROR","filename":"([^"]+)","start":\{"line":(\d+)/.exec(line) ?? (/\berror\b/i.test(line) && /([\w./-]+\.(?:d\.ts|tsx?|vue|astro|html|svelte))[(:](\d+)[,:]\d+/.exec(line));
    if (match) found.set(`${match[1].replace(/^.*?src\//, "")}:${Number(match[2]) + (line.includes('"type":"ERROR"') ? 1 : 0)}`, line);
  }
  const marked = new Set();
  for (const file of readdirSync(from)) readFileSync(`${from}/${file}`, "utf8").split("\n").forEach((line, index) => /\bwrong: /.test(line) && marked.add(`${file}:${index + 1}`));
  const missed = [...marked].filter((each) => !found.has(each));
  // A warning about a right use is as much a nuisance as a mistake found in it.
  const extra = [...[...found].filter(([each]) => !marked.has(each)), ...said.split("\n").filter((line) => /"type":"WARNING".*Right/.test(line)).map((line) => ["", line])];
  if (!marked.size) throw new Error(`Nothing wrong in ${name} to find`);
  if (!found.size && /error/i.test(said)) console.log(said.slice(0, 4000));
  for (const each of missed) console.log(`  ${name}: ${each} is wrong, and nothing said so`);
  for (const [, line] of extra) console.log(`  ${name}: ${line.slice(0, 700)}`);
  if (process.env.SAY) for (const each of marked) console.log(`  ${found.get(each)?.slice(0, 300)}`);
  console.log(`${missed.length || extra.length ? "no " : "yes"} ${name}: ${marked.size - missed.length} of ${marked.size} mistakes found, ${extra.length} found where there's none (${((performance.now() - began) / 1000).toFixed(1)} s)`);
  return !missed.length && !extra.length;
}

const itself = lay();
/** All of these but the types themselves are brought in when they're asked for: they need a browser, or the net. */
const OTHERS = {
  truth: async () => (await import("./types/page.mjs")).truth(),
  works: async () => (await import("./types/page.mjs")).works(work),
  lists: async () => (await import("./types/lists.mjs")).lists(work),
  oldest: () => Object.keys(OLDEST).map((name) => prove(name, itself, true)).every(Boolean),
};
let fine = true;
for (const name of process.argv.length > 2 ? process.argv.slice(2) : ["truth", ...Object.keys(PROOFS), "works", "lists"]) fine = (OTHERS[name] ? await OTHERS[name]() : prove(name, itself)) && fine;
process.exitCode = fine ? 0 : 1;
