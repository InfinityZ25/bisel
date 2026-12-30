/*
 * Looks at one family, or a few, the way whoever draws them has to: built on
 * the free plan and on a paid one, twice, with everything Figma would let go
 * without a word, and pictures of all of it.
 *
 *   npm run family -- button              everything
 *   npm run family -- button --strict     the same, said aloud: it's strict unless it's quick
 *   npm run family -- button --quick      a paid plan, once, and pictures
 *   npm run family -- button --only set   pictures of what has that in its name
 *   npm run family -- colour              a foundation's page, or an example, by its key
 *   npm run family -- --list              every name there is: colours, depths, sizes, icons, components
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import type { FrameNode, PluginAPI, SceneNode, SectionNode } from "@figma/plugin-typings/plugin-api-standalone.d.ts";
import { compare } from "../measure/lib/compare.ts";
import { decode, encode } from "../measure/lib/png.ts";
import { type Sim, close, createFigma, dump, picture } from "../sim/index.ts";
import type { Example } from "../src/examples.ts";
import type { Family } from "../src/kit/define.ts";
import type { El } from "../src/kit/el.ts";
import { chosen, listed, makes } from "./bundle.ts";
import { calledHere, promised } from "../src/promised.ts";
import { catalog } from "../src/data/catalog.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { quick: { type: "boolean", default: false }, strict: { type: "boolean", default: false }, list: { type: "boolean", default: false }, only: { type: "string" }, out: { type: "string" }, scale: { type: "string", default: "1.5" }, pictures: { type: "boolean", default: true } },
  allowNegative: true,
});
if (values.strict) values.quick = false;
const wanted = positionals.flatMap((one) => one.split(","));
if (values.list) {
  const { list } = await import("./names.ts");
  list();
  process.exit(0);
}
if (!wanted.length) {
  console.log("npm run family -- <slug…> [--quick] [--only words] [--scale 1.5] [--out folder] [--no-pictures]");
  process.exit(1);
}
const here = fileURLToPath(new URL("..", import.meta.url));
const out = resolve(values.out ?? join(here, "results", wanted.join("+")));
const known = (slug: string) => existsSync(join(here, `src/families/${slug}.ts`)) || existsSync(join(here, `src/examples/${slug}.ts`));
const own = wanted.filter(known);

// --- Types: only what's wrong in these files. Others may be in the middle of theirs ---

let bad = 0;
/** What others will draw. It isn't wrong to ask for it. */
const coming = new Set<string>();
const fail = (what: string) => {
  bad++;
  console.error(`✗ ${what}`);
};
if (!values.quick) {
  let said = "";
  try {
    execFileSync(process.execPath, [join(here, "node_modules/typescript/bin/tsc"), "--noEmit", "-p", join(here, "src")], { encoding: "utf8", stdio: "pipe" });
  } catch (error) {
    said = (error as { stdout: string }).stdout;
  }
  const mine = said.split("\n").filter((one) => own.some((slug) => new RegExp(`(families|examples)/${slug}[.(-]`).test(one)) || /src\/(kit|docs|foundations)\//.test(one));
  if (mine.length) fail(`Types:\n  ${mine.join("\n  ")}`);
  else console.log("✓ Types");
}

// --- Built, as Figma would ---

const all = await chosen(own.length ? own : []);
const load = async <T>(list: { file: string }[]) => Promise.all(list.map(async ({ file }) => ((await import(pathToFileURL(file).href)) as { default: T }).default));
const [families, examples] = [await load<Family>(all.families), await load<Example>(all.examples)];
const { build } = await import("../src/build.ts");
const { fill, daylight, askedOf } = await import("../src/kit/mount.ts");

interface Built {
  figma: PluginAPI;
  sim: Sim;
  plan: string;
}
/** The pages of the foundations take longer than a family does, so they're only drawn for whoever asks for one. */
const pages = wanted.some((key) => !known(key));
async function once(figma: PluginAPI) {
  (globalThis as unknown as { figma: PluginAPI }).figma = figma;
  return build(families, examples, { what: "all", foundations: pages || "ground", layout: "auto" });
}
const whole = (figma: PluginAPI) => figma.root.children.map((page) => dump(page));
type Tree = { name: string; children?: Tree[] } & Record<string, unknown>;
/** The first few places where the second run isn't the first. */
function apart(a: Tree, b: Tree, at: string, found: string[]) {
  if (found.length > 6) return;
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) if (key !== "children" && JSON.stringify(a[key]) !== JSON.stringify(b[key])) found.push(`${at} ${key}: ${JSON.stringify(a[key])?.slice(0, 90)} → ${JSON.stringify(b[key])?.slice(0, 90)}`);
  const [x, y] = [a.children ?? [], b.children ?? []];
  if (x.length !== y.length) found.push(`${at} had ${x.length} in it and now ${y.length}`);
  x.forEach((one, i) => y[i] && apart(one, y[i], `${at} / ${y[i].name}`, found));
}

