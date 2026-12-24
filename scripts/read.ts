/*
 * Reads the sources for whoever writes about them: the site's pages, and the
 * ones for agents. What a component is for, its props with what they start as,
 * the types they mention, its examples, and everything that can be imported.
 * It's all in the code already, so nothing is written twice and nothing drifts.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import ts from "typescript";

export type DemoInfo = { name: string; title: string; caption: string; code: string };
export type PropInfo = { name: string; type: string; optional: boolean; description: string; /** What it is when it's left out. */ initial?: string };
export type TypeInfo = { name: string; description: string; code: string };
export type ApiInfo = { name: string; description: string; also: string | null; props: PropInfo[]; /** The types its props mention that aren't said in full there. */ types: TypeInfo[] };
export type FunctionInfo = { name: string; description: string; signature: string; options: PropInfo[]; types: TypeInfo[] };
export type ExportInfo = { name: string; file: string; kind: "component" | "function" | "constant" | "type" };

const root = resolve(import.meta.dirname, "..");

const kept = new Map<string, { at: number; source: ts.SourceFile }>();
/** Read again only when it has changed. */
export function parse(file: string): ts.SourceFile {
  const at = statSync(file).mtimeMs;
  const known = kept.get(file);
  if (known?.at === at) return known.source;
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, /x$/.test(file) ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  kept.set(file, { at, source });
  return source;
}
export const doc = (node: ts.Node) =>
  ts.getJSDocCommentsAndTags(node).filter(ts.isJSDoc).map((each) => ts.getTextOfJSDocComment(each.comment) ?? "").join("\n").replace(/\s*\n\s*/g, " ").replace(/(?<=\w)'(?=\w|\s)/g, "’").trim();
export const exported = (node: ts.Statement) => Boolean(ts.canHaveModifiers(node) && ts.getModifiers(node)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword));

/** Names that only say which part of something is meant: `height={2}`, `box.height`, `{ height: 2 }`. */
const isKey = (node: ts.Identifier) => {
  const { parent } = node;
  if (ts.isPropertyAccessExpression(parent) || ts.isJsxAttribute(parent) || ts.isPropertyAssignment(parent) || ts.isPropertySignature(parent)) return parent.name === node;
  return ts.isBindingElement(parent) && parent.propertyName === node;
};
const identifiers = (node: ts.Node, found = new Set<string>()) => {
  if (ts.isIdentifier(node) && !isKey(node)) found.add(node.text);
  ts.forEachChild(node, (child) => void identifiers(child, found));
  return found;
};

/** What the examples borrow from the site, in a few lines: from a file of the same name, or the one with a little of everything. */
const standins = (file: string) => {
  const own = resolve(root, "site/prompts/standins", `${basename(file)}.ts`);
  return parse(existsSync(own) ? own : resolve(root, "site/prompts/standins.tsx"));
};
const namesOf = (statement: ts.Statement) =>
  ts.isVariableStatement(statement) ? statement.declarationList.declarations.map((each) => each.name.getText()) : ts.isFunctionDeclaration(statement) || ts.isTypeAliasDeclaration(statement) ? [statement.name!.text] : [];

/** What a file brings in and keeps to itself, and a way to write any part of it out so that it stands on its own. */
export function standalone(source: ts.SourceFile) {
  const imports = new Map<string, { from: string; type: boolean }>();
  const helpers = new Map<string, ts.Statement>();
  /** From the site's own files, which aren't where the code will be: the stand-in, or else the thing itself. */
  const borrowed = new Set<ts.Statement>();
  const seen = new Set<ts.SourceFile>();
  const take = (file: ts.SourceFile) => {
    if (seen.has(file)) return;
    seen.add(file);
    const more: ts.SourceFile[] = [];
    for (const statement of file.statements) {
      if (ts.isImportDeclaration(statement) && statement.importClause) {
        const from = (statement.moduleSpecifier as ts.StringLiteral).text;
        const names = statement.importClause.namedBindings;
        if (!names || !ts.isNamedImports(names)) continue;
        if (!from.startsWith(".") || !/\/site\/(demos|parts)\//.test(file.fileName)) {
          const type = statement.importClause.phaseModifier === ts.SyntaxKind.TypeKeyword;
          for (const each of names.elements) if (!imports.has(each.name.text)) imports.set(each.name.text, { from, type: type || each.isTypeOnly });
        } else {
          const at = resolve(dirname(file.fileName), from.replace(/\.js$/, ""));
          const instead = standins(at);
          const there = new Set(instead.statements.filter(exported).flatMap(namesOf));
          more.push(names.elements.every((each) => there.has(each.name.text)) ? instead : parse(existsSync(`${at}.tsx`) ? `${at}.tsx` : `${at}.ts`));
        }
      } else if (file !== source || !exported(statement)) {
        if (file !== source) borrowed.add(statement);
        for (const name of namesOf(statement)) if (!helpers.has(name)) helpers.set(name, statement);
      }
    }
    more.forEach(take);
  };
  take(source);
  // With what's said above it, when it's borrowed: that's where it says what goes there instead.
  const text = (node: ts.Node) => node.getSourceFile().text.slice(node.getStart(undefined, borrowed.has(node as ts.Statement)), node.end).replace(/^((?:\/\*\*.*\*\/\n)?)export /, "$1");
  /** The imports and the data a part uses, and nothing else. */
  return (part: ts.Node) => {
    const used = identifiers(part);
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
    return { imports: lines.join("\n"), helpers: [...borrowed, ...source.statements].filter((each) => needed.has(each)).map(text), text: source.text.slice(part.getStart(source), part.end) };
  };
}

