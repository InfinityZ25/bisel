import type { CSSProperties } from "react";

/** A theme, as a few choices that depend on each other. Everything a component is painted with is worked out from these. */
export type Theme = {
  /** The main colour: its place on the wheel, in degrees from 0 to 359. 0 is pink, 90 yellow, 150 green, 240 blue. */
  hue: number;
  /** How strong the colours are, from 0, which is grey, to 0.14. How light they are is not for a theme to say, so words stay readable. */
  chroma: number;
  /** Degrees round the wheel from the main colour to the highlight. A turn, not a colour: change the hue and it comes along. */
  highlight: number;
  /** Degrees from the main colour to the third, which charts use. */
  third: number;
  /** What the page is tinted with: its own warm paper by day and cool dusk by night, or one of the three colours. */
  paper: "own" | "main" | "highlight" | "third";
  /** How much of it, from 0, a plain grey, to 6. */
  tint: number;
  /** How far the page is from white in light, from 0 to 3. */
  light: number;
  /** How far it is from black in dark, from 0 to 2. */
  dark: number;
  /** How strongly an edge is drawn, from 0.4 to 2. Past 1 it turns to ink. */
  line: number;
  /** The light along the top of what can be pressed, from 0 to 2. Past 1 it's polished, and mirrors a horizon. */
  shine: number;
  /** The shadow under it, from 0 to 2. */
  shadow: number;
  /** How wide the edge is, in pixels: 1, 1.5 or 2. */
  width: number;
  /** The shadow as a solid step of ink, like a rubber stamp. */
  hard: boolean;
  /** The ends of buttons and fields. */
  shape: "pill" | "soft" | "square" | "sharp";
  /** The corners of cards, menus and dialogs, from 0 to 1.6 times their own. */
  round: number;
  /** How large controls are. Under a finger they never go below 44 pixels. */
  size: "compact" | "normal" | "roomy";
  font: "geist" | "system" | "rounded" | "serif" | "mono";
  /**
   * What floating things, bars and cards are made of. Frosted is milky, glass is
   * clear with a bright cut edge, and liquid is glass that bends what's behind it
   * at that edge, in the browsers that can. Words on any of them pass 4.5:1
   * whatever is behind.
   */
  material: "solid" | "frosted" | "glass" | "liquid";
  /** How much they blur what's behind them, from 0 to 2 times their own. */
  blur: number;
  /**
   * How shadows fall. Soft is Bisel's own; crisp is noon; long is a low sun;
   * deep falls in several steps; tinted takes the colour of what casts it; hard
   * is printed, a solid step to one side; neon is light instead of shadow.
   */
  cast: "soft" | "crisp" | "long" | "deep" | "tinted" | "hard" | "neon";
  /** Where the light stands, from -1 on the left to 1 on the right. Every shadow falls the other way, and every bright edge faces it. */
  sun: number;
  /** How much what's lit shines on what's round it, from 0 to 2: the main button, a switch that's on, the line of a chart. */
  glow: number;
  /** How things move. Settled arrives and stays; fluid sets off gently and flows; lively goes a little too far and comes back. */
  motion: "settled" | "fluid" | "lively";
};

/** The original look, and what a theme that says less is filled up with. */
export const defaultTheme: Theme = {
  hue: 241, chroma: 0.11, highlight: 60, third: 180, paper: "own", tint: 1, light: 1, dark: 1,
  line: 1, shine: 1, shadow: 1, width: 1, hard: false, shape: "pill", round: 1, size: "normal", font: "geist",
  material: "solid", blur: 1, cast: "soft", sun: 0, glow: 0, motion: "settled",
};

/**
 * The rules of the colour wheel: from the main colour, how many degrees to turn
 * for the highlight and for the third. They hold for any main colour, which is
 * why a theme keeps the turns and not the colours.
 */
export const harmonies = {
  /** One colour, lighter and darker. */
  one: [0, 0],
  /** The ones beside it: calm. */
  neighbours: [30, 330],
  /** A neighbour, and the one across the wheel: calm, with one thing that stands out. */
  accented: [180, 30],
  /** The one across the wheel: the most contrast there is. */
  opposite: [180, 0],
  /** The two beside the opposite: almost the contrast, without the fight. */
  beside: [150, 210],
  /** Three, the same distance apart: lively. */
  triangle: [120, 240],
  /** Corners of a long rectangle, two pairs of opposites: rich, with one side leading. */
  rectangle: [60, 180],
  /** Corners of a square: the most different colours, and the hardest to keep quiet. */
  square: [90, 180],
} as const satisfies Record<string, readonly [highlight: number, third: number]>;
export type Harmony = keyof typeof harmonies;

