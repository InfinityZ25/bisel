/*
 * A text: how each part of it looks, and where its lines end.
 */
import { type Kept, type N, type Run, PLAIN, STYLED, kept, read, resolved, unchanged } from "./document.ts";
import type { Face } from "./fonts.ts";

export interface FontName {
  family: string;
  style: string;
  variationSettings?: Record<string, number>;
}
export type LineHeight = { unit: "AUTO" } | { unit: "PIXELS" | "PERCENT"; value: number };

/** What it says, once its case has been changed. The same length, so places in it stay the same. */
export function shown(text: string, how: string) {
  if (how === "UPPER" || how === "SMALL_CAPS_FORCED") return [...text].map((c) => (c.toUpperCase().length === c.length ? c.toUpperCase() : c)).join("");
  if (how === "LOWER") return [...text].map((c) => (c.toLowerCase().length === c.length ? c.toLowerCase() : c)).join("");
  if (how === "TITLE") return text.replace(/(^|\s)(\p{L})/gu, (all, gap: string, c: string) => (c.toUpperCase().length === c.length ? gap + c.toUpperCase() : all));
  return text;
}

export const wordsOf = (node: N) => String(read(node, "characters") ?? "");

/** The parts of a text that look alike, from first to last. There's always one. */
export function runsOf(node: N): Run[] {
  const length = wordsOf(node).length;
  const list = kept(node, "runs").v as Run[] | undefined;
  if (!list?.length) return [{ end: length, look: {} }];
  if (list.at(-1)!.end === length) return list;
  // Other words than the ones it was styled for take the look of the first. [typings: characters, "will reset styles applied to character ranges"]
  return [{ end: length, look: list[0]!.look }];
}

/** How a part is kept: its style's, or its own, or plain. */
export function lookOf(node: N, look: Record<string, Kept>, field: string): Kept {
  const styleId = look.textStyleId?.v as string | undefined;
  if (styleId && (STYLED.includes(field) || VARIABLE_FONT.includes(field))) {
    const style = node.doc.styles.get(styleId);
    const said = style?.values[field];
    if (said) return said;
    if (VARIABLE_FONT.includes(field)) return {};
  }
  return look[field] ?? PLAIN[field] ?? {};
}

export const VARIABLE_FONT = ["fontFamily", "fontStyle", "fontWeight"];

/** A field's value for one part, with its variable looked up and in the shape the field has. */
export function say(node: N, look: Record<string, Kept>, field: string): unknown {
  if (field === "fontName") return fontOf(node, look);
  const value = lookOf(node, look, field);
  const found = resolved(node, value);
  // A number bound to these is in pixels. [variables: Typography variables]
  if (value.follows && (field === "lineHeight" || field === "letterSpacing") && typeof found === "number") return { unit: "PIXELS", value: found };
  return found;
}

function fontOf(node: N, look: Record<string, Kept>): FontName {
  const base = lookOf(node, look, "fontName").v as FontName;
  const [family, style, weight] = VARIABLE_FONT.map((field) => {
    const value = lookOf(node, look, field);
    return value.follows ? resolved(node, value) : undefined;
  }) as [string | undefined, string | undefined, number | undefined];
  if (family === undefined && style === undefined && weight === undefined) return base;
  const fonts = node.doc.fonts;
  const name: FontName = { ...base, family: family ?? base.family, style: style ?? base.style };
  if (family !== undefined || style !== undefined) delete name.variationSettings;
  if (weight !== undefined) {
    const italic = /italic/i.test(name.style);
    name.style = fonts.nearest(name.family, weight, italic) ?? name.style;
    delete name.variationSettings;
  }
  return name;
}

export function faceOf(node: N, look: Record<string, Kept>): Face {
  const name = fontOf(node, look);
  const fonts = node.doc.fonts;
  return fonts.face(name) ?? { family: "Inter", style: "Regular", weight: 400, italic: false };
}

/** Pixels from one line to the next. Automatic is what the font says, in whole pixels. [pencil: canvas/text/layout/lines] */
export function lineOf(node: N, look: Record<string, Kept>): number {
  const size = say(node, look, "fontSize") as number;
  const said = say(node, look, "lineHeight") as LineHeight;
  if (said.unit === "PIXELS") return said.value;
  if (said.unit === "PERCENT") return (said.value / 100) * size;
  const { ascent, descent, gap } = node.doc.fonts.metrics(faceOf(node, look));
  return Math.round((ascent + descent + gap) * size);
}

export function spacingOf(node: N, look: Record<string, Kept>): number {
  const said = say(node, look, "letterSpacing") as { unit: string; value: number };
  return said.unit === "PERCENT" ? (said.value / 100) * (say(node, look, "fontSize") as number) : said.value;
}

/** From the top of a line to where its letters stand: in whole pixels, as they're drawn. [pencil: canvas/text/layout/lines] */
function standing(node: N, look: Record<string, Kept>) {
  const size = say(node, look, "fontSize") as number;
  const { ascent, descent } = node.doc.fonts.metrics(faceOf(node, look));
  const [up, down] = [Math.round(ascent * size), Math.round(descent * size)];
  return up + Math.floor((lineOf(node, look) - up - down) / 2);
}

export interface Line {
  start: number;
  end: number;
  width: number;
  height: number;
  /** From the top of the text to where its letters stand. */
  baseline: number;
}
export interface Set {
  lines: Line[];
  width: number;
  height: number;
  /** Whether there was more than it had room for. */
  cut: boolean;
}

/** How far the text of each paragraph's list stands in, in ems. Figma doesn't say; this is near. */
const LIST = 1.5;