/** An example that reaches the edges of its box on the page fills its place anywhere else. */
const inPlace = (code: string) =>
  code.replace(/"([^"\n]*\bw-\[calc\(100%\+[\d.]+rem\)\][^"\n]*)"/g, (_, classes: string) => `"${["w-full", ...classes.split(" ").filter((each) => !/^(?:sm:)?(?:-m[xy]?-\d+|w-\[calc\(100%\+[\d.]+rem\)\])$/.test(each))].join(" ")}"`);

export function readDemos(file: string): DemoInfo[] {
  const source = parse(file);
  const alone = standalone(source);
  return source.statements.flatMap((statement) => {
    if (!ts.isFunctionDeclaration(statement) || !exported(statement)) return [];
    // The snippet stands on its own: the imports and the data it uses, and nothing else.
    const { imports, helpers, text } = alone(statement);
    const [title, ...caption] = doc(statement).split(/(?<=[^.]\.)\s+/);
    return [{ name: statement.name!.text, title: (title ?? statement.name!.text).replace(/\.$/, ""), caption: caption.join(" "), code: inPlace([imports, ...helpers, text].filter(Boolean).join("\n\n")) }];
  });
}

type Found<Node extends ts.Node = ts.Node> = { node: Node; source: ts.SourceFile; /** What takes the props, when it's a function. */ fn?: ts.FunctionLikeDeclaration };
type Library = { types: Map<string, Found<ts.TypeAliasDeclaration>[]>; values: Map<string, Found[]>; /** The types that go out by another name than their own. */ renamed: Map<ts.TypeAliasDeclaration, string> };

const fnOf = (node: ts.Expression | undefined): ts.FunctionLikeDeclaration | undefined => {
  if (!node) return;
  if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) return node;
  // memo(function Row() { … }), and what's said to be of some type.
  if (ts.isCallExpression(node)) return node.arguments.map((each) => fnOf(each)).find(Boolean);
  if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node)) return fnOf(node.expression);
};

let read: Library | undefined;
/** Everything that's declared at the top of a file of src. Read once for all that's asked in one go, and a whole build is one. */
function library(): Library {
  if (read) return read;
  const types: Library["types"] = new Map();
  const values: Library["values"] = new Map();
  const add = <Node extends ts.Node>(map: Map<string, Found<Node>[]>, name: string, found: Found<Node>) => void map.set(name, [...(map.get(name) ?? []), found]);
  // What's in a folder of its own comes last: where two have a name, the one nearer the top is meant.
  const inside = (name: string) => name.split("/").length;
  for (const folder of ["components", "lib"])
    for (const name of (readdirSync(resolve(root, "src", folder), { recursive: true }) as string[]).sort((one, other) => inside(one) - inside(other))) {
      if (!/\.tsx?$/.test(name)) continue;
      const source = parse(resolve(root, "src", folder, name));
      for (const statement of source.statements) {
        if (ts.isTypeAliasDeclaration(statement)) add(types, statement.name.text, { node: statement, source });
        else if (ts.isFunctionDeclaration(statement) && exported(statement) && statement.name) add(values, statement.name.text, { node: statement, source, fn: statement });
        else if (ts.isVariableStatement(statement) && exported(statement)) for (const each of statement.declarationList.declarations) add(values, each.name.getText(), { node: statement, source, fn: fnOf(each.initializer) });
      }
    }
  const renamed: Library["renamed"] = new Map();
  const index = parse(resolve(root, "src/index.ts"));
  for (const statement of index.statements) {
    if (!ts.isExportDeclaration(statement) || !statement.exportClause || !ts.isNamedExports(statement.exportClause)) continue;
    for (const { name, propertyName } of statement.exportClause.elements) {
      const target = propertyName && types.get(propertyName.text)?.find(({ source }) => within(source, resolve(root, "src", (statement.moduleSpecifier as ts.StringLiteral).text)));
      if (!target) continue;
      renamed.set(target.node, name.text);
      add(types, name.text, target);
    }
  }
  setImmediate(() => (read = undefined));
  return (read = { types, values, renamed });
}
/** Whether a file is the one an import means, which says .js. */
const within = (source: ts.SourceFile, at: string) => source.fileName.replace(/\.tsx?$/, "") === at.replace(/\.js$/, "");

