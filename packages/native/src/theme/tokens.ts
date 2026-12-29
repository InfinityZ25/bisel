/* Written by scripts/tokens.mjs from the library's own tokens.json. Not by hand: npm run tokens. */
import { fade, mix, none, oklch, relight, rgb, type Paint } from "../lib/color";

/** Seven sizes: how big the letters are, the line they stand on, and how heavy they usually are. */
export const text = {
  /** The page's title. */
  display: { fontSize: 28, lineHeight: 34, letterSpacing: -0.616, weight: 600 },
  /** A figure, a panel's title. */
  heading: { fontSize: 20, lineHeight: 28, letterSpacing: -0.28, weight: 600 },
  /** A card's or dialog's title. */
  title: { fontSize: 16, lineHeight: 24, letterSpacing: -0.096, weight: 600 },
  /** Everything by default. */
  body: { fontSize: 14, lineHeight: 22, letterSpacing: 0, weight: 400 },
  /** Labels, hints, second lines. */
  small: { fontSize: 13, lineHeight: 20, letterSpacing: 0, weight: 400 },
  /** Table headings, dates, badges. */
  caption: { fontSize: 12, lineHeight: 18, letterSpacing: 0, weight: 400 },
  /** Under an icon in the mobile bar, on a chart's axis. */
  micro: { fontSize: 11, lineHeight: 16, letterSpacing: 0, weight: 500 },
} as const;

/** How tall what's pressed is under a finger, never less than 44, and what's inside of it. */
export const control = {
  sm: { height: 44, padding: 12, gap: 6, icon: 14, text: "small" },
  md: { height: 44, padding: 16, gap: 6, icon: 16, text: "body" },
  lg: { height: 48, padding: 20, gap: 8, icon: 18, text: "title" },
} as const;

/** Corners. An outer one is the inner one and the space between them, so both are drawn from one centre. */
export function radii(round = 1, ends = 999) {
  const item = 8 * round;
  const card = 14 * round;
  return { mark: 5 * round, item, float: item + 4 * Math.min(1, round), card, dialog: 20 * round, well: card + 10 * Math.min(1, round), control: ends };
}
export const shapes = { pill: 999, soft: 10, square: 5, sharp: 0 } as const;

/** Milliseconds, how deep a press goes, and the springs. Each is what the web's own curve is, let go. */
export const motions = {
  settled: {
    leave: 120, press: 150, release: 150, base: 180, enter: 200, drawer: 260, quick: 300, slow: 440, roll: 520,
    depth: 0.96, wide: 0.985, reach: 1,
    springs: {
      quick: { damping: 1, response: 0.205 },
      slow: { damping: 1, response: 0.3 },
      roll: { damping: 1, response: 0.355 },
      glide: { damping: 1, response: 0.205 },
      rise: { damping: 1, response: 0.3 },
    },
  },
  fluid: {
    leave: 160, press: 180, release: 420, base: 240, enter: 260, drawer: 420, quick: 540, slow: 780, roll: 900,
    depth: 0.95, wide: 0.98, reach: 2.5,
    springs: {
      quick: { damping: 0.835, response: 0.565 },
      slow: { damping: 0.835, response: 0.815 },
      roll: { damping: 0.835, response: 0.941 },
      glide: { damping: 0.835, response: 0.565 },
      rise: { damping: 0.835, response: 0.815 },
    },
  },
  lively: {
    leave: 120, press: 120, release: 520, base: 200, enter: 200, drawer: 320, quick: 520, slow: 720, roll: 740,
    depth: 0.915, wide: 0.97, reach: 2.5,
    springs: {
      quick: { damping: 0.602, response: 0.311 },
      slow: { damping: 0.602, response: 0.431 },
      roll: { damping: 0.602, response: 0.443 },
      glide: { damping: 0.801, response: 0.364 },
      rise: { damping: 0.801, response: 0.505 },
    },
  },
} as const;
export const curves = { out: [0.23, 1, 0.32, 1], move: [0.77, 0, 0.175, 1], drawer: [0.32, 0.72, 0, 1] } as const;

