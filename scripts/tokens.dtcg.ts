/*
 * The same tokens in the format of the Design Tokens Community Group, 2025.10,
 * which Style Dictionary, Terrazzo, Tokens Studio and the like read.
 *
 * tokens.dtcg.json has everything. Its values are those of light, and both are
 * under $extensions.mode. tokens.dark.dtcg.json has the ones that are another in
 * the dark, to be read after it, and tokens.resolver.json says so.
 *
 * What the format has no word for isn't there: filters, and the knobs, which are
 * only of use to whoever can do the sums. tokens.json has those.
 */
import type { Colour, Curve, Gradient, Layer } from "./tokens.ts";

type Mode = "light" | "dark";
type Pair<Value> = Record<Mode, Value>;
type Token = { css: string; kind: string; group: string; meaning: string } & Pair<unknown>;
type Line = { width: number; color: Colour };
type Look = { background: Colour; gradients: Gradient[]; shadow: Layer[]; border: Line | null; outline?: Line & { offset: number }; ink: Colour; scale?: number; opacity?: number };
type Shown = Record<string, { means?: string; states: Record<string, Pair<Look>> }>;
export type TokenFile = {
  tokens: Record<string, Token>;
  type: { sizes: Record<string, { size: number; line: number; weight: number; spacing: { px: number }; use: string }> };
  depths: Shown;
  buttons: Shown;
  motion: { moves: { name: string; what: string; how: string; ms: number; ease: string }[] };
};

const VENDOR = "us.jcedeno.bisel";
const px = (value: number) => ({ value, unit: "px" });
const nothing: Colour = { hex: "#00000000", oklch: { l: 0, c: 0, h: 0, alpha: 0 } };

const color = ({ hex, oklch: { l, c, h, alpha } }: Colour) => ({ colorSpace: "oklch", components: [l, c, h], alpha, hex: hex.slice(0, 7) });
const shadow = (layers: Layer[]) => (layers.length ? layers : [{ x: 0, y: 0, blur: 0, spread: 0, color: nothing, inset: false }]).map((each) => ({ color: color(each.color), offsetX: px(each.x), offsetY: px(each.y), blur: px(each.blur), spread: px(each.spread), inset: each.inset }));
const gradient = ([first]: Gradient[]) => (first?.stops ?? [{ at: 0, color: nothing }, { at: 1, color: nothing }]).map(({ at, color: each }) => ({ color: color(each), position: at }));
const border = (line: Line | null | undefined) => ({ color: color(line?.color ?? nothing), width: px(line?.width ?? 0), style: "solid" });

/** Each kind in the format's own words, and where it goes. null for what it has none for. */
const forms: Record<string, { type: string; under: string; write: (value: never) => unknown } | undefined> = {
  color: { type: "color", under: "color", write: color },
  dimension: { type: "dimension", under: "size", write: px },
  duration: { type: "duration", under: "duration", write: (value: number) => ({ value, unit: "ms" }) },
  easing: { type: "cubicBezier", under: "ease", write: ({ bezier }: Curve) => bezier },
  shadow: { type: "shadow", under: "shadow", write: shadow },
  gradient: { type: "gradient", under: "gradient", write: gradient },
  font: { type: "fontFamily", under: "font", write: (value: string[]) => value },
  number: { type: "number", under: "number", write: (value: number) => value },
};

/** Numbers somebody could use as they are. The others only mean something inside a sum. */
const numbers = new Set(["press", "press-wide"]);
/** radius-card is radius.card, and what a kind is already called isn't said twice. */
function place(name: string, kind: string): string[] {
  if (name === "font") return ["font", "sans"];
  if (name.startsWith("radius-")) return ["radius", name.slice("radius-".length)];
  const { under } = forms[kind]!;
  return [under, name.startsWith(`${under}-`) ? name.slice(under.length + 1) : name];
}

type Written = { $type: string; $value: unknown; $description?: string; $extensions?: Record<string, unknown> };
/** A token that's the same in both modes only says it once. */
function written(type: string, { light, dark }: Pair<unknown>, description?: string, more?: object): Written {
  const changes = JSON.stringify(light) !== JSON.stringify(dark);
  return { $type: type, $value: light, ...(description && { $description: description }), ...((changes || more) && { $extensions: { ...(changes && { mode: { light, dark } }), ...(more && { [VENDOR]: more }) } }) };
}

type Tree = { [name: string]: Tree | Written };
function put(tree: Tree, path: string[], token: Written) {
  let at = tree;
  for (const step of path.slice(0, -1)) at = (at[step] ??= {}) as Tree;
  at[path.at(-1)!] = token;
}