// --- What's said of others, and to them ---

const everyone = listed("families");
const maker = new Map<string, string>();
for (const one of everyone) for (const name of makes(one.text)) {
  const other = maker.get(name);
  if (other && other !== one.slug && (own.includes(one.slug) || own.includes(other))) fail(`Both ${other} and ${one.slug} make a “${name}”. There's one of each`);
  maker.set(name, one.slug);
}
/** By the catalogue, so a name that's only misspelt is told from one that hasn't been drawn. */
const planned = new Map(catalog.flatMap(({ slug, exports }) => exports.map((name) => [calledHere(name), slug] as const)));
for (const slug of own) {
  const family = families.find((one) => one.slug === slug);
  for (const [name, { variants = {}, properties = {} }] of Object.entries(promised)) {
    if (promised[name]!.family !== slug || !family) continue;
    const def = family.components.find((one) => one.name === name);
    if (!def) {
      fail(`Others count on a “${name}” from ${slug}: it's in src/promised.ts, with what it has to have`);
      continue;
    }
    for (const [prop, all] of Object.entries(variants)) for (const value of all) if (!def.variants[prop]?.includes(value)) fail(`Others count on ${name} having “${prop}=${value}”: it's in src/promised.ts`);
    for (const [prop, kind] of Object.entries(properties)) if (kind !== "slot" && def.properties[prop]?.type !== ({ words: "TEXT", yes: "BOOLEAN", component: "INSTANCE_SWAP" } as const)[kind]) fail(`Others count on ${name} having “${prop}”, ${{ words: "words", yes: "a yes or no", component: "a component to swap" }[kind]}: it's in src/promised.ts`);
  }
}

const builds: Built[] = [];
/** The paid one last: the kit works on one file at a time, and the pictures are of that one. */
for (const plan of values.quick ? (["professional"] as const) : (["starter", "professional"] as const)) {
  const { figma, sim } = createFigma({ plan, documentAccess: "dynamic-page" });
  const started = Date.now();
  const { report } = await once(figma);
  const took = Date.now() - started;
  const { layers = 0, ...made } = report.made;
  console.log(`✓ Built on ${plan} in ${took} ms: ${Object.entries(made).map(([what, n]) => `${n} ${what}`).join(", ")}, ${layers} layers`);
  for (const one of report.missing) {
    const [, name] = /^“(.+)” is asked for/.exec(one) ?? [];
    const from = name && (promised[name]?.family ?? planned.get(name));
    if (from) coming.add(`“${name}”, from ${from}`);
    else fail(name ? `“${name}” is asked for, and there's no such component. They're called as in the catalogue: “Icon button”` : one);
  }
  const notes = sim.notes();
  if (notes.length) {
    const kinds = Map.groupBy(notes, ({ kind }) => kind);
    fail(`Figma says nothing of these on ${plan}, but look at them:${[...kinds].map(([kind, list]) => `\n  ${kind}, ${list.length} times\n    ${list.slice(0, 4).map(({ text }) => text).join("\n    ")}`).join("")}`);
  }
  if (!values.quick) {
    const before = whole(figma);
    const again = await once(figma);
    const found: string[] = [];
    whole(figma).forEach((page, i) => (before[i] ? apart(before[i] as Tree, page as Tree, page.name, found) : found.push(`There's a new page, ${page.name}`)));
    const more = Object.entries(again.report.made).filter(([what]) => what !== "layers");
    if (more.length) found.push(`It made ${more.map(([what, n]) => `${n} ${what}`).join(", ")} again`);
    const later = sim.notes().length - notes.length;
    if (later) found.push(`and there's more to note: ${sim.notes().slice(notes.length, notes.length + 3).map(({ text }) => text).join("; ")}`);
    if (found.length) fail(`A second run on ${plan} changes things:\n  ${found.join("\n  ")}`);
    else console.log(`✓ A second run on ${plan} changes nothing`);
  }
  builds.push({ figma, sim, plan });
}

// --- Pictures ---

