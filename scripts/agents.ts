/*
 * What agents read, made from what the site and the package are made of: every
 * page as Markdown, a map, all of it in one file, all of it as data, and the
 * prompts people copy. It runs for the site (site/plugins.ts), for the package
 * (scripts/build.mjs) and for the tests, and there's nothing of it to keep.
 */
import { readFileSync, readdirSync } from "node:fs";
import { posix, resolve } from "node:path";
import ts from "typescript";

import { catalog, type Entry } from "../site/catalog.js";
import { guides } from "../site/guides.js";
import { samples } from "../site/samples.js";
import { effects, type Effect } from "../site/prompts/effects.js";
import { functions } from "../site/prompts/functions.js";
import { fillTheme } from "../site/prompts/look.js";
import { makes } from "../site/prompts/make.js";
import { names } from "../site/prompts/names.js";
import { notes } from "../site/prompts/notes.js";
import { facts, rules } from "../site/prompts/rules.js";
import { sampleNotes } from "../site/prompts/samples.js";
import { wants } from "../site/prompts/wants.js";
import { themeCode } from "../src/lib/theme.js";
import { home as origin } from "../site/address.js";
import { needs, parts } from "./needs.js";
import { fence, readProse, table } from "./prose.js";
import { parse, readApi, readDemos, readExports, readFunctions, standalone, type ApiInfo, type DemoInfo, type FunctionInfo, type PropInfo } from "./read.js";

const root = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

export const version: string = JSON.parse(read("package.json")).version;
export const repository = "https://github.com/InfinityZ25/bisel";
export { origin };
/** Where the pages are once it's installed. */
export const local = "node_modules/@bisel/react/dist/docs";
const install = read("site/snippets/install.sh").trim();

/** Near enough to say how long something is: a token is between three and four characters of this kind of text. */
export const tokens = (text: string) => Math.ceil(text.length / 3.6);

const entries = catalog.flatMap(({ entries }) => entries);
const entryOf = (name: string) => entries.find((entry) => entry.slug === name || entry.exports.includes(name)) ?? (name === "toast" ? entries.find((entry) => entry.slug === "toast") : undefined);
const functionNames = new Set(functions.flatMap((group) => group.names));

// Where things are

export type Where = "site" | "package";
/** The file an address is written to, or null if it isn't there. */
function fileOf(address: string, where: Where): string | null {
  const path = address.split("#")[0].replace(/\/$/, "");
  if (where === "site") return path === "" ? "index.md" : `${path.slice(1)}.md`;
  if (path === "" || path === "/components") return "index.md";
  if (path.startsWith("/components/")) return `${path.slice(1)}.md`;
  // It's at the package's root, for people too.
  if (path === "/docs/style") return "../../STYLE.md";
  const guide = path.startsWith("/docs/") && !["/docs/agents", "/docs/speed"].includes(path);
  return guide ? `guides/${path.slice("/docs/".length)}.md` : null;
}
/** A link from one of these files to another, so that it holds on the site, in node_modules and in a folder of its own. */
function linker(from: string, where: Where) {
  return (address: string) => {
    const [, hash] = address.split("#");
    const file = fileOf(address, where);
    if (!file) return `${origin}${address.split("#")[0]}/${hash ? `#${hash}` : ""}`;
    return posix.relative(posix.dirname(from), file) + (hash ? `#${hash}` : "");
  };
}
type Link = ReturnType<typeof linker>;
const relink = (text: string, link: Link) => text.replace(/\]\((\/[^)\s]*)\)/g, (_, address: string) => `](${link(address)})`);