const around = (degrees: number) => ((degrees % 360) + 360) % 360;
/** How far apart two places on the wheel are, the short way round. */
const apart = (one: number, other: number) => Math.abs(around(one - other + 180) - 180);

/** Which rule a theme follows, whichever way round the wheel it goes. null if it has turns of its own. */
export function harmonyOf({ highlight, third }: Pick<Theme, "highlight" | "third">): Harmony | null {
  const same = ([one, other]: readonly [number, number], way: 1 | -1) => around(one * way) === around(highlight) && around(other * way) === around(third);
  return (Object.keys(harmonies) as Harmony[]).find((name) => same(harmonies[name], 1) || same(harmonies[name], -1)) ?? null;
}

type Edge = Pick<Theme, "line" | "shine" | "shadow" | "width" | "hard">;
/** Five ways to cut the edge of what can be pressed. */
export const edges = {
  /** A hairline cut, light along the top, a soft drop. */
  bevel: { line: 1, shine: 1, shadow: 1, width: 1, hard: false },
  /** A line and hardly anything else. */
  fine: { line: 1.2, shine: 0, shadow: 0.25, width: 1, hard: false },
  /** Almost no line: the shadow carries it. */
  soft: { line: 0.4, shine: 0.75, shadow: 2, width: 1, hard: false },
  /** More of everything. */
  deep: { line: 1.2, shine: 2, shadow: 1.5, width: 1, hard: false },
  /** Drawn in ink, on a solid step. */
  ink: { line: 1.8, shine: 0, shadow: 1, width: 1.5, hard: true },
} as const satisfies Record<string, Edge>;
export type EdgeName = keyof typeof edges;

/** Which of the five a theme has, or null if its edge is its own. */
export function edgeOf(theme: Edge): EdgeName | null {
  return (Object.keys(edges) as EdgeName[]).find((name) => (Object.keys(edges[name]) as (keyof Edge)[]).every((key) => edges[name][key] === theme[key])) ?? null;
}

/** Where the colours that mean something are on the wheel. */
const meanings = { bad: 28, warn: 75, good: 158 } as const;

/** The meaning a theme's highlight could be mistaken for: a highlight near red reads as wrong. null when it's clear of all three. */
export function highlightClash({ hue, highlight, chroma }: Pick<Theme, "hue" | "highlight" | "chroma">): keyof typeof meanings | null {
  if (chroma < 0.03) return null;
  return (Object.keys(meanings) as (keyof typeof meanings)[]).find((name) => apart(hue + highlight, meanings[name]) < 20) ?? null;
}

const papers = ["own", "main", "highlight", "third"] as const;
const shapes = { pill: "999px", soft: "10px", square: "5px", sharp: "0px" } as const;
const sizes = { compact: 0.875, normal: 1, roomy: 1.125 } as const;
const fonts = {
  geist: null,
  system: "ui-sans-serif, system-ui, sans-serif",
  rounded: 'ui-rounded, "SF Pro Rounded", "Hiragino Maru Gothic ProN", Quicksand, Nunito, system-ui, sans-serif',
  serif: 'ui-serif, "New York", Charter, "Iowan Old Style", Georgia, serif',
  mono: "var(--bisel-font-mono)",
} as const;

/** One choice in a code: how many there are, which one this is, and the other way. */
type Slot = { of: number; write: (theme: Theme) => number; read: (index: number, theme: Theme) => void };
const steps = (key: { [K in keyof Theme]: Theme[K] extends number ? K : never }[keyof Theme], from: number, to: number, step: number): Slot => ({
  of: Math.round((to - from) / step) + 1,
  write: (theme) => Math.round((Math.min(to, Math.max(from, Number.isFinite(theme[key]) ? theme[key] : defaultTheme[key])) - from) / step),
  read: (index, theme) => void (theme[key] = Number((from + index * step).toFixed(3))),
});
const turns = (key: "highlight" | "third"): Slot => ({ of: 72, write: (theme) => Math.round(around(theme[key]) / 5) % 72, read: (index, theme) => void (theme[key] = index * 5) });
const pick = <K extends "paper" | "shape" | "size" | "font" | "material" | "cast" | "motion">(key: K, all: readonly Theme[K][]): Slot => ({ of: all.length, write: (theme) => Math.max(0, all.indexOf(theme[key])), read: (index, theme) => void (theme[key] = all[index]) });