const file = (name: string) => name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").toLowerCase();
if (values.pictures) {
  if (!values.only) rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const shoot = async (node: SceneNode, name: string, scale = Number(values.scale), mode?: string) => {
    if (values.only && !name.includes(values.only)) return;
    const { image } = await picture(node, { scale, ...(mode ? { mode } : {}), ground: mode === "Dark" ? "#111213" : "#f6f5f2", margin: 16 });
    writeFileSync(join(out, `${name}.png`), image);
    console.log(`  ${join(out, `${name}.png`)}`);
  };
  const { FOUNDATIONS, PARTS, START } = await import("../src/pages.ts");
  const names = wanted.map((key) => ({ key, name: catalog.find(({ slug }) => slug === key)?.name ?? examples.find((one) => one.key === key)?.name ?? [...START, ...FOUNDATIONS, PARTS].find((one) => one.key === key)?.name ?? key }));
  for (const { figma, plan } of builds) {
    for (const { key, name } of names) {
      const section = figma.root.children.flatMap((page) => page.children).find((one): one is SectionNode => one.type === "SECTION" && one.name === name);
      const frame = section?.children.find((one): one is FrameNode => one.type === "FRAME");
      if (!frame) {
        fail(`There's no page for “${key}” on ${plan}`);
        continue;
      }
      const after = plan === "starter" ? ".free" : "";
      await shoot(frame, `${key}.page${after}`, 1);
      if (plan === "starter") {
        // What's another way there: whatever's in the dark.
        for (const dark of frame.findAll((one) => one.name === "Dark" && one.type === "FRAME")) await shoot(dark, `${key}.dark.free`);
        continue;
      }
      let n = 0;
      for (const part of frame.children) if (part.name !== ".Header") await shoot(part, `${key}.${String(++n).padStart(2, "0")}-${file(part.name)}`);
      for (const { name: called } of families.find(({ slug }) => slug === key)?.components ?? []) {
        const set = frame.findOne((one) => one.name === called && (one.type === "COMPONENT_SET" || one.type === "COMPONENT"));
        if (set) for (const mode of ["Light", "Dark"]) await shoot(set, `${key}.set-${file(called)}.${mode.toLowerCase()}`, 2, mode);
      }
    }
  }

  // --- Beside the real one ---

  const paid = builds.at(-1)!;
  const requestedComparison = values.only?.startsWith("like-");
  let matched = false;
  for (const slug of own) {
    const path = join(here, `src/families/${slug}.like.ts`);
    if (!existsSync(path)) continue;
    const { like } = (await import(pathToFileURL(path).href)) as { like: Record<string, () => El> };
    const page = paid.figma.createPage();
    await paid.figma.setCurrentPageAsync(page);
    for (const [name, draw] of Object.entries(like)) {
      const from = name.includes("/") ? name : `${slug}/${name}`;
      if (values.only && !`like-${from}`.includes(values.only)) continue;
      matched = true;
      const scores: string[] = [];
      for (const scheme of ["light", "dark"] as const) {
        const reference = join(here, "reference", `${from}-${scheme}`);
        if (!existsSync(`${reference}.png`) || !existsSync(`${reference}.json`)) {
          const message = `${from} in ${scheme} has no reference. Run npm run measure -- ${from.split("/")[0]}`;
          if (requestedComparison) fail(message);
          else console.log(`· Skipped comparison: ${message}`);
          continue;
        }
        const { picture: size } = JSON.parse(readFileSync(`${reference}.json`, "utf8")) as { picture: { width: number; height: number; scale: number } };
        const frame = paid.figma.createFrame();
        page.appendChild(frame);
        const [mounted] = await fill(frame as never, [{ kind: "box", flow: "column", name: from, w: size.width, h: size.height, align: "center", justify: "center", scheme, fill: "canvas", kids: [draw()] }], daylight as never);
        const { image } = await picture(mounted!.node as never, { scale: size.scale });
        const { score, picture: both, different } = compare(decode(readFileSync(`${reference}.png`)), decode(image), { trim: true });
        const to = join(out, `like-${from.replace("/", "-")}.${scheme}.png`);
        writeFileSync(to, encode(both));
        scores.push(`${scheme} ${score}`);
        if (score < 95) console.log(`  ${to}: ${different}% of its pixels look different`);
        frame.remove();
      }
      if (!scores.length) continue;
      const least = Math.min(...scores.map((one) => Number(one.split(" ")[1])));
      if (least < 90) fail(`${from} isn't like the real one: ${scores.join(", ")} of 100`);
      else if (scores.length === 2) console.log(`✓ ${from} beside the real one: ${scores.join(", ")} of 100`);
    }
  }
  if (requestedComparison && !matched) fail(`No comparison matched ${values.only}`);
}
for (const said of new Set(askedOf.flatMap(([name, props]) => Object.entries(props).map(([prop, value]) => {
  const has = promised[name];
  if (!has) return "";
  if (has.variants?.[prop]) return has.variants[prop].includes(value as string) ? "" : `${name} is to have no ${prop} “${value}”. There are: ${has.variants[prop].join(", ")}`;
  return has.properties?.[prop] ? "" : `Nobody has promised that ${name} has a “${prop}”. What it's to have is in src/promised.ts`;
})))) if (said) fail(said);
await close();
if (coming.size) console.log(`· Not drawn yet, so there's a dashed box in its place: ${[...coming].join("; ")}`);
if (bad) console.error(`\n${bad} to look at`);
process.exit(bad ? 1 : 0);