/** Five ways to cut an edge. */
export const cuts = {
  bevel: { edgeLine: 1, edgeLight: 1, edgeShadow: 1, edgeWidth: 1, edgeHard: 0 },
  fine: { edgeLine: 1.2, edgeLight: 0, edgeShadow: 0.25, edgeWidth: 1, edgeHard: 0 },
  soft: { edgeLine: 0.4, edgeLight: 0.75, edgeShadow: 2, edgeWidth: 1, edgeHard: 0 },
  deep: { edgeLine: 1.2, edgeLight: 2, edgeShadow: 1.5, edgeWidth: 1, edgeHard: 0 },
  ink: { edgeLine: 1.8, edgeLight: 0, edgeShadow: 1, edgeWidth: 1.5, edgeHard: 1 },
} as const;

/** Seven ways a shadow falls. */
export const casts = {
  soft: { castBase: 1, castSoft: 1, castFar: 0, castBlur: 0, castNear: 0, castWide: 0, castOwn: 0, castRim: 0, castColour: "shade" },
  crisp: { castBase: 0.9, castSoft: 0.3, castFar: 3.5, castBlur: 0.7, castNear: 0.95, castWide: 0, castOwn: 0, castRim: 0, castColour: "sky" },
  long: { castBase: 0.8, castSoft: 0.5, castFar: 7, castBlur: 4.2, castNear: 0.75, castWide: 0.5, castOwn: 0, castRim: 0, castColour: "shade" },
  deep: { castBase: 1, castSoft: 1, castFar: 3.5, castBlur: 8, castNear: 0.6, castWide: 0.5, castOwn: 0, castRim: 0, castColour: "shade" },
  tinted: { castBase: 0.35, castSoft: 1, castFar: 3.5, castBlur: 8, castNear: 0.85, castWide: 0.5, castOwn: 1, castRim: 0.12, castColour: "tint" },
  hard: { castBase: 0, castSoft: 0, castFar: 3, castBlur: 0, castNear: 1, castWide: 0, castOwn: 0, castRim: 0, castColour: "ink" },
  neon: { castBase: 0, castSoft: 1, castFar: 0, castBlur: 8, castNear: 0.8, castWide: 0.3, castOwn: 1, castRim: 0.6, castColour: "light" },
} as const;

/** Every number a theme is worked out from, as Bisel has them. */
export const plain = {
  hue: 241,
  chroma: 0.11,
  highlightTurn: 60,
  thirdTurn: 180,
  paperHue: 88,
  duskHue: 266,
  tint: 1,
  shadeLight: 1,
  shadeDark: 1,
  edgeLine: 1,
  edgeLight: 1,
  edgeShadow: 1,
  edgeWidth: 1,
  edgeHard: 0,
  sun: 0,
  castBase: 1,
  castSoft: 1,
  castFar: 0,
  castBlur: 0,
  castNear: 0,
  castWide: 0,
  castOwn: 0,
  castRim: 0,
  castColour: "shade" as "shade" | "sky" | "tint" | "ink" | "light",
};
export type Numbers = { [Name in keyof typeof plain]: (typeof plain)[Name] extends number ? number : (typeof plain)[Name] };

export type Layer = { inset: boolean; x: number; y: number; blur: number; spread: number; color: Paint };
export type Gradient = { angle: number; stops: [color: Paint, at?: number][] };
/** What something is drawn with, from the bottom: a colour, what's laid over it, and its shadows with the first on top. */
export type Look = { background: Paint; gradients: Gradient[]; shadows: Layer[]; over?: Layer[] };

