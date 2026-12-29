#!/usr/bin/env node
/*
 * node figma/measure/reference.ts            everything there is on the site
 * node figma/measure/reference.ts button     one of them again
 * node figma/measure/reference.ts --part 1/3 a third of it, to run beside the others
 * node figma/measure/reference.ts --index    the index and the sheet, from what's there
 *
 * Measures every component's examples, light and dark, into figma/reference, and
 * draws each again from its JSON to see that nothing's missing.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

import { catalog } from "../../site/catalog.ts";
import { bench, root, serve, work } from "./bench/build.ts";
import { compare } from "./lib/compare.ts";
import { extras, rests, soft } from "./lib/extras.ts";
import { decode, shrink } from "./lib/png.ts";
import { print } from "./lib/print.ts";
import { lost, redraw } from "./lib/redraw.ts";
import { sheet, type Entry, type Shown } from "./lib/sheet.ts";
import { studio, type Frame } from "./lib/shoot.ts";
import { examples } from "./lib/subjects.ts";
import type { Measured } from "./lib/types.ts";

const { values: said, positionals } = parseArgs({ allowPositionals: true, options: { part: { type: "string" }, index: { type: "boolean" }, out: { type: "string" }, plain: { type: "boolean" } } });
const out = said.out ? resolve(said.out) : resolve(root, "figma/reference");
const parts = join(work, "reference");
const entries = catalog.flatMap(({ group, entries }) => entries.map((each) => ({ ...each, group })));
const kebab = (name: string) => name.replace(/([a-z\d])([A-Z])/g, "$1-$2").replace(/([A-Z])([A-Z][a-z])/g, "$1-$2").toLowerCase();

function index() {
  const before = existsSync(join(out, "index.json")) ? new Map((JSON.parse(readFileSync(join(out, "index.json"), "utf8")) as { components: Entry[] }).components.map((each) => [each.slug, each])) : new Map<string, Entry>();
  for (const each of existsSync(parts) ? readdirSync(parts) : []) {
    const entry = JSON.parse(readFileSync(join(parts, each), "utf8")) as Entry;
    before.set(entry.slug, entry);
  }
  const components = entries.map(({ slug }) => before.get(slug)).filter((each) => each !== undefined);
  const missing = entries.filter(({ slug }) => !before.has(slug)).map(({ slug }) => slug);
  const pictures = components.flatMap((each) => each.examples.flatMap(({ pictures }) => pictures));
  const about = {
    about: "Every example of Bisel's site, as a picture and as measures. See figma/measure/README.md. `redrawn` is how close it comes, of 100, when it's drawn again from nothing but its JSON.",
    made: { pictures: pictures.length, components: components.length, ...(missing.length && { missing }) },
    components,
  };
  // An example to a line: it's read by people, and by whatever looks for one name in it.
  const lines = components.map(({ examples, problems, ...rest }) => `  ${JSON.stringify(rest).slice(0, -1)},"problems":${JSON.stringify(problems)},"examples":[\n${examples.map(({ pictures, ...each }) => `   ${JSON.stringify(each).slice(0, -1)},"pictures":[\n${pictures.map((picture) => `    ${JSON.stringify(picture)}`).join(",\n")}]}`).join(",\n")}]}`);
  writeFileSync(join(out, "index.json"), `{\n "about": ${JSON.stringify(about.about)},\n "made": ${JSON.stringify(about.made)},\n "components": [\n${lines.join(",\n")}\n ]\n}\n`);
  writeFileSync(join(out, "contact-sheet.html"), sheet(components));
  const weight = (readdirSync(out, { recursive: true }) as string[]).reduce((total, each) => { const found = statSync(join(out, each)); return total + (found.isFile() ? found.size : 0); }, 0);
  console.log(`${pictures.length} pictures of ${components.length} components, ${(weight / 1024 / 1024).toFixed(1)} MB in ${out}`);
  const low = components.flatMap((each) => each.examples.flatMap(({ pictures }) => pictures.filter(({ redrawn }) => redrawn !== undefined && redrawn < 95).map(({ json, redrawn }) => `${redrawn}  ${each.slug}/${json}`)));
  if (low.length) console.log(`\nNot all there, going by its JSON:\n${low.sort((one, other) => parseFloat(one) - parseFloat(other)).join("\n")}`);
  const wrong = components.flatMap(({ slug, problems }) => problems.map((each) => `${slug}: ${each}`));
  if (wrong.length) console.log(`\nCouldn't be measured:\n${wrong.join("\n")}`);
  if (missing.length) console.log(`\nStill to do: ${missing.join(", ")}`);
}

mkdirSync(out, { recursive: true });
if (said.index) {
  index();
  process.exit(0);
}

let wanted = positionals.length ? entries.filter(({ slug }) => positionals.includes(slug)) : entries;
const strange = positionals.filter((each) => !entries.some(({ slug }) => slug === each));
if (strange.length) throw new Error(`Nothing on the site is called ${strange.join(" or ")}.`);
if (said.part) {
  const [which, of] = said.part.split("/").map(Number);
  wanted = wanted.filter((_, at) => at % of === which - 1);
}
if (!said.part) rmSync(parts, { recursive: true, force: true });
mkdirSync(parts, { recursive: true });

const served = await serve(await bench());
const { shoot, close, browser } = await studio();

async function one(entry: (typeof entries)[number]) {
  const folder = join(out, entry.slug);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const problems: string[] = [];
  const shown: Entry["examples"] = [];
  for (const { name, title, caption } of examples(entry.slug)) {
    const of = `${entry.slug}/${name}`;
    const pictures: Shown[] = [];
    for (const extra of [rests(of), ...(said.plain ? [] : extras(of))]) for (const scheme of ["light", "dark"] as const) {
      if (extra.once && scheme === "dark") continue;
      const file = [kebab(name), extra.as, scheme].filter(Boolean).join("-");
      const frame = extra.state ? frames.get(`${of} ${scheme}`) : undefined;
      const take = () => shoot(served.url, { of, scheme, state: extra.state, on: extra.on, steps: extra.steps, touch: extra.touch, width: extra.width, motion: extra.motion, floating: extra.floating, frame });
      try {
        // Now and then a machine with a lot to do is late with something. Twice is a fault.
        const taken = await take().catch(take);
        if (!extra.as) frames.set(`${of} ${scheme}`, taken.frame);
        let { picture } = taken;
        const { scheme: mode, ...rest } = taken.measured;
        const measured: Measured = { what: of, title, ...(caption && { caption }), scheme: mode, ...rest, picture: { file: `${file}.png`, ...rest.picture } };
        const again = compare(decode(picture), decode(await redraw(browser, measured)), { scale: 2, skip: lost([...measured.tree, ...(measured.above ?? [])]) });
        measured.redrawn = again.score;
        if (soft(picture.length)) picture = shrink(picture, true);
        writeFileSync(join(folder, `${file}.png`), picture);
        writeFileSync(join(folder, `${file}.json`), print(measured));
        pictures.push({ file: `${file}.png`, json: `${file}.json`, ...(extra.as && { shows: extra.as }), scheme, width: measured.picture.width, height: measured.picture.height, redrawn: again.score, ...(measured.live && { live: true }) });
      } catch (error) {
        problems.push(`${name}, ${[extra.as, scheme].filter(Boolean).join(", ")}: ${(error as Error).message.split("\n")[0]}`);
      }
    }
    shown.push({ name, title, ...(caption && { caption }), pictures });
  }
  writeFileSync(join(parts, `${entry.slug}.json`), JSON.stringify({ slug: entry.slug, name: entry.name, group: entry.group, about: entry.about, exports: entry.exports, examples: shown, problems } satisfies Entry));
  console.log(`${entry.slug}: ${shown.reduce((total, { pictures }) => total + pictures.length, 0)}${problems.length ? `, and ${problems.length} that couldn't be: ${problems.join("; ")}` : ""}`);
}
const frames = new Map<string, Frame>();
const queue = [...wanted];
await Promise.all([1, 2, 3].map(async () => { for (let next = queue.shift(); next; next = queue.shift()) await one(next); }));
await close();
await served.close();
if (!said.part) index();