let sheets: { [kind in "families" | "parts"]: Map<string, string[]> } | undefined;
/** The stylesheets some of our exports need beside the main one. Kept for as long as one go takes. */
export function sheetsFor(names: Iterable<string>, kind: "families" | "parts" = "families"): string[] {
  if (!sheets) {
    const read = (found: ReturnType<typeof needs>) => new Map(readExports().map(({ name, file }) => [name, [...(found.get(file.replace(/^src\//, "")) ?? [])]]));
    sheets = { families: read(needs()), parts: read(needs(parts())) };
    setImmediate(() => (sheets = undefined));
  }
  return [...new Set([...names].flatMap((name) => sheets![kind].get(name) ?? []))].sort();
}
const inTailwind = (families: string[]) => families.map((family) => `@import "@bisel/react/${family}.css";`).join(" ");
/** For an app that wants one thing of a family: the file it's in, alone. */
const inParts = (names: Iterable<string>) => {
  const small = sheetsFor(names, "parts").filter((sheet) => sheet.includes("/"));
  return small.length ? ` That has all of the loud side. For this alone, ${small.map((sheet) => `\`@bisel/react/${sheet}.css\``).join(" and ")} instead.` : "";
};
const inScript = (families: string[]) => families.map((family) => `import "@bisel/react/${family}.css";`).join(" ");

// The smallest use of everything

type Example = { imports: string; /** What it’s about, as somebody else’s would be: rows, months, and what to do. */ data: string[]; /** What goes in a component, or the statements of one. */ code: string; /** Whether it keeps something, so it has to be in a component of its own. */ whole: boolean };
let kept: { at: string; examples: Map<string, Example> } | undefined;
const outdent = (text: string) => {
  const lines = text.split("\n");
  const least = Math.min(...lines.slice(1).filter((line) => line.trim()).map((line) => line.match(/^ */)![0].length));
  return Number.isFinite(least) ? lines.map((line, at) => (at ? line.slice(least) : line)).join("\n") : text;
};
/** From site/prompts/examples, where they're checked like any other code. What only stands in for the reader's own is written as a comment would be. */
export function readExamples(): Map<string, Example> {
  const folder = resolve(root, "site/prompts/examples");
  const files = readdirSync(folder).filter((name) => name.endsWith(".tsx"));
  const sources = files.map((name) => parse(resolve(folder, name)));
  const at = sources.map((source) => source.text.length + source.text.slice(0, 200)).join();
  if (kept?.at === at) return kept.examples;
  const examples = new Map<string, Example>();
  for (const source of sources) {
    const alone = standalone(source);
    for (const statement of source.statements) {
      if (!ts.isVariableStatement(statement)) continue;
      const [declaration] = statement.declarationList.declarations;
      if (declaration.name.getText() !== "examples" || !declaration.initializer || !ts.isObjectLiteralExpression(declaration.initializer)) continue;
      for (const property of declaration.initializer.properties) {
        if (!ts.isPropertyAssignment(property) || !ts.isArrowFunction(property.initializer)) continue;
        const { body } = property.initializer;
        const { imports, helpers } = alone(body);
        const lines = imports.split("\n");
        const handled = lines.find((line) => /from "\.\/handlers/.test(line))?.match(/\{ (.*) \}/)?.[1].split(", ") ?? [];
        const inside = ts.isParenthesizedExpression(body) ? body.expression : body;
        const text = ts.isBlock(inside) ? outdent(inside.getText().replace(/^\{\s*\n?\s*/, "").replace(/\s*\}$/, "")) : outdent(inside.getText());
        examples.set(property.name.getText(), { imports: lines.filter((line) => !/from "\.\/handlers/.test(line)).join("\n"), data: [...helpers, ...handled.map((name) => `const ${name} = ${name === "send" ? "async " : ""}() => {}; // What yours does.`)], code: text, whole: ts.isBlock(inside) });
      }
    }
  }
  kept = { at, examples };
  return examples;
}

// Pages

/** With its imports, ready for a file. */
const standing = ({ imports, data, code, whole }: Example) => `${[imports, data.join("\n")].filter(Boolean).join("\n\n")}\n\n${whole ? `export function Example() {\n${code.replace(/^(?=.)/gm, "  ")}\n}` : code}`;
const first = (text: string, count = 1) => text.split(/(?<=[.?!])\s+(?=[A-Z<`“])/).slice(0, count).join(" ");
const lower = (text: string) => (/^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text);
const listed = (items: string[]) => items.map((item) => (item.startsWith("  ") ? `  - ${item.trim()}` : `- ${item}`)).join("\n");

/** An element named in a sentence is code, or it would be taken for one. */
const tagged = (text: string) => text.split(/(`[^`]*`)/).map((part) => (part.startsWith("`") ? part : part.replace(/<\/?[a-zA-Z](?:[^<>]|=>)*>/g, "`$&`"))).join("");
const propLine = ({ name, type, optional, initial, description }: PropInfo) =>
  `\`${name}${optional ? "?" : ""}: ${type}${initial ? ` = ${initial}` : ""}\`${description ? ` ${tagged(description)}` : ""}`;

/** What else there is, and when. */
const instead = (slug: string, link: Link) =>
  (notes[slug]?.instead ?? []).map(([what, when]) => {
    const entry = entryOf(what);
    const label = entry?.slug === what && !entry.exports.includes(what) ? entry.exports.slice(0, 1)[0] : what;
    return `When ${when}: ${entry && entry.slug !== slug ? `[${label}](${link(`/components/${entry.slug}`)})` : `\`${label}\``}.`;
  });

const apiText = (api: ApiInfo, example: Example | undefined, known: Set<string>) => {
  const types = api.types.filter((type) => !known.has(type.name));
  types.forEach((type) => known.add(type.name));
  return [
    `### ${api.name}`,
    tagged(api.description),
    example && fence(example.code, "tsx"),
    api.props.length && listed(api.props.map(propLine)),
    api.also && tagged(`${api.props.length ? "And " : "Takes "}${api.also}.`),
    types.length && fence(types.map(({ description, code }) => (description ? `// ${description}\n${code}` : code)).join("\n\n"), "ts"),
  ].filter(Boolean).join("\n\n");
};

type Page = { address: string; name: string; about: string; text: string };

/** Most of what a page is about is drawn, and has props. What's called has a page of its own too when it's several charts that need it. */
export const drawnOf = (entry: Entry) => entry.exports.filter((name) => /^[A-Z]/.test(name));
const calledOf = (entry: Entry) => [...new Set([...entry.exports.filter((name) => !/^[A-Z]/.test(name)), ...(notes[entry.slug]?.calls ?? [])])];

/** The example that's the least there is of a page: the one its note says, or that of the first of its exports that has one. */
const leastOf = (entry: Entry) => [notes[entry.slug]?.start ?? "", ...entry.exports].find((name) => readExamples().has(name)) ?? "";

export function componentPage(entry: Entry, where: Where): Page {
  const address = `/components/${entry.slug}`;
  const link = linker(fileOf(address, where)!, where);
  const note = notes[entry.slug];
  const examples = readExamples();
  const demos = readDemos(resolve(root, `site/demos/${entry.slug}.tsx`));
  const known = new Set<string>();
  const calls = calledOf(entry);
  const least = leastOf(entry);
  const smallest = examples.get(least);
  const others = instead(entry.slug, link);
  const text = [
    `# ${entry.name}`,
    `> ${entry.about}`,
    note?.use,
    others.length > 0 && `Something else is better:\n\n${listed(others)}`,
    fence(`import { ${[...drawnOf(entry), ...calls].join(", ")} } from "@bisel/react";`, "tsx"),
    sheetsFor(entry.exports).length > 0 && `Its styles aren’t in the main stylesheet. Once for the whole app, after it: \`${inTailwind(sheetsFor(entry.exports))}\`, or without Tailwind \`${inScript(sheetsFor(entry.exports))}\`.${inParts(entry.exports)}`,
    smallest && `## The least that works\n\n${fence(standing(smallest), "tsx")}`,
    note && `## Easy to get wrong\n\n${listed(note.mistakes)}`,
    note?.know && `## Good to know\n\n${listed(note.know)}`,
    `## Examples\n\n${demos.map((demo) => [`### ${demo.title}`, demo.caption, fence(demo.code, "tsx")].filter(Boolean).join("\n\n")).join("\n\n")}`,
    entry.keys && `## Keyboard\n\n${listed(entry.keys.map(([keys, what]) => `${keys}: ${lower(what)}`))}`,
    note?.access && `## For everybody\n\n${note.access}`,
    drawnOf(entry).length > 0 && `## Props\n\nA \`?\` can be left out, and \`= …\` is what it is then.\n\n${readApi(drawnOf(entry)).map((api) => apiText(api, api.name === least ? undefined : examples.get(api.name), known)).join("\n\n")}`,
    calls.length > 0 && `## Calls\n\n${calls.map((name) => functionText(describe(name), known, name !== least)).join("\n\n")}`,
    `---\n\n[All the components](${link("/components")}) · [What isn’t a component](${link("/docs/functions")}) · [What other libraries call things](${link("/docs/names")})`,
  ].filter(Boolean).join("\n\n");
  return { address, name: entry.name, about: entry.about, text: relink(text, link) };
}

/** How it's written, and then used, with what that use is about. */
const callOf = ({ name, signature }: FunctionInfo, example: Example | undefined) =>
  [signature, ...(example && example.code !== name ? ["", ...example.data.filter((line) => !/^const element\b|What yours does\.$/.test(line)), example.code] : [])].join("\n");
const functionText = (info: FunctionInfo, known: Set<string>, shown = true) => {
  const types = info.types.filter((type) => !known.has(type.name));
  types.forEach((type) => known.add(type.name));
  const example = shown ? readExamples().get(info.name) : undefined;
  return [
    `### ${info.name}`,
    tagged(info.description),
    fence(callOf(info, example), "tsx"),
    info.options.length > 0 && listed(info.options.map(propLine)),
    types.length > 0 && fence(types.map(({ code }) => code).join("\n"), "ts"),
  ].filter(Boolean).join("\n\n");
};
/** en and es are lists of words, not functions: a line each is enough. */
const words: Record<string, string> = { en: "The components’ own words, in English. All of them, by name, to change a few through `BiselProvider messages`.", es: "The same in Spanish. `BiselProvider locale=\"es\"` brings them along by itself." };
const describe = (name: string): FunctionInfo => (words[name] ? { name, description: words[name], signature: `${name}: Messages`, options: [], types: [] } : readFunctions([name])[0]);

const callsOf = (ids: string[], known = new Set<string>()) =>
  functions.filter(({ id }) => ids.includes(id)).map(({ title, about, names }) => [`## ${title}`, about, ...names.map((name) => functionText(describe(name), known))].join("\n\n")).join("\n\n");

/** The calls a guide is about, which it lets people play instead of listing. */
const about: Record<string, string[]> = { "/docs/feel": ["sound", "effects", "moments", "feel"], "/docs/light": ["lamp"], "/docs/theming": ["look", "appearance"] };

export function guidePage(guide: { path: string; name: string }, where: Where): Page {
  const link = linker(fileOf(guide.path, where)!, where);
  const page = (name: string, lead: string, text: string): Page => ({ address: guide.path, name, about: lead, text: relink(`# ${name}\n\n> ${lead}\n\n${text}`, link) });
  if (guide.path === "/docs/style") {
    const [, ...rest] = read("STYLE.md").split("\n");
    return page("The Bisel style", "What every component follows, and what a page made of them should.", rest.join("\n").trim());
  }
  if (guide.path === "/docs/functions") return page("Functions", "Everything there is to import that isn’t a component: `import { themeStyle } from \"@bisel/react\"`.", callsOf(functions.map(({ id }) => id)));
  if (guide.path === "/docs/names") return page("Names", "What other libraries call things, and what they are here.", namesText(link));
  if (guide.path === "/docs/agents") return page("With your agent", "How to tell a coding agent about Bisel, once, so that it gets it right.", agentsText());
  const prose = readProse(resolve(root, `site/pages/${guide.path.split("/").pop()}.tsx`));
  const calls = about[guide.path];
  return page(prose.name || guide.name, prose.lead, [...prose.sections.filter(({ text }) => text).map(({ title, text }) => `## ${title}\n\n${text}`), calls && callsOf(calls)].filter(Boolean).join("\n\n"));
}

const linked = (name: string, link: Link) => {
  const entry = entryOf(name);
  return entry ? `[${name}](${link(`/components/${entry.slug}`)})` : functionNames.has(name) ? `[${name}](${link("/docs/functions")}#${name.toLowerCase()})` : `\`${name}\``;
};
const namesText = (link: Link) =>
  names.map(({ group, names }) => `## ${group}\n\n${table(["Elsewhere", "Here", ""], names.map(({ theirs, ours, how }) => [theirs, ours.map((name) => linked(name, link)).join(", "), how ?? ""]))}`).join("\n\n");

export const ruleList = () => rules.map(({ name, text }, at) => `${at + 1}. **${name}** ${text}`).join("\n");

const setup = () => `${fence(install, "sh")}

Then the styles, one or the other:

${fence(read("site/snippets/tailwind.css.txt"), "css", "With Tailwind CSS 4, in the stylesheet")}

${fence(read("site/snippets/plain.tsx"), "tsx", "Without it, where the app starts")}`;

/** The map. Its links hold wherever it's put, as long as the pages are beside it. */
const map = (link: Link) =>
  wants.map(({ title, rows }) => `### ${title}\n\n${listed(rows.map(([want, names, page]) => `${want}: [${names}](${link(`/components/${page}`)})`))}`).join("\n\n");

function llms(where: Where): string {
  const link = linker("llms.txt", where);
  const text = `# Bisel

> React components with a machined edge: about a hundred, for apps and for sites, on the browser’s own dialogs and popovers. Light and dark, no dependencies besides React 19. Calm unless you ask otherwise.

${where === "site" ? "Every page here is Markdown; without `.md` it’s the same page for people. Once it’s installed, the same pages are in " + `\`${local}/\`` + "." : `The same pages as ${origin}, for the version that’s installed.`}

${where === "site" ? `## Install

${setup()}

## Ten rules

${ruleList()}

Also:

${listed(facts)}` : "If you haven’t yet, read [AGENTS.md](../../AGENTS.md) once: how it’s imported, and ten rules that stop the usual mistakes."}

## What do you want to do?

${map(link)}

## More

- [Getting started](${link("/docs/start")}): your router, languages, light and dark
- [Functions](${link("/docs/functions")}): themes, sound, effects, springs, dates
- [Names](${link("/docs/names")}): a Sheet is a Panel, an Alert is a Notice
- [The style](${link("/docs/style")}): depth, corners, type, colour, motion, words
- [Theming](${link("/docs/theming")}), [Feel](${link("/docs/feel")}), [Light](${link("/docs/light")})${where === "site" ? `, [Speed](${link("/docs/speed")})
- [Whole small sites](${link("/samples")}), and [prompts for whole pages](${link("/docs/agents")})
- [Everything in one file](llms-full.txt), and [as data](bisel.json)` : `
- [Whole small sites to learn from](${origin}/samples/)`}
`;
  return relink(text, link);
}

// Prompts

const always = "It type-checks, the console is quiet, and it holds at 390 pixels wide, in light and dark, and from the keyboard.";
const have = `Use Bisel, the React component library, imported from "@bisel/react". If the project doesn’t have it yet: \`${install}\`. Then, with Tailwind CSS 4, \`@import "@bisel/react/tailwind.css";\` after \`@import "tailwindcss";\`. Without Tailwind, \`import "@bisel/react/styles.css";\`, and write the layout (\`flex\`, \`gap-4\`) in CSS of your own: those classes are Tailwind’s.`;
/** The same, with what's used here needs beside it and wouldn't say if it weren't there. */
const haveFor = (names: Iterable<string>, code = "") => {
  const used = [...names];
  const families = sheetsFor(used);
  return [
    have,
    families.length > 0 && `Once, after that line, also \`${inTailwind(families)}\` (or \`${inScript(families)}\`), or what’s here has no styles.`,
    used.includes("toast") && !used.includes("Toaster") && "`toast` shows nothing until there’s one `<Toaster />` in the page, near the root.",
    code.includes('from "lucide-react"') && "The icons are from `lucide-react`; any others will do.",
  ].filter(Boolean).join(" ");
};
const importsOf = (code = "") => code.match(/import \{ ([^}]*) \} from "@bisel\/react"/)?.[1].split(", ") ?? [];
const byHand = "Colours, sizes and corners written by hand. Use the tokens: `bg-surface`, `text-ink`, `text-ink-2`, `border-line`, `text-title`, `rounded-card` (without Tailwind `var(--bisel-surface)` and so on). No hex and no `dark:`.";

/** What goes in a prompt, in the order an expert would say it. */
type Parts = { goal: string; code?: string; intro?: string; matters?: string[]; wrong?: string[]; check?: string[]; more: string[] };
const prompt = ({ goal, code, intro = "Start from this, which works as it is, and put this project’s own data and words in it:", matters = [], wrong = [], check = [], more }: Parts) =>
  [
    goal,
    haveFor(importsOf(code), code),
    code && `${intro}\n\n${fence(code, "tsx")}`,
    matters.length > 0 && `What matters here:\n${listed(matters)}`,
    wrong.length > 0 && `Easy to get wrong:\n${listed(wrong)}`,
    `It’s done when:\n${listed([...check, always])}`,
    `Everything it takes: ${more.join(", or ")}`,
  ].filter(Boolean).join("\n\n") + "\n";
const where = (address: string) => [`${local}/${fileOf(address, "package")}`, `${origin}${address}.md`];

const kebab = (name: string) => name.replace(/(?<=[a-z])(?=[A-Z])/g, "-").toLowerCase();
/** Which pages to read for what's used, by their files: a part is often on the page of the whole it belongs to. */
function pagesFor(names: Iterable<string>): string {
  const pages = new Map<string, string[]>();
  for (const name of names) {
    const slug = entryOf(name)?.slug;
    if (slug) pages.set(slug, [...(pages.get(slug) ?? []), name]);
  }
  const files = [...pages].map(([slug, names]) => `${slug}.md${names.some((name) => kebab(name) === slug) ? "" : ` (${names.join(", ")})`}`);
  return `Read about each part before you use it, in ${local}/components/ or at ${origin}/components/: ${files.join(", ")}.`;
}

/** What anybody knows needs no words, and what nobody has explained is only worth a line if its type is a list of words. */
const telling = ({ name, type, description }: PropInfo) => Boolean(description || type.startsWith('"')) && !/^(className|children|label|title|description|href|icon|onClick|aria-)/.test(name);
const short = (prop: PropInfo, name = prop.name) => propLine({ ...prop, name, description: first(prop.description, 2) });

/** The props some code uses of our components, which are the ones to explain beside it. */
function used(code: string, api: ApiInfo[]): Map<string, string> {
  const found = new Map<string, string>();
  (function visit(node: ts.Node) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const of = api.find((each) => each.name === node.tagName.getText());
      if (of) for (const each of node.attributes.properties) {
        const prop = ts.isJsxAttribute(each) ? of.props.find((one) => one.name === each.name.getText()) : undefined;
        if (prop && telling(prop)) found.set(prop.name, short(prop));
      }
    }
    ts.forEachChild(node, visit);
  })(ts.createSourceFile("example.tsx", code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
  return found;
}

/** What a component's prompt starts from: the least that works, or the one of its examples that its note says. */
function startOf(entry: Entry): string {
  const demos = readDemos(resolve(root, `site/demos/${entry.slug}.tsx`));
  const least = readExamples().get(leastOf(entry));
  return demos.find(({ name }) => name === notes[entry.slug]?.start)?.code ?? (least ? standing(least) : demos[0].code);
}

export function componentPrompt(entry: Entry): string {
  const note = notes[entry.slug];
  const api = readApi(drawnOf(entry));
  const code = startOf(entry);
  const named = (note?.props ?? []).map((name) => {
    const [component, prop] = name.includes(".") ? name.split(".") : [entry.exports[0], name];
    const found = api.find((each) => each.name === component)?.props.find((each) => each.name === prop);
    if (!found) throw new Error(`site/prompts/notes.ts: there’s no ${name} on ${entry.slug}`);
    return short(found, component === entry.exports[0] ? prop : `${component} ${prop}`);
  });
  // Those the code uses, and then what else there is, for as long as it's short.
  const here = used(code, api);
  const others = (api[0]?.props ?? []).filter((prop) => telling(prop) && !/^(id|ref|name|default[A-Z].*)$/.test(prop.name) && !here.has(prop.name)).map((prop) => short(prop));
  const calls = calledOf(entry).filter((name) => importsOf(code).includes(name)).map(describe).flatMap(({ name, signature, description, options }) =>
    // A page of nothing but calls has room to say what they do.
    api.length ? options.map((option) => short(option, `${name} ${option.name}`)) : [`\`${signature}\` ${tagged(first(description, 3))}`]);
  return prompt({
    goal: note?.goal ?? `Add this to the page: ${lower(entry.about)}`,
    code,
    matters: [...(named.length ? named : [...here.values(), ...others].slice(0, 7)), ...calls],
    wrong: [...(note?.mistakes.slice(0, 3) ?? []), byHand],
    check: note?.check,
    more: where(`/components/${entry.slug}`),
  });
}

export function examplePrompt(entry: Entry, demo: DemoInfo): string {
  const note = notes[entry.slug];
  const parts = importsOf(demo.code).filter((name) => entry.exports.includes(name) || calledOf(entry).includes(name));
  return prompt({
    goal: `Make this with Bisel’s ${parts.length ? parts.slice(0, 2).map((name) => `\`${name}\``).join(" and ") : entry.name.toLowerCase()}: ${lower(demo.title)}.${demo.caption ? ` ${demo.caption}` : ""}`,
    code: demo.code,
    matters: [...used(demo.code, readApi(drawnOf(entry))).values()].slice(0, 8),
    wrong: note?.mistakes.slice(0, 2),
    more: where(`/components/${entry.slug}`),
  });
}

export function effectPrompt({ calls, types = [], matters = [], page, ...rest }: Effect): string {
  const takes = calls.map(describe);
  const written = takes.flatMap(({ types }) => types).filter(({ name }, at, all) => types.includes(name) && all.findIndex((each) => each.name === name) === at);
  return prompt({
    ...rest,
    matters: [
      ...matters,
      // With few of them there's room for what each takes.
      ...takes.flatMap(({ signature, description, options }) => [`\`${signature}\` ${tagged(first(description, 2))}`, ...(calls.length < 4 ? options.filter(({ description }) => description).slice(0, 5).map((each) => `  ${propLine({ ...each, description: first(each.description, 2) })}`) : [])]),
      ...written.map(({ code, description }) => `\`${code.replace(/^type /, "").replace(/=\s*\|/, "=").replace(/\s+/g, " ").replace(/;$/, "")}\`${description ? ` ${first(description)}` : ""}`),
    ],
    more: where(page),
  });
}

