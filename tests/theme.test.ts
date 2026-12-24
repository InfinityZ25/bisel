import { describe, expect, it } from "vitest";

import { looks } from "../site/looks.js";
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

describe("the light on it, taken all the way", () => {
  it("keeps words readable on what's polished", () => {
    const worst = new Map<string, number>();
    for (const [mode, page] of pages)
      for (const hue of [0, 60, 120, 180, 240, 300]) {
        const paint = (name: string) => tokens.paint(name, mode, { ...page, hue, chroma: 0.14, "edge-light": 2 });
        // Words stand between a third and two thirds of the way down: under them there's the end of what's pale, and the start of what's dark.
        const [high, low, shade] = [["horizon-high", 0.1], ["horizon-low", 0.16], ["bevel-shade", 0.65]].map(([name, much]): Paint => {
          const whole = paint(name as string);
          return { ...whole, alpha: whole.alpha * (much as number) };
        });
        for (const face of ["control", "control-hover"])
          for (const on of [over(high, paint(face)), over(low, over(shade, paint(face)))])
            for (const ink of ["ink", "ink-2", "accent-ink", "bad"]) {
              const bare = contrastOf(paint(ink), paint(face));
              const key = `${ink} on ${face}, ${mode}`;
              // A palest dark face leaves red a little under as it is. The polish takes hardly any more.
              worst.set(key, Math.min(worst.get(key) ?? Infinity, contrastOf(paint(ink), on) - Math.min(4.5, bare * 0.92)));
            }
      }
    expect([...worst].filter(([, spare]) => spare < 0)).toEqual([]);
  });
  it("polishes nothing until the shine is past its own", () => {
    for (const shine of [0, 0.5, 1]) for (const mode of modes) for (const name of ["horizon-high", "horizon-low"]) expect(tokens.paint(name, mode, { "edge-light": shine }).alpha).toBe(0);
  });
  it("prints the step and the shadow with one ink, and only when it prints", () => {
    const knobs = (theme: Partial<Theme>): Knobs => Object.fromEntries(Object.entries(themeStyle(theme)).map(([key, value]) => [key.replace("--bisel-", ""), value as string]));
    for (const mode of modes) {
      const printed = knobs({ hue: 168, ...edges.ink, cast: "hard" });
      expect(hexOf(tokens.paint("edge-plate", mode, printed))).toBe(hexOf(tokens.paint("cast-colour", mode, printed)));
      const stamped = knobs({ hue: 168, ...edges.ink });
      expect(hexOf(tokens.paint("edge-plate", mode, stamped))).toBe(hexOf(tokens.paint("edge-tone", mode, stamped)));
    }
  });
});

describe("something clear, over the worst there could be behind it", () => {
  // A field has a face of its own, as solid as ever, so its edge isn't here: it's held against that.
  const inks: [ink: string, floor: number][] = [["ink", 7], ...["ink-2", "ink-3", "accent-ink", "highlight-ink", "good", "warn", "bad"].map((ink): [string, number] => [ink, 4.5]), ["focus", 3]];
  /** The ends of what a page can be, and Bisel's own. */
  const ends = pages.filter(([mode, { tint, ...shade }]) => [1, 6].includes(Number(tint)) && [0, 1, mode === "light" ? 3 : 2].includes(Number(shade["shade-light"] ?? shade["shade-dark"])));
  /** What there is under the words, from the bottom up: what's behind, what the material makes of it, and what's laid on that. */
  function thinnest(clear: number) {
    const worst = new Map<string, string>();
    const lowest = new Map<string, number>();
    for (const [mode, page] of ends)
      for (const hue of [0, 60, 120, 180, 240, 300]) {
        const knobs = { ...page, clear, hue, chroma: 0.14 };
        const paint = (name: string) => tokens.paint(name, mode, knobs);
        const [pane, bar, card, hollow, control, second, third] = ["pane", "bar", "card", "hollow", "control", "surface-2", "surface-3"].map(paint);
        const inked = inks.map(([ink, floor]) => [ink, floor, paint(ink)] as const);
        for (const grey of [0, 1] as const) {
          // What floats and what content scrolls under do something to what's behind. What only lies on the page doesn't.
          const seen = tokens.tone(grey, mode, knobs);
          const bare: Paint = { rgb: [grey, grey, grey], alpha: 1 };
          const under = { pane: over(pane, seen), bar: over(bar, seen), card: over(card, bare), hollow: over(hollow, bare), control: over(control, over(pane, seen)) };
          for (const [name, paint] of Object.entries(under))
            for (const [layer, on] of [["", paint], [" with surface-2", over(second, paint)], [" with surface-3", over(third, paint)]] as const)
              for (const [ink, floor, color] of inked) {
                const key = `${ink} on ${name}${layer}, ${mode}`;
                const ratio = contrastOf(color, on);
                if (ratio >= (lowest.get(key) ?? floor)) continue;
                lowest.set(key, ratio);
                worst.set(key, `${key}: ${ratio.toFixed(2)} of ${floor} at ${JSON.stringify(knobs)}`);
              }
        }
      }
    return [...worst.values()];
  }
  it("keeps every ink readable on frosted glass", () => {
    expect(thinnest(0.5)).toEqual([]);
  });
  it("keeps every ink readable on clear glass", () => {
    expect(thinnest(1)).toEqual([]);
  });
  it("keeps every ink readable where the page has the light of day on it", () => {
    const poor = new Set<string>();
    for (const [clear, day] of [[0, 0.6], [0.5, 0.8], [1, 1]])
      for (const [mode, page] of ends)
        for (const hue of [0, 90, 180, 270]) {
          const knobs = { ...page, clear, hue, chroma: 0.14, "scene-light": day };
          const paint = (name: string) => tokens.paint(name, mode, knobs);
          const far = over(paint("daylight-far"), paint("canvas"));
          const near = over(paint("daylight-near"), far);
          for (const [ink, floor] of inks) {
            const least = Math.min(...[far, near].map((on) => contrastOf(paint(ink), on)));
            if (least < floor) poor.add(`${ink}, ${mode}, clear ${clear}: ${least.toFixed(2)} of ${floor}`);
          }
        }
    expect([...poor]).toEqual([]);
  });
});

