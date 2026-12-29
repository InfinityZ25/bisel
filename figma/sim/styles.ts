/*
 * Styles: paints, text, effects and guides under a name.
 */
import { type Doc, type Kept, type N, PLAIN, STYLED, type Style, effectsFor, kept, kidsOf, noData, paintsFor, valueOf } from "./document.ts";
import { no } from "./errors.ts";
import { type Ways, behind, expose } from "./expose.ts";
import { data, dynamic, give } from "./nodes.ts";
import { checkEffects, checkGuides, checkPaints } from "./paints.ts";
import { VARIABLE_FONT, runsOf } from "./text.ts";
import { fontNamed, fontRead } from "./texts.ts";
import { check, checkNumber, checkString, copied, frozen, shapeNamed } from "./validate.ts";

interface Held {
  doc: Doc;
  it: Style;
  data: Style["data"];
}

const objects = new WeakMap<Style, object>();
const KIND = { PAINT: "PaintStyle", TEXT: "TextStyle", EFFECT: "EffectStyle", GRID: "GridStyle" };

export function giveStyle(doc: Doc, it: Style) {
  let made = objects.get(it);
  if (!made) {
    made = expose<Held>({
      self: { doc, it, data: it.data },
      type: () => KIND[it.type],
      called: () => `${it.type} style`,
      ways: STYLE,
      id: () => it.id,
      alive: (_, member) => {
        if (it.removed && member !== "id" && member !== "type") no(`The style with id "${it.id}" does not exist`);
      },
      print: () => `[${KIND[it.type]} ${it.id} “${it.name}”]`,
    });
    objects.set(it, made);
  }
  return made;
}

export function createStyle(doc: Doc, type: Style["type"]) {
  const key = doc.nextKey();
  const values: Record<string, Kept> =
    type === "TEXT"
      ? { ...Object.fromEntries(STYLED.map((field) => [field, PLAIN[field]!])), leadingTrim: { v: "NONE" }, hangingPunctuation: { v: false }, hangingList: { v: false } }
      : { [type === "PAINT" ? "paints" : type === "EFFECT" ? "effects" : "layoutGrids"]: { v: [] } };
  // [pencil: text/styles, 'S:heading,']
  const style: Style = { id: `S:${key},`, key, type, name: `${type[0]}${type.slice(1).toLowerCase()} style`, description: "", links: [], values, removed: false, data: noData() };
  doc.styles.set(style.id, style);
  return giveStyle(doc, style);
}

/** Every layer with it on, and where. [typings: StyleConsumers] */
function consumers({ doc, it }: Held) {
  const out: { node: object; fields: string[] }[] = [];
  const names: Record<string, string> = { fills: "fillStyleId", strokes: "strokeStyleId", effects: "effectStyleId", layoutGrids: "gridStyleId" };
  const walk = (node: N) => {
    for (const kid of kidsOf(node)) {
      const fields = Object.keys(names).filter((key) => kept(kid, key).style === it.id).map((key) => names[key]!);
      if (kid.type === "TEXT") for (const run of runsOf(kid)) {
        if (run.look.textStyleId?.v === it.id && !fields.includes("textStyleId")) fields.push("textStyleId");
        if (run.look.fills?.style === it.id && !fields.includes("fillStyleId")) fields.push("fillStyleId");
      }
      if (fields.length) out.push({ node: give(kid), fields });
      walk(kid);
    }
  };
  for (const page of doc.root.kids) walk(page);
  return out;
}

const listed = (self: Held, field: string) => (self.it.values[field]!.v as Record<string, unknown>[]) ?? [];

/** A text style's own field. Writing one lets go of the variable that was there. */
const field = (key: string, checks: (value: unknown, doc: Doc) => unknown) => ({
  get: ({ doc, it }: Held) => {
    const value = it.values[key]!;
    if (key === "fontName") return frozen(fontRead(doc, value.v as { family: string; style: string }));
    const found = value.follows ? valueOf(doc, value.follows, null) : value.v;
    return frozen(value.follows && (key === "lineHeight" || key === "letterSpacing") ? { unit: "PIXELS", value: found } : found);
  },
  set: (self: Held, value: unknown) => {
    // A style is about words nobody sees yet, but its font has to be there all the same. [guide: Creating a Text Style]
    if (key !== "fontName") {
      const name = self.it.values.fontName!.v as { family: string; style: string };
      if (!self.doc.fonts.isLoaded(name)) no(`Cannot write to node with unloaded font "${name.family} ${name.style}". Please call figma.loadFontAsync({ family: "${name.family}", style: "${name.style}" }) and await the returned promise first.`);
    }
    self.it.values[key] = { v: checks(value, self.doc) };
    if (key === "fontName") for (const f of VARIABLE_FONT) delete self.it.values[f];
    self.doc.epoch++;
  },
});

