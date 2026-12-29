import { casts, cuts, plain, shapes, type Numbers } from "./tokens";

/** Light or dark. */
export type Scheme = "light" | "dark";
export type Motion = "settled" | "fluid" | "lively";

/**
 * A theme, as a few choices that depend on each other, called what the web's
 * are called. What isn't said is Bisel's own. The web has four more, and they
 * aren't here because a phone couldn't keep the promise: what things are made
 * of and how much that blurs, what glows, and the size of a button, which under
 * a finger is what it has to be.
 */
export type Look = {
  /** The main colour, in degrees round the wheel: 0 is pink, 90 yellow, 150 green, 240 blue. */
  hue?: number;
  /** How strong the colours are, from 0, which is grey, to 0.14. How light they are is fixed, so words can always be read. */
  chroma?: number;
  /** Degrees from the main colour to the highlight. */
  highlight?: number;
  /** Degrees from the main colour to the third. */
  third?: number;
  /** What the page is tinted with: its own warm paper by day and cool dusk by night, or one of the three colours. */
  paper?: "own" | "main" | "highlight" | "third";
  /** How much of it, from 0, a plain grey, to 6. */
  tint?: number;
  /** How far the page is from white by day, from 0 to 3. */
  light?: number;
  /** How far it is from black by night, from 0 to 2. */
  dark?: number;
  /** How an edge is cut. */
  edge?: keyof typeof cuts;
  /** The ends of buttons and fields. */
  shape?: keyof typeof shapes;
  /** The corners of everything else, from 0 to 1.6 times their own. */
  round?: number;
  /** How shadows fall. Those with the most in them cost the most: `long`, `deep` and `tinted` aren't for a list of forty. */
  cast?: keyof typeof casts;
  /** Where the light stands, from -1 on the left to 1 on the right. */
  sun?: number;
  /** How things arrive: they settle, they flow, or they go a little too far and come back. */
  motion?: Motion;
};

/** Every number behind a look. */
export function numbersOf({ hue = plain.hue, chroma = plain.chroma, highlight = plain.highlightTurn, third = plain.thirdTurn, paper = "own", tint = plain.tint, light = plain.shadeLight, dark = plain.shadeDark, edge = "bevel", cast = "soft", sun = plain.sun }: Look): Numbers {
  const own = { own: null, main: hue, highlight: hue + highlight, third: hue + third }[paper];
  return {
    ...plain,
    hue,
    chroma,
    highlightTurn: highlight,
    thirdTurn: third,
    paperHue: own ?? plain.paperHue,
    duskHue: own ?? plain.duskHue,
    tint,
    shadeLight: light,
    shadeDark: dark,
    sun,
    ...cuts[edge],
    ...casts[cast],
  };
}
