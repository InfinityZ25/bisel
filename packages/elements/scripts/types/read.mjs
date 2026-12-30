/*
 * What there is to say about every element, for the types and for the lists
 * that editors read. The kinds and the pairs come from src/meta.json, the types
 * and what's written above them from Bisel's own sources, and the page each one
 * is on from the site's catalogue. Nothing here is written twice.
 *
 * A type is taken as it's written, with its comments, and only what's React's in
 * it changes: what React would draw is something an element can draw. So a
 * reader sees the same names as in Bisel's documentation, and needs no React.
 */
import { readFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import ts from "typescript";

export const here = resolve(import.meta.dirname, "../..");
const repo = process.env.BISEL ?? resolve(here, "../..");

const { readApi } = await import(`${repo}/scripts/read.ts`);
const { catalog } = await import(`${repo}/site/catalog.ts`);
export const { home } = await import(`${repo}/site/address.ts`);

export const kebab = (name) => name.replace(/([a-z\d])([A-Z])/g, "$1-$2").toLowerCase();

/* What the types can't say, because an element differs from the component there. */

/** Required by React's, and not by the element's: it has an answer of its own, or a part that says it. */
const EASED = { Table: ["rowId"] };
/** What overrides.ts adds. */
const DOORS = ["Dialog", "Panel", "Modal", "ConfirmDialog"];
const OPENS = [
  { name: "show", takes: "()", back: "void", doc: "Opens it, in the same breath: the focus is in it when this returns." },
  { name: "close", takes: "()", back: "void", doc: "Closes it, and gives the focus back." },
];
/** Said to someone who writes React. */
const REWORDED = [
  [/give it a ref and call `set`/g, "call its `set`"],
  [/Take its ref and call pop\b/g, "Call its `pop`"],
  [/Give each child a key, as always; there’s nothing else to say\./g, "Keep the same element for the same thing, as a keyed list does; there’s nothing else to say."],
  [/render it when it starts, stop when it ends, from any component inside the Island/g, "put it there when it starts and take it away when it ends, anywhere inside the island"],
];
/** Types Bisel keeps to itself, under names that only do inside their file. */
const KEPT = {
  "above:Step": "FrameStep", "aura:Source": "AuraSource", "lever:Look": "LeverLook", "readout:Look": "ReadoutLook", "instruments:Zone": "ScaleZone", "edges:Edges": "ChartEdges", "lines:Tone": "StateTone",
  "cross:Plain": "PlainFilter", "kinds:Own": "OwnIndicator", "kinds:Shared": "IndicatorBase", "kinds:Source": "PriceSource", "kinds:BuiltIn": "BuiltInIndicator", "kinds:Plot": "IndicatorPlot",
  "pyramid:Figures": "PyramidFigures", "pyramid:Summary": "PyramidSummary", "pyramid:Level": "PyramidLevel",
};
/** Members of those that an element can do without: a table's cell is the row's own value unless something else is said. */
const SPARED = { TableColumn: ["header", "cell"] };
/** What React gives, and what stands there in a page without it. */
const REACTS = {
  ReactNode: "Drawable",
  ReactElement: "Element",
  Key: "string | number",
  ElementType: "keyof HTMLElementTagNameMap",
  ComponentProps: "PartProps",
  CSSProperties: "Styles",
  // An element hears the browser's own.
  PointerEvent: "PointerEvent", MouseEvent: "MouseEvent", KeyboardEvent: "KeyboardEvent", FocusEvent: "FocusEvent", ChangeEvent: "Event", SyntheticEvent: "Event", FormEvent: "Event",
};

const config = ts.parseJsonConfigFileContent(ts.readConfigFile(`${repo}/tsconfig.build.json`, ts.sys.readFile).config, ts.sys, repo);
const program = ts.createProgram([`${repo}/src/index.ts`], { ...config.options, noEmit: true });
const checker = program.getTypeChecker();
const F = ts.TypeFormatFlags;

const isOurs = (declaration) => declaration.getSourceFile().fileName.startsWith(`${repo}/src/`);
const ourDeclarations = (symbol) => symbol.declarations?.filter(isOurs) ?? [];
const settle = (symbol) => (symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol);
const exportsOf = checker.getExportsOfModule(checker.getSymbolAtLocation(program.getSourceFile(`${repo}/src/index.ts`)));

/** A comment, as it goes in the types: whole, on one line, with HTML's names for what happens. */
const docOf = (node) => ts.getJSDocCommentsAndTags(node).filter(ts.isJSDoc).map((each) => ts.getTextOfJSDocComment(each.comment) ?? "").join(" ").replace(/\s*\n\s*/g, " ").trim();
const reword = (text) => REWORDED.reduce((said, [from, to]) => said.replace(from, to), text ?? "").replace(/`?\bon([A-Z]\w*[a-z])\b`?/g, (_, name) => `\`${kebab(name)}\``);

/* ---- Types, as they're written ---- */

/** The names of Bisel's types that an element's mention, each once: what people can bring in by name, and what those are made of. */
export const data = new Map();
const named = new Map();
const publicNames = new Map(exportsOf.map((each) => [settle(each), each.name]));

function nameOf(symbol) {
  if (named.has(symbol)) return named.get(symbol);
  const declaration = symbol.declarations.find(ts.isTypeAliasDeclaration) ?? symbol.declarations.find(ts.isInterfaceDeclaration);
  if (!declaration) return undefined;
  const file = basename(declaration.getSourceFile().fileName).replace(/\.tsx?$/, "");
  // Two files may each have a Look of their own, and neither gives it out.
  const name = publicNames.get(symbol) ?? KEPT[`${file}:${symbol.name}`] ?? symbol.name;
  if ([...data.keys()].includes(name) || (!publicNames.has(symbol) && [...publicNames.values()].includes(name))) throw new Error(`Two types called ${name}: give the one in ${file} another in KEPT`);
  named.set(symbol, name);
  // Its place first: it may mention itself.
  data.set(name, null);
  const params = (declaration.typeParameters ?? []).map((each) => print(each).replace(/^const /, "")).join(", ");
  data.set(name, { name, params, public: publicNames.has(symbol), doc: reword(docOf(declaration)), text: spare(name, ts.isTypeAliasDeclaration(declaration) ? print(declaration.type) : `{\n${declaration.members.map((each) => `  ${print(each)}`).join("\n")}\n}`) });
  return name;
}
const spare = (name, text) => (SPARED[name] ?? []).reduce((said, member) => {
  const without = said.replace(new RegExp(`^(  ${member}):`, "m"), "$1?:");
  if (without === said) throw new Error(`${name} has no ${member} to spare`);
  return without;
}, text);

/** A whole type said without names, for what's made from a value: the colours there are, the words Bisel says. */
const spelled = (type) => {
  const text = checker.typeToString(type, undefined, F.NoTruncation | F.InTypeAlias | F.UseAliasDefinedOutsideCurrentScope);
  if (/\bimport\(|ReactNode/.test(text)) throw new Error(`Can't say ${text.slice(0, 200)}`);
  return text;
};
const saysTypeOf = (node) => ts.isTypeQueryNode(node) || Boolean(ts.forEachChild(node, (child) => saysTypeOf(child) || undefined));

/** A type as it's written in Bisel's sources, in words that need neither React nor Bisel. */
function print(node) {
  const swaps = [];
  (function visit(at) {
    // Nobody without React can say what goes round something that's been drawn.
    if (ts.isPropertySignature(at) && at.type && ts.isFunctionTypeNode(at.type) && at.type.parameters.some((each) => /^React(Element|Node)$/.test(each.type?.getText()))) return void swaps.push([at, "", true]);
    if (ts.isTypeReferenceNode(at) || ts.isExpressionWithTypeArguments(at)) {
      const symbol = settle(checker.getSymbolAtLocation(at.typeName ?? at.expression));
      const written = (at.typeName ?? at.expression).getText();
      if (written === "const") return;
      if (symbol.flags & ts.SymbolFlags.TypeParameter) return;
      if (written === "ReturnType" || saysTypeOf(at)) return void swaps.push([at, spelledHere(at)]);
      if (written === "RefObject") return void swaps.push([at, `{ readonly current: ${print(at.typeArguments[0])} }`]);
      const ours = ourDeclarations(symbol).length > 0;
      const instead = ours ? nameOf(symbol) : REACTS[written];
      if (!ours && !instead && symbol.declarations?.some((each) => /@types\/react\/index\.d\.ts$/.test(each.getSourceFile().fileName))) throw new Error(`React's ${written} has nothing in its place: ${node.getText().slice(0, 100)}`);
      if (written === "ComponentProps") return void swaps.push([at, instead]);
      if (instead && instead !== written) swaps.push([at.typeName ?? at.expression, instead]);
      at.typeArguments?.forEach(visit);
      return;
    }
    if (ts.isTypeQueryNode(at) || ((ts.isIndexedAccessTypeNode(at) || ts.isMappedTypeNode(at)) && saysTypeOf(at))) return void swaps.push([at, spelledHere(at)]);
    ts.forEachChild(at, visit);
  })(node);
  const start = node.getStart();
  let text = node.getText();
  for (const [at, to, all] of swaps.sort((one, other) => other[0].getStart() - one[0].getStart())) text = text.slice(0, all ? at.getFullStart() - start : at.getStart() - start) + to + text.slice(at.end - start);
  return level(text, node);
}
const spelledHere = (node) => {
  const type = checker.getTypeFromTypeNode(node);
  // A thing of ours that holds figures, and nobody but Bisel reads.
  if (ts.isTypeReferenceNode(node) && node.typeName.getText() === "ReturnType") return "unknown";
  // A list of every word: one line for each.
  if (type.isUnion() || !(type.flags & ts.TypeFlags.Object)) return spelled(type);
  return `{\n${checker.getPropertiesOfType(type).map((each) => `  ${each.name}: ${spelled(checker.getTypeOfSymbol(each))};`).join("\n")}\n}`;
};
/** As far in as it's written there, so it isn't here. */
function level(text, node) {
  const source = node.getSourceFile();
  const line = source.getPositionOfLineAndCharacter(source.getLineAndCharacterOfPosition(node.getStart()).line, 0);
  const inset = /^\s*/.exec(source.text.slice(line))[0].length;
  return text.replace(/^ +/gm, (spaces) => (spaces.length >= inset ? spaces.slice(inset) : spaces)).replace(/^\|\s*/, "");
}

/* ---- What a type can be, for lists that name each choice ---- */

const partsOf = (type) => (type.isUnion() ? type.types : [type]);
/** The words it can be, when those are all it can be, but for nothing at all. */
function choices(type) {
  const parts = partsOf(checker.getNonNullableType(type));
  return parts.length && parts.every((each) => each.isStringLiteral() || each.isNumberLiteral()) ? parts.map((each) => String(each.value)) : undefined;
}

/* ---- The native element underneath ---- */

const reactSource = program.getSourceFiles().find((each) => /@types\/react\/index\.d\.ts$/.test(each.fileName));
const reactModule = checker.getSymbolAtLocation(reactSource) ?? checker.getAmbientModules().find((each) => each.name === '"react"');
const reactExports = new Map(checker.getExportsOfModule(reactModule).map((each) => [each.name, each]));
/** React's list of attributes for each element, which is where Bisel's own types take them from. */
export const NATIVE = {
  HTMLAnchorElement: "Anchor", HTMLButtonElement: "Button", HTMLDetailsElement: "Details", HTMLDialogElement: "Dialog", HTMLFieldSetElement: "Fieldset", HTMLFormElement: "Form",
  HTMLInputElement: "Input", HTMLLIElement: "Li", HTMLSelectElement: "Select", HTMLTextAreaElement: "Textarea", HTMLTimeElement: "Time",
};
const attributesOf = (element) => checker.getDeclaredTypeOfSymbol(reactExports.get(`${NATIVE[element] ?? ""}HTMLAttributes`));
const HTML_NAMES = { acceptCharset: "accept-charset", httpEquiv: "http-equiv", htmlFor: "for", className: "class" };
export const htmlName = (name) => HTML_NAMES[name] ?? name.toLowerCase();
/** What an <input> takes for a picture, a camera or a button, and none of ours is one. */
const NEVER = new Set(["alt", "capture", "formAction", "formEncType", "formMethod", "formNoValidate", "formTarget", "height", "src", "webkitdirectory", "width"]);
/** All there is to say to a control nobody writes in: a switch, a slider. */
const PRESSED = new Set(["Checkbox", "Switch", "GuardedSwitch", "PullCord", "Lever", "Fader", "Slider", "Dial", "FileUpload", "FilterSelect", "WheelPicker"]);
const FOR_THOSE = new Set(["disabled", "form", "name", "required", "value"]);
/** Everybody's: said once, by the element they're all made of. */
const COMMON = new Set(["DOMAttributes", "HTMLAttributes", "AriaAttributes", "Attributes", "RefAttributes", "ClassAttributes"]);

function nativeOf(name, entry, props) {
  if (!entry.rest || !entry.element) return { element: null, without: [], attributes: [] };
  const all = checker.getPropertiesOfType(attributesOf(entry.element)).map((each) => each.name);
  const taken = new Set(checker.getPropertiesOfType(props).map((each) => each.name));
  const attributes = checker.getPropertiesOfType(props).flatMap((each) => {
    const [declaration] = each.declarations ?? [];
    if (!declaration || isOurs(declaration) || each.name in entry.props || /^on[A-Z]|^default[A-Z]/.test(each.name) || COMMON.has(declaration.parent.name?.text)) return [];
    if (entry.element === "HTMLInputElement" && (NEVER.has(each.name) || (PRESSED.has(name) && !FOR_THOSE.has(each.name)))) return [];
    const type = checker.getNonNullableType(checker.getTypeOfSymbol(each));
    // The words a browser knows, though any other will do: a type of input, how a name fills itself in.
    const known = partsOf(type).filter((part) => part.isStringLiteral()).map((part) => part.value);
    const flags = partsOf(type);
    const kind = flags.every((part) => part.flags & ts.TypeFlags.BooleanLike) ? "boolean" : flags.every((part) => part.flags & ts.TypeFlags.NumberLike) ? "number" : flags.some((part) => part.flags & ts.TypeFlags.NumberLike) && !known.length ? "number or words" : "string";
    return [{ name: htmlName(each.name), jsx: each.name, kind, values: known.length && known.length < 60 ? known : undefined }];
  });
  return { element: entry.element, without: all.filter((name) => !taken.has(name) && !/^on[A-Z]|^(children|dangerouslySetInnerHTML)$/.test(name)), attributes };
}

/* ---- The elements ---- */

const htmlElement = (() => {
  const file = program.getSourceFiles().find((each) => /lib\.dom\.d\.ts$/.test(each.fileName));
  const found = checker.getSymbolsInScope(file, ts.SymbolFlags.Interface).find((each) => each.name === "HTMLElement");
  return new Map(checker.getPropertiesOfType(checker.getDeclaredTypeOfSymbol(found)).map((each) => [each.name, each]));
})();

const takesDrawn = (signature) => signature.parameters.some((each) => /ReactElement|ReactNode|ComponentType/.test(checker.typeToString(checker.getTypeOfSymbol(each), undefined, F.NoTruncation)) || checker.getTypeOfSymbol(each).getProperties?.().some((inner) => inner.name === "dangerouslySetInnerHTML"));
const callsOf = (type) => partsOf(checker.getNonNullableType(type)).flatMap((each) => each.getCallSignatures());

/** What can only be given by someone who has React: a function that's handed something drawn, or a component. */
export const left = [];

function read(name, entry, api) {
  const symbol = settle(exportsOf.find((each) => each.name === name));
  const [signature] = checker.getTypeOfSymbol(symbol).getCallSignatures();
  const props = signature.parameters[0] && checker.getTypeOfSymbol(signature.parameters[0]);
  const told = new Map(api.props.map((each) => [each.name, each]));
  const page = catalog.flatMap(({ entries }) => entries).find((each) => each.exports.includes(name));
  const two = entry.two ?? {};

  const own = [];
  const events = [];
  for (const [prop, kind] of Object.entries(entry.props)) {
    // The browser tells of a click by itself.
    if (prop === "onClick") continue;
    const type = checker.getTypeOfSymbol(props.getProperty(prop));
    const written = ourDeclarations(props.getProperty(prop)).findLast((each) => each.type);
    const doc = reword(told.get(prop)?.description);
    if (kind === "event") {
      const [call] = callsOf(type);
      const takes = call.parameters.map((each) => ({ name: each.name, type: print(each.valueDeclaration.type), optional: Boolean(each.valueDeclaration.questionToken) }));
      const back = print(call.declaration.type);
      const sets = Object.keys(two).find((each) => two[each] === prop);
      const all = `[${takes.map((each) => `${each.name}${each.optional ? "?" : ""}: ${each.type}`).join(", ")}]`;
      events.push({
        prop, type: kebab(prop.slice(2)), doc, sets, asks: entry.asks?.includes(prop) ?? false, takes,
        // A pair has its value there, and so has whatever only says one thing.
        detail: !takes.length ? "undefined" : takes.length > 1 && !sets ? all : `${takes[0].type}${takes[0].optional ? " | undefined" : ""}`,
        args: takes.length > 1 ? all : null,
        answer: /^(void|undefined)$/.test(back) ? null : back,
      });
      continue;
    }
    if (callsOf(type).some(takesDrawn)) {
      left.push(`${entry.tag}: ${prop}`);
      continue;
    }
    own.push({
      name: prop, attr: kebab(prop), kind, type: print(written.type), doc,
      initial: told.get(prop)?.initial,
      required: (entry.required ?? []).includes(prop) && !["node", "draw", "boolean"].includes(kind) && !EASED[name]?.includes(prop),
      values: choices(type),
      inherited: htmlElement.get(prop) ? { type: checker.typeToString(checker.getTypeOfSymbol(htmlElement.get(prop)), undefined, F.NoTruncation), method: Boolean(htmlElement.get(prop).flags & ts.SymbolFlags.Method) } : null,
    });
  }
  // A control's own value, where the component leaves it to the browser: src/host.js does the same.
  const value = entry.control ? (two.checked && !entry.props.checked ? "checked" : entry.props.value ? null : "value") : null;

  // What its ref can do in React, the element does itself.
  const handle = ourDeclarations(props?.getProperty("ref") ?? { declarations: [] }).map((each) => each.type?.typeArguments?.[0]).find((each) => /Handle$/.test(each?.getText() ?? ""));
  const target = handle && checker.getTypeFromTypeNode(handle);
  const methods = target ? checker.getPropertiesOfType(target).map((each) => {
    const { type } = each.valueDeclaration;
    return { name: each.name, takes: `(${type.parameters.map(print).join(", ")})`, back: print(type.type), doc: reword(docOf(each.valueDeclaration)) };
  }) : DOORS.includes(name) ? OPENS : [];

  const parts = own.filter((each) => each.kind === "node").map((each) => ({ name: each.name, doc: each.doc }));
  // What a function would draw for each is a part for each, unless it's just as good without one.
  for (const each of own.filter((one) => one.kind === "draw")) parts.push({ name: /^Drawable\b/.test(each.type) ? each.name : `${kebab(each.name.replace(/^render/, ""))}:<id>`, doc: each.doc });
  if (name === "Table") parts.push({ name: "cell:<column>:<row>", doc: "What a cell shows, in place of the row’s own value." }, { name: "footer:<column>", doc: "Under the column, at the bottom: a total." });

  const inside = entry.childrenType && props.getProperty("children");
  const draws = inside && ourDeclarations(inside)[0].type.types.find((each) => ts.isParenthesizedTypeNode(each));

  return {
    name, tag: entry.tag, file: entry.tag.slice("bisel-".length), className: `Bisel${name.replace(/^Bisel/, "")}Element`,
    doc: reword(api.description), about: page?.about ?? "", page: page ? `${home}/components/${page.slug}` : `${home}/docs`,
    generics: (signature.typeParameters ?? []).filter((each) => own.some((prop) => new RegExp(`\\b${each.symbol.name}\\b`).test(prop.type)) || events.some((event) => new RegExp(`\\b${each.symbol.name}\\b`).test(event.detail))).map((each) => {
      const { constraint } = each.symbol.declarations[0];
      const bound = constraint ? print(constraint) : null;
      return { name: each.symbol.name, bound, usual: bound === "string" ? "string" : bound?.startsWith("keyof") ? bound : "any" };
    }),
    native: nativeOf(name, entry, props),
    props: own, events, methods, value, control: entry.control ?? false,
    /** A control, or a button: what's asked of those is there to be read as well. */
    reflects: Boolean(entry.control || entry.element === "HTMLButtonElement"),
    takesChildren: Boolean(entry.children), parts,
    drawsContent: draws ? print(draws.type) : null,
    /** What goes both ways, and what says so. */
    two: Object.entries(two).map(([prop, event]) => ({ prop, event: kebab(event.slice(2)), closes: event === "onClose" })),
  };
}

export function readElements() {
  const meta = JSON.parse(readFileSync(`${here}/src/meta.json`, "utf8"));
  const names = Object.keys(meta);
  return readApi(names).map((api, at) => read(names[at], meta[names[at]], api));
}

/* ---- The functions ---- */

/** A type nobody wrote down, as the compiler makes it out. Its names have to be ones that are given out too. */
function workedOut(type, at) {
  const nodes = checker.typeToTypeNode(type, at, ts.NodeBuilderFlags.NoTruncation | ts.NodeBuilderFlags.UseAliasDefinedOutsideCurrentScope);
  const names = new Map();
  (function visit(one) {
    if (!one) return;
    for (const symbol of [one.aliasSymbol, one.getSymbol?.()]) if (symbol && ourDeclarations(symbol).some((each) => ts.isTypeAliasDeclaration(each) || ts.isInterfaceDeclaration(each))) names.set(symbol.name, nameOf(symbol));
    if (one.isUnionOrIntersection?.()) one.types.forEach(visit);
    checker.getSignaturesOfType(one, ts.SignatureKind.Call).forEach((each) => (visit(each.getReturnType()), each.parameters.forEach((parameter) => visit(checker.getTypeOfSymbol(parameter)))));
  })(type);
  let text = ts.createPrinter({ removeComments: true }).printNode(ts.EmitHint.Unspecified, nodes, at.getSourceFile());
  for (const [from, to] of names) text = text.replace(new RegExp(`\\b${from}\\b`, "g"), to);
  for (const [from, to] of Object.entries(REACTS)) text = text.replace(new RegExp(`\\b(?:React\\.)?${from}\\b`, "g"), to);
  if (/\bimport\(/.test(text)) throw new Error(`Nobody can be told of ${text.slice(0, 200)}`);
  return text;
}

function call(fn, joint = "=>") {
  const params = fn.parameters.map((each) => {
    const name = ts.isIdentifier(each.name) ? each.name.text : "options";
    const type = each.type ? print(each.type) : workedOut(checker.getWidenedType(checker.getTypeAtLocation(each)), each);
    return `${each.dotDotDotToken ? "..." : ""}${name}${each.questionToken || (each.initializer && !each.dotDotDotToken) ? "?" : ""}: ${type}`;
  });
  const back = fn.type ? print(fn.type) : workedOut(checker.getReturnTypeOfSignature(checker.getSignatureFromDeclaration(fn)), fn);
  return `${fn.typeParameters ? `<${fn.typeParameters.map(print).join(", ")}>` : ""}(${params.join(", ")})${joint === "=>" ? " =>" : ":"} ${back}`;
}

/** Bisel's functions and the values that go with them, for whoever isn't React: no components, and no hooks. */
export function readFunctions(elements) {
  const components = new Set(elements.map((each) => each.name));
  return exportsOf.filter((each) => !components.has(each.name) && !/^use[A-Z]/.test(each.name) && settle(each).valueDeclaration).map((exported) => {
    const { name } = exported;
    const { valueDeclaration: declaration } = settle(exported);
    const doc = reword(docOf(ts.isVariableDeclaration(declaration) ? declaration.parent.parent : declaration)).replace(/<Toaster \/>/g, "`<bisel-toaster>`");
    if (ts.isFunctionDeclaration(declaration)) return { name, doc, text: `declare function ${name}${call(declaration, ":")}` };
    const { initializer, type } = declaration;
    if (type) return { name, doc, text: `declare const ${name}: ${print(type)}` };
    if (initializer && ts.isArrowFunction(initializer)) return { name, doc, text: `declare function ${name}${call(initializer, ":")}` };
    // One that has others on it, as toast.good is on toast.
    if (initializer && ts.isCallExpression(initializer) && initializer.expression.getText() === "Object.assign") {
      const itself = settle(checker.getSymbolAtLocation(initializer.arguments[0])).valueDeclaration;
      const others = initializer.arguments[1].properties.map((each) => {
        const said = docOf(each);
        return `${said ? `  /** ${said} */\n` : ""}  ${each.name.getText()}${call(ts.isMethodDeclaration(each) ? each : each.initializer, ":")};`;
      });
      return { name, doc, text: `declare const ${name}: {\n  ${call(itself, ":")};\n${others.join("\n")}\n}` };
    }
    const made = checker.getTypeOfSymbol(settle(exported));
    // Which words those are is nobody's business, only that it's words.
    return { name, doc, text: `declare const ${name}: ${made.isStringLiteral() ? "string" : workedOut(made, declaration)}` };
  });
}