const shaped = (key: string, name: string) => field(key, (value) => (check(key, shapeNamed(name), value), copied(value)));
const oneOf = (key: string, values: (string | boolean)[]) => field(key, (value) => (check(key, { is: "literal", values }, value), value));
const atLeast = (key: string, least: number) => field(key, (value) => (checkNumber(key, value, least), value));

const TEXT_TYPES: Record<string, string> = { fontFamily: "STRING", fontStyle: "STRING", fontWeight: "FLOAT", fontSize: "FLOAT", letterSpacing: "FLOAT", lineHeight: "FLOAT", paragraphSpacing: "FLOAT", paragraphIndent: "FLOAT" };
const link = (id: string) => ({ type: "VARIABLE_ALIAS", id });

const STYLE: Ways<Held> = {
  ...data<Held>((self) => self.data),
  id: { get: ({ it }) => it.id },
  key: { get: ({ it }) => it.key },
  type: { get: ({ it }) => it.type },
  remote: { get: () => false },
  name: {
    get: ({ it }) => it.name,
    set: ({ it }, value: string) => {
      checkString("name", value);
      if (!value) no("name cannot be empty");
      it.name = value;
    },
  },
  description: {
    get: ({ it }) => it.description,
    set: ({ it }, value: string) => {
      checkString("description", value);
      it.description = value;
    },
  },
  descriptionMarkdown: {
    get: ({ it }) => it.description,
    set: ({ it }, value: string) => {
      checkString("description", value);
      it.description = value;
    },
  },
  documentationLinks: {
    get: ({ it }) => frozen(copied(it.links)),
    set: ({ it }, value: { uri: string }[]) => {
      check("documentationLinks", { is: "array", of: shapeNamed("DocumentationLink") }, value);
      if (value.length > 1) no("Documentation links API takes a list of size 0 or 1");
      it.links = copied(value);
    },
  },
  getPublishStatusAsync: { call: async () => "UNPUBLISHED" },
  getStyleConsumersAsync: { call: async (self) => consumers(self) },
  consumers: { get: (self) => (self.doc.options.documentAccess === "dynamic-page" ? dynamic("style.getStyleConsumersAsync") : consumers(self)) },
  remove: {
    call: ({ doc, it }) => {
      it.removed = true;
      // What had it on keeps how it looked.
      for (const node of doc.nodes.values()) {
        for (const [key, value] of node.own) {
          if (value.style !== it.id) continue;
          node.set(key, { v: Object.values(it.values)[0]!.v });
        }
      }
      doc.styles.delete(it.id);
      doc.epoch++;
    },
  },

  paints: {
    get: (self) => {
      // With no layer to ask, a variable says what it does by default.
      const root = self.doc.root;
      return frozen(copied(paintsFor(root, listed(self, "paints"))));
    },
    set: ({ doc, it }, value: unknown) => {
      it.values.paints = { v: checkPaints(doc, "paints", value) };
    },
  },
  effects: {
    get: (self) => frozen(copied(effectsFor(self.doc.root, listed(self, "effects")))),
    set: ({ doc, it }, value: unknown) => {
      it.values.effects = { v: checkEffects(doc, value) };
    },
  },
  layoutGrids: {
    get: (self) => frozen(copied(listed(self, "layoutGrids"))),
    set: ({ doc, it }, value: unknown) => {
      it.values.layoutGrids = { v: checkGuides(doc, value) };
    },
  },
  fontName: field("fontName", (value, doc) => (check("fontName", shapeNamed("FontNameInput"), value), fontNamed(doc, value as { family: string }))),
  fontSize: atLeast("fontSize", 1),
  lineHeight: shaped("lineHeight", "LineHeight"),
  letterSpacing: shaped("letterSpacing", "LetterSpacing"),
  textCase: oneOf("textCase", ["ORIGINAL", "UPPER", "LOWER", "TITLE", "SMALL_CAPS", "SMALL_CAPS_FORCED"]),
  textDecoration: oneOf("textDecoration", ["NONE", "UNDERLINE", "STRIKETHROUGH"]),
  leadingTrim: oneOf("leadingTrim", ["CAP_HEIGHT", "NONE"]),
  paragraphIndent: atLeast("paragraphIndent", 0),
  paragraphSpacing: atLeast("paragraphSpacing", 0),
  listSpacing: atLeast("listSpacing", 0),
  textWrapStyle: oneOf("textWrapStyle", ["AUTO", "BALANCE", "PRETTY"]),
  hangingPunctuation: oneOf("hangingPunctuation", [true, false]),
  hangingList: oneOf("hangingList", [true, false]),
  boundVariables: {
    get: ({ it }) => {
      if (it.type === "TEXT") return frozen(Object.fromEntries(Object.entries(it.values).filter(([, value]) => value.follows).map(([key, value]) => [key, link(value.follows!)])));
      const [key, value] = Object.entries(it.values)[0]!;
      const list = (value.v as Record<string, unknown>[]).flatMap((item) => Object.values((item.boundVariables as Record<string, { id: string }>) ?? {}));
      return frozen(list.length ? { [key]: list.map(({ id }) => link(id)) } : {});
    },
  },
  setBoundVariable: {
    call: ({ doc, it }, key: string, value: unknown) => {
      const type = TEXT_TYPES[key];
      if (!type) no(`Property "field" failed validation: Invalid option: expected one of ${Object.keys(TEXT_TYPES).map((k) => `"${k}"`).join("|")}`);
      if (value === null) {
        if (it.values[key]) it.values[key] = { v: it.values[key]!.v };
        if (VARIABLE_FONT.includes(key)) delete it.values[key];
        doc.epoch++;
        return;
      }
      // An id won't do here, whatever the manifest says. [notes: Passing an id instead of the variable or collection throws]
      const id = typeof value === "object" ? (value as { id?: string }).id : undefined;
      const variable = id ? doc.variables.get(id) : undefined;
      if (!variable) return no(`Expected node, got ${typeof value}`);
      if (variable.type !== type) no(`variable of resolved type '${variable.type}' cannot be bound to '${key}'`);
      it.values[key] = { v: it.values[key]?.v, follows: variable.id };
      if (VARIABLE_FONT.includes(key)) {
        const now = it.values.fontName!.v as { family: string; style: string };
        const said = valueOf(doc, variable.id, null);
        const name = key === "fontFamily" ? { family: String(said), style: now.style } : key === "fontStyle" ? { family: now.family, style: String(said) } : { family: now.family, style: doc.fonts.nearest(now.family, Number(said), /italic/i.test(now.style)) ?? now.style };
        if (!doc.fonts.isLoaded(name)) {
          delete it.values[key];
          no(`Cannot write to node with unloaded font "${name.family} ${name.style}". Please call figma.loadFontAsync({ family: "${name.family}", style: "${name.style}" }) and await the returned promise first.`);
        }
      }
      doc.epoch++;
    },
  },
};

const folderOf = (name: string) => (name.includes("/") ? name.slice(0, name.lastIndexOf("/")) : "");

/** In the order Figma lists them: what's in no folder first. [notes: moveLocalEffectStyleAfter()] */
export const stylesOf = (doc: Doc, type: Style["type"]) => {
  const all = [...doc.styles.values()].filter((style) => style.type === type && !style.removed);
  return [...all.filter((s) => !folderOf(s.name)), ...all.filter((s) => folderOf(s.name))].map((style) => giveStyle(doc, style));
};

export function moveStyle(doc: Doc, target: unknown, reference: unknown) {
  const it = behind<Held>(target)?.it;
  const after = reference === null ? null : behind<Held>(reference)?.it;
  if (!it || after === undefined) return no("Expected style");
  if (after && folderOf(it.name) !== folderOf(after.name)) no("Target and reference node must live in the same folder.");
  const list = [...doc.styles.values()].filter((style) => style !== it);
  const at = after ? list.indexOf(after) + 1 : Math.max(0, list.findIndex((s) => s.type === it.type && folderOf(s.name) === folderOf(it.name)));
  list.splice(at, 0, it);
  doc.styles = new Map(list.map((style) => [style.id, style]));
}
