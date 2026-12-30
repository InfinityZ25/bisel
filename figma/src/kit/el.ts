/*
 * What a drawing is said in. A family writes a tree of these, and mount.ts
 * turns it into Figma's layers, in the order Figma wants things done, with
 * every token a variable. The same tree can be a component, a picture of it in
 * the dark, or the same five times as large.
 */
import type { PropRef } from "./define.ts";

import { nice } from "../said.ts";
import { simple } from "./path.ts";

/** A colour by its token: "ink-2". */
export type Token = string;
/** A stop of a gradient: where, which colour, and how much of it. One that's less than all of it can't follow its variable. */
export type Stop = [at: number, colour: Token, share?: number];
export type Paint =
  | Token
  /** One of the faces a raised thing has: a paint style. */
  | { face: string }
  /** Degrees as CSS counts them: 180 is from top to bottom. */
  | { linear: number; stops: Stop[] }
  /** Round, from its middle out. `at` is where the middle is, from 0 to 1, and `reach` how far it goes, both in shares of the box. */
  | { radial: { at: [number, number]; reach: [number, number] }; stops: Stop[] }
  /** Round its middle, with the clock, from so many degrees: 0 begins at the top, as CSS counts it. */
  | { angular: number; stops: Stop[] }
  /** A colour at a share of itself. It doesn't follow its variable, so only for light in a picture. */
  | { colour: Token; share: number }
  /** A colour that's worked out, for a picture of colours. Never in a component. */
  | { hex: string }
  | { image: string };

export interface Shadow {
  inset?: boolean;
  x?: number;
  y?: number;
  blur?: number;
  spread?: number;
  colour: Token;
  /** Less than all of it. It doesn't follow its variable then. */
  share?: number;
}

/** Pixels, or a number of the file by its name: "control/md". Spaces and icon sizes that have one find it by themselves. */
export type Num = number | string;
export type Size = "hug" | "fill" | Num;

export interface Placed {
  /** What the layer's called. In what stands beside each other it's best to have each its own. */
  name?: string;
  w?: Size;
  h?: Size;
  minW?: number;
  maxW?: number;
  minH?: Num;
  maxH?: number;
  /** Out of the flow, this far from the top left corner of what holds it. */
  at?: [x: number, y: number];
  /** Out of the flow, this far from the sides of what holds it: all of them, or top, right, bottom and left with null for a side that's let go. Less than nothing is outside. It follows when that changes size. */
  inset?: number | [top: number | null, right: number | null, bottom: number | null, left: number | null];
  /** What holds still when what holds it changes size. Left and top if it isn't said. */
  pin?: [x: "MIN" | "MAX" | "CENTER" | "STRETCH" | "SCALE", y: "MIN" | "MAX" | "CENTER" | "STRETCH" | "SCALE"];
  /** A yes or no of the component, or simply whether it's there to be seen. */
  show?: PropRef | boolean;
  /** Per cent, or "opacity/off". */
  opacity?: Num;
  /** Degrees, as CSS turns: with the clock. */
  turn?: number;
  blend?: BlendMode;
  /** What comes after it in the same box is only seen inside its shape: liquid in a glass, a picture in a star. It isn't seen itself. Put it first, in a box of its own that's `free`. */
  mask?: boolean;
  /** This many times its own size, with everything in it. Only its colours are still bound, so it's for looking at. */
  zoom?: number;
}

export interface Dressed {
  fill?: Paint | Paint[] | null;
  stroke?: Paint | null;
  /** One, or each side: top, right, bottom, left. */
  strokeW?: Num | [number, number, number, number];
  strokeAlign?: "INSIDE" | "OUTSIDE" | "CENTER";
  /** The line takes room, as a border does in CSS. A field's does by itself. */
  strokeCounts?: boolean;
  dash?: [number, number];
  /** A corner by its token, "card", or pixels, or four of them. */
  radius?: Num | [Num, Num, Num, Num];
  /** How high it stands: a depth's style. It brings its face, its corner and what else it needs. */
  depth?: string;
  shadows?: Shadow[];
  /** Blurred itself, or what's behind it. */
  blur?: number;
  behind?: number;
}

export interface BoxSaid extends Placed, Dressed {
  flow?: "row" | "column" | "none";
  gap?: Num;
  /** Between the lines, when it wraps. */
  lines?: Num;
  /** All round, up and down with left and right, or top, right, bottom and left. */
  pad?: Num | [Num, Num] | [Num, Num, Num, Num];
  /** Across the flow. */
  align?: "start" | "center" | "end" | "baseline";
  /** Along it. */
  justify?: "start" | "center" | "end" | "between";
  wrap?: boolean;
  clip?: boolean;
  /** Everything in it in the light or in the dark. */
  scheme?: "light" | "dark";
  /** What it says to the browser of layers when it's a screen: a link to go to. */
  link?: string;
  /** More to put in it once the rest stands, out of the flow: callouts, measures. */
  marks?: (seen: Seen) => El[];
}

export interface Box extends BoxSaid {
  kind: "box" | "slot";
  kids: El[];
  /** What a slot is for. */
  says?: string;
}