/** Every component a sample is made of, from what it imports. */
export function madeOf(slug: string): string[] {
  const folder = resolve(root, "site/samples", slug);
  const found = new Set<string>();
  for (const name of readdirSync(folder, { recursive: true }) as string[]) {
    if (!/\.tsx?$/.test(name)) continue;
    for (const statement of parse(resolve(folder, name)).statements)
      if (ts.isImportDeclaration(statement) && (statement.moduleSpecifier as ts.StringLiteral).text === "@bisel/react" && statement.importClause?.namedBindings && ts.isNamedImports(statement.importClause.namedBindings))
        for (const each of statement.importClause.namedBindings.elements) if (!each.isTypeOnly && !statement.importClause.isTypeOnly) found.add((each.propertyName ?? each.name).text);
  }
  return [...found].sort();
}

/** The charts with a stylesheet of their own, by name. */
const big = () => entries.filter(({ exports }) => sheetsFor(exports).includes("charts")).map(({ exports }) => `\`${exports[0]}\``).join(", ");

export const setupPrompt = () => `Set Bisel up in this project. It’s a React component library, imported from "@bisel/react": tactile controls on the browser’s own dialogs and popovers, light and dark. Do all of it, then tell me what you changed.

1. Look first: which framework it is, whether React is 19 (it has to be), whether there’s Tailwind CSS 4, and which package manager. If the project is new and has no styles yet, add Tailwind CSS 4 first: Bisel’s examples lay things out with it. Tailwind 3 stops at Bisel’s styles, so if that’s what there is, ask me before you go on.
2. Install it.

${fence(install, "sh")}

   In Next.js that builds with webpack, as 15 does by itself, also put \`experimental: { optimizePackageImports: ["@bisel/react"] }\` in next.config, or a page brings all of the library for one import. In Astro, \`client:load\` and the like go on components of the project’s own, never on one of Bisel’s, for the same reason.

3. Add the styles, once. With Tailwind CSS 4, in the main stylesheet:

${fence(read("site/snippets/tailwind.css.txt"), "css")}

   Without it, where the app starts, and nothing else: \`import "@bisel/react/styles.css";\`

   What most apps use none of is in two more, for either. Add one when something needs it: \`@bisel/react/loud.css\` for docks, instruments, light and depth, and \`@bisel/react/charts.css\` for the big charts (${big()}). The page of a component says so, and the console does if it’s missing. An app with one thing from the loud side can have its file alone, such as \`@bisel/react/loud/dock.css\`.
4. Give the page its ground: \`min-h-dvh bg-canvas text-body text-ink\` on \`<body>\`, or without Tailwind \`background: var(--bisel-canvas); color: var(--bisel-ink); font-family: var(--bisel-font)\`. Styles of the project’s own in no layer win over Bisel’s, so take out what fights with it: from a new Next.js project all of app/globals.css but the imports, from a new Vite one src/index.css and src/App.css.
5. Put one \`<Toaster />\` near the root. If there’s a router, wrap the app so that links use it: \`<BiselProvider link={Link}>\`. With \`locale="es"\` everything it says is in Spanish.
6. It’s drawn for Geist and doesn’t bring it: \`npm install @fontsource-variable/geist\` and import it once, or set \`--bisel-font\` to the font there is.
7. In light and dark it follows the system. If people should be able to choose, put an \`<AppearanceToggle />\` where it’s seen, and \`appearanceScript\`, from "@bisel/react", in a script in the head. In Vite a plugin of your own does that, in vite.config.ts: \`{ name: "appearance", transformIndexHtml: () => [{ tag: "script", children: appearanceScript, injectTo: "head" }] }\`.
8. So that it’s used well from now on, add this to AGENTS.md, or to CLAUDE.md if that’s what there is:

${fence(block(), "md")}

To see that it works, put this on a page and look at it, then take it away:

${fence(read("site/snippets/first.tsx"), "tsx")}

It’s done when the button is raised and has the accent colour, pressing it shows a message at the bottom, dark mode turns the page dark, it type-checks, and the build passes.

What there is to use, by what you want to do: ${local}/index.md, or ${origin}/llms.txt
`;

