/*
 * The fonts there are, and how wide their words are.
 *
 * Geist and Geist Mono are the real ones, from the packages Bisel's site uses,
 * so a word here is as wide as it is in the browser. Inter is what Figma gives
 * a new text, and nothing of Bisel's is set in it: it's measured and drawn as
 * Geist, and whoever uses it is told.
 */
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import * as fontkit from "fontkit";

const root = createRequire(new URL("../../package.json", import.meta.url));

interface Glyphs {
  positions: { xAdvance: number }[];
  glyphs: { codePoints: number[] }[];
}
interface FontFile {
  unitsPerEm: number;
  ascent: number;
  descent: number;
  lineGap: number;
  capHeight: number;
  hasGlyphForCodePoint(code: number): boolean;
  getVariation(axes: Record<string, number>): FontFile;
  layout(text: string): Glyphs;
}

export interface Face {
  family: string;
  style: string;
  weight: number;
  italic: boolean;
}

interface Family {
  /** Style names, as Figma lists them. */
  styles: Map<string, { weight: number; italic: boolean }>;
  /** Where its files are: a fontsource package. */
  source: string;
  /** Drawn and measured as another one, since we don't have it. */
  standIn: boolean;
  axes: string[] | null;
}

const WEIGHTS: [name: string, weight: number][] = [
  ["Thin", 100],
  ["ExtraLight", 200],
  ["Light", 300],
  ["Regular", 400],
  ["Medium", 500],
  ["SemiBold", 600],
  ["Bold", 700],
  ["ExtraBold", 800],
  ["Black", 900],
];

/**
 * A family's styles are the names its font file gives them. Inter spells them
 * apart, "Semi Bold", and Geist's file together, "SemiBold". Figma takes only
 * the exact one. [notes: Font style names are exact]
 */
function styles(spaced: boolean, italics = true) {
  const list = new Map<string, { weight: number; italic: boolean }>();
  for (const [name, weight] of WEIGHTS) {
    const said = spaced ? name.replace(/([a-z])([A-Z])/, "$1 $2") : name;
    list.set(said, { weight, italic: false });
    if (italics) list.set(said === "Regular" ? "Italic" : `${said} Italic`, { weight, italic: true });
  }
  return list;
}

/** Geist has italics now, and Figma's page of it doesn't show them, so they aren't here either. See docs/research.md. */
const FAMILIES = (): Map<string, Family> =>
  new Map([
    ["Geist", { styles: styles(false, false), source: "@fontsource-variable/geist", standIn: false, axes: ["wght"] }],
    ["Geist Mono", { styles: styles(false, false), source: "@fontsource-variable/geist-mono", standIn: false, axes: ["wght"] }],
    ["Inter", { styles: styles(true), source: "@fontsource-variable/geist", standIn: true, axes: ["opsz", "wght"] }],
  ]);

/** In ems. */
interface Metrics {
  ascent: number;
  descent: number;
  gap: number;
  cap: number;
}

const measures = new Map<string, Metrics>();
const files = new Map<string, FontFile[]>();
const cut = new Map<string, FontFile[]>();
const widths = new Map<string, number[]>();

/** The files of a family, the one with the Latin letters first. */
export function fontFiles(source: string, italic: boolean) {
  const folder = join(dirname(root.resolve(`${source}/package.json`)), "files");
  const name = source.split("/").pop()!;
  return ["latin", "latin-ext", "cyrillic", "cyrillic-ext", "vietnamese", "symbols2"]
    .map((part) => ({ part, path: join(folder, `${name}-${part}-wght-${italic ? "italic" : "normal"}.woff2`) }))
    .filter(({ path }) => existsSync(path));
}

function opened(source: string, italic: boolean, weight: number) {
  const key = `${source} ${italic}`;
  let list = files.get(key);
  if (!list) files.set(key, (list = fontFiles(source, italic).map(({ path }) => fontkit.create(readFileSync(path)) as unknown as FontFile)));
  const one = `${key} ${weight}`;
  let at = cut.get(one);
  if (!at) cut.set(one, (at = list.map((file) => file.getVariation({ wght: weight }))));
  return at;
}

