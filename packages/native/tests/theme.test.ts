import { StyleSheet } from "react-native";

import { control, makeTheme, oklchToHex, seeThrough, text, type Look, type Scheme } from "@bisel/native";

import { fromLibrary } from "./setup/root";

type Color = { hex: string };
type Shadow = { x: number; y: number; blur: number; spread: number; inset: boolean; color: Color };
type Drawn = { background: Color; gradients: { angle: number; stops: { at: number; color: Color }[] }[]; shadow: Shadow[]; over?: Shadow[]; border: { width: number; color: Color } | null };
type Depths = Record<string, { states: { rest: Record<Scheme, Drawn> } }>;
const web = JSON.parse(fromLibrary("tokens/tokens.json")) as { tokens: Record<string, { kind: string } & Record<Scheme, unknown>>; depths: Depths; buttons: Depths; type: { sizes: Record<string, { size: number; line: number }> }; controls: Record<string, { touch: { height: number } }>; corners: Record<string, { radius: number }> };

const css = (name: string) => name.replace(/[A-Z]|\d/g, (letter) => `-${letter.toLowerCase()}`);
const solid = (hex: string) => (hex.length > 7 ? hex : `${hex}ff`);
/** How far apart two colours are as they're seen, in steps of 255. */
const apart = (one: string, other: string) => {
  const [a, b] = [one, other].map((hex) => [1, 3, 5, 7].map((at) => Number.parseInt(solid(hex).slice(at, at + 2), 16))) as [number[], number[]];
  return Math.max(...[0, 1, 2].map((at) => (Math.abs(a[at]! - b[at]!) * a[3]!) / 255), Math.abs(a[3]! - b[3]!));
};

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255).map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (one: string, other: string) => {
  const [low, high] = [luminance(one), luminance(other)].sort((a, b) => a - b) as [number, number];
  return (high + 0.05) / (low + 0.05);
};

test("a colour comes out as the web's own, and can be seen through", () => {
  expect(oklchToHex(0.52, 0.11, 241)).toBe("#1b70a2");
  expect(oklchToHex(1, 0, 0)).toBe("#ffffff");
  expect(seeThrough("#1b70a2", 0.24)).toBe("#1b70a23d");
  expect(seeThrough("#00000080", 0.5)).toBe("#00000040");
});