/** A name means the file's own, or else the one that's exported. */
const best = <Node extends ts.Node>(all: Found<Node>[] | undefined, from?: ts.SourceFile) =>
  all?.find((each) => each.source === from) ?? all?.find((each) => exported(each.node as unknown as ts.Statement)) ?? all?.[0];

/** The type a file means by a name: its own, the one it brings in from another file, or the one everybody can have. */
function typeOf(name: string, lib: Library, from: ts.SourceFile) {
  for (const statement of from.statements) {
    if (!ts.isImportDeclaration(statement) || !statement.importClause?.namedBindings || !ts.isNamedImports(statement.importClause.namedBindings)) continue;
    const each = statement.importClause.namedBindings.elements.find((one) => one.name.text === name);
    const there = each && lib.types.get((each.propertyName ?? each.name).text)?.find(({ source }) => within(source, resolve(dirname(from.fileName), (statement.moduleSpecifier as ts.StringLiteral).text)));
    if (there) return there;
  }
  return best(lib.types.get(name), from);
}

/** Whether a name is only a gap in the declaration it's in: the Row of Table<Row>. */
function isGap(node: ts.TypeReferenceNode) {
  const name = node.typeName.getText();
  for (let at: ts.Node | undefined = node; at; at = at.parent) if ((at as ts.TypeAliasDeclaration).typeParameters?.some((each) => each.name.text === name)) return true;
  return false;
}
/** What a name stands for where it's written, if it's one of ours. */
const meant = (node: ts.TypeReferenceNode, lib: Library) => (ts.isIdentifier(node.typeName) && !isGap(node) ? typeOf(node.typeName.text, lib, node.getSourceFile()) : undefined);

