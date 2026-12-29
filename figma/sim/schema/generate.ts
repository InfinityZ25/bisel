/*
 * Reads Figma's own typings and writes down, for every object the plugin API
 * has, which members it has, which can be written, and what may be written in
 * them. The simulator takes its lists of members and its checks of values from
 * here, so it can't drift from the typings: whatever is in them and not in the
 * simulator says "not simulated", and whatever isn't in them doesn't exist.
 *
 *   node sim/schema/generate.ts          writes api.json
 *   node sim/schema/generate.ts --check  says whether it's up to date
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import ts from "typescript";

/** What a value may be. Kept short, since there are thousands. */
export type Shape =
  | { is: "string" | "number" | "boolean" | "null" | "undefined" | "any" | "function" | "bytes" }
  | { is: "literal"; values: (string | number | boolean)[] }
  | { is: "array"; of: Shape }
  | { is: "tuple"; of: Shape[] }
  | { is: "object"; fields: Record<string, { shape: Shape; optional?: true }> }
  | { is: "record"; of: Shape }
  | { is: "union"; of: Shape[] }
  /** Something the API hands out: a node, a variable, a style. */
  | { is: "handle"; name: string }
  | { is: "ref"; name: string };

export interface Member {
  kind: "method" | "property";
  readonly?: true;
  shape?: Shape;
}

export interface Api {
  typings: string;
  /** Members by interface: PluginAPI, FrameNode, Variable… */
  members: Record<string, Record<string, Member>>;
  /** The interface behind each node type: FRAME is FrameNode. */
  nodes: Record<string, string>;
  /** Shapes that others point at by name. */
  shapes: Record<string, Shape>;
}

const require = createRequire(import.meta.url);
const typings = require.resolve("@figma/plugin-typings/plugin-api-standalone.d.ts");
const out = fileURLToPath(new URL("./api.json", import.meta.url));

/** What the API hands out and takes back whole. Never looked inside of. */
const HANDLES = /(Node|Style|^Variable|VariableCollection|^Image|^Video|^BaseNode.*|^SceneNode)$/;
const NOT_HANDLES = new Set(["VariableAlias", "VariableComposedColor", "CustomAnimationStyle", "FontStyle", "TextDecorationStyle", "TextWrapStyle"]);
const ALSO = [
  "PluginAPI",
  "VariablesAPI",
  "ViewportAPI",
  "UIAPI",
  "ClientStorageAPI",
  "UtilAPI",
  "ConstantsAPI",
  "TeamLibraryAPI",
  "AnnotationsAPI",
  "MotionAPI",
  "ParametersAPI",
  "CodegenAPI",
  "PaymentsAPI",
  "Variable",
  "VariableCollection",
  "PaintStyle",
  "TextStyle",
  "EffectStyle",
  "GridStyle",
  "Image",
];
/** Shapes that are checked although no property has them. */
const SHAPES = ["VariableScope", "CodeSyntaxPlatform", "RGBA", "RGB", "FontNameInput", "Paint", "Effect", "LayoutGrid", "MotionEasing", "ComponentPropertyOptions", "InstanceSwapPreferredValue", "SlotSettings"];

