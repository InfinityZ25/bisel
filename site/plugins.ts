/*
 * The documentation reads the code: each demo's title and caption are its
 * JSDoc, its snippet is its own source, and the props tables come from the
 * component's types. Nothing is written twice, so nothing drifts.
 */
import { readdirSync, readFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { createCssVariablesTheme, createHighlighter, type Highlighter } from "shiki";
import ts from "typescript";
import type { Plugin } from "vite";

export type DemoInfo = { name: string; title: string; caption: string; code: string; html: string };
export type PropInfo = { name: string; type: string; optional: boolean; description: string };
export type ApiInfo = { name: string; description: string; also: string | null; props: PropInfo[] };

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

/** import { demos, api } from "virtual:docs/button" */
export function docs(catalog: () => { slug: string; exports: string[] }[]): Plugin {
  return {
    name: "bisel-docs",
    resolveId: (id) => (id.startsWith(PREFIX) || id === "virtual:docs-index" ? `\0${id}` : undefined),
    async load(id) {
      if (id === "\0virtual:docs-index") return `export const loadInfo = { ${catalog().map(({ slug }) => `"${slug}": () => import("${PREFIX}${slug}")`).join(", ")} };`;
      if (!id.startsWith(`\0${PREFIX}`)) return;
      const slug = id.slice(PREFIX.length + 1);
      const entry = catalog().find((each) => each.slug === slug);
      if (!entry) throw new Error(`No component page called ${slug}`);
      const file = resolve(root, `site/demos/${slug}.tsx`);
      this.addWatchFile(file);
      return `export const demos = ${JSON.stringify(await readDemos(file))};\nexport const api = ${JSON.stringify(readApi(entry.exports))};`;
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
