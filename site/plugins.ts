/*
 * The documentation reads the code: each demo's title and caption are its
 * JSDoc, its snippet is its own source, and the props tables come from the
 * component's types. Nothing is written twice, so nothing drifts. What agents
 * read is made from the same (scripts/read.ts).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { createCssVariablesTheme, createHighlighter, type Highlighter } from "shiki";
import ts from "typescript";
import { runnerImport, type Plugin } from "vite";

import { classes } from "../scripts/classes.js";
import { parts, saysOf } from "../scripts/needs.js";
import { apart } from "./apart.js";
import { pure } from "../scripts/pure.js";
import { exported, parse, readApi, readDemos, type ApiInfo, type DemoInfo as Demo, type FunctionInfo } from "../scripts/read.js";
import type { Entry } from "./catalog.js";

export type { ApiInfo };
export type DemoInfo = Demo & { html: string };
/** Something else that would do, and when it's the better one. */
export type Instead = { when: string; name: string; /** Its page, unless it's on this one. */ slug: string | null };
export type PageInfo = { entry: Entry; demos: DemoInfo[]; api: (ApiInfo & { typed: string | null })[]; use: string | null; instead: Instead[]; mistakes: string[]; know: string[]; access: string | null; /** Functions that belong with it. */ calls: FunctionPart["calls"]; /** The stylesheets it needs beside the main one, each as the line that brings it. */ sheets: string[] };
export type FunctionPart = { id: string; title: string; about: string; calls: (Pick<FunctionInfo, "name" | "description" | "options"> & { html: string })[] };
export type NamePart = { group: string; names: { theirs: string; how?: string; ours: { name: string; href: string | null }[] }[] };
export type ForAgents = {
  version: string;
  setup: string;
  note: Highlighted;
  skill: Highlighted;
  download: Highlighted;
  editors: { id: string; name: string; path: string; code: Highlighted }[];
  makes: { id: string; name: string; about: string }[];
  /** How long each thing is, in tokens. */
  sizes: { index: number; page: number; full: number };
};
type Highlighted = { code: string; html: string };

const root = resolve(import.meta.dirname, "..");
const theme = createCssVariablesTheme({ name: "bisel", variablePrefix: "--code-", fontStyle: false });
let highlighter: Promise<Highlighter> | undefined;

export async function highlight(code: string, lang: string): Promise<string> {
  highlighter ??= createHighlighter({ themes: [theme], langs: ["tsx", "css", "bash", "html", "md"] });
  return (await highlighter).codeToHtml(code, { lang, theme: "bisel", transformers: [{ pre(node) { delete node.properties.style; } }] });
}

/** Calls with their code in colour. */
const lit = (calls: ReturnType<AgentSide["callsFor"]>): Promise<FunctionPart["calls"]> => Promise.all(calls.map(async ({ code, ...call }) => ({ ...call, html: await highlight(code, "tsx") })));

const PREFIX = "virtual:docs/";

/** import { demos, api, entry } from "virtual:docs/button". What every page has to know of the others, their names, is in "virtual:docs-index". */
export function docs(groups: { group: string; entries: Entry[] }[]): Plugin {
  const catalog = groups.flatMap(({ entries }) => entries);
  return {
    name: "bisel-docs",
    resolveId: (id) => (id.startsWith(PREFIX) || id === "virtual:docs-index" ? `\0${id}` : undefined),
    async load(id) {
      if (id === "\0virtual:docs-index")
        return `export const places = ${JSON.stringify(groups.map(({ group, entries }) => ({ group, entries: entries.map(({ slug, name }) => ({ slug, name })) })))};
export const loadInfo = { ${catalog.map(({ slug }) => `"${slug}": () => import("${PREFIX}${slug}")`).join(", ")} };`;
      if (!id.startsWith(`\0${PREFIX}`)) return;
      const slug = id.slice(PREFIX.length + 1);
      const entry = catalog.find((each) => each.slug === slug);
      if (!entry) throw new Error(`No component page called ${slug}`);
      const file = resolve(root, `site/demos/${slug}.tsx`);
      this.addWatchFile(file);
      const { beside, drawnOf } = await agentSide();
      const { calls, ...side } = beside(entry);
      const info: PageInfo = {
        entry,
        demos: await Promise.all(readDemos(file).map(async (demo) => ({ ...demo, html: await highlight(demo.code, "tsx") }))),
        api: await Promise.all(readApi(drawnOf(entry)).map(async ({ types, ...api }) => ({ ...api, types: [], typed: types.length ? await highlight(types.map(({ code }) => code).join("\n\n"), "tsx") : null }))),
        ...side,
        calls: await lit(calls),
      };
      return Object.entries(info).map(([name, value]) => `export const ${name} = ${JSON.stringify(value)};`).join("\n");
    },
  };
}

