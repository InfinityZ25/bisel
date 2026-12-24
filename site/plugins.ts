/*
 * The documentation reads the code: each demo's title and caption are its
 * JSDoc, its snippet is its own source, and the props tables come from the
 * component's types. Nothing is written twice, so nothing drifts.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { createCssVariablesTheme, createHighlighter, type Highlighter } from "shiki";
import ts from "typescript";
import type { Plugin } from "vite";

import { classes } from "../scripts/classes.js";
import { pure } from "../scripts/pure.js";
import type { Entry } from "./catalog.js";

export type DemoInfo = { name: string; title: string; caption: string; code: string; html: string };
export type PropInfo = { name: string; type: string; optional: boolean; description: string };
export type ApiInfo = { name: string; description: string; also: string | null; props: PropInfo[] };
export type PageInfo = { entry: Entry; demos: DemoInfo[]; api: ApiInfo[] };

const root = resolve(import.meta.dirname, "..");
const theme = createCssVariablesTheme({ name: "bisel", variablePrefix: "--code-", fontStyle: false });
let highlighter: Promise<Highlighter> | undefined;

export async function highlight(code: string, lang: string): Promise<string> {
  highlighter ??= createHighlighter({ themes: [theme], langs: ["tsx", "css", "bash", "html"] });
  return (await highlighter).codeToHtml(code, { lang, theme: "bisel", transformers: [{ pre(node) { delete node.properties.style; } }] });
}

const parse = (file: string) => ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const doc = (node: ts.Node) =>
  ts.getJSDocCommentsAndTags(node).filter(ts.isJSDoc).map((each) => ts.getTextOfJSDocComment(each.comment) ?? "").join("\n").replace(/\s*\n\s*/g, " ").replace(/(?<=\w)'(?=\w|\s)/g, "’").trim();
const exported = (node: ts.Statement) => ts.canHaveModifiers(node) && ts.getModifiers(node)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);

async function readDemos(file: string): Promise<DemoInfo[]> {
  const source = parse(file);
  const statements = source.statements;
  const imports = new Map<string, { from: string; type: boolean }>();
  const helpers = new Map<string, ts.Statement>();
  for (const statement of statements) {
    if (ts.isImportDeclaration(statement) && statement.importClause) {
      const from = (statement.moduleSpecifier as ts.StringLiteral).text;
      const names = statement.importClause.namedBindings;
      if (names && ts.isNamedImports(names)) for (const each of names.elements) imports.set(each.name.text, { from, type: each.isTypeOnly });
    } else if (!exported(statement)) {
      if (ts.isVariableStatement(statement)) for (const each of statement.declarationList.declarations) helpers.set(each.name.getText(), statement);
      else if (ts.isFunctionDeclaration(statement) || ts.isTypeAliasDeclaration(statement)) helpers.set(statement.name!.text, statement);
    }
  }
  const identifiers = (node: ts.Node, found = new Set<string>()) => {
    if (ts.isIdentifier(node)) found.add(node.text);
    ts.forEachChild(node, (child) => void identifiers(child, found));
    return found;
  };
  const demos: DemoInfo[] = [];
  for (const statement of statements) {
    if (!ts.isFunctionDeclaration(statement) || !exported(statement)) continue;
    // The snippet stands on its own: the imports and the data it uses, and nothing else.
    const used = identifiers(statement);
    const needed = new Set<ts.Statement>();
    const visit = (names: Set<string>) => {
      for (const name of names) {
        const helper = helpers.get(name);
        if (!helper || needed.has(helper)) continue;
        needed.add(helper);
        const more = identifiers(helper);
        more.forEach((each) => used.add(each));
        visit(more);
      }
    };
    visit(new Set(used));
    const modules = new Map<string, string[]>();
    for (const [name, { from, type }] of imports) if (used.has(name)) modules.set(from, [...(modules.get(from) ?? []), type ? `type ${name}` : name]);
    const lines = [...modules].map(([from, names]) => `import { ${names.join(", ")} } from "${from}";`);
    const text = (node: ts.Node) => source.text.slice(node.getStart(source), node.end);
    const parts = [lines.join("\n"), ...statements.filter((each) => needed.has(each)).map(text), text(statement)].filter(Boolean);
    const code = parts.join("\n\n");
    const [title, ...caption] = doc(statement).split(/(?<=[^.]\.)\s+/);
    demos.push({ name: statement.name!.text, title: (title ?? statement.name!.text).replace(/\.$/, ""), caption: caption.join(" "), code, html: await highlight(code, "tsx") });
  }
  return demos;
}