export function generate(): Api {
  const program = ts.createProgram([typings], { strict: true, noLib: false, skipLibCheck: true, lib: ["lib.es2022.d.ts"], types: [] });
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(typings)!;
  const named = new Map<string, ts.Type>();
  for (const statement of source.statements) {
    if (ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement)) {
      named.set(statement.name.text, checker.getTypeAtLocation(statement.name));
    }
  }

  const shapes: Record<string, Shape> = {};

  const nameOf = (type: ts.Type) => type.aliasSymbol?.name ?? type.symbol?.name ?? "";
  const isHandle = (name: string) => named.has(name) && HANDLES.test(name) && !NOT_HANDLES.has(name);

  function shape(type: ts.Type): Shape {
    return type.aliasSymbol ? within(type.aliasSymbol, () => shapeOf(type)) : shapeOf(type);
  }
  function shapeOf(type: ts.Type): Shape {
    const name = nameOf(type);
    if (isHandle(name)) return { is: "handle", name };
    if (type.isUnion()) {
      const parts = type.types.filter((t) => !(t.flags & ts.TypeFlags.ESSymbolLike));
      if (parts.length && parts.every((t) => isHandle(nameOf(t)))) return { is: "handle", name: name || "SceneNode" };
      if (type.aliasSymbol && named.has(name) && !parts.every((t) => t.isLiteral() || t.flags & ts.TypeFlags.BooleanLiteral)) return ref(name, type, () => union(parts));
      return union(parts);
    }
    if (type.flags & ts.TypeFlags.Object && named.has(name)) return ref(name, type, () => plain(type));
    return plain(type);
  }

  function ref(name: string, _type: ts.Type, make: () => Shape): Shape {
    if (!(name in shapes)) {
      shapes[name] = { is: "any" };
      shapes[name] = make();
    }
    return { is: "ref", name };
  }

  /** The words a choice is written in, innermost last: the compiler keeps its choices in an order of its own. */
  const written: string[] = [];
  function inOrder<T>(values: T[]): T[] {
    const places = (text: string) => values.map((value) => text.indexOf(typeof value === "string" ? `'${value}'` : String(value)));
    const text = [...written].reverse().find((t) => places(t).every((at) => at >= 0));
    if (!text) return values;
    const at = places(text);
    return values.map((value, i) => [value, at[i]!] as const).sort((a, b) => a[1] - b[1]).map(([value]) => value);
  }
  function within<T>(symbol: ts.Symbol | undefined, run: () => T): T {
    const text = symbol?.declarations?.map((d) => d.getText()).join("\n");
    if (!text) return run();
    written.push(text);
    try {
      return run();
    } finally {
      written.pop();
    }
  }

  function union(parts: ts.Type[]): Shape {
    const values: (string | number | boolean)[] = [];
    const rest: Shape[] = [];
    let booleans = 0;
    for (const part of parts) {
      if (part.isStringLiteral() || part.isNumberLiteral()) values.push(part.value);
      else if (part.flags & ts.TypeFlags.BooleanLiteral) booleans++;
      else {
        const next = shape(part);
        if (!rest.some((r) => JSON.stringify(r) === JSON.stringify(next))) rest.push(next);
      }
    }
    if (booleans === 2) rest.push({ is: "boolean" });
    if (values.length) rest.unshift({ is: "literal", values: inOrder(values) });
    return rest.length === 1 ? rest[0]! : { is: "union", of: rest };
  }

  function plain(type: ts.Type): Shape {
    const f = type.flags;
    if (f & ts.TypeFlags.Any || f & ts.TypeFlags.Unknown) return { is: "any" };
    if (f & ts.TypeFlags.StringLiteral) return { is: "literal", values: [(type as ts.StringLiteralType).value] };
    if (f & ts.TypeFlags.NumberLiteral) return { is: "literal", values: [(type as ts.NumberLiteralType).value] };
    if (f & ts.TypeFlags.BooleanLiteral) return { is: "literal", values: [checker.typeToString(type) === "true"] };
    if (f & ts.TypeFlags.String) return { is: "string" };
    if (f & ts.TypeFlags.Number) return { is: "number" };
    if (f & ts.TypeFlags.Boolean) return { is: "boolean" };
    if (f & ts.TypeFlags.Null) return { is: "null" };
    if (f & (ts.TypeFlags.Undefined | ts.TypeFlags.Void)) return { is: "undefined" };
    if (checker.isTupleType(type)) return { is: "tuple", of: checker.getTypeArguments(type as ts.TypeReference).map(shape) };
    if (checker.isArrayType(type)) return { is: "array", of: shape(checker.getTypeArguments(type as ts.TypeReference)[0]!) };
    if (nameOf(type) === "Uint8Array") return { is: "bytes" };
    if (type.getCallSignatures().length) return { is: "function" };
    const index = checker.getIndexTypeOfType(type, ts.IndexKind.String);
    const properties = checker.getPropertiesOfType(type);
    if (index && !properties.length) return { is: "record", of: shape(index) };
    const fields: Record<string, { shape: Shape; optional?: true }> = {};
    for (const property of properties) {
      const optional = !!(property.flags & ts.SymbolFlags.Optional);
      const of = within(property, () => optionalShape(checker.getTypeOfSymbol(property)));
      fields[property.name] = optional ? { shape: of, optional } : { shape: of };
    }
    return { is: "object", fields };
  }

  /** The shape without its undefined, which the field being optional already says. */
  function optionalShape(type: ts.Type): Shape {
    if (!type.isUnion() || !type.types.some((t) => t.flags & ts.TypeFlags.Undefined)) return shape(type);
    const left = type.types.filter((t) => !(t.flags & ts.TypeFlags.Undefined));
    if (left.length === 1) return shape(left[0]!);
    return left.some((t) => t.flags & ts.TypeFlags.Null) ? union(left) : shape(checker.getNonNullableType(type));
  }

  function membersOf(name: string): Record<string, Member> {
    const type = named.get(name);
    if (!type) throw new Error(`The typings have no ${name}`);
    const found: Record<string, Member> = {};
    for (const property of checker.getPropertiesOfType(type)) {
      const of = checker.getTypeOfSymbol(property);
      const readonly = !!property.declarations?.every((d) => ts.getCombinedModifierFlags(d) & ts.ModifierFlags.Readonly);
      if (of.getCallSignatures().length && !(property.flags & ts.SymbolFlags.Optional)) found[property.name] = { kind: "method" };
      else if (readonly) found[property.name] = { kind: "property", readonly: true };
      else found[property.name] = { kind: "property", shape: within(property, () => optionalShape(of)) };
    }
    return Object.fromEntries(Object.entries(found).sort(([a], [b]) => (a < b ? -1 : 1)));
  }

  const members: Api["members"] = {};
  const nodes: Api["nodes"] = {};
  for (const [name, type] of named) {
    if (!name.endsWith("Node") || name === "SceneNode" || name === "BaseNode" || name === "TextSublayerNode" || name === "LabelSublayerNode") continue;
    const kind = checker.getPropertyOfType(type, "type");
    if (!kind) continue;
    const literal = checker.getTypeOfSymbol(kind);
    if (!literal.isStringLiteral()) continue;
    nodes[literal.value] = name;
    members[name] = membersOf(name);
  }
  for (const name of ALSO) members[name] = membersOf(name);
  for (const name of SHAPES) {
    const type = named.get(name)!;
    if (!(name in shapes)) {
      const made = within(type.aliasSymbol, () => (type.isUnion() ? union(type.types) : plain(type)));
      shapes[name] = made;
    }
  }
  const version = JSON.parse(readFileSync(require.resolve("@figma/plugin-typings/package.json"), "utf8")).version as string;
  return { typings: version, members, nodes, shapes: Object.fromEntries(Object.entries(shapes).sort(([a], [b]) => (a < b ? -1 : 1))) };
}

/** One line for each thing, so a new version of the typings can be read in a diff. */
export function print(api: Api) {
  const lines = (of: Record<string, unknown>) =>
    Object.entries(of)
      .map(([name, value]) => `    ${JSON.stringify(name)}: ${JSON.stringify(value)}`)
      .join(",\n");
  return `{\n  "typings": ${JSON.stringify(api.typings)},\n  "nodes": ${JSON.stringify(api.nodes)},\n  "members": {\n${lines(api.members)}\n  },\n  "shapes": {\n${lines(api.shapes)}\n  }\n}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = print(generate());
  if (process.argv.includes("--check")) {
    if (readFileSync(out, "utf8") !== text) {
      console.error("sim/schema/api.json is older than the typings. Run npm run sim:schema.");
      process.exit(1);
    }
    console.log("sim/schema/api.json matches the typings.");
  } else {
    writeFileSync(out, text);
    console.log(`Wrote ${out}, ${Math.round(text.length / 1024)} KB, from the typings ${JSON.parse(text).typings}.`);
  }
}