type AgentSide = typeof import("../scripts/agents.js");
let side: { at: number; module: Promise<AgentSide> } | undefined;
/**
 * What agents read, and what makes it. Brought in when it's asked for and not
 * with this file: everything it's made of would restart the server when it
 * changed. After a moment it's brought in anew, so it's never behind the sources.
 */
function agentSide(): Promise<AgentSide> {
  if (!side || performance.now() - side.at > 3000) side = { at: performance.now(), module: runnerImport<AgentSide>(resolve(root, "scripts/agents.ts")).then(({ module }) => module) };
  return side.module;
}

/**
 * Every page as Markdown beside itself, llms.txt, the prompts and the rest of
 * scripts/agents.ts: answered while developing, written when it's built. And
 * what the site's own pages say of it.
 */
export function agents(): Plugin {
  let client = false;
  return {
    name: "bisel-agents",
    configResolved: (config) => void (client = config.command === "build" && !config.build.ssr),
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const path = request.url?.split("?")[0] ?? "";
        if (!/\.(md|mdc|txt|json)$/.test(path) || !path.startsWith(server.config.base)) return next();
        try {
          const text = (await agentSide()).siteFiles().get(path.slice(server.config.base.length));
          if (text === undefined) return next();
          response.setHeader("content-type", `${path.endsWith(".json") ? "application/json" : path.endsWith(".txt") ? "text/plain" : "text/markdown"}; charset=utf-8`);
          response.end(text);
        } catch (error) {
          next(error);
        }
      });
    },
    resolveId: (id) => (["virtual:agents", "virtual:functions", "virtual:names"].includes(id) ? `\0${id}` : undefined),
    async load(id) {
      if (id === "\0virtual:functions") {
        const parts = (await agentSide()).functionParts();
        return `export default ${JSON.stringify(await Promise.all(parts.map(async ({ calls, ...part }) => ({ ...part, calls: await lit(calls) }))))};`;
      }
      if (id === "\0virtual:names") return `export default ${JSON.stringify((await agentSide()).nameParts())};`;
      if (id !== "\0virtual:agents") return;
      const { note, skill, download, editors, ...rest } = (await agentSide()).forPeople();
      const shown = async (code: string, lang: string): Promise<Highlighted> => ({ code, html: await highlight(code, lang) });
      const made: ForAgents = { ...rest, note: await shown(note, "md"), skill: await shown(skill, "bash"), download: await shown(download, "bash"), editors: await Promise.all(editors.map(async ({ command, ...editor }) => ({ ...editor, code: await shown(command, "bash") }))) };
      return `export default ${JSON.stringify(made)};`;
    },
    async generateBundle() {
      if (client) for (const [fileName, source] of (await agentSide()).siteFiles()) this.emitFile({ type: "asset", fileName, source });
    },
  };
}

/** import code from "./snippet.tsx?code": the file as highlighted text. CSS is kept as .css.txt, or Vite would apply it. */
export function code(): Plugin {
  return {
    name: "bisel-code",
    enforce: "pre",
    async load(id) {
      if (!id.endsWith("?code")) return;
      const file = id.slice(0, -5);
      const text = readFileSync(file, "utf8").trim();
      const lang = { tsx: "tsx", css: "css", sh: "bash", html: "html" }[basename(file).split(".")[1]] ?? "tsx";
      return `export default ${JSON.stringify({ code: text, html: await highlight(text, lang) })};`;
    },
  };
}