describe.each<Scheme>(["light", "dark"])("in %s", (scheme) => {
  const theme = makeTheme(scheme, { detail: "full" });

  test("on a phone an edge is a border and three shadows at most, and none of them blurred inside", () => {
    const { edges, halves } = makeTheme(scheme);
    const layers = (style: object) => ((style as { boxShadow?: string }).boxShadow ?? "").split(", ").filter(Boolean);
    for (const name of ["raised", "primary", "grave", "card"] as const) {
      expect(layers(edges[name]).length).toBeLessThanOrEqual(name === "card" && scheme === "dark" ? 4 : 3);
      for (const layer of layers(edges[name])) if (layer.startsWith("inset")) expect(layer.split(" ")[3]).toBe("0px");
    }
    for (const name of ["raised", "primary", "grave"] as const) {
      expect(edges[name]).toMatchObject({ borderWidth: 1 });
      // Pressed, what's under casts and what's over is cut.
      expect(layers(halves[name].under).every((layer) => !layer.startsWith("inset"))).toBe(true);
      expect(halves[name].over).toMatchObject({ borderWidth: 1 });
    }
  });

  test("every colour is the one a browser paints", () => {
    const names = Object.entries(theme.colors);
    expect(names.length).toBeGreaterThan(70);
    for (const [name, hex] of names) {
      const theirs = web.tokens[css(name)]![scheme] as Color;
      if (apart(hex, theirs.hex) > 1) throw new Error(`${name} is ${hex}, and the web's is ${theirs.hex}`);
    }
  });

  test.each([
    ["raised", web.depths.raised!],
    ["primary", web.depths["raised-fill"]!],
    ["grave", web.buttons.grave!],
    ["card", web.depths.card!],
    ["well", web.depths.well!],
    ["floating", web.depths.floating!],
  ] as const)("what's %s is drawn as the web draws it, layer by layer", (name, look) => {
    const theirs = look.states.rest[scheme];
    const mine = StyleSheet.flatten(theme.edges[name]) as { backgroundColor: string; boxShadow?: string; backgroundImage?: string; borderWidth?: number; borderColor?: string };
    expect(apart(mine.backgroundColor, theirs.background.hex)).toBeLessThanOrEqual(1);
    const layers = (mine.boxShadow ?? "").split(", ").filter(Boolean);
    expect(layers).toHaveLength(theirs.shadow.length);
    layers.forEach((layer, index) => {
      const { x, y, blur, spread, inset, color } = theirs.shadow[index]!;
      const paint = layer.split(" ").pop()!;
      expect(layer).toBe(`${inset ? "inset " : ""}${x}px ${y}px ${blur}px ${spread}px ${paint}`);
      expect(apart(paint, color.hex)).toBeLessThanOrEqual(1);
    });
    const gradients = mine.backgroundImage?.match(/linear-gradient\([^)]*\)/g) ?? [];
    expect(gradients).toHaveLength(theirs.gradients.length);
    expect(mine.borderWidth ?? null).toBe(theirs.border?.width ?? null);
  });

  test.each<[string, Look]>([["no look", {}], ["pink", { hue: 0 }], ["yellow", { hue: 90 }], ["green, and strong", { hue: 150, chroma: 0.14 }], ["the page tinted all it can be", { hue: 300, paper: "main", tint: 6, light: 3, dark: 2 }], ["the page as near white and black as it goes", { light: 0, dark: 0 }]])("words can be read with %s", (_, look) => {
    const { colors } = makeTheme(scheme, look);
    for (const surface of [colors.canvas, colors.well, colors.surface, colors.surface2, colors.surface3, colors.control])
      for (const ink of [colors.ink, colors.ink2, colors.ink3]) expect(contrast(ink, surface)).toBeGreaterThanOrEqual(4.49);
    for (const fill of [colors.accent, colors.accentHover, colors.badFill]) expect(contrast(colors.onAccent, fill)).toBeGreaterThanOrEqual(4.49);
    expect(contrast(colors.accentInk, colors.accentSoft)).toBeGreaterThanOrEqual(4.49);
    expect(contrast(colors.focus, colors.canvas)).toBeGreaterThanOrEqual(3);
    expect(contrast(colors.lineField, colors.surface)).toBeGreaterThanOrEqual(2.95);
  });

  test("whoever asked for more contrast gets stronger lines, and no faint ink", () => {
    const { colors } = makeTheme(scheme, { contrast: true });
    expect(colors.ink3).toBe(theme.colors.ink2);
    expect(colors.line).toBe(theme.colors.lineField);
  });
});

test("sizes, corners and heights are the web's under a finger", () => {
  for (const [name, { size, line }] of Object.entries(web.type.sizes)) expect(text[name as keyof typeof text]).toMatchObject({ fontSize: size, lineHeight: line });
  for (const [name, { touch }] of Object.entries(web.controls)) expect(control[name as keyof typeof control].height).toBe(touch.height);
  for (const [name, { radius }] of Object.entries(web.corners)) expect(makeTheme("light").radius[name as "card"]).toBe(radius);
});

test("the sun leans every shadow the other way, and a printed edge has nothing soft in it", () => {
  expect(makeTheme("light", { sun: 1 }).edges.card.boxShadow).toContain("-3px 3px 6px -3px");
  const printed = makeTheme("light", { edge: "ink", cast: "hard", detail: "full" }).edges.raised.boxShadow as string;
  for (const layer of printed.split(", ").filter((each) => !each.startsWith("inset"))) expect(layer.split(" ")[2]).toBe("0px");
});

test("the same choices are the same theme, and only the last few are kept", () => {
  expect(makeTheme("dark", { hue: 12, round: 0.5 })).toBe(makeTheme("dark", { round: 0.5, hue: 12 }));
  const first = makeTheme("light", { hue: 1 });
  for (let hue = 100; hue < 130; hue++) makeTheme("light", { hue });
  expect(makeTheme("light", { hue: 1 })).not.toBe(first);
});
