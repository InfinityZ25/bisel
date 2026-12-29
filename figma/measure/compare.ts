#!/usr/bin/env node
/*
 * node figma/measure/compare.ts theirs.png ours.png
 *
 * Says how alike two pictures are and where they aren't, and draws it. Two
 * folders are compared picture by picture, by name.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { parseArgs } from "node:util";

import { work } from "./bench/build.ts";
import { compare } from "./lib/compare.ts";
import { decode, encode } from "./lib/png.ts";

const { values: said, positionals } = parseArgs({ allowPositionals: true, options: { out: { type: "string" }, near: { type: "string" }, scale: { type: "string" }, behind: { type: "string" }, trim: { type: "boolean" }, least: { type: "string" }, json: { type: "boolean" } } });
const [one, other] = positionals;
if (!one || !other) {
  console.log("node figma/measure/compare.ts <a.png> <b.png>, or two folders [--trim] [--near 2] [--scale 2] [--behind '#ffffff'] [--least 95] [--out where] [--json]");
  process.exit(1);
}
const both = statSync(one).isDirectory();
const names = both ? (readdirSync(one, { recursive: true }) as string[]).filter((each) => each.endsWith(".png") && existsSync(join(other, each))).sort() : [""];
if (!names.length) throw new Error("No picture has the same name in both.");
const behind = said.behind?.match(/[\da-f]{2}/gi)?.slice(0, 3).map((each) => parseInt(each, 16)) as [number, number, number] | undefined;

const found = names.map((name) => {
  const [first, second] = both ? [join(one, name), join(other, name)] : [one, other];
  const { picture, ...rest } = compare(decode(readFileSync(first)), decode(readFileSync(second)), { near: said.near ? Number(said.near) : undefined, scale: said.scale ? Number(said.scale) : undefined, behind, trim: said.trim });
  const to = said.out && !both ? said.out : join(said.out ?? join(work, "compared"), both ? name : `${basename(one, ".png")}-and-${basename(other, ".png")}.png`);
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, encode(picture));
  return { name: name || basename(one), ...rest, picture: to };
}).sort((first, second) => first.score - second.score);

if (said.json) console.log(JSON.stringify(found, null, 1));
else for (const { name, score, different, sizes, moved, places, picture } of found) {
  console.log(`${String(score).padStart(5)} of 100  ${name}  ${different}% of its pixels look different${sizes[0] === sizes[1] ? "" : `, ${sizes[0]} against ${sizes[1]}`}${moved ? `, moved ${moved.join(", ")}` : ""}\n       ${picture}`);
  if (!both || found.length < 4) for (const { box, by } of places) console.log(`       at ${box.slice(0, 2).join(", ")}, ${box[2]}×${box[3]}: ${by} apart`);
}
if (said.least && found[0].score < Number(said.least)) process.exit(1);
