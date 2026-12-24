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
  /** The light along the top of what can be pressed, from 0 to 2. */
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
};

export const defaultTheme: Theme = { hue: 241, chroma: 0.11, highlight: 60, third: 180, paper: "own", tint: 1, light: 1, dark: 1, line: 1, shine: 1, shadow: 1, width: 1, hard: false, shape: "pill", round: 1, size: "normal", font: "geist" };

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
const pick = <K extends "paper" | "shape" | "size" | "font">(key: K, all: readonly Theme[K][]): Slot => ({ of: all.length, write: (theme) => Math.max(0, all.indexOf(theme[key])), read: (index, theme) => void (theme[key] = all[index]) });

/** In the order they're written. A code that's out there has to stay readable: a new choice goes at the end, under a new version. */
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

/** The nearest theme a code can hold: every number on its step and within its limits. */
export function tidyTheme(theme: Partial<Theme>): Theme {
  const whole = { ...defaultTheme, ...theme };
  const tidy = { ...whole };
  for (const slot of slots) slot.read(slot.write(whole), tidy);
  return tidy;
}

/** Without I, L, O or U: nothing to mistake for a figure, and nothing rude. */
const letters = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const VERSION = 1n;
/** How much room there is for the choices, in bits. With three for the version and eight to check, that's three groups of five letters. */
const ROOM = 64n;
const LENGTH = 15;

/** Eight bits that catch a letter copied wrong. */
function checkOf(value: bigint): bigint {
  let sum = 0x5b;
  for (let rest = value; rest > 0n; rest >>= 8n) {
    sum ^= Number(rest & 0xffn);
    for (let bit = 0; bit < 8; bit++) sum = sum & 0x80 ? ((sum << 1) ^ 0x1d) & 0xff : sum << 1;
  }
  return BigInt(sum);
}

/** The whole theme in fifteen letters and figures, to send to someone: "46Z0T-0H259-51T2X". The same theme always has the same code. */
export function themeCode(theme: Partial<Theme>): string {
  const whole = { ...defaultTheme, ...theme };
  let value = 0n;
  for (const slot of slots) value = value * BigInt(slot.of) + BigInt(slot.write(whole));
  value = (VERSION << ROOM) | value;
  let rest = (value << 8n) | checkOf(value);
  let code = "";
  for (let index = 0; index < LENGTH; index++) {
    code = letters[Number(rest & 31n)] + code;
    rest >>= 5n;
  }
  return code.replace(/.{5}(?=.)/g, "$&-");
}

/** The theme a code stands for, or null if it isn't one. Takes it however it was copied: in small letters, without the dashes, or as a whole link that ends in ?theme=. */
export function readThemeCode(text: string): Theme | null {
  const found = /[?&#]theme=([^&#\s]+)/i.exec(text)?.[1] ?? text;
  const code = found.toUpperCase().replace(/[^\dA-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
  if (code.length !== LENGTH || /U/.test(code)) return null;
  let all = 0n;
  for (const letter of code) all = (all << 5n) | BigInt(letters.indexOf(letter));
  let value = all >> 8n;
  if (checkOf(value) !== (all & 0xffn) || value >> ROOM !== VERSION) return null;
  value &= (1n << ROOM) - 1n;
  const theme = { ...defaultTheme };
  for (const slot of [...slots].reverse()) {
    slot.read(Number(value % BigInt(slot.of)), theme);
    value /= BigInt(slot.of);
  }
  return value ? null : theme;
}

const paperHue = { own: null, main: "var(--bisel-hue)", highlight: "calc(var(--bisel-hue) + var(--bisel-highlight-turn))", third: "calc(var(--bisel-hue) + var(--bisel-third-turn))" } as const;

/** Every knob of the theme by its name in CSS. */
function knobs(theme: Partial<Theme>): Record<`--bisel-${string}`, string> {
  const look = tidyTheme(theme);
  const paper = paperHue[look.paper];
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

/**
 * A theme nobody has seen, put together by the rules: a main colour, the others
 * by turns round the wheel, a quiet page so that the colours are the tenth part
 * of it, and corners that agree with each other. Colour is where the surprise
 * is. The edge stays a bevel of some kind, corners stay round and dark stays
 * short of black: the far ends of those are for choosing, not for finding. What
 * you pass in `keep` stays as it is, and the rest is chosen round it.
 */
export function randomTheme(keep: Partial<Theme> = {}, random: () => number = Math.random): Theme {
  const among = <T>(...options: [T, number][]): T => {
    let at = random() * options.reduce((sum, [, weight]) => sum + weight, 0);
    return (options.find(([, weight]) => (at -= weight) < 0) ?? options[options.length - 1])[0];
  };
  const between = (from: number, to: number) => from + random() * (to - from);

  const chroma = keep.chroma ?? among([0.08, 1], [0.095, 2], [0.11, 4], [0.125, 2]);
  let color = { hue: 0, highlight: 0, third: 0 };
  // Some draws land the highlight on the red that means wrong, or the main colour on it. Those go back in the hat, and so do
  // most yellows and limes: dark enough for white words, they're mustard and olive.
  for (let draw = 0; draw < 60; draw++) {
    const [highlight, third] = harmonies[among<Harmony>(["neighbours", 3], ["beside", 3], ["rectangle", 3], ["opposite", 2], ["accented", 2], ["triangle", 1], ["one", 1], ["square", 0.5])];
    const way = random() < 0.5 ? 1 : -1;
    color = { hue: keep.hue ?? Math.floor(random() * 360), highlight: keep.highlight ?? around(highlight * way), third: keep.third ?? around(third * way) };
    const muddy = apart(color.hue, 103) < 38 && random() < 0.93;
    if (!highlightClash({ ...color, chroma }) && (keep.hue !== undefined || (!muddy && apart(color.hue, meanings.bad) > 16))) break;
  }

  const paper = keep.paper ?? among<Theme["paper"]>(["own", 4], ["main", 4], ["highlight", 1]);
  const [shape, round] = among<[Theme["shape"], number]>([["pill", 1], 5], [["pill", 1.4], 2], [["soft", 1], 4], [["square", 0.6], 1]);
  // The louder the colour, the quieter the page.
  const tint = paper === "own" ? among([1, 4], [2, 1]) : between(1, chroma > 0.11 ? 2 : 3);
  return tidyTheme({
    ...color,
    chroma,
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
