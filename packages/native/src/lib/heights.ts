import { Platform, processColor, StyleSheet, type ViewStyle } from "react-native";

import { makeEdges } from "../theme/edges";
import { numbersOf, type Look as Choices } from "../theme/look";
import type { Theme } from "../theme/theme";
import { sums, type Layer, type Look } from "../theme/tokens";

import { fade, mix, none, oklch, rgb, toHex, type Paint } from "./color";

/*
 * How high something stands, as shadows: the web's own light.css. A shadow is up
 * to four sheets under the thing: the one there always is, a small one where it
 * touches the page, and two for the way the theme's shadows fall. A card and a
 * menu are the theme's own, to the number, and a test says so.
 */

/** 0 lies flat, 1 is a card, 2 is picked up, 3 is a menu and 4 a dialog. */
export type Height = 0 | 1 | 2 | 3 | 4;
export type Cast = NonNullable<Choices["cast"]>;
/** A colour of the theme by what it means, or any other as React Native reads it: "#c9a227", "rgb(…)", "hsl(…)". */
export type LightTone = "accent" | "highlight" | "third" | "good" | "warn" | "bad" | "ink" | "white" | (string & {});

const named: Record<string, keyof Theme["colors"]> = { accent: "lampAccent", highlight: "lampHighlight", third: "lampThird", good: "lampGood", warn: "lampWarn", bad: "lampBad", ink: "ink" };

/** Whatever a colour is written in, as the paint it is. One nobody can read is the main colour. */
export function stainOf(tone: LightTone, colors: Theme["colors"]): Paint {
  const own = named[tone];
  const read = own ? undefined : processColor(tone);
  const hex = typeof read === "number" ? (read >>> 0).toString(16).padStart(8, "0") : null;
  return hex ? rgb(`#${hex.slice(2)}`, Number.parseInt(hex.slice(0, 2), 16) / 255) : rgb(colors[own ?? "lampAccent"]);
}

type Sheets = { /** How far it falls, how much it's blurred, and how much narrower it is than the thing. */ fall: number; soft: number; slim: number; /** Where it touches the page. */ touch: number; feather: number; /** How many steps of the theme's own shadows. */ steps: number; /** How dark each is, and its line, by day and by night. */ shade: Pair; graze: Pair; hair: Pair };
type Pair = readonly [day: number, night: number];
const heights: Record<Height, Sheets> = {
  0: { fall: 0, soft: 0, slim: 0, touch: 0, feather: 0, steps: 0, shade: [0, 0], graze: [0, 0], hair: [0.08, 0.065] },
  1: { fall: 3, soft: 6, slim: 3, touch: 1, feather: 2, steps: 2, shade: [0.1, 0.4], graze: [0.05, 0.3], hair: [0.06, 0.055] },
  2: { fall: 7, soft: 17, slim: 5, touch: 1.5, feather: 4, steps: 2.5, shade: [0.17, 0.55], graze: [0.06, 0.3], hair: [0.08, 0.065] },
  3: { fall: 12, soft: 32, slim: 8, touch: 2, feather: 6, steps: 3, shade: [0.2, 0.65], graze: [0.06, 0.3], hair: [0.1, 0.08] },
  4: { fall: 28, soft: 64, slim: 14, touch: 5, feather: 14, steps: 4.5, shade: [0.27, 0.75], graze: [0.07, 0.35], hair: [0.1, 0.08] },
};

const white = (alpha: number) => rgb("#ffffff", alpha);
const black = (alpha: number) => rgb("#000000", alpha);
const soot = (alpha: number) => rgb("#1b1a18", alpha);

export type StandingOptions = {
  height: Height;
  /** How its shadow falls, when not as the theme's do. */
  cast?: Cast;
  /** From 0, solid, to 1, glass: how much light its cut edge catches. */
  clear?: number;
  /** Its own light round it, from 0 to 2, and of what colour. */
  glow?: number;
  stain?: Paint;
  /** Metal has a bevel of its own, and a sheet torn by hand no edge at all. */
  kind?: "metal" | "paper";
};

export type Standing = {
  /** What it throws on the page and the line round it, with nothing in it: the colour goes on the same view, or on one inside. */
  under: ViewStyle;
  /** The light its edge catches. It lies over the material and under the words. */
  over: ViewStyle;
  /** The shadow by itself, for something that brings its own line. */
  falls: ViewStyle;
  /** The colour of its line, and how thick. */
  rim: string;
  line: number;
  /** The way the theme's shadows fall, for one that has a way of its own: where it lies at rest, how far it's blurred, and its colour. */
  step: { x: number; y: number; blur: number; color: string } | null;
};