describe("a share code", () => {
  it("brings back exactly the theme it was made from", () => {
    const roll = dice(7);
    for (let index = 0; index < 2000; index++) {
      const theme = randomTheme({}, roll);
      expect(readThemeCode(themeCode(theme))).toEqual(theme);
      const loud = randomTheme({}, { bold: 1, random: roll });
      expect(readThemeCode(themeCode(loud))).toEqual(loud);
    }
    expect(readThemeCode(themeCode({}))).toEqual(defaultTheme);
  });
  it("is as short as the theme lets it be", () => {
    const roll = dice(8);
    for (let index = 0; index < 200; index++) {
      expect(themeCode(randomTheme({}, roll))).toMatch(/^\w{5}(-\w{5}){2}$/);
      expect(themeCode(randomTheme({}, { bold: 1, random: roll }))).toMatch(/^\w{5}(-\w{5}){3}$/);
    }
    for (const louder of [{ material: "liquid" }, { blur: 0 }, { cast: "neon" }, { sun: -0.25 }, { glow: 0.25 }, { motion: "lively" }] satisfies Partial<Theme>[]) expect(themeCode(louder), JSON.stringify(louder)).toHaveLength(23);
  });
  it("holds the ends of every range", () => {
    const low: Theme = { hue: 0, chroma: 0, highlight: 0, third: 0, paper: "own", tint: 0, light: 0, dark: 0, line: 0.4, shine: 0, shadow: 0, width: 1, hard: false, shape: "pill", round: 0, size: "compact", font: "geist", material: "solid", blur: 0, cast: "soft", sun: -1, glow: 0, motion: "settled" };
    const high: Theme = { hue: 359, chroma: 0.14, highlight: 355, third: 355, paper: "third", tint: 6, light: 3, dark: 2, line: 2, shine: 2, shadow: 2, width: 2, hard: true, shape: "sharp", round: 1.6, size: "roomy", font: "mono", material: "liquid", blur: 2, cast: "neon", sun: 1, glow: 2, motion: "lively" };
    for (const theme of [low, high]) expect(readThemeCode(themeCode(theme))).toEqual(theme);
  });
  it("is read however it was copied", () => {
    const theme = randomTheme({}, dice(3));
    const code = themeCode(theme);
    for (const way of [code.toLowerCase(), code.replace(/-/g, ""), ` ${code.replace(/-/g, " ")}\n`, `https://example.com/themes/?theme=${code}`, `https://example.com/?a=1&theme=${code}&b=2#top`, code.replace(/0/g, "O").replace(/1/g, "l")]) expect(readThemeCode(way), way).toEqual(theme);
  });
  it("knows when a letter is wrong", () => {
    const roll = dice(11);
    for (let index = 0; index < 800; index++) {
      const code = themeCode(randomTheme({}, { bold: 0.5, random: roll }));
      const at = Math.floor(roll() * code.length);
      if (code[at] === "-") continue;
      const other = code[at] === "7" ? "8" : "7";
      expect(readThemeCode(code.slice(0, at) + other + code.slice(at + 1)), code).toBeNull();
    }
    for (const text of ["", "hello", "46Z14", "00000-00000-00000", "ZZZZZ-ZZZZZ-ZZZZZ", "UUUUU-UUUUU-UUUUU", "00000-00000-00000-00000", "ZZZZZ-ZZZZZ-ZZZZZ-ZZZZZ", `${themeCode({ glow: 1 })}-46Z0T`]) expect(readThemeCode(text), text).toBeNull();
  });
  it("puts what it can't hold on the nearest step", () => {
    expect(tidyTheme({ hue: 725.4, chroma: 0.4, highlight: -30, light: 1.1, tint: Number.NaN })).toMatchObject({ hue: 5, chroma: 0.14, highlight: 330, light: 1, tint: 1 });
  });
  // Codes that are out there. If this fails, they've stopped working: read them under the old version.
  it("still reads the codes it once gave", () => {
    const once: [string, Partial<Theme>][] = [
      ["46Z0T-0H259-51T2X", {}],
      ["48E8D-J73E2-98D4R", { hue: 292, chroma: 0.14, dark: 0, ...edges.ink, shape: "sharp", font: "serif" }],
      // And, since it had more to say, twenty letters.
      ["8003C-6EB0F-J8ZP6-NSVNQ", { hue: 62, dark: 0.25, font: "mono", material: "glass", cast: "neon", glow: 1.5 }],
      ["800B2-Q46H7-CRKYK-7QSX6", { hue: 205, ...edges.soft, material: "liquid", blur: 0.5, cast: "deep", sun: -0.5, glow: 0.5, motion: "fluid" }],
      ["80092-YMCZ5-WPGBG-ZZ1CZ", { hue: 168, highlight: 180, ...edges.ink, cast: "hard", sun: -1, motion: "lively" }],
    ];
    for (const [code, theme] of once) {
      expect(readThemeCode(code)).toEqual({ ...defaultTheme, ...theme });
      expect(themeCode(theme)).toBe(code);
    }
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
  it("is only as loud as it's asked to be", () => {
    const roll = dice(6);
    const loud = (theme: Theme) => themeCode(theme).length > 17;
    const share = (bold: number) => Array.from({ length: 1000 }, () => randomTheme({}, { bold, random: roll })).filter(loud).length / 1000;
    expect(share(0)).toBe(0);
    expect(share(0.5)).toBeGreaterThan(0.44);
    expect(share(0.5)).toBeLessThan(0.56);
    expect(share(1)).toBe(1);
  });
  it("holds a loud one together", () => {
    const roll = dice(12);
    const seen = new Set<string>();
    for (let index = 0; index < 3000; index++) {
      const theme = randomTheme({}, { bold: 1, random: roll });
      const { material, cast, sun, glow, hard, font, chroma } = theme;
      seen.add(cast).add(material);
      expect(tidyTheme(theme)).toEqual(theme);
      expect(harmonyOf(theme)).not.toBeNull();
      expect(highlightClash(theme)).toBeNull();
      // Print is flat: nothing clear, nothing lit. And a stamp under the button goes with a stamp under the card.
      expect(hard).toBe(cast === "hard");
      if (hard) expect({ material, glow }).toEqual({ material: "solid", glow: 0 });
      // What gives its own light isn't lit from the side, and has light to give.
      if (cast === "neon") expect(sun === 0 && glow > 0 && chroma >= 0.12).toBe(true);
      else expect(sun).not.toBe(0);
      // No two loud ideas at once.
      if (glow >= 1) expect(cast).toBe("neon");
      if (font === "serif") expect(cast).not.toBe("neon");
    }
    // Nothing on the shelf that never comes off it.
    for (const each of ["solid", "frosted", "glass", "liquid", "soft", "crisp", "long", "deep", "tinted", "hard", "neon"]) expect(seen).toContain(each);
  });
  it("keeps what it's told to keep, and goes round it", () => {
    const roll = dice(2);
    for (let index = 0; index < 500; index++) {
      const theme = randomTheme({ hue: 25, shape: "square", light: 2, font: "serif" }, roll);
      expect(theme).toMatchObject({ hue: 25, shape: "square", light: 2, font: "serif" });
      expect(highlightClash(theme)).toBeNull();
      expect(randomTheme({ hue: 25, material: "solid", glow: 0, motion: "settled" }, { bold: 1, random: roll })).toMatchObject({ hue: 25, material: "solid", glow: 0, motion: "settled" });
    }
  });
});

describe("the looks to start from", () => {
  it("all have colours that can't be taken for a warning", () => {
    expect(looks.filter(({ theme }) => highlightClash(theme) || highlightClash({ ...theme, highlight: 0 }) === "bad").map(({ name }) => name)).toEqual([]);
  });
  it("are each on their steps, so a code brings back all of it", () => {
    for (const { name, theme } of looks) expect(readThemeCode(themeCode(theme)), name).toEqual(theme);
    expect(new Set(looks.map(({ theme }) => themeCode(theme))).size).toBe(looks.length);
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
    for (const [name, value] of Object.entries(themeStyle(defaultTheme))) expect(tokens.value(name.replace("--bisel-", "")), name).toBe(tokens.follow(String(value)));
    // And what it can point at is there.
    const roll = dice(13);
    for (let index = 0; index < 300; index++) for (const value of Object.values(themeStyle(randomTheme({}, { bold: 1, random: roll })))) expect(tokens.follow(String(value))).not.toBe("");
  });
  it("takes a code, and the original for one it can't read", () => {
    const theme = randomTheme({}, dice(9));
    expect(themeStyle(themeCode(theme))).toEqual(themeStyle(theme));
    expect(themeStyle("not a code")).toEqual(themeStyle(defaultTheme));
  });
});