/** For AGENTS.md or CLAUDE.md. Read in every session, so it's as short as it can be and still stop the usual mistakes. */
export const block = () => `## Interface

Made with Bisel: \`import { Button, Dialog } from "@bisel/react"\`. Use what it has before writing something of your own.

- What there is, by what you want to do: \`${local}/index.md\`
- Before using a component, read its page: \`${local}/components/<name>.md\`. A part is on the page of the whole it belongs to, and the first file says which.
- A name from another library (Sheet, Alert, DropdownMenu): \`${local}/guides/names.md\`

${ruleList()}`;

export const themePrompt = () => `Make this app look like this theme. It’s for Bisel, the React component library, and the whole of it is in one code: {{code}}

{{look}}

Do this:

1. Wear it on the root, so that everything follows. One of these, not both. In the stylesheet, after Bisel’s import:

${fence("{{css}}", "css")}

   Or, where React draws \`<html>\` (Next.js, Remix):

${fence(`import { themeStyle } from "@bisel/react";

<html lang="en" style={themeStyle("{{code}}")}>…</html>`, "tsx")}

2. Take out what would fight with it: colours written by hand, a theme of the project’s own, shadows and borders on things that have an edge already. Use the tokens in their place: \`bg-canvas\`, \`bg-surface\`, \`text-ink\`, \`text-ink-2\`, \`border-line\`, \`bg-accent text-on-accent\`, \`bg-accent-soft text-accent-ink\`, \`rounded-card\`. Without Tailwind they’re \`var(--bisel-canvas)\` and so on.
3. Leave the layout as it is. A theme is colours, edges, corners, shadows, letters and motion, not where things go.

${have}

Easy to get wrong:
- Setting it on a \`<div>\` inside the page. For all of the app it goes on \`<html>\`; for one part, on an element with \`className="bisel-theme"\`.
- More accent than it has. The accent is for what’s selected and what to do next, about a tenth of the screen.

It’s done when the page, its cards, its fields and its menus have all changed together, no colour written by hand is left, and words are easy to read in light and in dark.

How themes work: ${where("/docs/theming").join(", or ")}
`;

