import type { ViewStyle } from "react-native";

import { mix, oklch, rgb, toHex, type Paint } from "./color";

/*
 * What a foil is made of: colours along a slant, on a sheet three times as large
 * as the card, which slides as the card leans. The web's own from light.css. A
 * phone's gradients don't repeat and mix their colours as a screen does, so
 * what repeats is written out and what lies between two colours is worked out
 * here, as the web has it. Once for each foil, and never while anything moves.
 */

export type Foil = "holo" | "gold" | "silver" | "pearl";
/** One sheet of colours: how far it slides for the whole of a lean, in its own sizes, and how it mixes with what's under it. */
export type Leaf = { style: ViewStyle; across: number; down: number; blend?: "hard-light" };

type Stop = readonly [color: Paint, at: number];
const steps = 3;

/** Colours at places from 0 to 1, or over and over where there's a `period`. */
function slant(angle: number, stops: readonly Stop[], between: (one: Paint, other: Paint, share: number, index: number) => Paint, period?: number): ViewStyle {
  const written: string[] = [];
  const write = (color: Paint, at: number) => written.push(`${toHex(color)} ${Number((at * 100).toFixed(2))}%`);
  for (let from = 0; from < 1; from += period ?? 1) {
    stops.forEach(([color, at], index) => {
      write(color, from + at);
      const next = stops[index + 1];
      if (next && between !== straight) for (let step = 1; step < steps; step++) write(between(color, next[0], step / steps, index), from + at + ((next[1] - at) * step) / steps);
    });
  }
  return { backgroundImage: `linear-gradient(${angle}deg, ${written.join(", ")})` };
}
/** As a screen mixes them: that needs nothing between. */
const straight = (one: Paint) => one;
const oklab = (one: Paint, other: Paint, share: number) => mix(other, share, one);

const white = (alpha: number) => rgb("#ffffff", alpha);
const black = (alpha: number) => rgb("#000000", alpha);

/** Round the wheel, and never through the grey in the middle of it. */
const wheel = [[0.8, 0.15, 20], [0.88, 0.15, 100], [0.86, 0.17, 155], [0.82, 0.12, 215], [0.72, 0.15, 280], [0.76, 0.17, 340], [0.8, 0.15, 380]] as const;
const round = (_: Paint, __: Paint, share: number, index: number) => {
  const [one, other] = [wheel[index]!, wheel[index + 1]!];
  const at = (part: 0 | 1 | 2) => one[part] + (other[part] - one[part]) * share;
  return oklch(at(0), at(1), at(2));
};

/** Metal in a leaf: a strong light here and there, and dark between. */
const metal = (shades: readonly (readonly [light: number, strength: number, hue: number])[]) => {
  const places = [0, 0.12, 0.2, 0.23, 0.28, 0.38, 0.46, 0.5, 0.55, 0.66, 0.78, 0.82, 0.9, 1];
  return slant(105, shades.map(([l, c, h], index) => [oklch(l, c, h), places[index]!] as const), oklab);
};

const make: Record<Foil, () => Leaf[]> = {
  holo: () => [
    { across: 0.26, down: 0.3, style: slant(112, wheel.map(([l, c, h], index) => [oklch(l, c, h), (index / 6) * 0.24] as const), round, 0.24) },
    { across: -0.2, down: -0.09, blend: "hard-light", style: slant(112, [[black(0.75), 0], [black(0.55), 0.02], [white(0.45), 0.036], [white(0.7), 0.044], [white(0.3), 0.052], [black(0.5), 0.074], [black(0.75), 0.11]], straight, 0.11) },
  ],
  gold: () => [{ across: 0.166, down: 0.166, style: metal([[0.42, 0.08, 65], [0.62, 0.115, 76], [0.9, 0.1, 95], [0.97, 0.05, 100], [0.8, 0.13, 86], [0.55, 0.1, 70], [0.7, 0.125, 80], [0.93, 0.09, 96], [0.74, 0.13, 82], [0.5, 0.095, 68], [0.84, 0.12, 90], [0.96, 0.06, 98], [0.68, 0.12, 78], [0.42, 0.08, 65]]) }],
  silver: () => [{ across: 0.166, down: 0.166, style: metal([[0.45, 0.012, 250], [0.66, 0.012, 250], [0.93, 0.006, 230], [0.99, 0, 0], [0.8, 0.01, 240], [0.55, 0.014, 255], [0.72, 0.012, 250], [0.97, 0.004, 230], [0.76, 0.012, 245], [0.5, 0.014, 255], [0.86, 0.008, 240], [0.98, 0, 0], [0.7, 0.012, 250], [0.45, 0.012, 250]]) }],
  // A lustre and not a rainbow.
  pearl: () => [
    { across: 0.22, down: 0.14, style: slant(118, [[oklch(0.9, 0.07, 345), 0], [oklch(0.95, 0.055, 75), 0.04], [oklch(0.9, 0.075, 165), 0.09], [oklch(0.84, 0.075, 225), 0.13], [oklch(0.84, 0.08, 300), 0.18], [oklch(0.9, 0.07, 345), 0.23]], oklab, 0.23) },
    { across: -0.14, down: 0.2, blend: "hard-light", style: slant(64, [[oklch(0.98, 0.01, 90, 0.75), 0], [oklch(0.8, 0.08, 190, 0.35), 0.03], [oklch(0.62, 0.06, 280, 0.3), 0.06], [oklch(0.86, 0.08, 20, 0.4), 0.1], [oklch(0.98, 0.01, 90, 0.75), 0.14]], straight, 0.14) },
  ],
};

const made: Partial<Record<Foil, Leaf[]>> = {};
export const leavesOf = (foil: Foil) => (made[foil] ??= make[foil]());
/** One colour that stands for the whole of it, where nothing can be mixed. */
export const flatFoil: Record<Foil, string> = { holo: "#b9d3e6", gold: "#cfa446", silver: "#c3c7cb", pearl: "#eee3e6" };

const light = (stops: readonly (readonly [color: string, at?: number])[]): ViewStyle => ({
  backgroundImage: `radial-gradient(ellipse closest-side at 50% 50%, ${stops.map(([color, at]) => (at === undefined ? color : `${color} ${at}%`)).join(", ")})`,
});
/** The light that crosses a card: bright where it is, and past it a little shade. */
export const glareLight = light([["#ffffff", 0], ["#ffffffb3", 10], ["#ffffff42", 28], ["#ffffff00", 48], ["#00000066", 100]]);
/** The same where it can only be laid over: without the shade, which would only be dirt. */
export const plainLight = light([["#ffffff80", 0], ["#ffffff4d", 10], ["#ffffff1a", 28], ["#ffffff00", 48]]);
/** And what of it an edge catches. */
export const edgeLight = light([["#fffffff2", 0], ["#ffffff80", 26], ["#ffffff00", 60]]);
