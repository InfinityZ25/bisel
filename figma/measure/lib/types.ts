/* What measure writes. Everything is in CSS pixels, from the top left of the picture, so a pixel of a 2x picture is half of one here. */

/** A side of something: one number when all four are the same, two for block and inline, or all four from the top, clockwise. */
export type Sides = number | [number, number] | [number, number, number, number];
export type Box = [x: number, y: number, width: number, height: number];

export type Shadow = { inset?: true; x: number; y: number; blur: number; spread: number; color: string; /** The token the colour comes from, or the shadow it's part of. */ token?: string };
export type Stop = { at: number | string; color: string; token?: string };
export type Gradient = { type: "linear" | "radial" | "conic" | "image"; /** Degrees, as CSS counts them: 180 is from top to bottom. */ angle?: number; repeats?: true; /** The rest of what CSS says of it: a shape, a place, an address. */ shape?: string; size?: string; position?: string; /** Painted once, where that says, and not over and over. */ once?: true; stops?: Stop[] };
export type Line = { width: number; style?: string; color: string; token?: string };

export type Drawn = {
  /** The component of Bisel this is the outermost part of. Several when one is made of another, the outer one first. */
  is?: string | string[];
  /** What it was given, where it's a word, a number or a yes. */
  props?: Record<string, string | number | boolean>;
  /** The part of the page it is, or "::before" and "::after" for what a stylesheet draws. */
  tag: string;
  role?: string;
  name?: string;
  state?: string[];
  box: Box;
  /** It takes the pointer or the keyboard, and something else is drawn for it. */
  unseen?: true;
  rotate?: number;
  scale?: number | [number, number];
  /** Degrees it slants, once it's turned. */
  skew?: number;
  /** Another transform than those, as CSS has it. */
  transform?: string;
  /** Which of STYLE.md's depths it has. */
  depth?: string;
  absolute?: true;
  z?: number;

  /** "block" is one under another, with nothing said between them. "inline" is words with something among them: one text, in several styles. */
  layout?: "row" | "column" | "grid" | "table" | "block" | "inline";
  reverse?: true;
  gap?: number | [row: number, column: number];
  align?: string;
  justify?: string;
  wrap?: true;
  columns?: string;
  pad?: Sides;
  margin?: Sides;
  grow?: number;
  self?: string;
  min?: { width?: number; height?: number };
  max?: { width?: number; height?: number };
  heightToken?: string;

  fill?: string;
  fillToken?: string;
  gradients?: Gradient[];
  border?: Line | { top?: Line; right?: Line; bottom?: Line; left?: Line };
  outline?: Line & { offset: number };
  radius?: number | string | (number | string)[];
  radiusToken?: string;
  shadows?: Shadow[];
  /** When every layer is of one token. */
  shadowToken?: string;
  opacity?: number;
  filter?: string;
  backdrop?: string;
  blend?: string;
  mask?: string;
  clipPath?: string;
  /** What's outside it isn't seen. "x" when only at its sides. */
  clips?: true | "x" | "y";
  /** Its fill is only seen through the letters in it. */
  fillsText?: true;
  /** What's behind a dialog. */
  scrim?: { fill?: string; fillToken?: string; backdrop?: string };

  text?: string;
  /** Where it breaks, when it takes more than one line. */
  lines?: string[];
  cut?: true;
  font?: string;
  size?: number;
  sizeToken?: string;
  weight?: number;
  line?: number;
  spacing?: number;
  color?: string;
  colorToken?: string;
  textAlign?: string;
  /** A line round the letters. Under them, only its outer half is seen. */
  stroke?: { width: number; color: string; under?: true };
  textShadows?: Shadow[];
  figures?: string;
  decoration?: string;
  placeholder?: true;

  /** Lucide's name for it. */
  icon?: string;
  /** Complete, with every colour and width worked out: createNodeFromSvg takes it as it is. For a canvas, what was drawn on it. */
  svg?: string;
  /** Which token each colour in it is. */
  paints?: Record<string, string>;
  /** How many characters of svg were left out, because it's a picture and not a part of anything. */
  svgLeftOut?: number;
  image?: { from: string; width: number; height: number; fit?: string };
  canvas?: true;
  /** What of a canvas was only ever pixels, so svg hasn't got it: all of it, or how many times something was put there. */
  painted?: "all" | number;

  children?: Drawn[];
};

export type Measured = {
  what: string;
  title?: string;
  caption?: string;
  scheme: "light" | "dark";
  state: string;
  /** How the state was put on: with a real pointer or keyboard, or said to the browser for several at once. */
  how?: "real" | "forced" | "fieldset";
  pointer: "fine" | "coarse";
  locale: string;
  /** The window it was in. */
  window: { width: number; height: number };
  steps?: string[];
  picture: { file: string; scale: number; width: number; height: number };
  page: { fill: string; token?: string };
  /** It never stopped changing, so another run gives other figures. */
  live?: true;
  /** How close it comes, of 100, when it's drawn again from this alone. What was painted as pixels isn't counted. */
  redrawn?: number;
  tree: Drawn[];
  /** What's in the top layer: an open menu, a dialog, a tooltip, a toast. With a dialog that takes over, there's nothing but this. */
  above?: Drawn[];
};
