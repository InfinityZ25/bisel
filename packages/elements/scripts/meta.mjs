/*
 * What every component of Bisel takes, read from its TypeScript types: which
 * props are words, numbers, yes or no, things to draw (slots), things that
 * happen (events), functions and data; which come in pairs that go both ways;
 * what native element it passes the rest on to; and what its handle can do.
 * Writes src/meta.json, which the generic host is given.
 *
 *     node scripts/meta.mjs            # npm run meta
 *     node scripts/meta.mjs --check    # says whether it still is what the types say, and what isn't
 */
import ts from "typescript";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const repo = resolve(process.env.BISEL ?? resolve(import.meta.dirname, "../../.."));
const config = ts.parseJsonConfigFileContent(ts.readConfigFile(`${repo}/tsconfig.build.json`, ts.sys.readFile).config, ts.sys, repo);
const program = ts.createProgram([`${repo}/src/index.ts`], { ...config.options, noEmit: true });
const checker = program.getTypeChecker();
const index = checker.getSymbolAtLocation(program.getSourceFile(`${repo}/src/index.ts`));

const kebab = (name) => name.replace(/([a-z\d])([A-Z])/g, "$1-$2").replace(/([A-Z])([A-Z][a-z])/g, "$1-$2").toLowerCase();
const inSource = (symbol) => symbol.declarations?.some((each) => each.getSourceFile().fileName.startsWith(`${repo}/src/`));

const NODE = /\b(ReactNode|ReactElement|JSX\.Element)\b/;
function kindOf(type, name) {
  const plain = checker.getNonNullableType(type);
  const text = checker.typeToString(plain, undefined, ts.TypeFormatFlags.NoTruncation);
  const parts = plain.isUnion() ? plain.types : [plain];
  if (parts.some((each) => each.getCallSignatures().length)) {
    if (/^on[A-Z]/.test(name)) return "event";
    const back = parts.flatMap((each) => each.getCallSignatures()).map((each) => checker.typeToString(each.getReturnType()));
    return back.some((each) => NODE.test(each)) ? "draw" : "function";
  }
  if (/^ReactNode$|ReactElement|^Element$/.test(text) || type.aliasSymbol?.name === "ReactNode" || (parts.length > 5 && /ReactPortal|ReactElement/.test(text))) return "node";
  if (parts.every((each) => each.flags & ts.TypeFlags.BooleanLike)) return "boolean";
  if (parts.every((each) => each.flags & ts.TypeFlags.NumberLike)) return "number";
  if (parts.every((each) => each.flags & (ts.TypeFlags.StringLike | ts.TypeFlags.TemplateLiteral))) return "string";
  if (parts.every((each) => each.flags & (ts.TypeFlags.StringLike | ts.TypeFlags.NumberLike | ts.TypeFlags.BooleanLike | ts.TypeFlags.BigIntLike))) return "mixed";
  return "data";
}
/** Whether what's in it has things to draw or functions that draw, however deep: rows, columns, items. */
function carriesNodes(type, seen = new Set(), depth = 0) {
  if (seen.has(type) || depth > 4) return false;
  seen.add(type);
  const plain = checker.getNonNullableType(type);
  if (plain.isUnion()) return plain.types.some((each) => carriesNodes(each, seen, depth));
  const element = checker.getIndexTypeOfType(plain, ts.IndexKind.Number);
  if (element) return carriesNodes(element, seen, depth + 1);
  return checker.getPropertiesOfType(plain).filter(inSource).some((each) => {
    const kind = kindOf(checker.getTypeOfSymbol(each), each.name);
    return kind === "node" || kind === "draw" || (kind === "data" && carriesNodes(checker.getTypeOfSymbol(each), seen, depth + 1));
  });
}

/**
 * The handlers a file looks at to know what to be, and not only to call: with
 * onRemove a tag has a cross. An element can't always say it has them, since
 * someone may be listening further up, so they're only given when it's sure.
 */
const looked = new Map();
function askedFor(file) {
  if (looked.has(file)) return looked.get(file);
  const names = new Set();
  const { SyntaxKind: K } = ts;
  (function visit(node) {
    if (ts.isIdentifier(node) && /^on[A-Z]/.test(node.text)) {
      const it = ts.isPropertyAccessExpression(node.parent) && node.parent.name === node ? node.parent : node;
      const { parent } = it;
      const asks =
        (ts.isPrefixUnaryExpression(parent) && parent.operator === K.ExclamationToken) ||
        (ts.isBinaryExpression(parent) && [K.AmpersandAmpersandToken, K.BarBarToken, K.EqualsEqualsEqualsToken, K.ExclamationEqualsEqualsToken].includes(parent.operatorToken.kind)) ||
        ((ts.isConditionalExpression(parent) || ts.isIfStatement(parent)) && (parent.condition === it || parent.expression === it)) ||
        (ts.isCallExpression(parent) && parent.expression.getText() === "Boolean");
      if (asks) names.add(node.text);
    }
    ts.forEachChild(node, visit);
  })(file);
  looked.set(file, names);
  return names;
}