const tidy = (text: string) => text.replace(/\/\*\*?[\s\S]*?\*\//g, "").replace(/\s+/g, " ").replace(/^\| /, "").trim();
const simple = (node: ts.TypeNode): boolean =>
  ts.isLiteralTypeNode(node) || [ts.SyntaxKind.StringKeyword, ts.SyntaxKind.NumberKeyword, ts.SyntaxKind.BooleanKeyword, ts.SyntaxKind.UndefinedKeyword].includes(node.kind) || (ts.isUnionTypeNode(node) && node.types.every(simple));

/** A type as it's written, with the names that only stand for a few words or numbers said in full. The other names it mentions go in `mentioned`. */
function said(node: ts.TypeNode, lib: Library, mentioned: Set<string>): string {
  const swaps: { from: number; to: number; text: string }[] = [];
  (function visit(at: ts.Node) {
    if (ts.isTypeReferenceNode(at)) {
      const target = meant(at, lib);
      if (target && !target.node.typeParameters) {
        const full = tidy(target.node.type.getText());
        if (simple(target.node.type) && full.length < 120) {
          const array = ts.isArrayTypeNode(at.parent) && target.node.type.kind === ts.SyntaxKind.UnionType;
          swaps.push({ from: at.getStart(), to: at.end, text: array ? `(${full})` : full });
          return;
        }
      }
      const known = target && lib.renamed.get(target.node);
      if (known) swaps.push({ from: at.typeName.getStart(), to: at.typeName.end, text: known });
      if (target) mentioned.add(known ?? at.typeName.getText());
    }
    ts.forEachChild(at, visit);
  })(node);
  const start = node.getStart();
  let text = node.getText();
  for (const { from, to, text: full } of swaps.reverse()) text = text.slice(0, from - start) + full + text.slice(to - start);
  return tidy(text);
}

/** What the arguments start as: `size = "md"` in the function's own list. */
function initials(fn: ts.FunctionLikeDeclaration | undefined, at = 0): Map<string, string> {
  // A name for something small that the file keeps says nothing outside it: NONE is [].
  const kept = (node: ts.Expression): string => {
    if (ts.isAsExpression(node)) return kept(node.expression);
    const own = ts.isIdentifier(node) && /^[A-Z_]+$/.test(node.text) ? node.getSourceFile().statements.filter(ts.isVariableStatement).flatMap((each) => [...each.declarationList.declarations]).find((each) => each.name.getText() === node.text)?.initializer : undefined;
    return own ? kept(own) : node.getText();
  };
  const found = new Map<string, string>();
  const name = fn?.parameters[at]?.name;
  if (name && ts.isObjectBindingPattern(name))
    for (const each of name.elements) {
      const from = (each.propertyName ?? each.name).getText().replace(/^"|"$/g, "");
      const text = each.initializer && kept(each.initializer).replace(/\s+/g, " ");
      if (text && text.length < 40 && !/=>|^en\.|^t\./.test(text)) found.set(from, text);
    }
  return found;
}

/** What's in a list of words, which is what a type that's made from it means. */
function valuesOf(name: string, lib: Library): string | undefined {
  const node = best(lib.values.get(name))?.node;
  const written = node && ts.isVariableStatement(node) ? node.declarationList.declarations.find((each) => each.name.getText() === name)?.initializer : undefined;
  const list = written && ts.isAsExpression(written) ? written.expression : written;
  if (list && ts.isArrayLiteralExpression(list) && list.elements.every(ts.isStringLiteral)) return list.elements.map((each) => each.getText()).join(" | ");
}

/** The types a component's props mention, and what those mention, as they're written. Further in than that is how it's made, unless it's short. */
function explain(names: Set<string>, lib: Library, from: ts.SourceFile, seen = new Set<string>(), depth = 1): TypeInfo[] {
  return [...names].flatMap((name) => {
    if (seen.has(name)) return [];
    seen.add(name);
    const target = typeOf(name, lib, from);
    if (!target) return [];
    const more = new Set<string>();
    const renames = new Map(lib.renamed.has(target.node) ? [[target.node.name.text, lib.renamed.get(target.node)!]] : []);
    (function visit(at: ts.Node) {
      if (ts.isTypeReferenceNode(at)) {
        const other = meant(at, lib);
        const known = other && lib.renamed.get(other.node);
        if (known) renames.set(at.typeName.getText(), known);
        if (other) more.add(known ?? at.typeName.getText());
      }
      ts.forEachChild(at, visit);
    })(target.node.type);
    const text = [...renames].reduce((said, [name, known]) => said.replace(new RegExp(`(?<=[:<|(=,] ?|type )${name}\\b(?!:)`, "g"), known), target.node.getText().replace(/^export /, "")).replace(/\(typeof (\w+)\)\[number\]/g, (written, list) => valuesOf(list, lib) ?? written);
    // A shader or a table of a hundred lines says nothing to whoever only passes it on.
    if (text.length > 2400 || (depth > 2 && text.length > 120)) return [];
    return [{ name, description: doc(target.node), code: text }, ...explain(more, lib, target.source, seen, depth + 1)];
  });
}

function gather(node: ts.TypeNode, props: PropInfo[], also: Set<string>, lib: Library, mentioned: Set<string>) {
  if (ts.isTypeLiteralNode(node)) {
    for (const member of node.members) {
      if (!ts.isPropertySignature(member) || !member.type) continue;
      props.push({ name: member.name.getText().replace(/^"|"$/g, ""), type: said(member.type, lib, mentioned), optional: Boolean(member.questionToken), description: doc(member) });
    }
  } else if (ts.isIntersectionTypeNode(node)) node.types.forEach((each) => gather(each, props, also, lib, mentioned));
  else if (ts.isParenthesizedTypeNode(node)) gather(node.type, props, also, lib, mentioned);
  else if (ts.isUnionTypeNode(node)) {
    // One shape or another: what isn't in all of them can be left out in some.
    const all = node.types.map((each) => {
      const own: PropInfo[] = [];
      gather(each, own, also, lib, mentioned);
      return own;
    });
    for (const own of all) for (const prop of own) props.push({ ...prop, optional: prop.optional || !all.every((other) => other.some((each) => each.name === prop.name && !each.optional)) });
  } else if (ts.isTypeReferenceNode(node)) {
    const name = node.typeName.getText();
    const target = meant(node, lib);
    if (target) gather(target.node.type, props, also, lib, mentioned);
    else if (name === "ComponentProps") also.add(`every prop of <${node.typeArguments![0].getText().replace(/"/g, "")}>`);
    else if (name === "HTMLAttributes") also.add("every prop of its element");
    else if ((name === "Omit" || name === "Pick" || name === "Partial" || name === "Readonly") && node.typeArguments) {
      const inner: PropInfo[] = [];
      // What's picked is all there is of it: the element's own props aren't among it.
      gather(node.typeArguments[0], inner, name === "Pick" ? new Set() : also, lib, mentioned);
      const keys = node.typeArguments[1] ? new Set([...node.typeArguments[1].getText().matchAll(/"([^"]+)"/g)].map((match) => match[1])) : null;
      props.push(...(keys ? inner.filter((prop) => keys.has(prop.name) === (name === "Pick")) : inner.map((prop) => ({ ...prop, optional: name === "Partial" || prop.optional }))));
    }
  }
}
const unique = (props: PropInfo[], initial: Map<string, string>) =>
  [...new Map(props.map((prop) => [prop.name, initial.has(prop.name) ? { ...prop, initial: initial.get(prop.name) } : prop])).values()].sort((a, b) => Number(a.optional) - Number(b.optional));

export function readApi(names: string[]): ApiInfo[] {
  const lib = library();
  return names.map((name) => {
    const component = best(lib.values.get(name));
    if (!component) throw new Error(`No exported ${name} in src/components`);
    const props: PropInfo[] = [];
    const also = new Set<string>();
    const mentioned = new Set<string>();
    const type = typeOf(`${name}Props`, lib, component.source)?.node.type ?? component.fn?.parameters[0]?.type;
    if (type) gather(type, props, also, lib, mentioned);
    return { name, description: doc(component.node), also: also.size ? [...also].join(" and ") : null, props: unique(props, initials(component.fn)), types: explain(mentioned, lib, component.source) };
  });
}

const kindOf = (node: ts.Expression | undefined) => (!node ? "unknown" : ts.isNumericLiteral(node) ? "number" : ts.isStringLiteral(node) ? "string" : [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword].includes(node.kind) ? "boolean" : "unknown");

/** A function that has others on it, as toast.good is on toast: the one itself, and those by name. */
function withOthers(written: ts.Expression | undefined, source: ts.SourceFile) {
  if (!written || !ts.isCallExpression(written) || written.expression.getText() !== "Object.assign") return;
  const [of, others] = written.arguments;
  const itself = source.statements.find((each): each is ts.FunctionDeclaration => ts.isFunctionDeclaration(each) && each.name?.text === of.getText());
  return itself && ts.isObjectLiteralExpression(others) ? { itself, others: others.properties } : undefined;
}

/** Functions, hooks and values: how they're called and what goes in. */
export function readFunctions(names: string[]): FunctionInfo[] {
  const lib = library();
  return names.map((name) => {
    const found = best(lib.values.get(name));
    if (!found) throw new Error(`No exported ${name} in src`);
    const { node, source } = found;
    const mentioned = new Set<string>();
    const options: PropInfo[] = [];
    const own = ts.isVariableStatement(node) ? node.declarationList.declarations.find((each) => each.name.getText() === name) : undefined;
    const group = withOthers(own?.initializer, source);
    const fn = found.fn ?? group?.itself;
    let signature = own?.type ? `${name}: ${said(own.type, lib, mentioned)}` : name;
    if (fn) {
      const given = fn.parameters.map((parameter, at) => {
        const picked = ts.isObjectBindingPattern(parameter.name);
        const optional = parameter.questionToken || parameter.initializer ? "?" : "";
        // Options are listed one by one, each with what it starts as.
        if (picked && parameter.type) {
          const props: PropInfo[] = [];
          gather(parameter.type, props, new Set(), lib, mentioned);
          options.push(...unique(props, initials(fn, at)));
        }
        // An object that's handed on whole is listed all the same.
        const whole = !picked && parameter.type && parameter.name.getText() === "options";
        if (whole) {
          const props: PropInfo[] = [];
          gather(parameter.type!, props, new Set(), lib, mentioned);
          options.push(...unique(props, new Map()));
        }
        const type = parameter.type ? said(parameter.type, lib, picked || whole ? new Set() : mentioned) : kindOf(parameter.initializer);
        const start = parameter.initializer && !picked ? ` = ${parameter.initializer.getText()}` : "";
        return `${parameter.dotDotDotToken ? "..." : ""}${picked ? "options" : parameter.name.getText()}${start ? "" : optional}: ${picked && type.startsWith("{") ? `{ ${options.map((each) => `${each.name}${each.optional ? "?" : ""}`).join(", ")} }` : type}${start}`;
      });
      const generic = fn.typeParameters?.length ? `<${fn.typeParameters.map((each) => (each.constraint && !each.default ? `${each.name.text} extends ${said(each.constraint, lib, mentioned)}` : tidy(each.getText()))).join(", ")}>` : "";
      signature = `${name}${generic}(${given.join(", ")})${fn.type ? `: ${said(fn.type, lib, mentioned)}` : ""}`;
      for (const each of group?.others ?? []) {
        const other = ts.isMethodDeclaration(each) ? each : ts.isPropertyAssignment(each) ? fnOf(each.initializer) : undefined;
        if (!other) continue;
        const takes = other.parameters.map((one) => `${one.name.getText()}${one.questionToken || one.initializer ? "?" : ""}${one.type ? `: ${said(one.type, lib, one.name.getText() === "options" ? new Set() : mentioned)}` : ""}`).join(", ");
        // One that only calls the first gives back what that does.
        const back = other.type ?? (other.body && ts.isCallExpression(other.body) && other.body.expression.getText() === group!.itself.name!.text ? fn.type : undefined);
        signature += `\n${name}.${each.name!.getText()}(${takes}): ${back ? said(back, lib, mentioned) : "void"}${doc(each) ? ` // ${doc(each)}` : ""}`;
      }
    }
    return { name, description: doc(node), signature, options, types: explain(mentioned, lib, source) };
  });
}

/** Every name the package gives, and which kind of thing it is. */
export function readExports(): ExportInfo[] {
  const src = resolve(root, "src");
  const list: ExportInfo[] = [];
  const kindOf = (node: ts.Node, name: string, file: string): ExportInfo["kind"] => {
    if (ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node)) return "type";
    const fn = ts.isFunctionDeclaration(node) ? node : ts.isVariableStatement(node) ? fnOf(node.declarationList.declarations.find((each) => each.name.getText() === name)?.initializer) : undefined;
    return /^[A-Z]/.test(name) && /x$/.test(file) ? "component" : fn ? "function" : "constant";
  };
  for (const statement of parse(resolve(src, "index.ts")).statements) {
    if (!ts.isExportDeclaration(statement) || !statement.moduleSpecifier) continue;
    const at = resolve(src, (statement.moduleSpecifier as ts.StringLiteral).text.replace(/\.js$/, ""));
    const file = existsSync(`${at}.tsx`) ? `${at}.tsx` : `${at}.ts`;
    const declared = new Map<string, ts.Node>();
    const take = (path: string) => {
      for (const each of parse(path).statements) {
        if (ts.isExportDeclaration(each) && each.moduleSpecifier && each.exportClause && ts.isNamedExports(each.exportClause)) {
          // Passed on from another file.
          const other = resolve(dirname(path), (each.moduleSpecifier as ts.StringLiteral).text.replace(/\.js$/, ""));
          const from = parse(existsSync(`${other}.tsx`) ? `${other}.tsx` : `${other}.ts`);
          for (const one of each.exportClause.elements) {
            const node = from.statements.find((it) => (ts.isFunctionDeclaration(it) || ts.isTypeAliasDeclaration(it)) ? it.name?.text === (one.propertyName ?? one.name).text : ts.isVariableStatement(it) && it.declarationList.declarations.some((it) => it.name.getText() === (one.propertyName ?? one.name).text));
            if (node) declared.set(one.name.text, node);
          }
          continue;
        }
        if (!exported(each)) continue;
        if (ts.isVariableStatement(each)) for (const one of each.declarationList.declarations) declared.set(one.name.getText(), each);
        else if ((ts.isFunctionDeclaration(each) || ts.isTypeAliasDeclaration(each) || ts.isInterfaceDeclaration(each) || ts.isClassDeclaration(each)) && each.name) declared.set(each.name.text, each);
      }
    };
    take(file);
    const wanted = statement.exportClause && ts.isNamedExports(statement.exportClause) ? statement.exportClause.elements.map((each) => each.name.text) : [...declared.keys()];
    for (const name of wanted) {
      const node = declared.get(name);
      list.push({ name, file: file.slice(root.length + 1), kind: node ? kindOf(node, name, file) : /^[A-Z]/.test(name) ? "type" : "constant" });
    }
  }
  return list;
}
