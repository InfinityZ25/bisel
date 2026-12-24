import type { Ink } from "../ink.js";

/* Which words can be read on a colour: the dark ones or the light ones. */

type Color = ArrayLike<number> & Iterable<number>;

/** How light a colour is to an eye, from 0 to 1. */
export const light = ([red, green, blue]: Color) => {
  const [r, g, b] = [red, green, blue].map((value) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (one: number, other: number) => (Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05);

/** So much of one colour over another. */
export const mixed = (under: Color, over: Color, alpha: number): number[] => {
  const top = [...over];
  return [...under].map((one, part) => Math.round(one + (top[part] - one) * alpha));
};

export type Inks = { dark: string; pale: string; /** What can be read on something as light as this. */ on: (under: number) => string };
/**
 * The two inks for words that stand on a colour. The page and what's written on
 * it aren't far enough apart for that: halfway between them neither can be
 * read. These are, so on anything at all one of them has 4.5 to 1.
 */
export function inksOn(ink: Ink): Inks {
  const [one, other] = [ink.rgb("ink"), ink.rgb("surface")];
  const deep = [...(light(one) < light(other) ? one : other)].map((part) => Math.round(part / 4));
  const high = ink.rgb("on-accent");
  const [dark, pale] = [deep, [...high]].map((color) => `rgb(${color.join(" ")})`);
  const [low, top] = [light(deep), light(high)];
  return { dark, pale, on: (under) => (contrast(under, low) >= contrast(under, top) ? dark : pale) };
}
