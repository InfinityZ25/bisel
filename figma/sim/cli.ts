/*
 * Runs a plugin and shows what it made.
 *
 *   node sim/cli.ts <plugin> [pages|picture|tree|tokens|notes] [options]
 *
 * The plugin is a manifest.json, or its code. Run it with --help for the rest.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { type N, MODES, type Options, everyNode, kidsOf, nameOf, parseVariant } from "./document.ts";
import { dump, tokens } from "./dump.ts";
import type { Note } from "./errors.ts";
import { close, html, picture } from "./render/picture.ts";
import { runPlugin } from "./run.ts";

const HELP = `node sim/cli.ts <plugin> [what] [options]

<plugin>  its manifest.json, or its code: .js as it is, .ts put together first

what
  pages     what's on each page (the default)
  picture   draws every page, or one of them, or one node
  tree      the nodes, as JSON
  tokens    the variables and the styles, as JSON
  notes     only what Figma would have let go without a word

which
  --page <name>       one page
  --node <name|id>    one node, by its name or its id. "Button / State=Rest" looks inside Button

how
  --mode <mode>       dark, or by collection: Theme=Dark,Brand=Two
  --scale <n>         2 for twice as sharp
  --out <path>        a file, or a folder for several. results/ if it isn't said
  --html              the page itself as well as the picture
  --compare           says where the browser put a layer elsewhere than we did
  --ground <colour>   what a node lies on
  --margin <pixels>   the room round it

Figma
  --plan <plan>       ${Object.keys(MODES).join(", ")}. professional if it isn't said
  --font <family>     a family Figma has and we don't. It may be said more than once
  --command <name>    the menu item it's started from
  --say <json>        a message from its window. It may be said more than once
  --strict            fails when there's anything to note`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    page: { type: "string" },
    node: { type: "string" },
    mode: { type: "string" },
    scale: { type: "string", default: "1" },
    out: { type: "string" },
    html: { type: "boolean", default: false },
    compare: { type: "boolean", default: false },
    ground: { type: "string" },
    margin: { type: "string" },
    plan: { type: "string", default: "professional" },
    font: { type: "string", multiple: true, default: [] },
    command: { type: "string", default: "" },
    say: { type: "string", multiple: true, default: [] },
    strict: { type: "boolean", default: false },
    help: { type: "boolean", default: false },
  },
});

const [plugin, what = "pages"] = positionals;
if (values.help || !plugin) {
  console.log(HELP);
  process.exit(plugin || values.help ? 0 : 1);
}

const fail = (why: string): never => {
  console.error(why);
  process.exit(1);
};

/** "Button / State=Rest": each part is looked for inside the one before. */
function find(from: N[], said: string): N | null {
  const parts = said.split(" / ");
  // "State=Rest" will do for a variant that's called "Kind=Primary, State=Rest".
  const called = (node: N, part: string) => {
    if (nameOf(node) === part) return true;
    const [has, wanted] = node.type === "COMPONENT" ? [parseVariant(nameOf(node)), parseVariant(part)] : [];
    return !!has && !!wanted && Object.keys(wanted).every((key) => has[key] === wanted[key]);
  };
  let within = from;
  let found: N | null = null;
  for (const part of parts) {
    found = null;
    for (const top of within) {
      if (called(top, part) && top.type !== "PAGE") found = top;
      // The nearest to the top is the one that's meant.
      found ??= [...everyNode(top)].find((node) => called(node, part)) ?? null;
      if (found) break;
    }
    if (!found) return null;
    within = [found];
  }
  return found;
}

function tell(notes: Note[]) {
  const kinds = Map.groupBy(notes, (note) => note.kind);
  for (const [kind, list] of kinds) {
    console.log(`  ${kind}${list.length > 1 ? `, ${list.length} times` : ""}`);
    for (const note of list.slice(0, 5)) console.log(`    ${note.text}`);
    if (list.length > 5) console.log(`    and ${list.length - 5} more`);
  }
}

const mode = values.mode?.includes("=") ? Object.fromEntries(values.mode.split(",").map((pair) => pair.split("=").map((s) => s.trim()) as [string, string])) : values.mode;
const fileOf = (name: string) => name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").toLowerCase() || "page";

