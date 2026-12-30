import { Platform, type TextStyle } from "react-native";

import { toHex } from "../lib/color";

import { makeEdges, makeHalves, type Detail, type Edges, type Halves } from "./edges";
import { numbersOf, type Look, type Scheme } from "./look";
import { motions, radii, shapes, sums } from "./tokens";

/** One weight of a typeface. On a device each weight is a family of its own, so a face is named, and not weighed beside that. */
export type FontFace = Pick<TextStyle, "fontFamily" | "fontWeight">;
export type Fonts = {
  regular: FontFace;
  /** Controls and labels. */
  medium: FontFace;
  /** Titles and figures. */
  semibold: FontFace;
  /** For whoever asked their phone for bolder letters: what `semibold` becomes. */
  bold: FontFace;
};
/* The device's own letters. Geist is for the app to load and to hand over: a library can't. */
const systemFonts: Fonts = { regular: { fontWeight: "400" }, medium: { fontWeight: "500" }, semibold: { fontWeight: "600" }, bold: { fontWeight: "700" } };

export type Colors = { readonly [Name in keyof ReturnType<typeof sums>["colors"]]: string };

/** How long things take, how deep a press goes, and the springs. */
export type Motions = (typeof motions)[keyof typeof motions];

export type Theme = {
  readonly scheme: Scheme;
  readonly colors: Colors;
  readonly edges: Edges;
  readonly halves: Readonly<Record<"raised" | "primary" | "grave", Halves>>;
  readonly radius: Readonly<ReturnType<typeof radii>>;
  readonly motion: Motions;
  readonly fonts: Fonts;
  /** What it was made from, so that an island inside it can keep the rest. */
  readonly from: ThemeOptions;
};

export type ThemeOptions = Look & {
  /** The app's own letters, once they've loaded. */
  fonts?: Partial<Fonts>;
  /** Stronger lines and no faint ink, for whoever asked their phone for it. */
  contrast?: boolean;
  /** Whether an edge has all the light the web's has, or the half of it that a phone draws. */
  detail?: Detail;
};

function work(scheme: Scheme, from: ThemeOptions): Theme {
  const { fonts, contrast, detail = Platform.OS === "web" ? "full" : "few", ...look } = from;
  const numbers = numbersOf(look);
  if (contrast) numbers.edgeLight = Math.min(1, numbers.edgeLight);
  const { colors: paints, looks } = sums(scheme === "light", numbers);
  if (contrast) Object.assign(paints, { ink3: paints.ink2, line: paints.lineField, lineStrong: paints.lineField });
  const colors = Object.fromEntries(Object.entries(paints).map(([name, paint]) => [name, toHex(paint)])) as Colors;
  return {
    scheme,
    colors,
    edges: makeEdges(looks, colors, { width: numbers.edgeWidth, lean: -numbers.sun, light: numbers.edgeLight, detail }),
    halves: makeHalves(looks, detail),
    radius: radii(look.round, look.shape && shapes[look.shape]),
    motion: motions[look.motion ?? "settled"],
    fonts: { ...systemFonts, ...fonts },
    from,
  };
}

/* The last few that were asked for. The same choices are the same theme, whoever asks, so what's made from one is made once. */
const kept = new Map<string, Theme>();
const KEPT = 12;

/** A theme from a look. For a component use useTheme: this is for what's outside of React. */
export function makeTheme(scheme: Scheme, options: ThemeOptions = {}): Theme {
  const key = JSON.stringify([scheme, ...Object.entries(options).filter(([, value]) => value !== undefined).sort(([a], [b]) => (a < b ? -1 : 1))]);
  const theme = kept.get(key) ?? work(scheme, options);
  // Asked for again, it's the newest again.
  kept.delete(key);
  kept.set(key, theme);
  if (kept.size > KEPT) kept.delete(kept.keys().next().value!);
  return theme;
}
