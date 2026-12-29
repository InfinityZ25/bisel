/*
 * What a plugin can do to the words of a text, and to how they look.
 */
import { type Doc, type Kept, type N, type Run, PLAIN, STYLED, componentAround, instanceAround, ownerOf, paintsFor, references } from "./document.ts";
import { no } from "./errors.ts";
import type { Way, Ways } from "./expose.ts";
import { touch } from "./layout.ts";
import { type FontName, VARIABLE_FONT, lookOf, paragraphs, runsOf, say, wordsOf } from "./text.ts";
import { claim } from "./tree.ts";
import { check, checkNumber, checkString, copied, frozen, shapeNamed } from "./validate.ts";
import { checkPaints } from "./paints.ts";

export const mixed = Symbol("figma.mixed");

/** Fields that say how a stretch of text looks, and whether a change to them moves the letters. */
const FIELDS: Record<string, { moves: boolean; paragraph?: true }> = {
  fontSize: { moves: true },
  fontName: { moves: true },
  lineHeight: { moves: true },
  letterSpacing: { moves: true },
  textCase: { moves: true },
  textDecoration: { moves: true },
  textDecorationStyle: { moves: true },
  textDecorationOffset: { moves: true },
  textDecorationThickness: { moves: true },
  textDecorationColor: { moves: true },
  textDecorationSkipInk: { moves: true },
  hyperlink: { moves: false },
  listOptions: { moves: true, paragraph: true },
  listSpacing: { moves: true, paragraph: true },
  indentation: { moves: true, paragraph: true },
  paragraphIndent: { moves: true, paragraph: true },
  paragraphSpacing: { moves: true, paragraph: true },
  textWrapStyle: { moves: true, paragraph: true },
};

const spoken = (name: { family: string; style: string }) => `${name.family} ${name.style}`;

/** Every font a text has now has to be there before its words may move. [errors: Writing to Text Properties] [text: Loading fonts] */
export function needFonts(node: N) {
  for (const run of runsOf(node)) {
    const name = say(node, run.look, "fontName") as FontName;
    if (!node.doc.fonts.isLoaded(name)) {
      no(`Cannot write to node with unloaded font "${spoken(name)}". Please call figma.loadFontAsync({ family: "${name.family}", style: "${name.style}" }) and await the returned promise first.`);
    }
  }
}

/** The font someone asks for, whole: its style found when it wasn't said, and its axes checked. [typings: FontNameInput] */
export function fontNamed(doc: Doc, value: { family: string; style?: string; variationSettings?: Record<string, number> }): FontName {
  const { fonts } = doc;
  const family = fonts.families.get(value.family);
  const axes = value.variationSettings ?? {};
  if (!family) no(`Cannot use unloaded font "${value.family}${value.style ? ` ${value.style}` : ""}". Please call figma.loadFontAsync and await the returned promise first.`);
  for (const axis of Object.keys(axes)) {
    if (!family.axes) no(`"${axis}" is not a valid variation setting. Font "${value.family}" has no variation axes.`);
    if (!family.axes.includes(axis)) no(`"${axis}" is not a valid variation setting. Valid settings are ${JSON.stringify(family.axes)}.`);
  }
  const style = value.style ?? fonts.nearest(value.family, axes.wght ?? 400, false) ?? "Regular";
  if (!fonts.isLoaded({ family: value.family, style })) {
    no(`Cannot use unloaded font "${value.family} ${style}". Please call figma.loadFontAsync({ family: "${value.family}", style: "${style}" }) and await the returned promise first.`);
  }
  return Object.keys(axes).length ? { family: value.family, style, variationSettings: { ...axes } } : { family: value.family, style };
}

/** With every axis the family has, which is how a variable font is read. [typings: FontName] */
export function fontRead(doc: Doc, name: FontName): FontName {
  const family = doc.fonts.families.get(name.family);
  if (!family?.axes) return { family: name.family, style: name.style };
  const face = doc.fonts.face(name);
  const all = Object.fromEntries(family.axes.map((axis) => [axis, name.variationSettings?.[axis] ?? (axis === "wght" ? (face?.weight ?? 400) : 14)]));
  return { family: name.family, style: name.style, variationSettings: all };
}

const WHOLE = { start: "'start' must be less than node.characters.length and 'end' must be less than or equal to node.characters.length" };