/** In the order they're written. A code that's out there has to stay readable, so what each kind holds never changes: a new choice goes at the end, under a new version. */
const slots: Slot[] = [
  { of: 360, write: (theme) => Math.round(around(theme.hue)) % 360, read: (index, theme) => void (theme.hue = index) },
  steps("chroma", 0, 0.14, 0.005),
  turns("highlight"),
  turns("third"),
  pick("paper", papers),
  steps("tint", 0, 6, 0.25),
  steps("light", 0, 3, 0.25),
  steps("dark", 0, 2, 0.25),
  steps("line", 0.4, 2, 0.2),
  steps("shine", 0, 2, 0.25),
  steps("shadow", 0, 2, 0.25),
  steps("width", 1, 2, 0.5),
  { of: 2, write: (theme) => Number(theme.hard), read: (index, theme) => void (theme.hard = index === 1) },
  pick("shape", ["pill", "soft", "square", "sharp"]),
  steps("round", 0, 1.6, 0.2),
  pick("size", ["compact", "normal", "roomy"]),
  pick("font", ["geist", "system", "rounded", "serif", "mono"]),
];
/** What the longer code holds after those. */
const louder: Slot[] = [
  pick("material", ["solid", "frosted", "glass", "liquid"]),
  steps("blur", 0, 2, 0.25),
  pick("cast", ["soft", "crisp", "long", "deep", "tinted", "hard", "neon"]),
  steps("sun", -1, 1, 0.25),
  steps("glow", 0, 2, 0.25),
  pick("motion", ["settled", "fluid", "lively"]),
];
const every = [...slots, ...louder];

/** The nearest theme a code can hold: every number on its step and within its limits. */
export function tidyTheme(theme: Partial<Theme>): Theme {
  const whole = { ...defaultTheme, ...theme };
  const tidy = { ...whole };
  for (const slot of every) slot.read(slot.write(whole), tidy);
  return tidy;
}

/** Without I, L, O or U: nothing to mistake for a figure, and nothing rude. */
const letters = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
/**
 * Two kinds, told apart by their length. Each has three bits for its version,
 * its choices, and eight to check: with this much room for the choices they
 * come to three groups of five letters, and to four.
 */
const kinds = [
  { version: 1n, room: 64n, length: 15, slots },
  { version: 2n, room: 89n, length: 20, slots: every },
];

/** Eight bits that catch a letter copied wrong. */
function checkOf(value: bigint): bigint {
  let sum = 0x5b;
  for (let rest = value; rest > 0n; rest >>= 8n) {
    sum ^= Number(rest & 0xffn);
    for (let bit = 0; bit < 8; bit++) sum = sum & 0x80 ? ((sum << 1) ^ 0x1d) & 0xff : sum << 1;
  }
  return BigInt(sum);
}

/**
 * The whole theme in letters and figures, to send to someone: "46Z0T-0H259-51T2X".
 * Fifteen of them, or twenty for one with a material, a cast, a sun, a glow or
 * a motion of its own. The same theme always has the same code.
 */
export function themeCode(theme: Partial<Theme>): string {
  const whole = { ...defaultTheme, ...theme };
  const { version, room, length, slots: held } = kinds[Number(louder.some((slot) => slot.write(whole) !== slot.write(defaultTheme)))];
  let value = 0n;
  for (const slot of held) value = value * BigInt(slot.of) + BigInt(slot.write(whole));
  value = (version << room) | value;
  let rest = (value << 8n) | checkOf(value);
  let code = "";
  for (let index = 0; index < length; index++) {
    code = letters[Number(rest & 31n)] + code;
    rest >>= 5n;
  }
  return code.replace(/.{5}(?=.)/g, "$&-");
}