export const checkPrompt = () => makes.find(({ id }) => id === "check")!.prompt;

function agentsText(): string {
  return [
    `## Set it up\n\nPaste this in your agent, in your project. It installs it, adds the styles, and leaves a note for the next time.\n\n${fence(setupPrompt(), "md")}`,
    `## A note in your project\n\nFor AGENTS.md or CLAUDE.md. It’s what the setup above adds in its eighth step. Alone it’s [here](${origin}/prompts/note.md).`,
    `## A skill\n\n${fence(skillCommand, "sh", "From the package, for the version you have")}\n\n${fence(skillDownload, "sh", "Or from here")}`,
    `## Rules for an editor\n\n${editors.map(({ name, command }) => fence(command, "sh", name)).join("\n\n")}`,
    `## Prompts that make something whole\n\n${makes.map(({ id, name, about }) => `- [${name}](${origin}/prompts/make/${id}.md): ${about}`).join("\n")}`,
  ].join("\n\n");
}

// The skill, and rules for editors

export const skillCommand = "mkdir -p .claude/skills && cp -R node_modules/@bisel/react/dist/skill .claude/skills/bisel";
const skillFiles = () => ({ "SKILL.md": skill(), "names.md": namesFile(), "review.md": `${checkPrompt()}\n` });
export const skillDownload = `curl -fsSL --create-dirs -o ".claude/skills/bisel/#1" "${origin}/skill/{SKILL.md,names.md,review.md}"`;
const namesFile = () => `# What other libraries call things\n\n${names.map(({ group, names }) => `## ${group}\n\n${listed(names.map(({ theirs, ours, how }) => `${theirs}: ${[ours.map((name) => `\`${name}\``).join(", "), how].filter(Boolean).join(". ")}`))}`).join("\n\n")}\n`;
const skill = () => `---
name: bisel
description: Build and change React interfaces with the Bisel component library (imported from "@bisel/react"). Use it when a project depends on it, when asked for a page, a form, a table, a dialog, a theme or an effect in one, or when moving to Bisel from another library.
---

# Building with Bisel

1. Find what does it in the map: \`${local}/index.md\`. If you know its name from another library, look in [names.md](names.md).
2. Read that component’s page before using it: \`${local}/components/<name>.md\`. The map says which page a part is on (\`Swap\` is in \`reveal.md\`). It has the least that works, examples to start from, every prop, and what gets done wrong. Each is a few thousand tokens, so read the ones you need and not all of them.
3. Start from the example nearest to what’s wanted, and change its data and words.
4. Look at it: at 390 and 1280 pixels, in light and in dark. Then go through [review.md](review.md).

If those pages aren’t there, the package isn’t installed: \`${install}\`. The same pages are at ${origin}/llms.txt

## Ten rules

${ruleList()}

Also:

${listed(facts)}

## What makes a page look right

- One column of thought: a \`PageHeader\`, then what people came for, then the rest.
- Space does most of it. \`gap-6\` between sections, \`gap-4\` between cards, \`p-5\` inside one.
- Three sizes on a screen are enough: \`text-display\` once, \`text-title\` for headings, \`text-body\` for the rest, with \`text-small text-ink-2\` for second lines.
- Six parts page, three parts ink, one part colour. If it looks loud, count.
- Real words and figures, never “Lorem ipsum” or “Item 1”. Buttons say the verb: “Send quote”.
- Something for when there’s nothing (\`EmptyState\`), while it’s coming (\`Placeholder\`) and when it fails (\`Notice\` or \`error\`).
`;