/** Only what's another in the dark, with that as its value. */
function inTheDark(tree: Tree): Tree {
  return Object.fromEntries(Object.entries(tree).flatMap(([name, each]): [string, Tree | Written][] => {
    if ("$value" in each) {
      const { $type, $description, $extensions } = each as Written;
      const mode = $extensions?.mode as Pair<unknown> | undefined;
      return mode ? [[name, { $type, $value: mode.dark, ...($description && { $description }) }]] : [];
    }
    const inside = inTheDark(each as Tree);
    return Object.keys(inside).length ? [[name, inside]] : [];
  }));
}

export function designTokens(file: TokenFile): Record<string, unknown> {
  const tree: Tree = {};
  const both = <Value>(make: (mode: Mode) => Value): Pair<Value> => ({ light: make("light"), dark: make("dark") });
  const empty = (value: unknown) => Array.isArray(value) && !value.length;

  for (const [name, token] of Object.entries(file.tokens)) {
    const form = forms[token.kind];
    if (!form || (token.kind === "number" && !numbers.has(name)) || (empty(token.light) && empty(token.dark))) continue;
    const { light } = token as { light: Gradient[] & Curve };
    // The format has no word for the way a gradient runs, nor for a spring.
    const more = { css: token.css, group: token.group, ...(token.kind === "gradient" && { angle: (light[0] as { angle?: number } | undefined)?.angle }), ...(token.kind === "easing" && light.type === "linear" && { points: light.points, spring: light.spring }) };
    put(tree, place(name, token.kind), written(form.type, both((mode) => form.write(token[mode] as never)), token.meaning, more));
  }

  for (const [name, { size, line, weight, spacing, use }] of Object.entries(file.type.sizes)) {
    const value = { fontFamily: "{font.sans}", fontSize: px(size), fontWeight: weight, letterSpacing: px(spacing.px), lineHeight: Number((line / size).toFixed(4)) };
    put(tree, ["type", name], written("typography", { light: value, dark: value }, `${use}.`));
  }

  for (const [part, all] of [["depth", file.depths], ["button", file.buttons]] as const)
    for (const [name, { means, states }] of Object.entries(all)) {
      const rest = new Map<string, string>();
      for (const [state, look] of Object.entries(states)) {
        const parts: [string, string, Pair<unknown>, boolean][] = [
          ["background", "color", both((mode) => color(look[mode].background)), true],
          ["ink", "color", both((mode) => color(look[mode].ink)), true],
          ["sheen", "gradient", both((mode) => gradient(look[mode].gradients)), Boolean(look.light.gradients.length || look.dark.gradients.length)],
          ["shadow", "shadow", both((mode) => shadow(look[mode].shadow)), Boolean(look.light.shadow.length || look.dark.shadow.length)],
          ["border", "border", both((mode) => border(look[mode].border)), Boolean(look.light.border || look.dark.border)],
          ["ring", "border", both((mode) => border(look[mode].outline)), Boolean(look.light.outline || look.dark.outline)],
          ["scale", "number", both((mode) => look[mode].scale ?? 1), Boolean(look.light.scale)],
          ["opacity", "number", both((mode) => look[mode].opacity ?? 1), Boolean(look.light.opacity)],
        ];
        for (const [what, type, value, there] of parts) {
          // At rest there's all of it, and after that only what's no longer as it was.
          const said = JSON.stringify(value);
          if (!there || rest.get(what) === said) continue;
          if (state === "rest") rest.set(what, said);
          put(tree, [part, name, state, what], written(type, value, state === "rest" && what === "background" ? means : undefined));
        }
      }
    }

  for (const { name, what, ms, ease } of file.motion.moves) {
    const value = { duration: { value: ms, unit: "ms" }, delay: { value: 0, unit: "ms" }, timingFunction: `{${place(ease, "easing").join(".")}}` };
    put(tree, ["motion", name], written("transition", { light: value, dark: value }, `${what}.`));
  }

  const schema = "https://www.designtokens.org/schemas/2025.10";
  return {
    "tokens.dtcg.json": { $schema: `${schema}/format.json`, $description: "Bisel's tokens. A value is the one in light, and $extensions.mode has both. Made by scripts/tokens.ts from src/styles: change those, never this.", ...tree },
    "tokens.dark.dtcg.json": { $schema: `${schema}/format.json`, $description: "What's another in the dark. Read it after tokens.dtcg.json.", ...inTheDark(tree) },
    "tokens.resolver.json": {
      $schema: `${schema}/resolver.json`,
      name: "Bisel",
      version: "2025.10",
      sets: { bisel: { sources: [{ $ref: "tokens.dtcg.json" }] } },
      modifiers: { appearance: { contexts: { light: [], dark: [{ $ref: "tokens.dark.dtcg.json" }] }, default: "light" } },
      resolutionOrder: [{ $ref: "#/sets/bisel" }, { $ref: "#/modifiers/appearance" }],
    },
  };
}
