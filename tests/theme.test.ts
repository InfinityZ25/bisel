import { describe, expect, it } from "vitest";

import { defaultTheme, edgeOf, edges, harmonies, harmonyOf, highlightClash, randomTheme, readThemeCode, themeCode, themeCss, themeStyle, tidyTheme, type Theme } from "../src/lib/theme.js";

import { contrastOf, hexOf, oklab, over, readTokens, type Knobs, type Mode, type Paint } from "./tokens.js";

const tokens = readTokens();
const modes: Mode[] = ["light", "dark"];
const surfaces = ["canvas", "well", "surface", "surface-2", "surface-3"];
const range = (from: number, to: number, step: number) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, index) => from + index * step);

/** The same chance every time, or a failure would come and go. */
function dice(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/** Every page a theme can make: how far from white or black, how tinted, and with what. */
const pages = [...range(0, 3, 0.5).map((shade) => ["light", { "shade-light": shade }] as const), ...range(0, 2, 0.25).map((shade) => ["dark", { "shade-dark": shade }] as const)].flatMap(([mode, shade]) =>
  [0, 1, 3, 6].flatMap((tint) => (tint ? range(0, 330, 30) : [0]).map((hue): [Mode, Knobs] => [mode, { ...shade, tint, "paper-hue": hue, "dusk-hue": hue }])),
);

/** The least contrast found, and where, so one line of the report says it all. */
function least(checks: Iterable<[ink: string, on: string, floor: number]>, many: [Mode, Knobs][]) {
  const worst = new Map<string, { ratio: number; floor: number; at: string }>();
  const list = [...checks];
  for (const [mode, knobs] of many) {
    const paints = new Map<string, Paint>();
    const paint = (name: string) => paints.get(name) ?? paints.set(name, tokens.paint(name, mode, knobs)).get(name)!;
    for (const [ink, on, floor] of list) {
      const ratio = contrastOf(paint(ink), paint(on));
      const key = `${ink} on ${on}, ${mode}`;
      if (ratio < (worst.get(key)?.ratio ?? Infinity)) worst.set(key, { ratio, floor, at: JSON.stringify(knobs) });
    }
  }
  return [...worst].filter(([, { ratio, floor }]) => ratio < floor).map(([key, { ratio, floor, at }]) => `${key}: ${ratio.toFixed(2)} of ${floor} at ${at}`);
}
const grid = <A, B>(some: A[], others: B[]) => some.flatMap((one) => others.map((other) => [one, other] as const));

describe("the colours, whatever the theme", () => {
  it("keeps every ink readable on every surface", () => {
    expect(least(grid(["ink", "ink-2", "ink-3"], surfaces).map(([ink, on]) => [ink, on, 4.5]), pages)).toEqual([]);
  });
  it("keeps meanings readable on their own tint, on cards and on the page", () => {
    expect(least(["good", "warn", "bad"].flatMap((tone) => [`${tone}-soft`, "surface", "canvas"].map((on): [string, string, number] => [tone, on, 4.5])), pages)).toEqual([]);
  });
  it("keeps toasts readable", () => {
    expect(least(["inverse-ink", "inverse-ink-2", "inverse-good", "inverse-warn", "inverse-bad"].map((ink) => [ink, "inverse", ink === "inverse-ink" ? 7 : 4.5]), pages)).toEqual([]);
  });
  it("keeps a field's edge visible", () => {
    expect(least(["surface", "canvas"].map((on) => ["line-field", on, 3]), pages)).toEqual([]);
  });
  it("keeps tags readable", () => {
    expect(least(["gray", "brown", "orange", "yellow", "green", "blue", "purple", "pink", "red"].map((color) => [`tag-${color}-ink`, `tag-${color}`, 6]), modes.map((mode) => [mode, {}]))).toEqual([]);
  });

  /** Every main colour, on the palest and the deepest page of each kind. */
  const colours = modes.flatMap((mode) =>
    range(0, 350, 10).flatMap((hue) =>
      [0, 0.06, 0.11, 0.14].flatMap((chroma) =>
        (mode === "light" ? [0, 1, 3] : [0, 1, 2]).flatMap((shade) => [1, 6].map((tint): [Mode, Knobs] => [mode, { hue, chroma, "shade-light": shade, "shade-dark": shade, tint, "highlight-turn": 0, "third-turn": 0, "paper-hue": hue, "dusk-hue": hue }])),
      ),
    ),
  );
  // On the palest of dark pages a button is a little under 3:1 with its card. Its words, at 4.5, are what say it's there.
  it("keeps the main colour readable whatever its hue", () => {
    expect(
      least(
        [["on-accent", "accent", 4.5], ["on-accent", "accent-hover", 4.5], ["on-accent", "bad-fill", 4.5], ["accent-ink", "accent-soft", 4.5], ["accent-ink", "surface", 4.5], ["accent-ink", "canvas", 4.5], ["focus", "surface", 3], ["focus", "canvas", 3], ["accent", "canvas", 3], ["accent", "surface", 2.75]],
        colours,
      ),
    ).toEqual([]);
  });
  it("keeps the highlight and the third readable, and visible in a chart", () => {
    expect(
      least(
        [["highlight-ink", "highlight-soft", 4.5], ["highlight-ink", "surface", 4.5], ["highlight-ink", "canvas", 4.5], ["ink", "highlight-soft", 7], ["ink", "highlight-muted", 6], ["highlight", "surface", 3], ["third", "surface", 3], ["chart-1", "surface", 3]],
        colours,
      ),
    ).toEqual([]);
  });

  it("keeps quiet ink readable on a chosen row, and on what's highlighted", () => {
    expect(least(grid(["ink-2", "ink-3"], ["accent-soft", "highlight-soft", "third-soft"]).map(([ink, on]) => [ink, on, 4.5]), colours)).toEqual([]);
  });

  it("tells the lines of a chart apart without their colour", () => {
    for (const mode of modes)
      for (const [, turns] of Object.entries(harmonies))
        for (const hue of range(0, 330, 30)) {
          const [main, highlight, third] = ["chart-1", "highlight", "third"].map((name) => oklab(tokens.paint(name, mode, { hue, "highlight-turn": turns[0], "third-turn": turns[1] }))[0]);
          expect(Math.min(Math.abs(main - highlight), Math.abs(main - third)), `${mode} ${hue}`).toBeGreaterThan(0.085);
        }
  });

  it("leaves the original as it was", () => {
    const seen = Object.fromEntries(["canvas", "well", "surface", "surface-3", "line", "line-field", "ink", "ink-3", "control", "accent"].map((name) => [name, modes.map((mode) => hexOf(tokens.paint(name, mode))).join(" ")]));
    expect(seen).toMatchInlineSnapshot(`
      {
        "accent": "#1b70a2 #2173a6",
        "canvas": "#f6f5f2 #111213",
        "control": "#ffffff #25272b",
        "ink": "#1b1a18 #ecebe8",
        "ink-3": "#6c6961 #98958f",
        "line": "#e6e3dd #2c2e32",
        "line-field": "#8d897f #6c6f76",
        "surface": "#ffffff #1a1b1d",
        "surface-3": "#f1efeb #25272b",
        "well": "#eeede9 #151618",
      }
    `);
  });

  it("shows where a button ends with every edge", () => {
    for (const [name, edge] of Object.entries(edges))
      for (const mode of modes) {
        const knobs = Object.fromEntries(Object.entries(themeStyle(edge)).map(([key, value]) => [key.replace("--bisel-", ""), value as string]));
        const [ring, control, surface] = ["bevel-ring", "control", "surface"].map((token) => tokens.paint(token, mode, knobs));
        // By its line in light, by its face in dark.
        expect(Math.max(contrastOf(over(ring, control), surface), contrastOf(control, surface)), `${name}, ${mode}`).toBeGreaterThan(1.08);
      }
  });
});

describe("a share code", () => {
  it("brings back exactly the theme it was made from", () => {
    const roll = dice(7);
    for (let index = 0; index < 2000; index++) {
      const theme = randomTheme({}, roll);
      expect(readThemeCode(themeCode(theme))).toEqual(theme);
    }
    expect(readThemeCode(themeCode({}))).toEqual(defaultTheme);
  });
  it("holds the ends of every range", () => {
    const low: Theme = { hue: 0, chroma: 0, highlight: 0, third: 0, paper: "own", tint: 0, light: 0, dark: 0, line: 0.4, shine: 0, shadow: 0, width: 1, hard: false, shape: "pill", round: 0, size: "compact", font: "geist" };
    const high: Theme = { hue: 359, chroma: 0.14, highlight: 355, third: 355, paper: "third", tint: 6, light: 3, dark: 2, line: 2, shine: 2, shadow: 2, width: 2, hard: true, shape: "sharp", round: 1.6, size: "roomy", font: "mono" };
    for (const theme of [low, high]) expect(readThemeCode(themeCode(theme))).toEqual(theme);
  });
  it("is read however it was copied", () => {
    const theme = randomTheme({}, dice(3));
    const code = themeCode(theme);
    for (const way of [code.toLowerCase(), code.replace(/-/g, ""), ` ${code.replace(/-/g, " ")}\n`, `https://example.com/themes/?theme=${code}`, `https://example.com/?a=1&theme=${code}&b=2#top`, code.replace(/0/g, "O").replace(/1/g, "l")]) expect(readThemeCode(way), way).toEqual(theme);
  });
  it("knows when a letter is wrong", () => {
    const roll = dice(11);
    for (let index = 0; index < 400; index++) {
      const code = themeCode(randomTheme({}, roll));
      const at = Math.floor(roll() * code.length);
      if (code[at] === "-") continue;
      const other = code[at] === "7" ? "8" : "7";
      expect(readThemeCode(code.slice(0, at) + other + code.slice(at + 1)), code).toBeNull();
    }
    for (const text of ["", "hello", "46Z14", "00000-00000-00000", "ZZZZZ-ZZZZZ-ZZZZZ", "UUUUU-UUUUU-UUUUU"]) expect(readThemeCode(text), text).toBeNull();
  });
  it("puts what it can't hold on the nearest step", () => {
    expect(tidyTheme({ hue: 725.4, chroma: 0.4, highlight: -30, light: 1.1, tint: Number.NaN })).toMatchObject({ hue: 5, chroma: 0.14, highlight: 330, light: 1, tint: 1 });
  });
  // Codes that are out there. If this fails, they've stopped working: read them under the old version.
  it("still reads the codes it once gave", () => {
    expect(themeCode(defaultTheme)).toBe("46Z0T-0H259-51T2X");
  });
});

describe("the rules of the wheel", () => {
  it("turns with the main colour", () => {
    const { highlight, third } = randomTheme({ hue: 200 }, dice(5));
    for (const hue of [0, 90, 200]) {
      expect(tokens.number("highlight-hue", { hue, "highlight-turn": highlight })).toBe(hue + highlight);
      expect(tokens.number("third-hue", { hue, "third-turn": third })).toBe(hue + third);
    }
  });
  it("knows a rule by its turns, either way round", () => {
    for (const [name, [highlight, third]] of Object.entries(harmonies)) {
      expect(harmonyOf({ highlight, third })).toBe(name);
      expect(harmonyOf({ highlight: (360 - highlight) % 360, third: (360 - third) % 360 })).toBe(name);
    }
    expect(harmonyOf({ highlight: 75, third: 10 })).toBeNull();
    for (const [name, edge] of Object.entries(edges)) expect(edgeOf({ ...defaultTheme, ...edge })).toBe(name);
  });
  it("says when a highlight would be taken for a warning", () => {
    expect(highlightClash({ hue: 208, highlight: 180, chroma: 0.11 })).toBe("bad");
    expect(highlightClash({ hue: 300, highlight: 60, chroma: 0.11 })).toBeNull();
    expect(highlightClash({ hue: 208, highlight: 180, chroma: 0 })).toBeNull();
  });
});

describe("a theme by chance", () => {
  it("follows the rules, every time", () => {
    const roll = dice(1);
    for (let index = 0; index < 2000; index++) {
      const theme = randomTheme({}, roll);
      expect(harmonyOf(theme)).not.toBeNull();
      expect(edgeOf(theme)).not.toBeNull();
      expect(highlightClash(theme)).toBeNull();
      expect(tidyTheme(theme)).toEqual(theme);
    }
  });
  it("never goes far from the original except in colour", () => {
    const roll = dice(4);
    const all = Array.from({ length: 2000 }, () => randomTheme({}, roll));
    for (const theme of all) {
      expect(edgeOf(theme)).not.toBe("ink");
      expect(theme.hard).toBe(false);
      expect(theme.shape).not.toBe("sharp");
      expect(theme.round).toBeGreaterThanOrEqual(0.6);
      expect(theme.dark).toBeGreaterThanOrEqual(0.75);
      expect(theme.tint).toBeLessThanOrEqual(3);
    }
    // Mustard and olive, which is what yellow and lime are when they're dark enough for white words.
    expect(all.filter(({ hue }) => hue > 65 && hue < 141).length / all.length).toBeLessThan(0.05);
  });
  it("keeps what it's told to keep, and goes round it", () => {
    const roll = dice(2);
    for (let index = 0; index < 500; index++) {
      const theme = randomTheme({ hue: 25, shape: "square", light: 2, font: "serif" }, roll);
      expect(theme).toMatchObject({ hue: 25, shape: "square", light: 2, font: "serif" });
      expect(highlightClash(theme)).toBeNull();
    }
  });
});

describe("a theme as CSS", () => {
  it("says only what differs, and keeps the turns as turns", () => {
    expect(themeCss({ hue: 20, highlight: 150, third: 210, paper: "highlight" })).toBe(`/* Bisel theme ${themeCode({ hue: 20, highlight: 150, third: 210, paper: "highlight" })} */
:root {
  --bisel-hue: 20;
  --bisel-highlight-turn: 150;
  --bisel-third-turn: 210;
  --bisel-paper-hue: calc(var(--bisel-hue) + var(--bisel-highlight-turn));
  --bisel-dusk-hue: calc(var(--bisel-hue) + var(--bisel-highlight-turn));
}
`);
  });
  it("sets every knob there is, and none that isn't", () => {
    for (const name of Object.keys(themeStyle(defaultTheme))) expect(tokens.names).toContain(name.replace("--bisel-", ""));
    // What a theme sets for the original is what the stylesheet says already.
    for (const [name, value] of Object.entries(themeStyle(defaultTheme))) expect(tokens.value(name.replace("--bisel-", "")), name).toBe(String(value));
  });
  it("takes a code, and the original for one it can't read", () => {
    const theme = randomTheme({}, dice(9));
    expect(themeStyle(themeCode(theme))).toEqual(themeStyle(theme));
    expect(themeStyle("not a code")).toEqual(themeStyle(defaultTheme));
  });
});