function work(theme: Theme, { height, cast, clear = 0, glow = 0, stain, kind }: StandingOptions): Standing {
  const { colors, from, scheme } = theme;
  const day = scheme === "light";
  const { fonts: _, contrast, detail = Platform.OS === "web" ? "full" : "few", ...look } = from;
  const numbers = numbersOf({ ...look, ...(cast && { cast }) });
  if (contrast) numbers.edgeLight = Math.min(1, numbers.edgeLight);
  const { hue, chroma, sun, edgeLine, edgeLight, edgeShadow, edgeWidth, castBase, castSoft, castFar, castBlur, castNear, castWide, castRim, tint, duskHue, shadeDark } = numbers;
  const lean = -sun;
  const pick = ([light, dark]: Pair) => (day ? light : dark);
  const inkOf = day ? soot : black;

  const ink = rgb(colors.ink);
  const tone = day ? ink : oklch(0.5415 + 0.03 * Math.max(0, shadeDark - 1), Math.min(0.035, 0.0115 * tint), duskHue);
  const [faint, inked] = [Math.min(1, edgeLine), Math.max(0, edgeLine - 1)];
  const stamp = Math.max(0, 1 - 2 * (castBase + castSoft));
  const castLight = fade(rgb(colors.lampAccent), day ? 0.34 : 0.52);
  const falling: Record<typeof numbers.castColour, Paint> = {
    shade: day ? soot(0.17) : black(0.55),
    sky: day ? oklch(0.38, 0.11, 262, 0.42) : oklch(0.05, 0.03, 262, 0.85),
    tint: day ? oklch(0.45, 1.1 * chroma, hue, 0.34) : oklch(0.13, 0.5 * chroma, hue, 0.75),
    ink: day ? ink : oklch(0.4, 0.75 * chroma, hue),
    light: castLight,
  };
  const casting = falling[numbers.castColour];

  const own = heights[height];
  const paper = kind === "paper";
  const strength = edgeShadow * castBase;
  // What stands higher than a card keeps some of its shadow in a theme that has nearly none.
  const strong = height < 2 ? strength : Math.max(0.6 * castBase, strength);
  // Torn by hand, so what's under it is as uneven, and it lies closer.
  const { fall, soft, slim, steps } = paper ? { fall: 0.5 + 0.99 * height ** 2, soft: 1 + 2.16 * height ** 2, slim: 0, steps: 1.5 + 0.7 * height } : own;
  const shade = paper ? (day ? soot(0.05 + 0.13 * castBase) : black(0.2 + 0.3 * castBase)) : inkOf(pick(own.shade) * strong);
  const layer = (inset: boolean, y: number, blur: number, spread: number, color: Paint): Layer => ({ inset, x: lean * y, y, blur, spread, color });
  const drops = [
    layer(false, fall, soft * castSoft, -slim, shade),
    ...(paper ? [] : [layer(false, own.touch, own.feather * castSoft, 0, inkOf(pick(own.graze) * strong))]),
    layer(false, steps * castFar, steps * castBlur, 0, fade(casting, castNear)),
    layer(false, 2.6 * steps * castFar, 2.8 * steps * castBlur, 0, fade(casting, castWide)),
    // Its light has a bright core and falls off twice.
    ...(glow > 0 ? ([[10, 0.45], [34, 0.32], [90, 0.2]] as const).map(([blur, share]) => layer(false, 0, blur * glow, 0, fade(stain ?? rgb(colors.lampAccent), share))) : []),
  ];
  const hair = day ? soot(own.hair[0] * faint) : mix(rgb(colors.lineStrong), height > 2 ? 0 : stamp, white(own.hair[1] * faint));
  const rim = mix(castLight, castRim, mix(tone, (height > 2 ? 1 : 0.3) * inked, hair));

  const crest = height > 2 ? (day ? none : white(0.07 * edgeLight)) : white((day ? 0.65 : 0.055) * edgeLight);
  const see = Math.min(1, 2 * clear);
  const over: Layer[] =
    kind === "metal"
      ? [layer(true, 1, 0, 0, day ? white(1) : white(0.34)), layer(true, -1, 0, 0, day ? soot(0.2) : black(0.5)), { inset: true, x: 0, y: 0, blur: 0, spread: 1, color: day ? soot(0.08) : white(0.05) }]
      : [
          layer(true, 1.5 * see, 0, 0, white(day ? 0.95 : 0.34)),
          layer(true, -see, 0, 0, white(day ? 0.6 : 0.13)),
          layer(true, 10 * clear, 14 * clear, -10 * clear, white(day ? 0.8 : 0.16)),
          layer(true, -12 * clear, 16 * clear, -12 * clear, day ? oklch(0.5, chroma, hue, 0.2) : black(0.4)),
          layer(true, 1, 0, 0, crest),
        ];
  const ring: Layer = { inset: false, x: 0, y: 0, blur: 0, spread: edgeWidth, color: rim };

  // The theme's own hand writes them, so an Android has what it can draw and a phone no more than it needs.
  const { looks } = sums(day, numbers);
  const write = (shadows: Layer[], above: Layer[] = []) => makeEdges({ ...looks, card: { background: none, gradients: [], shadows, over: above } as Look }, colors, { width: edgeWidth, lean, light: edgeLight, detail });
  const { card: under, cardOver } = write([...(paper ? [] : [ring]), ...drops], paper ? [] : over);
  return {
    under,
    over: { ...StyleSheet.absoluteFill, ...cardOver, pointerEvents: "none" },
    falls: write(drops).card,
    rim: toHex(rim),
    line: edgeWidth,
    step: castNear > 0 ? { x: steps * castFar * lean, y: steps * castFar, blur: steps * castBlur, color: toHex(fade(casting, castNear)) } : null,
  };
}

const made = new WeakMap<Theme, Map<string, Standing>>();
/** How something stands on the page: what it throws, its line and its light. Worked out once for each theme. */
export function standing(theme: Theme, options: StandingOptions): Standing {
  let known = made.get(theme);
  if (!known) made.set(theme, (known = new Map()));
  const key = JSON.stringify(options);
  let one = known.get(key);
  if (!one) known.set(key, (one = work(theme, options)));
  return one;
}
