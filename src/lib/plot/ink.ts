import type { Rgb } from "../tone.js";
import { between } from "../steps.js";

/*
 * The theme's colours for what's drawn instead of styled. They're read off the
 * page where the chart is, so an island of dark has its own, and read again
 * whenever something they depend on may have changed.
 */

export type Ink = {
  /** A token as a colour a canvas takes: ink("line") is --bisel-line. Use globalAlpha for less of it. */
  (name: string): string;
  /** The same as three figures up to 255, for mixing and for writing pixels. */
  rgb: (name: string) => Rgb;
  /** The letters of the page there, for `context.font`: `${size}px ${ink.family}`. */
  readonly family: string;
  /** How much what's lit shines in this theme, from 0 to 2. */
  readonly glow: number;
  /** Looks again, all at once. Says whether anything's different. */
  renew: () => boolean;
  /** Takes back what it put on the page to ask with. */
  stop: () => void;
};

let dot: CanvasRenderingContext2D | undefined;
/**
 * What charts have asked for so far, and what they all do. A chart that needs
 * another gets the whole list at once: put on the page one at a time, each has
 * the browser work out the page's styles again before it answers.
 */
const asked = new Set(["ink", "ink-2", "ink-3", "line", "surface", "kind-1"]);

export function createInk(host: HTMLElement): Ink {
  const probe = document.createElement("i");
  probe.hidden = true;
  host.append(probe);
  const known = new Map<string, { swatch: HTMLElement; color: string; rgb?: Rgb }>();
  let family = "";
  let glow: number | undefined;
  const glowing = () => Number(getComputedStyle(host).getPropertyValue("--bisel-glow")) || 0;
  const add = (name: string) => {
    if (!known.has(name)) {
      asked.add(name);
      const fresh = [...asked].filter((each) => !known.has(each)).map((each) => {
        const swatch = document.createElement("i");
        // One that isn't there yet is nothing, and not the colour of the letters: the page can't tell that from the real one.
        swatch.style.color = `var(--bisel-${each}, transparent)`;
        return [each, swatch] as const;
      });
      probe.append(...fresh.map(([, swatch]) => swatch));
      for (const [each, swatch] of fresh) known.set(each, { swatch, color: getComputedStyle(swatch).color });
    }
    return known.get(name)!;
  };
  const ink = Object.assign((name: string) => add(name).color, {
    rgb(name: string) {
      const one = add(name);
      if (!one.rgb) {
        dot ??= Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true })!;
        dot.clearRect(0, 0, 1, 1);
        dot.fillStyle = one.color;
        dot.fillRect(0, 0, 1, 1);
        one.rgb = [...dot.getImageData(0, 0, 1, 1).data.slice(0, 3)] as Rgb;
      }
      return one.rgb;
    },
    renew() {
      let changed = glow !== undefined && glow !== (glow = glowing());
      const now = getComputedStyle(host).fontFamily;
      if (family && now !== family) changed = true;
      family = now;
      for (const one of known.values()) {
        const { color } = getComputedStyle(one.swatch);
        if (color === one.color) continue;
        one.color = color;
        one.rgb = undefined;
        changed = true;
      }
      return changed;
    },
    stop: () => probe.remove(),
  });
  // Object.assign would copy what they are now, and not that they're asked.
  return Object.defineProperties(ink, { family: { get: () => (family ||= getComputedStyle(host).fontFamily) }, glow: { get: () => (glow ??= glowing()) } }) as Ink;
}