export const listOf = (node: N, look: Record<string, Kept>) => {
  const { type } = say(node, look, "listOptions") as { type: "ORDERED" | "UNORDERED" | "NONE" };
  const level = Math.max(1, (say(node, look, "indentation") as number) || 1);
  return { type, level, indent: type === "NONE" ? 0 : LIST * level * (say(node, look, "fontSize") as number) };
};

export function paragraphs(text: string): [start: number, end: number][] {
  const out: [number, number][] = [];
  let start = 0;
  for (let i = 0; i <= text.length; i++) {
    if (i === text.length || text[i] === "\n") {
      out.push([start, i]);
      start = i + 1;
    }
  }
  return out;
}

const runAt = (runs: Run[], index: number) => runs.find((run) => index < run.end) ?? runs.at(-1)!;

/** Whether a line may end after this character. */
function canBreak(text: string, i: number) {
  const here = text[i]!;
  const next = text[i + 1];
  if (next === undefined || /\s/.test(next)) return false;
  if (/[ \t\u2000-\u200a\u200b\u2028]/.test(here)) return true;
  if (/[-\u2010\u2012\u2013\u2014]/.test(here)) return i > 0 && !/\s/.test(text[i - 1]!) && !/[\d]/.test(next);
  if (/[/?]/.test(here)) return /\p{L}/u.test(next);
  return /[\u3000-\u9fff\uac00-\ud7af]/.test(here) || /[\u3000-\u9fff\uac00-\ud7af]/.test(next);
}

const done = new WeakMap<N, { at: number; sets: Map<number | null, Set> }>();

/** Sets the text in lines no wider than there's room for, or as wide as they are. */
export function typeset(node: N, room: number | null): Set {
  let known = done.get(node);
  if (known?.at !== unchanged()) done.set(node, (known = { at: unchanged(), sets: new Map() }));
  let set = known.sets.get(room);
  if (!set) known.sets.set(room, (set = lay(node, room)));
  return set;
}

function lay(node: N, room: number | null): Set {
  const text = wordsOf(node);
  const runs = runsOf(node);
  // How far each character reaches, for the whole text.
  const ends = new Float64Array(text.length + 1);
  let from = 0;
  let x = 0;
  for (const run of runs) {
    const part = text.slice(from, run.end);
    if (part) {
      const size = say(node, run.look, "fontSize") as number;
      const gap = spacingOf(node, run.look);
      const reach = node.doc.fonts.reach(shown(part, say(node, run.look, "textCase") as string), faceOf(node, run.look));
      for (let i = 0; i < part.length; i++) ends[from + i + 1] = x + reach[i + 1]! * size + gap * (i + 1);
      x = ends[run.end]!;
    }
    from = run.end;
  }
  const lines: Line[] = [];
  let y = 0;
  let widest = 0;
  const wide = (start: number, end: number) => {
    while (end > start && /\s/.test(text[end - 1]!)) end--;
    return ends[end]! - ends[start]!;
  };
  const line = (start: number, end: number, inset: number) => {
    let height = 0;
    let rise = 0;
    let at = 0;
    for (const run of runs) {
      if (run.end > start && at < Math.max(end, start + 1)) {
        height = Math.max(height, lineOf(node, run.look));
        rise = Math.max(rise, standing(node, run.look));
      }
      at = run.end;
    }
    if (!height) {
      const look = runs.at(-1)!.look;
      height = lineOf(node, look);
      rise = standing(node, look);
    }
    const width = wide(start, end) + inset;
    widest = Math.max(widest, width);
    lines.push({ start, end, width, height, baseline: y + rise });
    y += height;
  };
  const list = paragraphs(text);
  list.forEach(([start, end], p) => {
    const { look } = runAt(runs, start);
    const { type, indent } = listOf(node, look);
    const first = indent + (type === "NONE" ? (say(node, look, "paragraphIndent") as number) : 0);
    if (p) y += say(node, runAt(runs, list[p - 1]![0]).look, type === "NONE" ? "paragraphSpacing" : "listSpacing") as number;
    let at = start;
    let inset = first;
    if (room !== null) {
      while (at < end) {
        // As much as fits, then back to the last place it may be broken at.
        let last = -1;
        let i = at;
        const limit = room - inset + 0.01;
        for (; i < end; i++) {
          if (text[i] === "\u2028") break;
          // A space at the end of a line hangs over it, and never starts the next.
          if (i > at && !/\s/.test(text[i]!) && wide(at, i + 1) > limit) break;
          if (canBreak(text, i)) last = i;
        }
        if (i >= end) break;
        const to = text[i] === "\u2028" ? i + 1 : last >= at ? last + 1 : i;
        line(at, to, inset);
        at = to;
        inset = indent;
      }
    } else {
      for (let i = at; i < end; i++) {
        if (text[i] !== "\u2028") continue;
        line(at, i + 1, inset);
        at = i + 1;
        inset = indent;
      }
    }
    line(at, end, inset);
  });
  let cut = false;
  const most = read(node, "textTruncation") === "ENDING" ? (read(node, "maxLines") as number | null) : null;
  if (most && lines.length > most) {
    cut = true;
    lines.length = most;
    const last = lines.at(-1)!;
    y = last.baseline;
    y = lines.reduce((sum, l) => sum + l.height, 0);
  }
  let height = y;
  if (kept(node, "leadingTrim").v === "CAP_HEIGHT" && lines.length) {
    const look = runs[0]!.look;
    const cap = node.doc.fonts.metrics(faceOf(node, look)).cap * (say(node, look, "fontSize") as number);
    height = lines.at(-1)!.baseline - lines[0]!.baseline + cap;
    height = Math.round(height);
  }
  // Both are whole pixels, so nothing is cut off. [pencil: text/autosize]
  return { lines, width: Math.ceil(widest - 1e-3), height: Math.ceil(height - 1e-3), cut };
}