function readApi(names: string[]): ApiInfo[] {
  const folder = resolve(root, "src/components");
  const types = new Map<string, { node: ts.TypeAliasDeclaration; source: ts.SourceFile }[]>();
  /** The type a file means by a name: its own, or else the one that's exported. */
  const typeOf = (name: string, from?: ts.SourceFile) => {
    const all = types.get(name) ?? [];
    return all.find((each) => each.source === from) ?? all.find((each) => exported(each.node)) ?? all[0];
  };
  const functions = new Map<string, { node: ts.Node; source: ts.SourceFile; fn?: ts.FunctionDeclaration }>();
  for (const name of readdirSync(folder)) {
    const source = parse(resolve(folder, name));
    for (const statement of source.statements) {
      if (ts.isTypeAliasDeclaration(statement)) types.set(statement.name.text, [...(types.get(statement.name.text) ?? []), { node: statement, source }]);
      else if (ts.isFunctionDeclaration(statement) && exported(statement)) functions.set(statement.name!.text, { node: statement, source, fn: statement });
      else if (ts.isVariableStatement(statement) && exported(statement)) for (const each of statement.declarationList.declarations) functions.set(each.name.getText(), { node: statement, source });
    }
  }
  const gather = (node: ts.TypeNode, props: PropInfo[], also: Set<string>) => {
    if (ts.isTypeLiteralNode(node)) {
      for (const member of node.members) {
        if (!ts.isPropertySignature(member) || !member.type) continue;
        const description = doc(member);
        props.push({ name: member.name.getText().replace(/^"|"$/g, ""), type: member.type.getText().replace(/\s+/g, " "), optional: Boolean(member.questionToken), description });
      }
    } else if (ts.isIntersectionTypeNode(node)) node.types.forEach((each) => gather(each, props, also));
    else if (ts.isTypeReferenceNode(node)) {
      const name = node.typeName.getText();
      const target = typeOf(name, node.getSourceFile());
      if (target) gather(target.node.type, props, also);
      else if (name === "ComponentProps") also.add(`every prop of <${node.typeArguments![0].getText().replace(/"/g, "")}>`);
      else if (name === "HTMLAttributes") also.add("every prop of its element");
      else if ((name === "Omit" || name === "Pick") && node.typeArguments) {
        const inner: PropInfo[] = [];
        gather(node.typeArguments[0], inner, also);
        const keys = new Set([...node.typeArguments[1].getText().matchAll(/"([^"]+)"/g)].map((match) => match[1]));
        props.push(...inner.filter((prop) => keys.has(prop.name) === (name === "Pick")));
      }
    }
  };
  return names.map((name) => {
    const component = functions.get(name);
    if (!component) throw new Error(`No exported ${name} in src/components`);
    const props: PropInfo[] = [];
    const also = new Set<string>();
    const named = typeOf(`${name}Props`, component.source);
    if (named) gather(named.node.type, props, also);
    else {
      const type = component.fn?.parameters[0]?.type;
      if (type) gather(type, props, also);
    }
    const unique = [...new Map(props.map((prop) => [prop.name, prop])).values()];
    return { name, description: doc(component.node), also: also.size ? [...also].join(" and ") : null, props: unique.sort((a, b) => Number(a.optional) - Number(b.optional)) };
  });
}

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
      return `export const entry = ${JSON.stringify(entry)};\nexport const demos = ${JSON.stringify(await readDemos(file))};\nexport const api = ${JSON.stringify(readApi(entry.exports))};`;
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

/** A name from "bisel" or from Lucide, asked for from the very file it's in. */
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
    text.replace(/^(import|export) \{([^}]*)\} from "(bisel|lucide-react)";/gm, (_, verb: string, names: string, from: string) =>
      names.split(",").map((name) => name.trim()).filter((name) => name && !name.startsWith("type ")).map((name) => {
        const [first] = name.split(" ");
        return from === "bisel" ? `${verb} { ${name} } from ${JSON.stringify(found.get(first))};` : `${verb} { default as ${name.includes(" as ") ? name.split(" as ")[1] : name} } from ${JSON.stringify(icon.get(first))};`;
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
  return { groups: [{ name: (id: string, graph: Graph) => ((every ??= reach(graph)).has(id) ? "frame" : null) }] };
}

/**
 * The components from their sources, dressed as they're published: with class
 * names of their own, and their styles in a file site.css imports. While
 * developing, the names can still be read.
 */
export function bisel(): Plugin {
  const src = resolve(root, "src");
  const strict = Boolean(process.env.BISEL_STRICT);
  const direct = byFile();
  let made: Awaited<ReturnType<typeof classes>>;
  let long = false;
  const make = async () => {
    made = await classes({ long });
    mkdirSync(resolve(import.meta.dirname, ".bisel"), { recursive: true });
    writeFileSync(resolve(import.meta.dirname, ".bisel/components.css"), made.sheet);
  };
  return {
    name: "bisel",
    enforce: "pre",
    async configResolved(config) {
      long = config.command === "serve";
      if (!config.isProduction || config.command === "build") await make();
    },
    resolveId(id, importer) {
      if (id === "virtual:bisel-names") return "\0bisel-names";
      if (strict && /\/cn\.js$/.test(id) && importer?.startsWith(`${src}/`)) return resolve(root, "scripts/strict.ts");
    },
    load: (id) => (id === "\0bisel-names" ? `export default ${JSON.stringify(Object.fromEntries(made.names))}` : null),
    transform(text, id) {
      const file = id.split("?")[0];
      if (!/\.tsx?$/.test(file) || file.includes("node_modules")) return;
      // Asked for by file, a page is only given what it uses, and it can be seen what that is.
      if (!file.startsWith(`${src}/`)) return { code: direct(text), map: null };
      const name = file.slice(src.length + 1);
      return { code: pure(made.rename(text, name), name), map: null };
    },
    async handleHotUpdate({ file }) {
      if (file.startsWith(`${src}/`)) await make();
    },
  };
}