/** The theme a code stands for, or null if it isn't one. Takes it however it was copied: in small letters, without the dashes, or as a whole link that ends in ?theme=. */
export function readThemeCode(text: string): Theme | null {
  const found = /[?&#]theme=([^&#\s]+)/i.exec(text)?.[1] ?? text;
  const code = found.toUpperCase().replace(/[^\dA-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
  const kind = kinds.find(({ length }) => length === code.length);
  if (!kind || /U/.test(code)) return null;
  let all = 0n;
  for (const letter of code) all = (all << 5n) | BigInt(letters.indexOf(letter));
  let value = all >> 8n;
  if (checkOf(value) !== (all & 0xffn) || value >> kind.room !== kind.version) return null;
  value &= (1n << kind.room) - 1n;
  const theme = { ...defaultTheme };
  for (const slot of [...kind.slots].reverse()) {
    slot.read(Number(value % BigInt(slot.of)), theme);
    value /= BigInt(slot.of);
  }
  return value ? null : theme;
}

const paperHue = { own: null, main: "var(--bisel-hue)", highlight: "calc(var(--bisel-hue) + var(--bisel-highlight-turn))", third: "calc(var(--bisel-hue) + var(--bisel-third-turn))" } as const;

/** How clear it is, what's done to what's behind, and whether that's bent. */
const materials = { solid: [0, "initial", 0], frosted: [0.5, "opacity(1)", 0], glass: [1, "opacity(1)", 0], liquid: [1, "var(--bisel-lens)", 1] } as const;
/**
 * The shadow there always is, how strong and how soft. Then the two that come
 * with the cast: how far for each step of height, how blurred, how strong the
 * near one and the wide one. Then whether they take the colour of what casts
 * them, how much of it the outline takes, and what colour the rest cast.
 */
const casts = {
  soft: [1, 1, 0, 0, 0, 0, 0, 0, "shade"],
  crisp: [0.9, 0.3, 3.5, 0.7, 0.95, 0, 0, 0, "sky"],
  long: [0.8, 0.5, 7, 4.2, 0.75, 0.5, 0, 0, "shade"],
  deep: [1, 1, 3.5, 8, 0.6, 0.5, 0, 0, "shade"],
  tinted: [0.35, 1, 3.5, 8, 0.85, 0.5, 1, 0.12, "tint"],
  hard: [0, 0, 3, 0, 1, 0, 0, 0, "ink"],
  neon: [0, 1, 0, 8, 0.8, 0.3, 1, 0.6, "light"],
} as const satisfies Record<Theme["cast"], readonly unknown[]>;
const curves = { settled: [0, "settled", "settled", "out"], fluid: [1, "fluid", "fluid", "fluid"], lively: [2, "lively", "hair", "lively"] } as const;

/** Every knob of the theme by its name in CSS. */
function knobs(theme: Partial<Theme>): Record<`--bisel-${string}`, string> {
  const look = tidyTheme(theme);
  const paper = paperHue[look.paper];
  const [clear, behind, bend] = materials[look.material];
  const [base, soft, far, blur, near, wide, own, rim, colour] = casts[look.cast];
  const [lively, spring, glide, release] = curves[look.motion];
  // There has to be something behind the glass, and a sun that's low is seen on the ground as well.
  const day = Math.max([0, 0.8, 1][clear * 2], look.cast === "long" || look.cast === "neon" ? 0.6 : 0);
  return {
    "--bisel-hue": String(look.hue),
    "--bisel-chroma": String(look.chroma),
    "--bisel-highlight-turn": String(look.highlight),
    "--bisel-third-turn": String(look.third),
    "--bisel-paper-hue": paper ?? "88",
    "--bisel-dusk-hue": paper ?? "266",
    "--bisel-tint": String(look.tint),
    "--bisel-shade-light": String(look.light),
    "--bisel-shade-dark": String(look.dark),
    "--bisel-edge-line": String(look.line),
    "--bisel-edge-light": String(look.shine),
    "--bisel-edge-shadow": String(look.shadow),
    "--bisel-edge-width": `${look.width}px`,
    "--bisel-edge-hard": String(Number(look.hard)),
    "--bisel-radius-control": shapes[look.shape],
    "--bisel-round": String(look.round),
    "--bisel-size": String(sizes[look.size]),
    "--bisel-font": fonts[look.font] ?? '"Geist Variable", "Geist", ui-sans-serif, system-ui, sans-serif',
    "--bisel-clear": String(clear),
    "--bisel-behind": behind,
    "--bisel-bend": String(bend),
    "--bisel-blur": String(look.blur),
    "--bisel-cast-base": String(base),
    "--bisel-cast-soft": String(soft),
    "--bisel-cast-far": String(far),
    "--bisel-cast-blur": String(blur),
    "--bisel-cast-near": String(near),
    "--bisel-cast-wide": String(wide),
    "--bisel-cast-own": String(own),
    "--bisel-cast-rim": String(rim),
    "--bisel-cast-colour": `var(--bisel-cast-${colour})`,
    "--bisel-sun": String(look.sun),
    "--bisel-scene": day ? "var(--bisel-daylight)" : "none",
    "--bisel-scene-light": String(day),
    "--bisel-glow": String(look.glow),
    "--bisel-lamps": look.glow ? "var(--bisel-bloom)" + (look.glow > 1 ? " var(--bisel-bloom)" : "") : "initial",
    "--bisel-lively": String(lively),
    "--bisel-ease-spring": `var(--bisel-ease-${spring})`,
    "--bisel-ease-glide": `var(--bisel-ease-${glide})`,
    "--bisel-ease-release": `var(--bisel-ease-${release})`,
  };
}

/**
 * A theme, or its code, as a style: <div className="bisel-theme" style={themeStyle("…")}>
 * for one part of a page, or on <html> for all of it. A code that can't be read gives the original.
 */
export function themeStyle(theme: Partial<Theme> | string): CSSProperties {
  return knobs(typeof theme === "string" ? (readThemeCode(theme) ?? defaultTheme) : theme) as CSSProperties;
}

/** The same as CSS for your stylesheet, with only what differs from the original. The turns stay turns, so changing the hue there still brings the rest along. */
export function themeCss(theme: Partial<Theme>): string {
  const plain = knobs(defaultTheme);
  const changed = Object.entries(knobs(theme)).filter(([name, value]) => plain[name as keyof typeof plain] !== value);
  if (!changed.length) return `/* Bisel theme ${themeCode(theme)}: the original, with nothing to change. */\n`;
  return `/* Bisel theme ${themeCode(theme)} */\n:root {\n${changed.map(([name, value]) => `  ${name}: ${value};\n`).join("")}}\n`;
}

export type RandomOptions = {
  /** How often it's a loud one, from 0, never, to 1, always. */
  bold?: number;
  /** Where the chance comes from, to have the same one twice. */
  random?: () => number;
};
/** One of several, with how likely each is. */
type Among = <T>(...options: [T, number][]) => T;
type Colour = Pick<Theme, "hue" | "highlight" | "third" | "chroma">;

/**
 * The loud end. Drawn one by one, its settings fight: a hard shadow under glass,
 * neon at noon. So a loud theme starts from an idea that holds them together,
 * and chance only moves things within it. Each has one thing that's loud, and
 * the rest gives way to it.
 */
const ideas: { [name: string]: (among: Among) => Partial<Theme> } = {
  /** Ink on paper, a step to one side. Nothing blurred, nothing shining. */
  print: (among) => ({
    ...edges.ink, shadow: 1, width: among([1.5, 2], [2, 1]), cast: "hard", sun: among([-1, 3], [1, 2], [-0.5, 2], [0.5, 1]),
    ...among<Partial<Theme>>([{ shape: "square", round: 0.4 }, 3], [{ shape: "sharp", round: 0 }, 2], [{ shape: "soft", round: 0.8 }, 2], [{ shape: "pill", round: 1.2 }, 1]),
    chroma: among([0.125, 1], [0.14, 2]), ...among<Partial<Theme>>([{ paper: "own", tint: 5 }, 3], [{ paper: "highlight", tint: 4 }, 1], [{ paper: "main", tint: 4 }, 1]),
    light: among([1, 1], [1.5, 2], [2, 1]), dark: among([1, 1], [1.25, 1]), font: among<Theme["font"]>(["geist", 3], ["rounded", 2], ["mono", 1], ["serif", 1]), motion: among<Theme["motion"]>(["lively", 2], ["settled", 1]),
  }),
  /** Instruments in the dark. It gives its own light, so there's no sun. */
  night: (among) => ({
    ...edges[among<EdgeName>(["deep", 2], ["fine", 1])], cast: "neon", sun: 0, glow: among([0.75, 1], [1, 2], [1.5, 1]), material: among<Theme["material"]>(["glass", 2], ["solid", 2], ["frosted", 1]),
    ...among<Partial<Theme>>([{ shape: "soft", round: 0.8 }, 3], [{ shape: "pill", round: 1.2 }, 2], [{ shape: "square", round: 0.4 }, 1]),
    chroma: among([0.125, 1], [0.14, 2]), paper: among<Theme["paper"]>(["main", 2], ["third", 1]), tint: among([1.5, 1], [2.5, 1]), light: among([1.25, 1], [2, 1]), dark: among([0, 1], [0.25, 2], [0.5, 2]),
    font: among<Theme["font"]>(["geist", 2], ["mono", 2], ["system", 1]), motion: among<Theme["motion"]>(["settled", 2], ["fluid", 1]),
  }),
  /** Something clear over something with a colour. */
  glass: (among) => ({
    ...edges.soft, ...among<Partial<Theme>>([{ material: "glass" }, 3], [{ material: "liquid" }, 3], [{ material: "frosted", blur: 1.5 }, 2]), cast: among<Theme["cast"]>(["deep", 2], ["tinted", 2], ["soft", 1]), sun: among([-0.75, 1], [-0.5, 2], [0.5, 2], [0.75, 1]), glow: among([0, 2], [0.5, 1]),
    ...among<Partial<Theme>>([{ shape: "pill", round: 1.4 }, 3], [{ shape: "pill", round: 1.6 }, 2], [{ shape: "soft", round: 1 }, 2]),
    chroma: among([0.11, 1], [0.13, 2]), paper: "main", tint: among([4, 1], [6, 2]), light: among([1.5, 1], [2.25, 1]), dark: among([0.75, 2], [1.25, 1]),
    font: among<Theme["font"]>(["geist", 3], ["system", 1], ["serif", 1]), motion: among<Theme["motion"]>(["fluid", 3], ["settled", 1]),
  }),
  /** White walls, a page with enough colour to throw a shadow on, and a sharp one on it. */
  noon: (among) => ({
    ...edges[among<EdgeName>(["fine", 2], ["bevel", 1])], cast: "crisp", sun: among([-1, 1], [-0.75, 2], [0.75, 2], [1, 1]),
    ...among<Partial<Theme>>([{ shape: "sharp", round: 0 }, 2], [{ shape: "square", round: 0.4 }, 2], [{ shape: "pill", round: 0.8 }, 1]),
    chroma: among([0.125, 1], [0.14, 2]), ...among<Partial<Theme>>([{ paper: "own", tint: 5 }, 2], [{ paper: "main", tint: 5 }, 2], [{ paper: "highlight", tint: 4 }, 1]), light: among([1, 1], [1.25, 2], [1.75, 1]), dark: among([1.75, 1], [2, 1]),
    font: among<Theme["font"]>(["geist", 3], ["system", 2], ["serif", 1]), motion: among<Theme["motion"]>(["lively", 1], ["settled", 1]),
  }),
  /** Polished metal in a low sun: steel with one thing in it that's hot, or all of one kind. */
  metal: (among) => ({
    ...edges.deep, cast: "long", sun: among([-1, 1], [-0.75, 2], [0.75, 2], [1, 1]),
    ...among<Partial<Theme>>([{ shape: "pill", round: 0.6 }, 2], [{ shape: "soft", round: 0.8 }, 2], [{ shape: "square", round: 0.2 }, 1]),
    ...among<Partial<Theme>>([{ chroma: 0.14, paper: "highlight", tint: 2 }, 3], [{ chroma: 0.12, paper: "main", tint: 3.5 }, 1], [{ chroma: 0.02, paper: "main", tint: 1.5 }, 1]), light: among([1.75, 1], [2.25, 1]), dark: among([0.75, 1], [1.25, 1]),
    font: among<Theme["font"]>(["system", 2], ["geist", 2], ["mono", 1]), motion: "settled",
  }),
  /** One deep colour, everywhere, and round. */
  velvet: (among) => ({
    ...edges[among<EdgeName>(["soft", 2], ["deep", 1])], cast: among<Theme["cast"]>(["tinted", 3], ["deep", 1]), sun: among([-0.5, 1], [-0.25, 1], [0.25, 1], [0.5, 1]),
    ...among<Partial<Theme>>([{ shape: "pill", round: 1.6 }, 2], [{ shape: "soft", round: 1.2 }, 1]),
    chroma: among([0.095, 1], [0.12, 2]), paper: "main", tint: among([4.5, 1], [6, 1]), light: among([2, 1], [2.75, 1]), dark: among([1.25, 1], [1.75, 1]),
    font: among<Theme["font"]>(["rounded", 2], ["serif", 2], ["geist", 2]), motion: among<Theme["motion"]>(["fluid", 2], ["lively", 1]),
  }),
};

/**
 * A theme nobody has seen, put together by the rules: a main colour, the others
 * by turns round the wheel, a quiet page so that the colours are the tenth part
 * of it, and corners that agree with each other. Colour is where the surprise
 * is. The edge stays a bevel of some kind, corners stay round and dark stays
 * short of black: the far ends of those are for choosing, not for finding,
 * unless you ask for them with `bold`. What you pass in `keep` stays as it is,
 * and the rest is chosen round it.
 */
export function randomTheme(keep: Partial<Theme> = {}, options: RandomOptions | (() => number) = {}): Theme {
  const { bold = 0, random = Math.random } = typeof options === "function" ? { random: options } : options;
  const among: Among = (...choices) => {
    let at = random() * choices.reduce((sum, [, weight]) => sum + weight, 0);
    return (choices.find(([, weight]) => (at -= weight) < 0) ?? choices[choices.length - 1])[0];
  };
  const between = (from: number, to: number) => from + random() * (to - from);

  const idea = bold > 0 && random() < bold ? among(...Object.keys(ideas).map((name): [string, number] => [name, 1])) : null;
  const loud = idea ? ideas[idea](among) : null;
  const chroma = keep.chroma ?? loud?.chroma ?? among([0.08, 1], [0.095, 2], [0.11, 4], [0.125, 2]);
  let color: Colour = { hue: 0, highlight: 0, third: 0, chroma };
  // Some draws land the highlight on the red that means wrong, or the main colour on it. Those go back in the hat, and so do
  // most yellows and limes: dark enough for white words, they're mustard and olive. By night they're amber, and welcome.
  for (let draw = 0; draw < 60; draw++) {
    const [highlight, third] = harmonies[among<Harmony>(["neighbours", 3], ["beside", 3], ["rectangle", 3], ["opposite", 2], ["accented", 2], ["triangle", 1], ["one", 1], ["square", 0.5])];
    const way = random() < 0.5 ? 1 : -1;
    color = { hue: keep.hue ?? Math.floor(random() * 360), highlight: keep.highlight ?? around(highlight * way), third: keep.third ?? around(third * way), chroma };
    const muddy = apart(color.hue, 103) < (idea === "night" ? 28 : 38) && random() < (loud ? 0.99 : 0.93);
    // A loud page shows the highlight more, and olive is olive there too. And without those hues violet and teal would come up twice as often as any other.
    const tired = loud && ((keep.highlight === undefined && chroma > 0.03 && apart(color.hue + color.highlight, 112) < 26) || (apart(color.hue, 300) < 36 && random() < 0.55) || (apart(color.hue, 168) < 28 && random() < 0.45));
    if (!highlightClash(color) && (keep.hue !== undefined || (!muddy && !tired && apart(color.hue, meanings.bad) > (loud ? 22 : 16)))) break;
  }
  if (loud) return tidyTheme({ ...defaultTheme, ...loud, ...color, ...keep });

  const paper = keep.paper ?? among<Theme["paper"]>(["own", 4], ["main", 4], ["highlight", 1]);
  const [shape, round] = among<[Theme["shape"], number]>([["pill", 1], 5], [["pill", 1.4], 2], [["soft", 1], 4], [["square", 0.6], 1]);
  // The louder the colour, the quieter the page.
  const tint = paper === "own" ? among([1, 4], [2, 1]) : between(1, chroma > 0.11 ? 2 : 3);
  return tidyTheme({
    ...color,
    paper,
    tint,
    light: between(0.5, 1.75),
    dark: among([0.75, 1], [1, 4], [1.25, 2], [1.5, 1]),
    ...edges[among<EdgeName>(["bevel", 6], ["soft", 2], ["deep", 2], ["fine", 1])],
    shape,
    round,
    size: defaultTheme.size,
    font: among([defaultTheme.font, 8], ["rounded", 1], ["system", 1]),
    ...keep,
  });
}
