#!/usr/bin/env node
/*
 * node figma/measure/redraw.ts figma/reference/button
 *
 * Draws measures again from their JSON alone, and compares each with its
 * picture. What scores high has everything in it; what doesn't says where it
 * falls short.
 */
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { chromium } from "@playwright/test";

import { work } from "./bench/build.ts";
import { compare } from "./lib/compare.ts";
import { decode, encode } from "./lib/png.ts";
import { lost, redraw } from "./lib/redraw.ts";
import type { Measured } from "./lib/types.ts";

const { values: said, positionals } = parseArgs({ allowPositionals: true, options: { out: { type: "string" } } });
if (!positionals.length) {
  console.log("node figma/measure/redraw.ts <what measure wrote.json, or a folder of them>…");
  process.exit(1);
}
const files = positionals.flatMap((each) => (statSync(each).isDirectory() ? (readdirSync(each, { recursive: true }) as string[]).filter((name) => name.endsWith(".json")).map((name) => join(each, name)) : [each])).filter((each) => readFileSync(each, "utf8").includes('\n"tree": ')).sort();
const out = said.out ?? join(work, "redrawn");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--font-render-hinting=none", "--disable-lcd-text", "--force-color-profile=srgb"] });
const found: { file: string; score: number; places: unknown[] }[] = [];
for (const file of files) {
  const measured = JSON.parse(readFileSync(file, "utf8")) as Measured;
  const { picture, score, places } = compare(decode(readFileSync(join(dirname(file), measured.picture.file))), decode(await redraw(browser, measured)), { scale: measured.picture.scale, skip: lost([...measured.tree, ...(measured.above ?? [])]) });
  writeFileSync(join(out, `${basename(dirname(file))}-${basename(file, ".json")}.png`), encode(picture));
  found.push({ file, score, places });
}
await browser.close();
for (const { file, score, places } of found.sort((one, other) => other.score - one.score)) console.log(`${String(score).padStart(5)}  ${file}${score < 97 ? `  ${JSON.stringify(places.slice(0, 3))}` : ""}`);
console.log(`\nWhat each looks like is in ${out}`);