/** Calls back when the theme may be another one: light or dark, a knob turned on anything the element stands in, the reader's own colours, a stylesheet that's only come now. */
export function onTheme(element: Element, listener: () => void): () => void {
  const over = new AbortController();
  // As for a backdrop (gl.ts): one that's only being moved has the theme it had, and so has a chart that shows another cursor, which is each time a hand comes over something in it.
  const look = (style: string | null) => String(style?.match(/(--|color-scheme|font)[^;]*/g));
  const themes = new MutationObserver((changes) => changes.some(({ attributeName, oldValue, target }) => attributeName !== "style" || look(oldValue) !== look((target as Element).getAttribute("style"))) && listener());
  for (let at: Element | null = element; at; at = at.parentElement) themes.observe(at, { attributeFilter: ["class", "style", "data-appearance"], attributeOldValue: true });
  for (const query of ["prefers-color-scheme: dark", "forced-colors: active", "prefers-contrast: more"]) matchMedia(`(${query})`).addEventListener("change", listener, over);
  // A page that fetches its charts later may have drawn before their colours were there.
  document.addEventListener("load", ({ target }) => target instanceof Element && target.matches('link[rel~="stylesheet"], style') && listener(), { capture: true, signal: over.signal });
  return () => {
    themes.disconnect();
    over.abort();
  };
}

/** How many kinds there are. The ninth is no colour more: put the rest together as one, or in grey. */
export const KINDS = 8;
/** The token of a kind, counted from 0, for `ink`. Always in this order, and a kind keeps its own for as long as it's on the page. Past the last it's grey. */
export const kindToken = (index: number) => (index >= 0 && index < KINDS ? `kind-${index + 1}` : "chart-2");
/** The same for a style: kindColor(0) is the first of the eight. They're in the stylesheet charts.css, with the ramp and the split. */
export const kindColor = (index: number) => `var(--bisel-${kindToken(index)})`;

const dashes = [[], [7, 4], [2, 3.5], [10, 3, 2, 3], [4, 2], [12, 5], [2, 2, 6, 2], [1, 5]];
/** Dashes for a kind, where there are no colours to tell them by. */
export const kindDash = (index: number): number[] => dashes[index] ?? [];
/** Whether the reader has put their own few colours in place of all others. */
export const forcedColors = () => matchMedia("(forced-colors: active)").matches;

const linear = Array.from({ length: 256 }, (_, value) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4));
const lab = ([red, green, blue]: Rgb) => {
  const [r, g, b] = [linear[red], linear[green], linear[blue]];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const rgbOf = ([l, a, b]: number[]): Rgb => {
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z, -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z].map((value) => Math.round(255 * between(value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055, 0, 1))) as Rgb;
};

/** So many steps of a ramp and no more: the eye doesn't see between them, and a heatmap can look its colours up instead of mixing them. */
export const RAMP = 256;
/**
 * A ramp as a list of 256 colours, red, green and blue one after another.
 * "ramp" goes from next to nothing to the most; "split" from the least, through
 * a grey that means neither, to the most. Mixed by eye, not by the numbers.
 */
export function rampTable(ink: Ink, which: "ramp" | "split" = "ramp"): Uint8ClampedArray {
  const stops = Array.from({ length: 7 }, (_, index) => lab(ink.rgb(`${which}-${index + 1}`)));
  const table = new Uint8ClampedArray(RAMP * 3);
  for (let index = 0; index < RAMP; index += 1) {
    const at = (index / (RAMP - 1)) * (stops.length - 1);
    const under = Math.min(stops.length - 2, Math.floor(at));
    table.set(rgbOf(stops[under].map((value, part) => value + (stops[under + 1][part] - value) * (at - under))), index * 3);
  }
  return table;
}
/** One colour out of such a list, for a share from 0 to 1. */
export function rampColor(table: Uint8ClampedArray, share: number): string {
  const at = Math.round(between(share, 0, 1) * (RAMP - 1)) * 3;
  return `rgb(${table[at]} ${table[at + 1]} ${table[at + 2]})`;
}
/** The same mixed by the browser, for a style: rampStyle(0.4). */
export function rampStyle(share: number, which: "ramp" | "split" = "ramp"): string {
  const at = between(share, 0, 1) * 6;
  const under = Math.min(5, Math.floor(at));
  return `color-mix(in oklab, var(--bisel-${which}-${under + 2}) ${Math.round((at - under) * 100)}%, var(--bisel-${which}-${under + 1}))`;
}
