/*
 * React Native doesn't read oklch(), color-mix() or light-dark(), so a theme
 * works its colours out here and hands over hex. A colour on its way is kept in
 * OKLab, unrounded and unclipped, as a browser keeps it. The script that writes
 * theme/tokens.ts reads this file too, so it imports nothing.
 */

/** Lightness, the two colour axes, and how solid it is. */
export type Paint = readonly [l: number, a: number, b: number, alpha: number];

export const none: Paint = [0, 0, 0, 0];

const within = (value: number) => Math.min(1, Math.max(0, value));

export const oklch = (l: number, c: number, h: number, alpha = 1): Paint => [l, c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180), within(alpha)];

const linear = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
const curved = (value: number) => (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055);

/** From #rrggbb. */
export function rgb(hex: string, alpha = 1): Paint {
  const at = (from: number) => linear(Number.parseInt(hex.slice(from, from + 2), 16) / 255);
  const [r, g, b] = [at(1), at(3), at(5)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s, within(alpha)];
}

const byte = (value: number) => Math.round(255 * within(value)).toString(16).padStart(2, "0");

/** As #rrggbb, or #rrggbbaa when something shows through. What a screen can't show is cut off. */
export function toHex([lightness, a, b, alpha]: Paint): string {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const solid = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return `#${solid.map((value) => byte(curved(Math.max(0, value)))).join("")}${alpha < 1 ? byte(alpha) : ""}`;
}

/** This much of one and the rest of the other, as color-mix(in oklab) does it: what's clear gives less colour. */
export function mix(one: Paint, share: number, other: Paint): Paint {
  const alpha = one[3] * share + other[3] * (1 - share);
  if (alpha <= 0) return none;
  const at = (index: 0 | 1 | 2) => (one[index] * one[3] * share + other[index] * other[3] * (1 - share)) / alpha;
  return [at(0), at(1), at(2), alpha];
}

/** One laid over another, as the one colour that looks like both. */
export function over(top: Paint, under: Paint): Paint {
  const alpha = top[3] + under[3] * (1 - top[3]);
  if (alpha <= 0) return none;
  const at = (index: 0 | 1 | 2) => (top[index] * top[3] + under[index] * under[3] * (1 - top[3])) / alpha;
  return [at(0), at(1), at(2), alpha];
}

/** The same colour, seen through. */
export const fade = ([l, a, b, alpha]: Paint, share: number): Paint => [l, a, b, alpha * share];

/** The same hue, lighter or stronger. */
export function relight([lightness, a, b, alpha]: Paint, to: (l: number, c: number) => [number, number], solid = alpha): Paint {
  const strength = Math.hypot(a, b);
  const [l, c] = to(lightness, strength);
  const share = strength > 1e-6 ? c / strength : 0;
  return [l, a * share, b * share, within(solid)];
}

/** An OKLCH colour as hex, for one of your own beside a theme's. */
export const oklchToHex = (l: number, c: number, h: number, alpha = 1): string => toHex(oklch(l, c, h, alpha));

/** A theme's colour, seen through: 0 isn't there, 1 is as it was. */
export function seeThrough(hex: string, alpha: number): string {
  const own = hex.length > 7 ? Number.parseInt(hex.slice(7), 16) / 255 : 1;
  return `${hex.slice(0, 7)}${byte(own * alpha)}`;
}