/** For editors that read rules from a folder. */
export const editors = [
  { id: "cursor", name: "Cursor", file: "bisel.mdc", path: ".cursor/rules/bisel.mdc", head: `---\ndescription: How this project builds its interface, with Bisel\nglobs: "**/*.tsx"\nalwaysApply: false\n---\n\n` },
  { id: "copilot", name: "GitHub Copilot", file: "bisel.instructions.md", path: ".github/instructions/bisel.instructions.md", head: `---\napplyTo: "**/*.tsx"\n---\n\n` },
  { id: "windsurf", name: "Windsurf", file: "bisel.md", path: ".windsurf/rules/bisel.md", head: `---\ntrigger: glob\nglobs: "**/*.tsx"\n---\n\n` },
].map((each) => ({ ...each, command: `curl -fsSL --create-dirs -o ${each.path} ${origin}/rules/${each.file}` }));

// All of it

const page = ({ text }: { text: string }) => `${text.trim()}\n`;

function samplePages(link: (address: string) => string): Page[] {
  return samples.map(({ slug, name, kind, about }) => ({
    address: `/samples/${slug}`,
    name: `${name}: ${kind.toLowerCase()}`,
    about,
    text: `# ${name}\n\n> ${kind}. ${about}\n\nLook at it: ${origin}/samples/${slug}/\nRead it: ${repository}/tree/main/site/samples/${slug}\n\n## Made of\n\n${madeOf(slug).map((each) => linked(each, link)).join(", ")}\n\n## The prompt for something like it\n\n${fence(samplePrompt(slug), "md")}`,
  }));
}

