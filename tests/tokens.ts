import { readFileSync } from "node:fs";

/** A colour as a browser would paint it: linear sRGB, clipped, and how opaque. */
export type Paint = { rgb: [number, number, number]; alpha: number };
export type Mode = "light" | "dark";
export type Knobs = Record<string, number | string>;

/** What tokens.css says, worked out without a browser: every custom property, with var(), calc(), light-dark() and color-mix() followed to the end. */
export function readTokens(css = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8")) {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
  // Media and feature queries say something else for some people. The plain values are in the first two blocks: the knobs, and what's worked out from them.
  const plain = bare.match(/:root(?:,\s*\[data-appearance\],\s*\.bisel-theme)?\s*\{[^{}]*\}/g)!.slice(0, 2).join("");
  const declared = new Map([...plain.matchAll(/--bisel-([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()] as const)).set("night", "0");

  /** The value with every var() replaced. */
  const resolve = (value: string, knobs: Knobs): string =>
    value.replace(/var\(--bisel-([\w-]+)\)/g, (_, name: string) => {
      const found = name in knobs ? String(knobs[name]) : declared.get(name);
      if (found === undefined) throw new Error(`No token --bisel-${name}`);
      return resolve(found, knobs);
    });

  return {
    names: [...declared.keys()],
    value: (name: string, knobs: Knobs = {}) => resolve(`var(--bisel-${name})`, knobs),
    /** The same for a value that isn't a token yet: what a theme writes. */
    follow: (value: string, knobs: Knobs = {}) => resolve(value, knobs),
    paint: (name: string, mode: Mode, knobs: Knobs = {}) => paint(resolve(`var(--bisel-${name})`, { ...knobs, night: Number(mode === "dark") }), mode),
    number: (name: string, knobs: Knobs = {}) => number(resolve(`var(--bisel-${name})`, knobs)),
    /** What a filter of contrast and brightness makes of a grey, from 0 to 1. A colour ends up between what it makes of black and of white. */
    tone: (grey: 0 | 1, mode: Mode, knobs: Knobs = {}): Paint => {
      const filter = resolve("var(--bisel-tone)", { ...knobs, night: Number(mode === "dark") });
      const [contrast, brightness] = ["contrast", "brightness"].map((name) => number(split(filter, " ").find((each) => each.startsWith(name))!.slice(name.length)));
      const value = Math.min(1, Math.max(0, Math.min(1, Math.max(0, (grey - 0.5) * contrast + 0.5)) * brightness));
      return { rgb: [value, value, value].map(linear) as Paint["rgb"], alpha: 1 };
    },
  };
}

/** Splits at the top level only: commas inside brackets stay. */
function split(text: string, at: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let from = 0;
  for (let index = 0; index < text.length; index++) {
    if (text[index] === "(") depth++;
    else if (text[index] === ")") depth--;
    else if (text[index] === at && !depth) {
      parts.push(text.slice(from, index));
      from = index + 1;
    }
  }
  return [...parts, text.slice(from)].map((part) => part.trim()).filter(Boolean);
}

/** calc(), min(), max() and round() with plain numbers, px, rem and %. */
export function number(text: string): number {
  const sum = text
    .replace(/\bcalc\(/g, "(")
    .replace(/\b(min|max)\(/g, "Math.$1(")
    .replace(/\bround\(/g, "near(")
    .replace(/([\d.]+)rem\b/g, "($1*16)")
    .replace(/([\d.]+)(?:px|%|deg)/g, "$1");
  if (/[^\d\s.()+\-*/,a-zM]/.test(sum)) throw new Error(`Can't work out ${text}`);
  return Number(new Function("near", `return ${sum}`)((value: number, step: number) => Math.round(value / step) * step));
}

const linear = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);

function toOklab([r, g, b]: [number, number, number]): [number, number, number] {
  const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

function fromOklab([l, a, b]: [number, number, number]): [number, number, number] {
  const [x, y, z] = [l + 0.3963377774 * a + 0.2158037573 * b, l - 0.1055613458 * a - 0.0638541728 * b, l - 0.0894841775 * a - 1.291485548 * b].map((value) => value ** 3);
  return [4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z, -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z].map((value) => Math.min(1, Math.max(0, value))) as [number, number, number];
}

export const oklab = (color: Paint) => toOklab(color.rgb);

function paint(text: string, mode: Mode): Paint {
  if (text === "transparent") return { rgb: [0, 0, 0], alpha: 0 };
  if (text === "white" || text === "black") return { rgb: text === "white" ? [1, 1, 1] : [0, 0, 0], alpha: 1 };
  if (text.startsWith("#")) {
    const digits = text.slice(1).length === 3 ? [...text.slice(1)].map((digit) => digit + digit).join("") : text.slice(1);
    return { rgb: [0, 2, 4].map((at) => linear(Number.parseInt(digits.slice(at, at + 2), 16) / 255)) as Paint["rgb"], alpha: 1 };
  }
  const [, name, inside] = /^([\w-]+)\(([\s\S]*)\)$/.exec(text) ?? [];
  if (name === "light-dark") return paint(split(inside, ",")[mode === "light" ? 0 : 1], mode);
  if (name === "oklch" || name === "rgb") {
    const [color, alpha = "1"] = split(inside, "/");
    const [one, two, three] = split(color, " ").map(number);
    const opaque = Math.min(1, Math.max(0, number(alpha)));
    if (name === "rgb") return { rgb: [one, two, three].map((value) => linear(value / 255)) as Paint["rgb"], alpha: opaque };
    const chroma = Math.max(0, two);
    return { rgb: fromOklab([Math.min(1, Math.max(0, one)), chroma * Math.cos((three * Math.PI) / 180), chroma * Math.sin((three * Math.PI) / 180)]), alpha: opaque };
  }
  if (name === "color-mix") {
    // color-mix(in oklab, <colour> <share>, <colour>), the only form the tokens use.
    const [, first, second] = split(inside, ",");
    const [color, share = "50%"] = split(first, " ");
    const much = Math.min(1, Math.max(0, number(share) / 100));
    const [a, b] = [paint(color, mode), paint(second, mode)];
    const alpha = a.alpha * much + b.alpha * (1 - much);
    if (!alpha) return { rgb: [0, 0, 0], alpha: 0 };
    const [from, to] = [oklab(a), oklab(b)];
    return { rgb: fromOklab(from.map((value, index) => (value * a.alpha * much + to[index] * b.alpha * (1 - much)) / alpha) as Paint["rgb"]), alpha };
  }
  throw new Error(`Not a colour: ${text}`);
}

/** As it looks lying on something opaque. */
export function over(top: Paint, under: Paint): Paint {
  const gamma = (value: number) => (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055);
  return { rgb: top.rgb.map((value, index) => linear(gamma(value) * top.alpha + gamma(under.rgb[index]) * (1 - top.alpha))) as Paint["rgb"], alpha: 1 };
}

const light = ({ rgb: [r, g, b] }: Paint) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** WCAG contrast between two opaque colours. */
export function contrastOf(one: Paint, other: Paint): number {
  const [low, high] = [light(one), light(other)].sort((a, b) => a - b);
  return (high + 0.05) / (low + 0.05);
}

/** The colour as #rrggbb, for reading and for comparing. */
export function hexOf({ rgb }: Paint): string {
  return `#${rgb.map((value) => Math.round(255 * (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055)).toString(16).padStart(2, "0")).join("")}`;
}