function checkRange(node: N, start: number, end: number) {
  checkNumber("start", start, 0);
  checkNumber("end", end, 0);
  if (start >= end) no("Empty range selected. 'end' must be greater than 'start'");
  if (end > wordsOf(node).length) no(`Range outside of available characters. ${WHOLE.start}`);
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Neighbours that look the same are one. */
function joined(runs: Run[]): Run[] {
  const out: Run[] = [];
  for (const run of runs) {
    const last = out.at(-1);
    if (last && same(last.look, run.look)) last.end = run.end;
    else out.push({ end: run.end, look: run.look });
  }
  return out;
}

/** Changes how a stretch looks. */
function restyle(node: N, start: number, end: number, change: (look: Record<string, Kept>) => Record<string, Kept>) {
  const out: Run[] = [];
  let from = 0;
  for (const run of runsOf(node)) {
    const cuts = [from, Math.min(Math.max(start, from), run.end), Math.min(Math.max(end, from), run.end), run.end];
    for (let i = 0; i < 3; i++) {
      if (cuts[i + 1]! > cuts[i]! || (run.end === 0 && i === 1)) out.push({ end: cuts[i + 1]!, look: i === 1 ? change(run.look) : run.look });
    }
    from = run.end;
  }
  node.set("runs", { v: joined(out) });
}

/** A style let go of leaves what it said behind. [notes: Range setters for text-style properties detach the style] */
function withoutStyle(node: N, look: Record<string, Kept>) {
  if (!look.textStyleId?.v) return { ...look };
  const next: Record<string, Kept> = { ...look };
  for (const field of [...STYLED, ...VARIABLE_FONT]) {
    const said = lookOf(node, look, field);
    if (said.v !== undefined || said.follows) next[field] = said;
    else delete next[field];
  }
  delete next.textStyleId;
  return next;
}

const wide = (node: N, start: number, end: number): [number, number] => {
  // Half an emoji can't be styled: the whole one is. [notes: setRange* uses UTF-16 code units]
  const text = wordsOf(node);
  if (start > 0 && text.charCodeAt(start) >= 0xdc00 && text.charCodeAt(start) < 0xe000) start--;
  if (end < text.length && text.charCodeAt(end) >= 0xdc00 && text.charCodeAt(end) < 0xe000) end++;
  return [start, end];
};

const paragraphWide = (node: N, start: number, end: number): [number, number] => {
  const list = paragraphs(wordsOf(node));
  const from = list.find(([, e]) => start <= e)?.[0] ?? 0;
  const last = list.find(([, e]) => end - 1 <= e);
  return [from, Math.min(wordsOf(node).length, (last?.[1] ?? end) + 1)];
};

function checkField(node: N, field: string, value: unknown): unknown {
  switch (field) {
    case "fontName":
      check(field, shapeNamed("FontNameInput"), value);
      return fontNamed(node.doc, value as FontName);
    case "fontSize":
      // "Has minimum value of 1." [typings: BaseNonResizableTextMixin.fontSize]
      checkNumber(field, value, 1);
      return value;
    case "lineHeight":
      check(field, shapeNamed("LineHeight"), value);
      return copied(value);
    case "letterSpacing":
      check(field, shapeNamed("LetterSpacing"), value);
      return copied(value);
    case "textCase":
      check(field, { is: "literal", values: ["ORIGINAL", "UPPER", "LOWER", "TITLE", "SMALL_CAPS", "SMALL_CAPS_FORCED"] }, value);
      return value;
    case "textDecoration":
      check(field, { is: "literal", values: ["NONE", "UNDERLINE", "STRIKETHROUGH"] }, value);
      return value;
    case "hyperlink": {
      check(field, { is: "union", of: [{ is: "null" }, shapeNamed("HyperlinkTarget")] }, value);
      const link = value as { type: string; value: string } | null;
      // [notes: getRangeHyperlink() returns primitive 1]
      if (link?.type === "URL" && !/^(https?:\/\/[^\s/]+|mailto:|tel:)/.test(link.value)) no("Unsupported or invalid hyperlink url");
      return copied(value);
    }
    case "listOptions":
      check("options", { is: "object", fields: { type: { shape: { is: "literal", values: ["NONE", "ORDERED", "UNORDERED"] } } } }, value);
      return copied(value);
    case "listSpacing":
    case "paragraphIndent":
    case "paragraphSpacing":
    case "indentation":
      checkNumber(field, value, 0);
      return value;
    case "textWrapStyle":
      check(field, { is: "literal", values: ["AUTO", "BALANCE", "PRETTY"] }, value);
      return value;
    default:
      return copied(value);
  }
}

function write(node: N, field: string, value: unknown, start: number, end: number) {
  claim(node);
  const moves = FIELDS[field]?.moves ?? false;
  if (field === "fontName") {
    // For a new font only that one has to be there. [text: Loading fonts]
    value = checkField(node, field, value);
  } else {
    if (moves) needFonts(node);
    value = checkField(node, field, value);
  }
  restyle(node, start, end, (look) => {
    const next = STYLED.includes(field) ? withoutStyle(node, look) : { ...look };
    next[field] = { v: value };
    if (field === "fontName") for (const f of VARIABLE_FONT) delete next[f];
    if (field === "textDecoration") {
      const under = value === "UNDERLINE";
      next.textDecorationStyle = { v: under ? "SOLID" : null };
      next.textDecorationOffset = { v: under ? { unit: "AUTO" } : null };
      next.textDecorationThickness = { v: under ? { unit: "AUTO" } : null };
      next.textDecorationColor = { v: under ? { value: "AUTO" } : null };
      next.textDecorationSkipInk = { v: under ? true : null };
    }
    return next;
  });
  if (moves) touch(node);
}

/** What the range has, or figma.mixed when its parts don't agree. */
function readRange(node: N, field: string, start: number, end: number): unknown {
  let found: unknown;
  let first = true;
  let from = 0;
  for (const run of runsOf(node)) {
    if (run.end > start || (run.end === 0 && end === 0)) {
      if (from < end || end === 0) {
        const value = one(node, run.look, field);
        if (first) found = value;
        else if (!same(found, value)) return mixed;
        first = false;
      }
    }
    from = run.end;
  }
  return frozen(found);
}

function one(node: N, look: Record<string, Kept>, field: string): unknown {
  if (field === "fontName") return fontRead(node.doc, say(node, look, "fontName") as FontName);
  if (field === "fontWeight") return node.doc.fonts.face(say(node, look, "fontName") as FontName)?.weight ?? 400;
  if (field === "fontStyle") return node.doc.fonts.face(say(node, look, "fontName") as FontName)?.italic ? "ITALIC" : "REGULAR";
  if (field === "fills") return fillsOf(node, look);
  if (field === "textStyleId") return (look.textStyleId?.v as string) ?? "";
  if (field === "fillStyleId") return look.fills?.style ?? "";
  if (field === "boundVariables") return aliases(node, look);
  return say(node, look, field);
}

export function fillsOf(node: N, look: Record<string, Kept>) {
  const value = look.fills ?? PLAIN.fills!;
  const style = value.style ? node.doc.styles.get(value.style) : null;
  return paintsFor(node, ((style ? style.values.paints!.v : value.v) as Record<string, unknown>[]) ?? []);
}

export function aliases(node: N, look: Record<string, Kept>) {
  const out: Record<string, { type: string; id: string }> = {};
  for (const field of ["fontFamily", "fontStyle", "fontWeight", "fontSize", "lineHeight", "letterSpacing", "paragraphSpacing", "paragraphIndent"]) {
    const { follows } = lookOf(node, look, field);
    if (follows) out[field] = { type: "VARIABLE_ALIAS", id: follows };
  }
  return out;
}

const SEGMENTS = ["fontSize", "fontName", "fontWeight", "fontStyle", "textDecoration", "textDecorationStyle", "textDecorationOffset", "textDecorationThickness", "textDecorationColor", "textDecorationSkipInk", "textCase", "lineHeight", "letterSpacing", "fills", "textStyleId", "fillStyleId", "listOptions", "listSpacing", "indentation", "paragraphIndent", "paragraphSpacing", "textWrapStyle", "hyperlink", "openTypeFeatures", "boundVariables"];

/** For the whole text. */
const whole = (field: string): Way<N> => ({
  get: (node) => readRange(node, field, 0, wordsOf(node).length),
  set: (node, value: unknown) => write(node, field, value, 0, wordsOf(node).length),
});

/** Words that come from a component property are changed there. [properties: characters] */
function setWords(node: N, text: string) {
  checkString("characters", text);
  needFonts(node);
  const key = references(node).characters;
  const owner = key ? instanceAround(node) : null;
  const component = key ? componentAround(node) : null;
  if (key && owner) owner.chosen.set(key, { v: text });
  else if (key && component) ownerOf(component).definitions.get(key)!.value = text;
  else {
    claim(node);
    const { look } = runsOf(node)[0]!;
    node.set("characters", { v: text });
    node.set("runs", { v: [{ end: text.length, look }] });
  }
  touch(owner ?? node);
}

function splice(node: N, start: number, end: number, text: string, look: Record<string, Kept>) {
  claim(node);
  const words = wordsOf(node);
  const by = text.length - (end - start);
  const out: Run[] = [];
  let from = 0;
  let put = !text;
  for (const run of words ? runsOf(node) : []) {
    const before = Math.min(run.end, start) - Math.min(from, start);
    if (before > 0) out.push({ end: Math.min(run.end, start), look: run.look });
    if (!put && run.end >= start) {
      out.push({ end: start + text.length, look });
      put = true;
    }
    if (run.end > end) out.push({ end: run.end + by, look: run.look });
    from = run.end;
  }
  if (!put) out.push({ end: text.length, look });
  const next = words.slice(0, start) + text + words.slice(end);
  node.set("characters", { v: next });
  node.set("runs", { v: joined(out.length ? out : [{ end: 0, look }]) });
  touch(node);
}

/** The members a text has that others don't. */
export const texts: Ways<N> = {
  characters: { get: wordsOf, set: setWords },
  hasMissingFont: { get: (node) => runsOf(node).some((run) => !node.doc.fonts.face(say(node, run.look, "fontName") as FontName)) },
  fontWeight: { get: (node) => readRange(node, "fontWeight", 0, wordsOf(node).length) },
  openTypeFeatures: { get: () => frozen({}) },
  ...Object.fromEntries(Object.keys(FIELDS).map((field) => [field, whole(field)])),
  insertCharacters: {
    call: (node, start: number, text: string, how: "BEFORE" | "AFTER" = "BEFORE") => {
      checkNumber("start", start, 0);
      checkString("characters", text);
      check("useStyle", { is: "literal", values: ["BEFORE", "AFTER"] }, how);
      const words = wordsOf(node);
      if (start > words.length) no("Cannot insert characters at index greater than the length of the text");
      needFonts(node);
      const runs = runsOf(node);
      const at = how === "BEFORE" ? Math.max(0, start - 1) : Math.min(words.length - 1, start);
      splice(node, start, start, text, (runs.find((run) => at < run.end) ?? runs.at(-1)!).look);
    },
  },
  deleteCharacters: {
    call: (node, start: number, end: number) => {
      checkNumber("start", start, 0);
      if (start > end) no("deleteCharacters must have (start <= end)");
      if (end > wordsOf(node).length) no("Cannot delete characters at index greater than the length of the text");
      needFonts(node);
      splice(node, start, end, "", runsOf(node)[0]!.look);
    },
  },
  getRangeAllFontNames: {
    call: (node, start: number, end: number) => {
      checkRange(node, start, end);
      const names = new Map<string, FontName>();
      let from = 0;
      for (const run of runsOf(node)) {
        if (run.end > start && from < end) {
          const name = one(node, run.look, "fontName") as FontName;
          names.set(JSON.stringify(name), name);
        }
        from = run.end;
      }
      return [...names.values()];
    },
  },
  getStyledTextSegments: {
    call: (node, fields: string[], start?: number, end?: number) => {
      check("getStyledTextSegments", { is: "array", of: { is: "literal", values: SEGMENTS } }, fields);
      if ((start === undefined) !== (end === undefined)) no("Invalid range. Must provide both 'start' and 'end'");
      const words = wordsOf(node);
      if (!words && start === undefined) return [];
      const [from, to] = [start ?? 0, end ?? words.length];
      checkRange(node, from, to);
      const out: Record<string, unknown>[] = [];
      let at = 0;
      for (const run of runsOf(node)) {
        const [a, b] = [Math.max(at, from), Math.min(run.end, to)];
        at = run.end;
        if (a >= b) continue;
        const says = Object.fromEntries(fields.map((field) => [field, one(node, run.look, field)]));
        const last = out.at(-1);
        if (last && fields.every((field) => same(last[field], says[field]))) {
          last.end = b;
          last.characters = words.slice(last.start as number, b);
        } else out.push({ characters: words.slice(a, b), start: a, end: b, ...says });
      }
      return out.map(frozen);
    },
  },
  getRangeBoundVariable: {
    call: (node, start: number, end: number, field: string) => {
      checkRange(node, start, end);
      const all = readRange(node, "boundVariables", start, end);
      if (all !== mixed) return (all as Record<string, unknown>)[field] ?? null;
      const list = new Set<string>();
      let from = 0;
      for (const run of runsOf(node)) {
        if (run.end > start && from < end) list.add(JSON.stringify(aliases(node, run.look)[field] ?? null));
        from = run.end;
      }
      return list.size > 1 ? mixed : JSON.parse([...list][0]!);
    },
  },
  textStyleId: { get: (node) => readRange(node, "textStyleId", 0, wordsOf(node).length) },
};

const title = (field: string) => field[0]!.toUpperCase() + field.slice(1);

/** The field's name for a range: getRangeListOptions, setRangeFontSize. */
for (const field of [...Object.keys(FIELDS), "fills"]) {
  texts[`getRange${title(field)}`] = {
    call: (node, start: number, end: number) => {
      checkRange(node, start, end);
      const [a, b] = FIELDS[field]?.paragraph ? paragraphWide(node, start, end) : wide(node, start, end);
      const found = readRange(node, field, a, b);
      // A range without a link answers 1. [notes: getRangeHyperlink() returns primitive 1]
      return field === "hyperlink" && found === null ? 1 : found;
    },
  };
  texts[`setRange${title(field)}`] = {
    call: (node, start: number, end: number, value: unknown) => {
      checkRange(node, start, end);
      const [a, b] = FIELDS[field]?.paragraph ? paragraphWide(node, start, end) : wide(node, start, end);
      if (field === "fills") setRangeFills(node, a, b, value);
      else write(node, field, value, a, b);
    },
  };
}
for (const field of ["fontWeight", "textStyleId", "fillStyleId", "openTypeFeatures"]) {
  texts[`getRange${title(field)}`] = {
    call: (node, start: number, end: number) => {
      checkRange(node, start, end);
      return readRange(node, field, start, end);
    },
  };
}

function setRangeFills(node: N, start: number, end: number, value: unknown) {
  claim(node);
  const paints = checkPaints(node.doc, "fills", value);
  restyle(node, start, end, (look) => ({ ...look, fills: { v: paints } }));
}

export const setTextFills = (node: N, value: unknown) => setRangeFills(node, 0, wordsOf(node).length, value);
export const readTextFills = (node: N) => readRange(node, "fills", 0, wordsOf(node).length);
export const readTextFillStyle = (node: N) => readRange(node, "fillStyleId", 0, wordsOf(node).length);

export function setFillStyle(node: N, id: string, start = 0, end = wordsOf(node).length) {
  claim(node);
  restyle(node, start, end, (look) => ({ ...look, fills: id ? { style: id } : { v: fillsOf(node, look) } }));
}

/** Takes a style on, or lets go of it. Its font has to be there. [typings: TextNode.setTextStyleIdAsync] */
export function setTextStyle(node: N, id: string, start = 0, end = wordsOf(node).length) {
  claim(node);
  const style = id ? node.doc.styles.get(id) : null;
  if (id && (!style || style.type !== "TEXT")) no(`Cannot find text style with id "${id}"`);
  if (style) {
    const name = style.values.fontName!.v as FontName;
    if (!node.doc.fonts.isLoaded(name)) no(`Cannot write to node with unloaded font "${spoken(name)}". Please call figma.loadFontAsync({ family: "${name.family}", style: "${name.style}" }) and await the returned promise first.`);
  }
  restyle(node, start, end, (look) => {
    if (!style) return withoutStyle(node, look);
    const next: Record<string, Kept> = { ...look, textStyleId: { v: id } };
    for (const field of [...STYLED, ...VARIABLE_FONT]) delete next[field];
    return next;
  });
  // The style says how the letters are trimmed as well, for the whole text.
  if (style && start === 0) {
    for (const field of ["leadingTrim", "hangingPunctuation", "hangingList"]) if (style.values[field]) node.set(field, style.values[field]!);
  }
  touch(node);
}

/** Has a part of the text follow a variable. */
export function bindRange(node: N, start: number, end: number, field: string, id: string | null) {
  claim(node);
  if (["fontFamily", "fontStyle", "fontWeight"].includes(field) && id) {
    // The font it turns into has to be there. [typings: setRangeBoundVariable, "Requires any new fonts to be loaded"]
    const look = { ...runsOf(node)[0]!.look, [field]: { follows: id } };
    const name = say(node, withoutStyle(node, look), "fontName") as FontName;
    if (!node.doc.fonts.isLoaded(name)) no(`Cannot write to node with unloaded font "${spoken(name)}". Please call figma.loadFontAsync({ family: "${name.family}", style: "${name.style}" }) and await the returned promise first.`);
  } else needFonts(node);
  restyle(node, start, end, (look) => {
    const next = withoutStyle(node, look);
    if (id) next[field] = { v: next[field]?.v, follows: id };
    else if (VARIABLE_FONT.includes(field)) {
      next.fontName = { v: say(node, next, "fontName") };
      delete next[field];
    } else next[field] = { v: say(node, next, field) };
    return next;
  });
  touch(node);
}
