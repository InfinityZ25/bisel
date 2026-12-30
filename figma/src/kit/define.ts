/*
 * How a component and a family are said. Nothing here touches Figma.
 */
import { nice } from "../said.ts";
import type { El } from "./el.ts";

/** A property a layer is tied to. `draw` gets one for each. */
export interface PropRef {
  prop: string;
  type: "TEXT" | "BOOLEAN" | "INSTANCE_SWAP";
  value: string | boolean;
}

interface Said {
  /** One line on what it's for. It's in the table on the page. */
  says: string;
}
export type Property = (PropRef extends infer R ? Omit<R & {}, "prop"> : never) & Said & { from?: string[] };

/** Words. */
export const words = (value: string, says: string): Property & { type: "TEXT" } => ({ type: "TEXT", value: /[<{=]/.test(value) ? value : nice(value), says: nice(says) });
/** There or not. */
export const yes = (value: boolean, says: string): Property & { type: "BOOLEAN" } => ({ type: "BOOLEAN", value, says: nice(says) });
/** One of the icons, or another component by its name. `from` is what's offered first. */
export const swap = (value: string, says: string, from?: string[]): Property & { type: "INSTANCE_SWAP" } => ({ type: "INSTANCE_SWAP", value, says: nice(says), ...(from ? { from } : {}) });

export interface Def {
  /** The only one of that name. A full stop first keeps it out of the library. */
  name: string;
  /** What it was called before, so that what uses it follows. */
  was?: string;
  says: string;
  /** Another page of the site than its family's. */
  link?: string;
  variants: Record<string, readonly string[]>;
  /** What each of them is for, in the table. */
  variantsSay?: Record<string, string>;
  /** Those that don't exist. */
  skip?: (variant: Record<string, string>) => boolean;
  properties: Record<string, Property>;
  /** Which of the variants go across. The last one, if it isn't said. The others go down, one block after the other. */
  across?: string[];
  /** The property with the states, so a prototype goes from one to the next: pointed at, pressed. */
  states?: { prop: string; rest: string; hover?: string; pressed?: string };
  /** What a press changes: a switch goes on, a menu opens. */
  presses?: { prop: string; from: string; to: string; /** How: a time and a curve of the tokens. */ with?: "press" | "spring-fast" | "spring" }[];
  draw: (variant: Record<string, string>, property: Record<string, PropRef>) => El;
  family?: string;
}

type Of<V extends Record<string, readonly string[]>> = { [K in keyof V]: V[K][number] };

/** A component, and all its variants. */
export function component<const V extends Record<string, readonly string[]>, const P extends Record<string, Property>>(
  said: Omit<Def, "variants" | "properties" | "draw" | "skip" | "across" | "variantsSay"> & {
    variants?: V;
    variantsSay?: { [K in keyof V]?: string };
    properties?: P;
    across?: (keyof V & string)[];
    skip?: (variant: Of<V>) => boolean;
    draw: (variant: Of<V>, property: { [K in keyof P]: PropRef }) => El;
  },
): Def {
  return { variants: {}, properties: {}, ...said, says: nice(said.says) } as unknown as Def;
}

/** Whether it's a component's property and not a value. */
export const isRef = (value: unknown): value is PropRef => !!value && typeof value === "object" && "prop" in value;

export interface Part {
  /** The layer it points at, by its name. */
  layer: string;
  name: string;
  says: string;
  /** Which side the number stands on. */
  side?: "top" | "bottom" | "left" | "right";
}

export interface Docs {
  /** The one loud thing on the page: the component, large, in the lamp's light. */
  hero: { draw: () => El; zoom?: number; /** How tall the stage is: 480, unless it needs more. */ h?: number; says?: string; /** It gives light of its own. Only for what's on, or in full colour. */ lit?: boolean };
  /** What it's for, and what's better for something else. A few words each. */
  use: string[];
  instead: string[];
  anatomy: { draw: () => El; zoom?: number; parts: Part[] };
  /** What each is drawn with, measured. The numbers come from the drawing itself. */
  measures: { name: string; draw: () => El; zoom?: number; notes?: string[] }[];
  /** The same in light and in the dark. */
  looks: () => El;
  /** What moves: what, how long, how. The times by their tokens. */
  motion?: { what: string; time: string; ease: "ease-out" | "spring" | "ease-move" | "ease-drawer"; how: string }[];
  /** In pairs: what to do and what not to, each with a reason. */
  advice: { do: () => El; dont: () => El; why: [string, string] }[];
  /** At least two pieces of a real screen, from an app that doesn't exist. */
  scenes: { name: string; says: string; draw: () => El }[];
  /** What the keyboard does besides what the site's catalogue says. */
  keys?: [string, string][];
  /** What it says and does for whoever can't see it, or can't hold a mouse. */
  access: string[];
  code: { react: string; element: string; native: string };
}

export interface Family {
  /** The one it has on the site, in site/catalog.ts. */
  slug: string;
  components: Def[];
  docs: Docs;
  /** Colours that no token has, only for this. Named after it: "switch-rim". */
  colours?: Record<string, { light: string; dark: string; says: string; for: "fill" | "ink" | "line" | "edge" | "light" }>;
}

export const family = (said: Family): Family => {
  for (const def of said.components) def.family = said.slug;
  return said;
};