export type Weight = "text" | "control" | "title";
export interface Run {
  text: string;
  color?: Token;
  weight?: Weight;
  underline?: boolean | Token;
  mono?: boolean;
  link?: string;
}
export interface TextSaid extends Placed {
  /** One of the seven sizes, or a style of its own as "docs/title". */
  size?: string;
  /** Pixels and the line's height, and how far apart the letters are in per cent: only for what the library itself draws in a size of its own, like a clock's figures. `size` still says whose letters. */
  px?: [size: number, line: number, spacing?: number];
  weight?: Weight;
  /** A token, or any paint: words can be lit from one side. */
  color?: Paint;
  /** Light behind the letters, or under them. */
  shadows?: Shadow[];
  blur?: number;
  align?: "start" | "center" | "end";
  /** It ends in three dots after this many. */
  lines?: number;
  /** Figures that line up. */
  figures?: boolean;
  mono?: boolean;
  /** Or the colour of the line, for a link. */
  underline?: boolean | Token;
  link?: string;
}
export interface Text extends TextSaid {
  kind: "text";
  text: string | PropRef | (string | Run)[];
}

export interface ShapeSaid extends Placed, Dressed {
  cap?: "ROUND" | "NONE" | "SQUARE";
  /** Part of a circle: from where to where in degrees from the right, with the clock, and how much of the middle is gone. */
  arc?: [from: number, to: number, hole: number];
}
export interface Shape extends ShapeSaid {
  kind: "shape";
  shape: "rect" | "ellipse" | "path";
  /** An outline, all of it from the corner of what holds it. */
  d?: string;
}

export interface IconSaid extends Placed {
  size?: number;
  color?: Token;
  /** For a mark of 14 pixels or less, so it doesn't fade. */
  strong?: boolean;
}
export interface Icon extends IconSaid {
  kind: "icon";
  icon: string | PropRef;
}

export interface UseSaid extends Placed {
  /** Its own properties are shown with those of what it's in. */
  expose?: boolean;
  /** What goes in its slots, by their names. */
  fill?: Record<string, El[]>;
  /** What the components inside it say, by the names of their layers: { Middle: { Label: "Today" } }. */
  within?: Record<string, Record<string, string | boolean>>;
}
export interface Use extends UseSaid {
  kind: "use";
  of: string | PropRef;
  props: Record<string, string | boolean>;
}

/** A layer that's there already: a component's own set. */
export interface There {
  kind: "there";
  component: string;
  name?: string;
}

export type El = Box | Text | Shape | Icon | Use | There;
type Kid = El | null | undefined | false | Kid[];
const flat = (kids: Kid[]): El[] => (kids.flat(9) as (El | null | undefined | false)[]).filter((kid): kid is El => !!kid);

/** Side by side. */
export const row = (said: BoxSaid, ...kids: Kid[]): Box => ({ kind: "box", flow: "row", align: "center", ...said, kids: flat(kids) });
/** One under the other. */
export const column = (said: BoxSaid, ...kids: Kid[]): Box => ({ kind: "box", flow: "column", ...said, kids: flat(kids) });
/** Each where it says, with `at`. */
export const free = (said: BoxSaid, ...kids: Kid[]): Box => ({ kind: "box", flow: "none", ...said, kids: flat(kids) });
/** Where whoever uses it puts what they need. */
export const slot = (name: string, said: BoxSaid & { says: string }, ...kids: Kid[]): Box => ({ kind: "slot", flow: "column", ...said, name, kids: flat(kids) });
/** Words. */
export const text = (said: Text["text"], how: TextSaid = {}): Text => ({
  kind: "text",
  text: how.mono ? said : typeof said === "string" ? nice(said) : Array.isArray(said) ? said.map((run) => (typeof run === "string" ? nice(run) : run.mono ? run : { ...run, text: nice(run.text) })) : said,
  ...how,
});
/** One of Lucide's, by its name there. */
export const icon = (name: Icon["icon"], how: IconSaid = {}): Icon => ({ kind: "icon", icon: name, ...how });
/** Another component, by its name, with its properties by theirs. */
export const use = (of: Use["of"], props: Use["props"] = {}, how: UseSaid = {}): Use => ({ kind: "use", of, props: Object.fromEntries(Object.entries(props).map(([key, value]) => [key, typeof value === "string" && !/[<{=]/.test(value) && /\s/.test(value) ? nice(value) : value])), ...how });
export const rect = (said: ShapeSaid): Shape => ({ kind: "shape", shape: "rect", ...said });
export const ellipse = (said: ShapeSaid): Shape => ({ kind: "shape", shape: "ellipse", ...said });
/** Whatever comes after this one in the same box is only seen inside it. */
export const masked = (shape: Shape): Shape => ({ ...shape, mask: true, ...(shape.fill === undefined ? { fill: "ink" } : {}) });
/** An outline of your own, from data: work out where it goes, never draw it by eye. Whatever an SVG has in its `d` will do. */
export const path = (d: string, said: ShapeSaid): Shape => ({ kind: "shape", shape: "path", d: simple(d), ...said });
/** A straight line. */
export const line = (from: [number, number], to: [number, number], said: ShapeSaid): Shape => path(`M ${from.join(" ")} L ${to.join(" ")}`, said);
/** A component's own set, to be shown on its page. There's one, so say it once. */
export const there = (component: string): There => ({ kind: "there", component });
/** This many times as large, with everything in it, for looking at. */
export const zoomed = <T extends El>(by: number, el: T): El => ({ ...el, zoom: by }) as El;
/** Room that takes whatever's left. */
export const spring = (): Box => ({ kind: "box", flow: "none", name: "Room", w: "fill", h: 1, kids: [] });

export interface Area {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** What stands already, for whoever puts marks on it. */
export interface Seen {
  /** The first layer of that name in here, or a path of them: "Specimen/Label". Where it is, from the corner of this box. */
  find(name: string): Area | null;
  /** All of them. */
  all(name: string): Area[];
  w: number;
  h: number;
  /** What was said of a layer, and how much larger it's drawn. */
  said(name: string): { el: El; zoom: number; kids: { el: El; area: Area }[]; area: Area } | null;
}