/** What a ref gives that isn't an element: a gauge can nudge, a vessel can be stirred. */
function functionsOf(ref) {
  // A ref is an object with the thing in it, or a function that's given it.
  const holds = checker.getNonNullableType(ref).types.map((each) => each.getProperty("current")).find(Boolean);
  return checker.getPropertiesOfType(checker.getNonNullableType(checker.getTypeOfSymbol(holds))).map((each) => each.name);
}

const found = {};
for (const exported of checker.getExportsOfModule(index)) {
  if (!/^[A-Z]/.test(exported.name)) continue;
  const symbol = exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
  if (!symbol.valueDeclaration) continue;
  const [signature] = checker.getTypeOfSymbol(symbol).getCallSignatures();
  if (!signature) continue;
  const file = symbol.valueDeclaration.getSourceFile().fileName.slice(`${repo}/src/`.length).replace(/\.tsx?$/, ".js");
  const props = signature.parameters[0] && checker.getTypeOfSymbol(signature.parameters[0]);
  const entry = { tag: `bisel-${kebab(exported.name.replace(/^Bisel/, ""))}`, file, props: {} };
  for (const prop of props ? checker.getPropertiesOfType(props) : []) {
    const type = checker.getTypeOfSymbol(prop);
    if (prop.name === "ref") {
      const said = checker.typeToString(type).match(/Ref<(\w+)>/)?.[1];
      if (/Handle$/.test(said ?? "")) entry.handle = functionsOf(type);
      else entry.element = said;
      continue;
    }
    if (!inSource(prop)) {
      entry.rest = true;
      // Of the native element: everything but the empty ones takes children.
      if (prop.name === "children" && !/HTMLInputElement|HTMLTextAreaElement/.test(checker.typeToString(checker.getTypeOfSymbol(props.getProperty("ref") ?? prop)))) entry.children = "node";
      continue;
    }
    const kind = kindOf(type, prop.name);
    if (prop.name === "children") { entry.children = kind === "node" ? "node" : kind; if (/Element\b|\[\]/.test(checker.typeToString(checker.getNonNullableType(type))) && kind !== "node") entry.childrenType = checker.typeToString(type); continue; }
    if (prop.name === "className") { entry.rest ??= false; entry.className = true; continue; }
    if (prop.name === "style") { entry.style = true; continue; }
    entry.props[prop.name] = kind === "data" && carriesNodes(type) ? "data+nodes" : kind;
    if (!(prop.flags & ts.SymbolFlags.Optional)) (entry.required ??= []).push(prop.name);
  }
  // Where the type depends on another (as="ul"), what it takes apart says the same.
  const pattern = signature.parameters[0]?.valueDeclaration?.name;
  if (pattern && ts.isObjectBindingPattern(pattern)) {
    for (const each of pattern.elements) {
      if (each.dotDotDotToken) entry.rest ||= true;
      if (each.name.getText() === "children") entry.children ??= "node";
      // One that doesn't ask for it by name may well pass it on over its own.
      if ((each.propertyName ?? each.name).getText() === "ref") entry.ref = true;
    }
  }
  // Native values that come from the element underneath, where it's a control.
  if (/HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement/.test(entry.element ?? "")) entry.control = true;
  // Pairs that go both ways.
  const two = {};
  for (const name in entry.props) {
    if (entry.props[name] !== "event") continue;
    const pair = /^on([A-Z]\w*)Change$/.exec(name)?.[1];
    const prop = pair && pair[0].toLowerCase() + pair.slice(1);
    if (prop && (prop in entry.props || prop === "checked")) two[prop] = name;
    else if (name === "onChange" && "value" in entry.props) two.value = name;
    else if (name === "onClose" && "open" in entry.props) two.open = name;
  }
  if (Object.keys(two).length) entry.two = two;
  const asks = [...askedFor(symbol.valueDeclaration.getSourceFile())].filter((name) => entry.props[name] === "event");
  if (asks.length) entry.asks = asks;
  found[exported.name] = entry;
}
const file = resolve(import.meta.dirname, "../src/meta.json");
if (process.argv.includes("--check")) {
  const before = JSON.parse(readFileSync(file, "utf8"));
  const behind = [...new Set([...Object.keys(before), ...Object.keys(found)])].filter((name) => JSON.stringify(before[name]) !== JSON.stringify(found[name]));
  if (behind.length) console.error(`src/meta.json isn't what Bisel's types say any more: ${behind.join(", ")}. Run npm run meta, and look at what changed.`);
  process.exit(behind.length ? 1 : 0);
}
writeFileSync(file, JSON.stringify(found, null, 1));
const all = Object.values(found);
const kinds = {};
for (const each of all) for (const kind of Object.values(each.props)) kinds[kind] = (kinds[kind] ?? 0) + 1;
console.log(`${all.length} components`, kinds, `with children: ${all.filter((each) => each.children).length}`, `rest: ${all.filter((each) => each.rest).length}`, `handles: ${all.filter((each) => each.handle).length}`);