const start = performance.now();
const { sim } = await runPlugin({ plugin: plugin!, plan: values.plan as Options["plan"], fonts: values.font, command: values.command, say: values.say.map((text) => JSON.parse(text) as unknown), log: what === "pages" || what === "picture" ? console.log : () => {} }).catch((error: Error) => fail(`The plugin stopped: ${error.stack ?? error.message}`));
const took = performance.now() - start;

const { doc } = sim;
const pages = values.page ? doc.root.kids.filter((page) => nameOf(page) === values.page) : doc.root.kids;
if (!pages.length) fail(`There's no page called “${values.page}”. There are: ${doc.root.kids.map(nameOf).join(", ")}`);
const byId = values.node ? (doc.nodes.get(values.node) ?? find(pages, values.node)) : null;
if (values.node && !byId) fail(`There's no node called “${values.node}”${values.page ? ` on “${values.page}”` : ""}`);

const put = (text: string) => {
  if (!values.out) return console.log(text);
  mkdirSync(dirname(resolve(values.out)), { recursive: true });
  writeFileSync(values.out, text);
  console.log(values.out);
};

if (what === "tree") put(JSON.stringify(byId ? dump(byId) : pages.map((page) => dump(page)), null, 2));
else if (what === "tokens") put(JSON.stringify(tokens(doc.root), null, 2));
else if (what === "picture") {
  const list = byId ? [byId] : pages.filter((page) => kidsOf(page).length);
  const single = values.out && extname(values.out) && list.length === 1;
  if (values.out && extname(values.out) && !single) fail(`${values.out} is one file, and there are ${list.length} pages. Say which --page, or give a folder`);
  const look = { mode, scale: Number(values.scale), compare: values.compare, ground: values.ground, margin: values.margin === undefined ? undefined : Number(values.margin) };
  const names = new Set<string>();
  for (const node of list) {
    let name = fileOf(nameOf(node));
    while (names.has(name)) name += "-";
    names.add(name);
    const file = single ? resolve(values.out!) : resolve(values.out ?? "results", `${name}${values.mode && typeof mode === "string" ? `.${mode.toLowerCase()}` : ""}.png`);
    mkdirSync(dirname(file), { recursive: true });
    const { image, differences, scale } = await picture(node, look);
    writeFileSync(file, image);
    console.log(scale < look.scale ? `${file}, at ${scale.toFixed(2)}: it's too big for ${look.scale}` : file);
    if (values.html) {
      const page = join(dirname(file), `${file.slice(dirname(file).length + 1).replace(/\.\w+$/, "")}.html`);
      writeFileSync(page, html(node, look));
      console.log(page);
    }
    for (const { node: at, ours, browser } of differences) console.log(`  ${at}: the browser has it at ${browser.join(" ")}, and we at ${ours.join(" ")} (x y width height)`);
  }
  await close();
} else if (what === "pages") {
  for (const page of pages) {
    console.log(`${nameOf(page)}`);
    for (const node of kidsOf(page)) console.log(`  ${node.type.toLowerCase().padEnd(14)} ${nameOf(node)}  ${Math.round(node.w)} × ${Math.round(node.h)}${node.type === "COMPONENT_SET" ? `, ${node.kids.length} variants` : ""}`);
  }
  const count = [...everyNode(doc.root)].length;
  console.log(`\n${count} nodes, ${[...doc.variables.values()].filter((v) => !v.removed).length} variables, ${doc.styles.size} styles, in ${Math.round(took)} ms`);
} else if (what !== "notes") fail(`There's no “${what}”. ${HELP}`);

const notes = sim.notes();
if (what !== "tree" && what !== "tokens") {
  for (const { text, error } of sim.notices) console.log(`${error ? "An error was shown" : "Shown"}: ${text}`);
  if (typeof sim.closed === "string") console.log(`It closed saying: ${sim.closed}`);
  if (notes.length) {
    console.log("\nFigma says nothing of these, but look at them:");
    tell(notes);
  } else if (what === "notes") console.log("Nothing to note.");
}
process.exit(values.strict && notes.length ? 1 : 0);