/** A name from "@bisel/react" or from Lucide, asked for from the very file it's in. */
function byFile() {
  const src = resolve(root, "src");
  const found = new Map<string, string>();
  for (const statement of parse(resolve(src, "index.ts")).statements) {
    if (!ts.isExportDeclaration(statement) || !statement.moduleSpecifier) continue;
    const at = resolve(src, (statement.moduleSpecifier as ts.StringLiteral).text.replace(/\.js$/, ""));
    const file = existsSync(`${at}.tsx`) ? `${at}.tsx` : `${at}.ts`;
    if (statement.exportClause && ts.isNamedExports(statement.exportClause)) for (const each of statement.exportClause.elements) found.set(each.name.text, file);
    else for (const each of parse(file).statements) {
      if (!exported(each)) continue;
      if (ts.isVariableStatement(each)) for (const one of each.declarationList.declarations) found.set(one.name.getText(), file);
      else if (ts.isFunctionDeclaration(each) || ts.isClassDeclaration(each)) found.set(each.name!.text, file);
    }
  }
  const icons = resolve(root, "node_modules/lucide-react/dist/esm");
  const icon = new Map<string, string>();
  for (const [, names, file] of readFileSync(resolve(icons, "lucide-react.mjs"), "utf8").matchAll(/^export \{([^}]*)\} from '(\.\/icons\/[^']+)';$/gm))
    for (const [, name] of names.matchAll(/default as (\w+)/g)) icon.set(name, resolve(icons, file));
  return (text: string) =>
    text.replace(/^(import|export) \{([^}]*)\} from "(@bisel\/react|lucide-react)";/gm, (_, verb: string, names: string, from: string) =>
      names.split(",").map((name) => name.trim()).filter((name) => name && !name.startsWith("type ")).map((name) => {
        const [first] = name.split(" ");
        return from === "@bisel/react" ? `${verb} { ${name} } from ${JSON.stringify(found.get(first))};` : `${verb} { default as ${name.includes(" as ") ? name.split(" as ")[1] : name} } from ${JSON.stringify(icon.get(first))};`;
      }).join(" "));
}

/**
 * What the site starts from, and all that imports, is on every page: one file
 * instead of fifty, each asked for and packed on its own. What only some pages
 * share is best left as it falls. Put together, each page gets the others' too.
 */
export function chunks(start: string) {
  type Graph = { getModuleInfo: (id: string) => { importedIds: string[] } | null };
  let every: Set<string> | undefined;
  const reach = (graph: Graph) => {
    const found = new Set([start]);
    for (const id of found) graph.getModuleInfo(id)?.importedIds.forEach((each) => found.add(each));
    // The start itself waits for the page, and the page for what's in here.
    found.delete(start);
    return found;
  };
  const apart = (id: string) => /\/\.bisel\/(?!components)([\w/-]+)\.css$/.exec(id)?.[1].replace("/", "-");
  return { groups: [{ name: (id: string, graph: Graph) => apart(id) ?? (!/\/lib\/say\/(loud|charts)\.ts$/.test(id) && (every ??= reach(graph)).has(id) ? "frame" : null) }] };
}

/**
 * The components from their sources, dressed as they're published: with class
 * names of their own, and their styles in a file site.css imports. The parts
 * most pages have none of come with the components they're for. While
 * developing, the names can still be read.
 */
export function bisel(): Plugin {
  const src = resolve(root, "src");
  const strict = Boolean(process.env.BISEL_STRICT);
  const direct = byFile();
  let made: Awaited<ReturnType<typeof classes>>;
  let long = false;
  let rest = "";
  let says: ReturnType<typeof saysOf>;
  const sheet = (name: string) => resolve(import.meta.dirname, `.bisel/${name}.css`);
  const make = async () => {
    made = await classes({ long });
    says = saysOf(parts());
    for (const [name, css] of Object.entries({ components: made.sheet, ...made.parts })) {
      mkdirSync(dirname(sheet(name)), { recursive: true });
      writeFileSync(sheet(name), css);
    }
  };
  return {
    name: "bisel",
    enforce: "pre",
    async configResolved(config) {
      long = config.command === "serve";
      if (!config.isProduction || config.command === "build") await make();
      const own = config.command === "build" ? await apart() : { rest: "", samples: "" };
      rest = own.rest;
      if (!config.isProduction || config.command === "build") writeFileSync(sheet("samples"), own.samples);
    },
    resolveId(id, importer) {
      if (id === "virtual:bisel-names") return "\0bisel-names";
      if (strict && /\/cn\.js$/.test(id) && importer?.startsWith(`${src}/`)) return resolve(root, "scripts/strict.ts");
    },
    load: (id) => (id === "\0bisel-names" ? `export default ${JSON.stringify(Object.fromEntries(made.names))}` : null),
    transform(text, id) {
      const file = id.split("?")[0];
      if (file === resolve(import.meta.dirname, "site.css")) return { code: text + rest, map: null };
      if (!/\.tsx?$/.test(file) || file.includes("node_modules")) return;
      // Asked for by file, a page is only given what it uses, and it can be seen what that is.
      if (!file.startsWith(`${src}/`)) return { code: direct(text), map: null };
      const name = file.slice(src.length + 1);
      return { code: says(text).map((part) => `import ${JSON.stringify(sheet(part))};\n`).join("") + pure(made.rename(text, name), name), map: null };
    },
    async handleHotUpdate({ file }) {
      if (file.startsWith(`${src}/`)) await make();
    },
  };
}