export class Fonts {
  families = FAMILIES();
  /** The ones loadFontAsync has been asked for. */
  loaded = new Set<string>();
  /** Characters none of our files have. A browser and Figma take them from somewhere else. */
  missing = new Set<string>();

  /** A family we have no file of: it exists, and it's drawn as Geist. */
  standIn(family: string, names?: string[]) {
    const all = styles(true);
    const some = names ? new Map(names.map((name) => [name, all.get(name) ?? { weight: 400, italic: /italic/i.test(name) }])) : all;
    this.families.set(family, { styles: some, source: /mono/i.test(family) ? "@fontsource-variable/geist-mono" : "@fontsource-variable/geist", standIn: true, axes: null });
  }

  list() {
    return [...this.families].flatMap(([family, { styles }]) => [...styles.keys()].map((style) => ({ fontName: { family, style } })));
  }

  face(name: { family: string; style: string; variationSettings?: Record<string, number> }): Face | null {
    const found = this.families.get(name.family)?.styles.get(name.style);
    if (!found) return null;
    return { family: name.family, style: name.style, weight: name.variationSettings?.wght ?? found.weight, italic: found.italic };
  }

  /** The style of a family that comes nearest to a weight. [variables: fontWeight, "the closest valid weight is used"] */
  nearest(family: string, weight: number, italic: boolean): string | null {
    const all = [...(this.families.get(family)?.styles ?? [])].filter(([, s]) => s.italic === italic);
    all.sort((a, b) => Math.abs(a[1].weight - weight) - Math.abs(b[1].weight - weight));
    return all[0]?.[0] ?? null;
  }

  isLoaded(name: { family: string; style: string }) {
    return this.loaded.has(`${name.family}/${name.style}`);
  }

  metrics(face: Face): Metrics {
    const { source } = this.families.get(face.family)!;
    const key = `${source}|${face.italic}|${face.weight}`;
    let known = measures.get(key);
    if (!known) {
      const font = opened(source, face.italic, face.weight)[0]!;
      const em = font.unitsPerEm;
      measures.set(key, (known = { ascent: font.ascent / em, descent: -font.descent / em, gap: font.lineGap / em, cap: font.capHeight / em }));
    }
    return known;
  }

  /**
   * How far each character of a text reaches, in ems, counted like a JavaScript
   * string: the end of character i is at i + 1. The same numbers Chromium has,
   * kerning and all.
   */
  reach(text: string, face: Face): number[] {
    const source = this.families.get(face.family)!.source;
    const key = `${source}|${face.italic}|${face.weight}|${text}`;
    const known = widths.get(key);
    if (known) return known;
    const list = opened(source, face.italic, face.weight);
    const ends: number[] = [0];
    let x = 0;
    // A stretch at a time, each from the first file that has its letters.
    let i = 0;
    while (i < text.length) {
      const at = this.#fileFor(list, text.codePointAt(i)!);
      let j = i;
      while (j < text.length && this.#fileFor(list, text.codePointAt(j)!) === at) j += text.codePointAt(j)! > 0xffff ? 2 : 1;
      const part = text.slice(i, j);
      if (at < 0) {
        for (const char of part) {
          this.missing.add(char);
          for (let n = 0; n < char.length; n++) ends.push((x += 0.6 / char.length));
        }
      } else {
        const font = list[at]!;
        const run = font.layout(part);
        run.glyphs.forEach((glyph, n) => {
          const wide = run.positions[n]!.xAdvance / font.unitsPerEm;
          const units = glyph.codePoints.reduce((sum, code) => sum + (code > 0xffff ? 2 : 1), 0) || 1;
          for (let u = 0; u < units; u++) ends.push((x += wide / units));
        });
      }
      i = j;
    }
    while (ends.length < text.length + 1) ends.push(x);
    if (widths.size > 60_000) widths.clear();
    widths.set(key, ends);
    return ends;
  }

  #fileFor(list: FontFile[], code: number) {
    if (code < 32) return 0;
    return list.findIndex((font) => font.hasGlyphForCodePoint(code));
  }
}