export function samplePrompt(slug: string): string {
  const sample = samples.find((each) => each.slug === slug)!;
  const note = sampleNotes[slug];
  const parts = madeOf(slug).filter((name) => entryOf(name));
  return `${note?.goal ?? `Build a ${sample.kind.toLowerCase()} site: ${lower(sample.about)}`}

${haveFor(madeOf(slug))}

${note ? `What it is:\n${listed(note.shape)}\n\nWhat makes it good:\n${listed(note.good)}` : `It’s like ${sample.name}, one of Bisel’s samples: ${sample.about}`}

The look is a theme, on \`<html style={themeStyle("${themeCode(sample.look)}")}>\`. Everything else comes from the tokens: no hex, no \`dark:\`.

What it’s made of: ${parts.join(", ")}. ${pagesFor(parts)}

Make up the names, people and figures. Real words from the first draft, never “Item 1”.

It’s done when:
${listed([...(note?.check ?? []), "One thing on it is worth showing to someone, and what’s round it holds still.", always])}

The one it comes from: ${origin}/samples/${slug}/, and its source: ${repository}/tree/main/site/samples/${slug}
`;
}

/** Every prompt there is, by its address under /prompts. */
export function prompts(): Map<string, string> {
  const all = new Map<string, string>();
  all.set("start", setupPrompt());
  all.set("note", `${block()}\n`);
  all.set("theme", themePrompt());
  for (const { id, prompt } of makes) {
    const named = [...new Set([...prompt.matchAll(/`<?([A-Z]\w+)/g)].map(([, name]) => name))];
    all.set(`make/${id}`, `${prompt.replace("{{have}}", haveFor(named)).replace("{{pages}}", pagesFor(named)).trim()}\n`);
  }
  for (const effect of effects) all.set(`effects/${effect.id}`, effectPrompt(effect));
  for (const { slug } of samples) all.set(`samples/${slug}`, samplePrompt(slug));
  for (const entry of entries) {
    all.set(entry.slug, componentPrompt(entry));
    for (const demo of readDemos(resolve(root, `site/demos/${entry.slug}.tsx`))) all.set(`${entry.slug}/${demo.name.toLowerCase()}`, examplePrompt(entry, demo));
  }
  return all;
}

export function data() {
  const list = readExports();
  return {
    name: "@bisel/react",
    version,
    install,
    docs: origin,
    rules: rules.map(({ name, text }) => `${name} ${text}`),
    components: catalog.flatMap(({ group, entries }) => entries.flatMap((entry) => readApi(drawnOf(entry)).map((api) => ({
      name: api.name,
      group,
      page: `${origin}/components/${entry.slug}.md`,
      about: api.description || entry.about,
      ...(sheetsFor([api.name]).length && { styles: sheetsFor([api.name]).map((family) => `@bisel/react/${family}.css`) }),
      ...(entry.exports[0] === api.name && notes[entry.slug] && { use: notes[entry.slug].use }),
      example: readExamples().get(api.name)?.code,
      props: api.props.map(({ name, type, optional, initial, description }) => ({ name, type, ...(!optional && { needed: true }), ...(initial && { default: initial }), ...(description && { about: description }) })),
      ...(api.also && { also: api.also }),
      ...(api.types.length && { types: Object.fromEntries(api.types.map(({ name, code }) => [name, code])) }),
    })))),
    functions: functions.flatMap(({ id, names }) => names.map((name) => { const { signature, description, options } = describe(name); return { name, group: id, page: `${origin}/docs/functions.md`, signature, about: description, ...(options.length && { options: options.map(({ name, type, optional, initial, description }) => ({ name, type, ...(!optional && { needed: true }), ...(initial && { default: initial }), ...(description && { about: description }) })) }) }; })),
    types: list.filter(({ kind }) => kind === "type").map(({ name }) => name),
    elsewhere: names.flatMap(({ names }) => names),
  };
}

/** Everything the site serves beside its pages, by file. */
export function siteFiles(): Map<string, string> {
  const files = new Map<string, string>();
  const put = ({ address, ...rest }: Page) => void files.set(fileOf(address, "site")!, page(rest));
  const components = entries.map((entry) => componentPage(entry, "site"));
  const guidePages = guides.map((guide) => guidePage(guide, "site"));
  components.forEach(put);
  guidePages.forEach(put);
  samplePages(linker("samples/x.md", "site")).forEach(put);
  const index = linker("components.md", "site");
  const themed = samples.find(({ slug }) => slug === "shop")!;
  files.set("components.md", page({ text: `# Components\n\n> ${entries.length} pages of them, by what you want to do.\n\n${map(index).replace(/^###/gm, "##")}` }));
  files.set("samples.md", page({ text: `# Samples\n\n> Small finished sites made only of Bisel.\n\n${listed(samples.map(({ slug, name, kind, about }) => `[${name}](${index(`/samples/${slug}`)}), ${lower(kind)}: ${about}`))}` }));
  files.set("themes.md", page({ text: `# Themes\n\n> Make one at ${origin}/themes/ and take its code. Or take one of these.\n\n${table(["Sample", "Code"], samples.map(({ name, look }) => [name, `\`${themeCode(look)}\``]))}\n\n[How themes work](${index("/docs/theming")})\n\n## The prompt that puts one on\n\nWith ${themed.name}’s, as an example.\n\n${fence(fillTheme(themePrompt(), themed.look), "md")}` }));
  const text = llms("site");
  files.set("index.md", text);
  files.set("llms.txt", text);
  files.set("llms-full.txt", [text, ...[...guidePages.filter(({ address }) => !["/docs/agents", "/docs/speed"].includes(address)), ...components].map(({ address, text }) => `<!-- ${origin}${address}.md -->\n\n${text.replace(/\]\(([\w./-]+\.md(?:#[^)]*)?)\)/g, (_, to: string) => `](${origin}${posix.join(posix.dirname(address), to)})`)}`)].join("\n\n"));
  files.set("bisel.json", JSON.stringify(data()));
  for (const [id, text] of prompts()) files.set(`prompts/${id}.md`, text);
  for (const [name, text] of Object.entries(skillFiles())) files.set(`skill/${name}`, text);
  for (const { file, head } of editors) files.set(`rules/${file}`, `${head}${block()}\n`);
  return files;
}

// For the site's own pages

export const callsFor = (names: string[]) =>
  names.map((name) => {
    const info = describe(name);
    return { name, description: info.description, options: info.options, code: callOf(info, readExamples().get(name)) };
  });

/** What a component's page says beside its examples. */
export const beside = (entry: Entry) => {
  const note = notes[entry.slug];
  return {
    use: note?.use ?? null,
    instead: (note?.instead ?? []).map(([what, when]) => {
      const other = entryOf(what);
      return { when, name: other && other.slug === what && !other.exports.includes(what) ? other.exports[0] : what, slug: other && other.slug !== entry.slug ? other.slug : null };
    }),
    mistakes: note?.mistakes ?? [],
    know: note?.know ?? [],
    calls: callsFor(calledOf(entry)),
    access: note?.access ?? null,
    sheets: sheetsFor(entry.exports).map((family) => `import "@bisel/react/${family}.css";`),
  };
};

export const functionParts = () => functions.map(({ id, title, about, names }) => ({ id, title, about, calls: callsFor(names) }));

/** The address of what does something, for a link to it. */
const addressOf = (name: string) => {
  const entry = entryOf(name);
  return entry ? `/components/${entry.slug}` : functionNames.has(name) ? `/docs/functions#${name}` : null;
};
export const nameParts = () => names.map(({ group, names }) => ({ group, names: names.map(({ ours, ...name }) => ({ ...name, ours: ours.map((each) => ({ name: each, href: addressOf(each) })) })) }));

export const forPeople = () => {
  const pages = entries.map((entry) => tokens(componentPage(entry, "site").text)).sort((a, b) => a - b);
  return {
    version,
    setup: setupPrompt(),
    note: block(),
    skill: skillCommand,
    download: skillDownload,
    editors: editors.map(({ id, name, path, command }) => ({ id, name, path, command })),
    makes: makes.map(({ id, name, about }) => ({ id, name, about })),
    sizes: { index: tokens(llms("site")), page: pages[pages.length >> 1], full: tokens(siteFiles().get("llms-full.txt")!) },
  };
};

/** What goes in the package, under dist: the pages, and the skill. */
export function packageFiles(): Map<string, string> {
  const files = new Map<string, string>();
  for (const { address, ...rest } of [...entries.map((entry) => componentPage(entry, "package")), ...guides.filter(({ path }) => fileOf(path, "package")?.startsWith("guides/")).map((guide) => guidePage(guide, "package"))]) files.set(`docs/${fileOf(address, "package")}`, page(rest));
  files.set("docs/index.md", llms("package"));
  for (const [name, text] of Object.entries(skillFiles())) files.set(`skill/${name}`, text);
  return files;
}

/** The first line of the AGENTS.md that's only in the package, so that it's never taken for the repository's own. */
export const mark = "<!-- For whoever builds with Bisel. Made by scripts/agents.ts. -->";
export const packageAgents = () => `${mark}

# Building with Bisel

React components with a machined edge, version ${version}. Everything is imported from \`"@bisel/react"\`.

- **[dist/docs/index.md](dist/docs/index.md)**: what there is, by what you want to do. Start here.
- **dist/docs/components/\\<name\\>.md**: a page for each, with the least that works, examples, every prop and what gets done wrong. Read it before you use one.
- **[dist/docs/guides/names.md](dist/docs/guides/names.md)**: what other libraries call things. A Sheet is a Panel.
- **[dist/docs/guides/functions.md](dist/docs/guides/functions.md)**: themes, sound, effects, springs, dates.
- **[STYLE.md](STYLE.md)**: what a page made of it should follow.
- **[CHANGELOG.md](CHANGELOG.md)**: what’s different in each version, and what to change when you upgrade.
- **dist/skill**: a skill to copy into your project: \`${skillCommand}\`

## Ten rules

${ruleList()}

Also:

${listed(facts)}
`;

/** An example and where to read more, in the comment above each thing in a .d.ts, which is what an editor shows and an agent reads. */
export function annotate(text: string): string {
  const examples = readExamples();
  const source = ts.createSourceFile("types.d.ts", text, ts.ScriptTarget.Latest, true);
  const changes: { from: number; to: number; text: string }[] = [];
  for (const statement of source.statements) {
    const name = ts.isFunctionDeclaration(statement) ? statement.name?.text : ts.isVariableStatement(statement) ? statement.declarationList.declarations[0].name.getText() : undefined;
    const example = name ? examples.get(name) : undefined;
    if (!name || !example) continue;
    const entry = entryOf(name);
    const note = [
      ...(example.code === name ? [] : ["@example", ...example.code.replace(/\*\//g, "*\\/").split("\n")]),
      `@see ${local}/${entry ? `components/${entry.slug}` : "guides/functions"}.md`,
    ];
    const comments = ts.getJSDocCommentsAndTags(statement).filter(ts.isJSDoc);
    const comment = comments[comments.length - 1];
    const said = comment ? comment.getText().replace(/^\/\*\*\s?/, "").replace(/\s*\*\/$/, "").split("\n").map((line) => line.replace(/^\s*\* ?/, "")).filter((line, at, all) => line || (at > 0 && at < all.length - 1)) : [];
    const written = `/**\n${[...said, ...(said.length ? [""] : []), ...note].map((line) => ` * ${line}`.trimEnd()).join("\n")}\n */`;
    changes.push(comment ? { from: comment.getStart(), to: comment.end, text: written } : { from: statement.getStart(), to: statement.getStart(), text: `${written}\n` });
  }
  for (const { from, to, text: written } of changes.sort((a, b) => b.from - a.from)) text = text.slice(0, from) + written + text.slice(to);
  return text;
}