/** Every colour and every depth, by day or by night. */
export function sums(day: boolean, knobs: Numbers) {
  const { hue, chroma, highlightTurn, thirdTurn, paperHue, duskHue, tint, shadeLight, shadeDark, edgeLine, edgeLight, edgeShadow, edgeWidth, edgeHard, sun, castBase, castSoft, castFar, castBlur, castNear, castWide, castOwn, castRim } = knobs;
  const castShade = day ? rgb("#1b1a18", 0.17) : rgb("#000000", 0.55);
  const castSky = day ? oklch(0.38, 0.11, 262, 0.42) : oklch(0.05, 0.03, 262, 0.85);
  const castTint = day ? oklch(0.45, 1.1 * chroma, hue, 0.34) : oklch(0.13, 0.5 * chroma, hue, 0.75);
  const dim = Math.max(0, shadeDark - 1);
  const ink = day ? oklch(0.2181, Math.min(0.02, 0.0041 * tint), paperHue) : oklch(0.94 + 0.01 * dim, Math.min(0.012, 0.0042 * tint), paperHue);
  const castInk = day ? ink : oklch(0.4, 0.75 * chroma, hue);
  const lampAccent = day ? oklch(0.68, Math.min(0.2, 1.6 * chroma), hue) : oklch(0.76, Math.min(0.19, 1.5 * chroma), hue);
  const castLight = day ? fade(lampAccent, 0.34) : fade(lampAccent, 0.52);
  const castColour = { shade: castShade, sky: castSky, tint: castTint, ink: castInk, light: castLight }[knobs.castColour];
  const lit = shadeLight - 1;
  const deep = Math.max(0, 1 - shadeDark);
  const canvas = day ? oklch(0.9701 - 0.0299 * lit, 0.0041 * tint, paperHue) : oklch(0.1815 - 0.1815 * deep + 0.036 * dim, 0.0026 * tint, duskHue);
  const well = day ? oklch(0.9458 - 0.0292 * lit, 0.0054 * tint, paperHue) : oklch(0.1999 - 0.0699 * deep + 0.036 * dim, 0.0043 * tint, duskHue);
  const surface = day ? oklch(1 - 0.007 * Math.max(0, lit), 0.002 * tint * Math.max(0, lit), paperHue) : oklch(0.2219 - 0.0469 * deep + 0.0358 * dim, 0.0042 * tint, duskHue);
  const surface2 = day ? oklch(0.9823 - 0.0057 * lit, 0.0029 * tint, paperHue) : oklch(0.2395 - 0.0445 * deep + 0.037 * dim, 0.0059 * tint, duskHue);
  const surface3 = day ? oklch(0.9526 - 0.024 * lit, 0.0058 * tint, paperHue) : oklch(0.2733 - 0.0383 * deep + 0.039 * dim, 0.0075 * tint, duskHue);
  const line = day ? oklch(0.9165 - 0.0299 * lit, Math.min(0.03, 0.0087 * tint), paperHue) : oklch(0.3008 - 0.0308 * deep + 0.041 * dim, Math.min(0.03, 0.0077 * tint), duskHue);
  const lineStrong = day ? oklch(0.8554 - 0.0299 * lit, Math.min(0.04, 0.0118 * tint), paperHue) : oklch(0.3781 - 0.0281 * deep + 0.044 * dim, Math.min(0.035, 0.0094 * tint), duskHue);
  const edgeInk = Math.max(0, edgeLine - 1);
  const edgeTone = day ? ink : oklch(0.5415 + 0.03 * dim, Math.min(0.035, 0.0115 * tint), duskHue);
  const lineField = mix(edgeTone, edgeInk, day ? oklch(0.6315 - 0.0185 * lit, Math.min(0.045, 0.0158 * tint), paperHue) : oklch(0.5415 + 0.03 * dim, Math.min(0.035, 0.0115 * tint), duskHue));
  const groove = day ? oklch(0.8898 - 0.0299 * lit, Math.min(0.04, 0.0118 * tint), paperHue) : oklch(0.3337 - 0.02 * deep + 0.04 * dim, Math.min(0.035, 0.0095 * tint), duskHue);
  const ink2 = day ? oklch(0.4441 - 0.018 * lit, Math.min(0.035, 0.011 * tint), paperHue) : oklch(0.7738 + 0.025 * dim, Math.min(0.025, 0.0091 * tint), paperHue);
  const ink3 = day ? oklch(0.5197 - 0.021 * Math.max(0, lit), Math.min(0.04, 0.0125 * tint), paperHue) : oklch(0.6706 + 0.041 * dim, Math.min(0.028, 0.0094 * tint), paperHue);
  const accent = day ? oklch(0.52, chroma, hue) : oklch(0.533, chroma, hue);
  const accentHover = day ? oklch(0.48, chroma, hue) : oklch(0.49, chroma, hue);
  const accentEdge = day ? oklch(0.4, chroma, hue) : oklch(0.34, 0.8 * chroma, hue);
  const accentInk = day ? oklch(0.45, chroma, hue) : oklch(0.79, 0.8 * chroma, hue);
  const accentSoft = day ? oklch(0.955, 0.14 * chroma, hue) : oklch(0.285, 0.38 * chroma, hue);
  const accentMuted = day ? oklch(0.85, 0.4 * chroma, hue) : oklch(0.42, 0.55 * chroma, hue);
  const onAccent = rgb("#ffffff");
  const focus = day ? oklch(0.52, chroma, hue) : oklch(0.67, chroma, hue);
  const highlightHue = hue + highlightTurn;
  const highlight = day ? oklch(0.622, 1.1 * chroma, highlightHue) : oklch(0.79, chroma, highlightHue);
  const highlightInk = day ? oklch(0.45, chroma, highlightHue) : oklch(0.82, 0.85 * chroma, highlightHue);
  const highlightSoft = day ? oklch(0.955, 0.32 * chroma, highlightHue) : oklch(0.293, 0.42 * chroma, highlightHue);
  const highlightMuted = day ? oklch(0.87, 0.68 * chroma, highlightHue) : oklch(0.42, 0.62 * chroma, highlightHue);
  const thirdHue = hue + thirdTurn;
  const third = day ? oklch(0.4, 0.9 * chroma, thirdHue) : oklch(0.555, chroma, thirdHue);
  const thirdSoft = day ? oklch(0.95, 0.22 * chroma, thirdHue) : oklch(0.29, 0.4 * chroma, thirdHue);
  const lampHighlight = day ? oklch(0.72, Math.min(0.2, 1.6 * chroma), highlightHue) : oklch(0.8, Math.min(0.19, 1.5 * chroma), highlightHue);
  const lampThird = day ? oklch(0.66, Math.min(0.2, 1.6 * chroma), thirdHue) : oklch(0.74, Math.min(0.19, 1.5 * chroma), thirdHue);
  const lampGood = day ? oklch(0.7, 0.17, 158) : oklch(0.8, 0.17, 158);
  const lampWarn = day ? oklch(0.78, 0.16, 72) : oklch(0.83, 0.15, 78);
  const lampBad = day ? oklch(0.64, 0.2, 27) : oklch(0.7, 0.19, 25);
  const good = day ? oklch(0.5152 - 0.015 * Math.max(0, lit), 0.1099, 157.9) : rgb("#5cc28f");
  const goodSoft = day ? rgb("#e8f4ed") : rgb("#14291e");
  const warn = day ? oklch(0.5078 - 0.015 * Math.max(0, lit), 0.108, 72.7) : rgb("#e0a83a");
  const warnSoft = day ? rgb("#fbf2df") : rgb("#2d2412");
  const bad = day ? rgb("#b3261e") : rgb("#f07a72");
  const badSoft = day ? rgb("#fcebea") : rgb("#321716");
  const badFill = day ? rgb("#b3261e") : rgb("#b93a32");
  const inverse = day ? oklch(0.2519, Math.min(0.022, 0.0057 * tint), paperHue) : oklch(0.9611, 0.0041 * tint, paperHue);
  const inverseInk = day ? oklch(0.9701, 0.0041 * tint, paperHue) : oklch(0.2181, Math.min(0.02, 0.0041 * tint), paperHue);
  const inverseInk2 = day ? oklch(0.7738, Math.min(0.025, 0.0091 * tint), paperHue) : oklch(0.4441, Math.min(0.035, 0.011 * tint), paperHue);
  const inverseLine = day ? rgb("#ffffff", 0.14) : rgb("#1b1a18", 0.14);
  const inverseGood = day ? rgb("#5cc28f") : rgb("#1d7a4e");
  const inverseWarn = day ? rgb("#e0a83a") : rgb("#8a5a00");
  const inverseBad = day ? rgb("#f58c85") : rgb("#b3261e");
  const control = day ? oklch(1, 0, paperHue) : oklch(0.2733 - 0.0383 * deep + 0.039 * dim, 0.0075 * tint, duskHue);
  const controlHover = day ? oklch(0.9761, 0.0041 * tint, paperHue) : oklch(0.3092 - 0.0383 * deep + 0.039 * dim, 0.0094 * tint, duskHue);
  const edgeFaint = Math.min(1, edgeLine);
  const gripRing = mix(edgeTone, edgeInk, rgb("#1b1a18", 0.2 * edgeFaint));
  const metalHigh = day ? rgb("#ffffff") : oklch(0.4781, Math.min(0.04, 0.0118 * tint), duskHue);
  const metal = day ? oklch(0.9079, Math.min(0.04, 0.0104 * tint), paperHue) : oklch(0.3171, Math.min(0.04, 0.0093 * tint), duskHue);
  const metalLow = day ? oklch(0.8215, Math.min(0.04, 0.0149 * tint), paperHue) : oklch(0.2175, Math.min(0.04, 0.0042 * tint), duskHue);
  const metalFace = day ? oklch(0.9771, Math.min(0.04, 0.0034 * tint), paperHue) : oklch(0.341, Math.min(0.04, 0.0098 * tint), duskHue);
  const metalRing = mix(edgeTone, edgeInk, day ? rgb("#1b1a18", 0.24 * edgeFaint) : rgb("#000000", 0.7 * edgeFaint));
  const grooveShade = day ? rgb("#1b1a18", 0.16 * edgeShadow) : rgb("#000000", 0.4 * edgeShadow);
  const grooveRim = day ? rgb("#1b1a18", 0.05) : rgb("#ffffff", 0.04);
  const bar = fade(canvas, 0.74);
  const wellEdge = mix(castLight, castRim, mix(edgeTone, 0.3 * edgeInk, day ? rgb("#1b1a18", 0.085 * edgeFaint) : rgb("#ffffff", 0.065 * edgeFaint)));
  const scrim = day ? rgb("#111213", 0.28) : rgb("#000000", 0.55);
  const tagGray = day ? rgb("#e3e2e0") : rgb("#3a3a3a");
  const tagGrayInk = day ? rgb("#32302c") : rgb("#e6e5e3");
  const tagBrown = day ? rgb("#eee0da") : rgb("#4a3328");
  const tagBrownInk = day ? rgb("#442a1e") : rgb("#ead9cf");
  const tagOrange = day ? rgb("#fadec9") : rgb("#5c3b23");
  const tagOrangeInk = day ? rgb("#49290e") : rgb("#f5d6be");
  const tagYellow = day ? rgb("#fdecc8") : rgb("#564328");
  const tagYellowInk = day ? rgb("#402c1b") : rgb("#f3e2bd");
  const tagGreen = day ? rgb("#dbeddb") : rgb("#2b4632");
  const tagGreenInk = day ? rgb("#1c3829") : rgb("#cfe6d3");
  const tagBlue = day ? rgb("#d3e5ef") : rgb("#28456c");
  const tagBlueInk = day ? rgb("#183347") : rgb("#cfe0f2");
  const tagPurple = day ? rgb("#e8deee") : rgb("#493064");
  const tagPurpleInk = day ? rgb("#412454") : rgb("#e3d4f0");
  const tagPink = day ? rgb("#f5e0e9") : rgb("#522e42");
  const tagPinkInk = day ? rgb("#4c2337") : rgb("#f2d5e3");
  const tagRed = day ? rgb("#ffe2dd") : rgb("#6e3630");
  const tagRedInk = day ? rgb("#5d1715") : rgb("#fbd6d0");
  const polish = Math.max(0, edgeLight - 1);
  const horizonHigh = day ? none : rgb("#ffffff", 0.15 * polish);
  const horizonLow = day ? oklch(0.38, Math.min(0.1, 0.025 * tint), paperHue, 0.25 * polish) : rgb("#000000", 0.36 * polish);
  const ray = 180 + 40 * sun;
  const bevelShade = day ? rgb("#1b1a18", 0.055 * edgeLight) : rgb("#000000", 0.1 * edgeLight);
  const bevelRing = mix(edgeTone, edgeInk, day ? rgb("#1b1a18", 0.18 * edgeFaint) : rgb("#000000", 0.62 * edgeFaint));
  const lean = -1 * sun;
  const bevelLight = day ? rgb("#ffffff", 0.95 * edgeLight) : rgb("#ffffff", 0.13 * edgeLight);
  const bevelInner = day ? rgb("#ffffff", 0.65 * edgeLight) : rgb("#ffffff", 0.055 * edgeLight);
  const edgeStep = 1 + edgeHard;
  const edgeBlur = 1 - edgeHard;
  const stamp = Math.max(0, 1 - 2 * (castBase + castSoft));
  const edgePlate = mix(castColour, stamp, edgeTone);
  const edgeStrength = edgeShadow * castBase;
  const card = surface;
  const hollow = well;
  const pane = surface;
  const floatShadow = Math.max(0.6 * castBase, edgeStrength);

  /** What's raised, in a colour of its own. */
  const raisedFill = (fill: Paint, edge: Paint): Look => {
    const cast = mix(relight(fill, (l, c) => [l + 0.19 - 0.8 * castBase, Math.min(0.21, 1.4 * c)], 1 - 1.4 * castBase), castOwn, castColour);
    return { background: fill, gradients: [
      { angle: 180, stops: [[rgb("#ffffff", 0.14 * polish)], [none, 0.3], [none, 0.65], [rgb("#000000", 0.24 * polish), 0.69], [none]] },
      { angle: ray, stops: [[rgb("#ffffff", 0.1 * edgeLight)], [none]] },
    ], shadows: [
      { inset: true, x: 0, y: 0, blur: 0, spread: edgeWidth, color: mix(day ? ink : mix(fill, 0.72, rgb("#ffffff")), edgeInk, edge) },
      { inset: true, x: (edgeWidth + 1) * lean, y: edgeWidth + 1, blur: 0, spread: 0, color: rgb("#ffffff", 0.26 * edgeLight) },
      { inset: true, x: -4 * lean, y: -4, blur: 8, spread: 0, color: rgb("#000000", 0.08 * edgeLight) },
      { inset: true, x: 0, y: 0, blur: 0, spread: edgeWidth + 1, color: rgb("#ffffff", 0.1 * edgeLight) },
      { inset: false, x: edgeStep * lean, y: edgeStep, blur: 2 * castSoft * edgeBlur, spread: 0, color: mix(mix(castColour, stamp, day ? ink : mix(fill, 0.72, rgb("#ffffff"))), edgeHard, rgb("#000000", 0.14 * edgeStrength)) },
      { inset: false, x: 2 * lean, y: 2, blur: 6 * castSoft, spread: -2, color: fade(fill, 0.45 * Math.min(2, edgeStrength) * edgeBlur) },
      { inset: false, x: castFar * lean, y: castFar, blur: castBlur, spread: 0, color: fade(cast, castNear) },
      { inset: false, x: 2.6 * castFar * lean, y: 2.6 * castFar, blur: 2.8 * castBlur, spread: 0, color: fade(cast, castWide) },
    ] };
  };
  const colors = { canvas, well, surface, surface2, surface3, line, lineStrong, lineField, groove, ink, ink2, ink3, accent, accentHover, accentEdge, accentInk, accentSoft, accentMuted, onAccent, focus, highlight, highlightInk, highlightSoft, highlightMuted, third, thirdSoft, lampAccent, lampHighlight, lampThird, lampGood, lampWarn, lampBad, good, goodSoft, warn, warnSoft, bad, badSoft, badFill, inverse, inverseInk, inverseInk2, inverseLine, inverseGood, inverseWarn, inverseBad, control, controlHover, gripRing, metalHigh, metal, metalLow, metalFace, metalRing, grooveShade, grooveRim, bar, wellEdge, scrim, tagGray, tagGrayInk, tagBrown, tagBrownInk, tagOrange, tagOrangeInk, tagYellow, tagYellowInk, tagGreen, tagGreenInk, tagBlue, tagBlueInk, tagPurple, tagPurpleInk, tagPink, tagPinkInk, tagRed, tagRedInk };
  const looks = {
    raised: { background: control, gradients: [
      { angle: 180, stops: [[horizonHigh], [fade(horizonHigh, 0.1), 0.32], [fade(horizonLow, 0.16), 0.65], [horizonLow, 0.69], [none]] },
      { angle: ray, stops: [[none], [bevelShade]] },
    ], shadows: [
      { inset: true, x: 0, y: 0, blur: 0, spread: edgeWidth, color: bevelRing },
      { inset: true, x: (edgeWidth + 1) * lean, y: edgeWidth + 1, blur: 0, spread: 0, color: bevelLight },
      { inset: true, x: -1 * (edgeWidth + 1) * lean, y: -1 - edgeWidth, blur: 0, spread: 0, color: bevelShade },
      { inset: true, x: 0, y: 0, blur: 0, spread: edgeWidth + 1, color: bevelInner },
      { inset: false, x: lean * edgeStep, y: edgeStep, blur: 2 * castSoft * edgeBlur, spread: 0, color: mix(edgePlate, edgeHard, day ? rgb("#1b1a18", 0.1 * edgeStrength) : rgb("#000000", 0.35 * edgeStrength)) },
      { inset: false, x: 2 * lean, y: 2, blur: 3 * castSoft, spread: -1, color: day ? rgb("#1b1a18", 0.12 * edgeStrength * edgeBlur) : none },
      { inset: false, x: castFar * lean, y: castFar, blur: castBlur, spread: 0, color: fade(castColour, castNear * (1 - castRim)) },
      { inset: false, x: 2.6 * castFar * lean, y: 2.6 * castFar, blur: 2.8 * castBlur, spread: 0, color: fade(castColour, castWide * (1 - castRim)) },
    ] } as Look,
    card: { background: card, gradients: [], shadows: [
      { inset: true, x: lean, y: 1, blur: 0, spread: 0, color: bevelInner },
      { inset: false, x: 0, y: 0, blur: 0, spread: edgeWidth, color: mix(castLight, castRim, mix(edgeTone, 0.3 * edgeInk, day ? rgb("#1b1a18", 0.06 * edgeFaint) : mix(lineStrong, stamp, rgb("#ffffff", 0.055 * edgeFaint)))) },
      { inset: false, x: lean, y: 1, blur: 2 * castSoft, spread: 0, color: day ? rgb("#1b1a18", 0.05 * edgeStrength) : rgb("#000000", 0.3 * edgeStrength) },
      { inset: false, x: 3 * lean, y: 3, blur: 6 * castSoft, spread: -3, color: day ? rgb("#1b1a18", 0.1 * edgeStrength) : rgb("#000000", 0.4 * edgeStrength) },
      { inset: false, x: 2 * castFar * lean, y: 2 * castFar, blur: 2 * castBlur, spread: 0, color: fade(castColour, castNear) },
      { inset: false, x: 5.2 * castFar * lean, y: 5.2 * castFar, blur: 5.6 * castBlur, spread: 0, color: fade(castColour, castWide) },
    ], over: [
      { inset: true, x: lean, y: 1, blur: 0, spread: 0, color: bevelInner },
      { inset: true, x: 0, y: 0, blur: 0, spread: 1, color: day ? none : rgb("#ffffff", 0.04 * edgeLight) },
    ] } as Look,
    well: { background: hollow, gradients: [], shadows: [
      { inset: true, x: lean, y: 1, blur: 2 * castSoft, spread: 0, color: day ? rgb("#1b1a18", 0.05 * edgeShadow) : rgb("#000000", 0.3 * edgeShadow) },
      { inset: true, x: 1.2 * castFar * lean, y: 1.2 * castFar, blur: 1.4 * castBlur, spread: 0, color: fade(castColour, 0.5 * castNear) },
    ] } as Look,
    channel: { background: day ? surface3 : mix(canvas, 0.75, rgb("#000000")), gradients: [], shadows: [
      { inset: true, x: lean, y: 1, blur: 2, spread: 0, color: day ? rgb("#1b1a18", 0.06 * edgeShadow) : rgb("#000000", 0.4 * edgeShadow) },
      { inset: true, x: 0, y: 0, blur: 0, spread: 1, color: wellEdge },
    ] } as Look,
    floating: { background: pane, gradients: [], shadows: [
      { inset: true, x: lean, y: 1, blur: 0, spread: 0, color: day ? none : rgb("#ffffff", 0.07 * edgeLight) },
      { inset: false, x: 0, y: 0, blur: 0, spread: edgeWidth, color: mix(castLight, castRim, mix(edgeTone, edgeInk, day ? rgb("#1b1a18", 0.1 * edgeFaint) : rgb("#ffffff", 0.08 * edgeFaint))) },
      { inset: false, x: 12 * lean, y: 12, blur: 32 * castSoft, spread: -8, color: day ? rgb("#1b1a18", 0.2 * floatShadow) : rgb("#000000", 0.65 * floatShadow) },
      { inset: false, x: 2 * lean, y: 2, blur: 6 * castSoft, spread: 0, color: day ? rgb("#1b1a18", 0.06 * floatShadow) : rgb("#000000", 0.3 * floatShadow) },
      { inset: false, x: 3 * castFar * lean, y: 3 * castFar, blur: 3 * castBlur, spread: 0, color: fade(castColour, castNear) },
      { inset: false, x: 7.8 * castFar * lean, y: 7.8 * castFar, blur: 8.4 * castBlur, spread: 0, color: fade(castColour, castWide) },
    ] } as Look,
    grip: { background: none, gradients: [{ angle: 180, stops: [[rgb("#ffffff")], [day ? oklch(0.9586, Math.min(0.04, 0.0057 * tint), paperHue) : oklch(0.8796, Math.min(0.04, 0.0059 * tint), paperHue)]] }], shadows: [
      { inset: true, x: lean, y: 1, blur: 0, spread: 0, color: rgb("#ffffff", 0.9) },
      { inset: false, x: 0, y: 0, blur: 0, spread: edgeWidth, color: gripRing },
      { inset: false, x: lean * edgeStep, y: edgeStep, blur: 3 * castSoft * edgeBlur, spread: 0, color: mix(edgePlate, edgeHard, rgb("#000000", 0.26 * edgeShadow)) },
    ] } as Look,
    primary: raisedFill(accent, accentEdge),
    grave: raisedFill(badFill, mix(badFill, 0.72, rgb("#000000"))),
  };
  return { colors, looks };
}
