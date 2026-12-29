/*
 * What the plugin knows, taken from where it's said first: the tokens from
 * tokens/tokens.json, the pages from site/catalog.ts and the icons from the
 * Lucide the repository has. It goes into src/data, which nobody edits.
 *
 *   node scripts/data.ts           writes it
 *   node scripts/data.ts --check   says whether it's still right
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { bounds, pieces, written, type Piece } from "../sim/paths.ts";
import type { CatalogEntry, ColourRow, DepthRow, FaceRow, IconRow, NumberRow, PaletteRow, TypeRow } from "../src/data/types.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (path: string) => readFileSync(join(root, path), "utf8");

interface Hue { l: number; c: number; h: number; alpha: number }
interface Paint { hex: string; oklch: Hue }
interface Layer { x: number; y: number; blur: number; spread: number; color: Paint; inset: boolean }
interface Look { background: Paint; gradients: { type: string; angle: number; stops: { at: number; color: Paint }[] }[]; shadow: Layer[]; over?: Layer[] }
interface Token { css: string; kind: string; group: string; meaning: string; light: Paint & number; dark: Paint & number; touch?: { light: number } }
interface Named { states: Record<string, Record<"light" | "dark", Look>> }
interface Tokens {
  tokens: Record<string, Token>;
  type: { weights: Record<string, number>; sizes: Record<string, { size: number; line: number; weight: number; spacing: { em: number }; use: string }> };
  corners: Record<string, { radius: number; use: string }>;
  controls: Record<string, { height: number; icon: number; touch: { height: number } }>;
  depths: Record<string, Named>;
  buttons: Record<string, Named>;
  motion: { moves: { what: string; ms: number; duration?: string; ease: string; how: string }[]; motions: Record<string, { times: Record<string, number>; springs: Record<string, { ms: number; stiffness: number; damping: number }> }> };
}

const said = JSON.parse(read("tokens/tokens.json")) as Tokens;
const camel = (name: string) => name.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());

// --- Colours ---

/** Where each group of tokens goes, and what it may be used for. */
const FOLDERS: Record<string, [folder: string, scopes: string]> = {
  Surfaces: ["Surface", "fill"],
  Ink: ["Ink", "ink"],
  Accent: ["Accent", "all"],
  "Highlight and third": ["Highlight", "all"],
  Lamps: ["Lamp", "light"],
  Meaning: ["State", "all"],
  Inverse: ["Inverse", "all"],
  "The bevel": ["Edge", "edge"],
  Charts: ["Chart", "all"],
  Prices: ["Price", "all"],
  Tags: ["Tag", "all"],
  Depth: ["Depth", "edge"],
  "What it's made of": ["Material", "fill"],
};
/** Those that aren't used as the rest of their group are. */
const SCOPES: Record<string, string> = {
  line: "line", "line-strong": "line", "line-field": "line", focus: "line", "accent-edge": "edge", "inverse-line": "line",
  "on-accent": "ink", "accent-ink": "ink", "highlight-ink": "ink", "inverse-ink": "ink", "inverse-ink-2": "ink",
  control: "fill", "control-hover": "fill", scrim: "fill", "well-edge": "line", metal: "fill", "metal-high": "fill", "metal-low": "fill", "metal-face": "fill",
};
/** Nothing in Bisel's own look, or only a step on the way to something else. */
const LEFT_OUT = /^(horizon|daylight|edge-tone|edge-plate|cast-)/;

const colours: ColourRow[] = [];
const add = (name: string, folder: string, scopes: string, light: Paint, dark: Paint, says: string, own = false) => colours.push({ name, folder, scopes, light: light.hex, dark: dark.hex, says, ...(own ? { own: true } : { web: `var(--bisel-${name})`, native: `colors.${camel(name)}` }) });
for (const [name, token] of Object.entries(said.tokens)) {
  const [folder, scopes] = FOLDERS[token.group] ?? [];
  if (token.kind !== "color" || !folder || LEFT_OUT.test(name)) continue;
  add(name, folder, SCOPES[name] ?? scopes!, token.light, token.dark, token.meaning);
}

// --- Depths: one list of layers for both, so one style can follow the mode ---

/** The layers of each depth, by where they fall. A new one needs a name here. */
const LAYERS: Record<string, [name: string, says: string]> = {
  "well in 0 1 2 0": ["well-shade", "The shade the near lip of a well throws into it."],
  "card in 0 1 0 0": ["bevel-inner", ""],
  "card in 0 0 0 1": ["card-rim", "A card's outline over whatever it holds. Only in the dark."],
  "card out 0 0 0 1": ["card-line", "The hairline round a card."],
  "card out 0 1 2 0": ["card-drop", "The near shadow under a card."],
  "card out 0 3 6 -3": ["card-fall", "The far one."],
  "raised in 0 0 0 1": ["bevel-ring", ""],
  "raised in 0 2 0 0": ["bevel-light", ""],
  "raised in 0 -2 0 0": ["bevel-shade", ""],
  "raised in 0 0 0 2": ["bevel-inner", ""],
  "raised out 0 1 2 0": ["raised-drop", "The near shadow under what's raised."],
  "raised out 0 2 3 -1": ["raised-fall", "The far one. Only in light."],
  "raised-fill in 0 0 0 1": ["accent-edge", ""],
  "raised-fill in 0 2 0 0": ["fill-light", "The light along the top of what's raised and in full colour."],
  "raised-fill in 0 -4 8 0": ["fill-shade", "The shade towards its bottom edge."],
  "raised-fill in 0 0 0 2": ["fill-rim", "The rim inside its cut."],
  "raised-fill out 0 1 2 0": ["fill-drop", "The near shadow under it."],
  "raised-fill out 0 2 6 -2": ["fill-fall", "The far one, in its own colour."],
  "grave in 0 0 0 1": ["grave-edge", "The cut round the solid red button."],
  "grave in 0 2 0 0": ["fill-light", ""],
  "grave in 0 -4 8 0": ["fill-shade", ""],
  "grave in 0 0 0 2": ["fill-rim", ""],
  "grave out 0 1 2 0": ["fill-drop", ""],
  "grave out 0 2 6 -2": ["grave-fall", "The far shadow under it, in its own red."],
  "on in 0 0 0 1": ["accent", ""],
  "on in 0 2 2 0": ["on-shade", "The shade inside a button that stays down."],
  "floating out 0 0 0 1": ["float-line", "The hairline round what floats."],
  "floating out 0 12 32 -8": ["float-fall", "The long shadow under it."],
  "floating out 0 2 6 0": ["float-drop", "The near one."],
  "floating in 0 1 0 0": ["float-light", "The light along its top. Only in the dark."],
};
const none: Paint = { hex: "#ffffff00", oklch: { l: 1, c: 0, h: 0, alpha: 0 } };
const invisible = (hex: string) => `${hex.slice(0, 7)}00`;

function layers(of: string, look: Record<"light" | "dark", Look>) {
  const out: { at: string; layer: Layer; light?: Paint; dark?: Paint }[] = [];
  for (const mode of ["light", "dark"] as const) {
    for (const layer of [...look[mode].shadow, ...(look[mode].over ?? [])]) {
      const at = `${layer.inset ? "in" : "out"} ${layer.x} ${layer.y} ${layer.blur} ${layer.spread}`;
      const there = out.find((one) => one.at === at);
      if (there?.[mode]) continue;
      if (there) there[mode] = layer.color;
      else out.push({ at, layer, [mode]: layer.color });
    }
  }
  return out.map(({ at, layer, light, dark }) => {
    const named = LAYERS[`${of} ${at}`];
    if (!named) throw new Error(`${of} has a new layer, ${at}. Give it a name in scripts/data.ts`);
    const [name, says] = named;
    const [l, d] = [light ?? { ...none, hex: invisible(dark!.hex) }, dark ?? { ...none, hex: invisible(light!.hex) }];
    const known = colours.find((colour) => colour.name === name);
    if (known && (known.light !== l.hex || known.dark !== d.hex)) throw new Error(`${name} isn't the colour of ${of} ${at} any more. Give that layer a name of its own in scripts/data.ts`);
    if (!known) add(name, "Depth", "edge", l, d, says, true);
    return { inset: layer.inset, x: layer.x, y: layer.y, blur: layer.blur, spread: layer.spread, colour: name };
  });
}
const alphaOf = (hex: string, alpha: number) => ({ hex: `${hex.slice(0, 7)}${Math.round(alpha * 255).toString(16).padStart(2, "0")}`, oklch: { l: 0, c: 0, h: 0, alpha } });
const { focus, bad, canvas } = said.tokens as Record<string, Token>;
add("focus-halo", "Depth", "edge", alphaOf(focus!.light.hex, 0.24), alphaOf(focus!.dark.hex, 0.24), "The soft ring round a field that's being typed in.", true);
add("bad-halo", "Depth", "edge", alphaOf(bad!.light.hex, 0.24), alphaOf(bad!.dark.hex, 0.24), "The same round one that's wrong.", true);
void canvas;
for (const [name, hex, says] of [["grip-shine", "#ffffffe6", "The light along the top of a grip."], ["grip-line", "#00000029", "The hairline round it."], ["grip-drop", "#00000042", "The shadow under it."]] as const) add(name, "Edge", "edge", { hex, oklch: { l: 0, c: 0, h: 0, alpha: 0 } }, { hex, oklch: { l: 0, c: 0, h: 0, alpha: 0 } }, says, true);

const ring = (colour: string, spread: number) => ({ inset: false, x: 0, y: 0, blur: 0, spread, colour });
const rest = (from: Record<string, Named>, name: string) => from[name]!.states.rest!;
const raised = layers("raised", rest(said.depths, "raised"));
const fill = layers("raised-fill", rest(said.depths, "raised-fill"));
const grave = layers("grave", rest(said.buttons, "grave"));
const on = layers("on", rest(said.buttons, "on"));
/* The ring stands two pixels away. A shadow can't leave a gap, so the gap is the page, and what the thing casts falls on it. */
const away = [ring("canvas", 2), ring("focus", 4)];
const depths: DepthRow[] = [
  { name: "Well", key: "well", says: "A recess that holds cards. Its edge is a stroke of well-edge, inside.", layers: layers("well", rest(said.depths, "well")) },
  { name: "Card", key: "card", says: "One subject lying on the page. Not pressed by itself.", layers: layers("card", rest(said.depths, "card")) },
  { name: "Raised", key: "raised", says: "You press this, or it's the chosen one of several. Pointed at and pressed it's the same: the face changes, the edge doesn't.", layers: raised },
  { name: "Raised, focus", key: "raised-focus", says: "The same with the keyboard on it: two pixels, two away.", layers: [...raised, ...away] },
  { name: "Raised in colour", key: "fill", says: "The main button, and whatever's raised in the main colour.", layers: fill },
  { name: "Raised in colour, focus", key: "fill-focus", says: "The same with the keyboard on it.", layers: [...fill, ...away] },
  { name: "Raised in red", key: "grave", says: "The button that confirms something destructive, in a dialog and nowhere else.", layers: grave },
  { name: "Raised in red, focus", key: "grave-focus", says: "The same with the keyboard on it.", layers: [...grave, ...away] },
  { name: "Held down", key: "on", says: "A toggle that's on, and stays down while it is.", layers: on },
  { name: "Held down, focus", key: "on-focus", says: "The same with the keyboard on it.", layers: [...on, ...away] },
  { name: "Grip", key: "grip", says: "What a hand takes hold of: the thumb of a switch or a slider.", layers: [{ inset: true, x: 0, y: 1, blur: 0, spread: 0, colour: "grip-shine" }, { inset: false, x: 0, y: 0, blur: 0, spread: 0.5, colour: "grip-line" }, { inset: false, x: 0, y: 1, blur: 3, spread: 0, colour: "grip-drop" }] },
  { name: "Floating", key: "floating", says: "Temporary, and over everything: menus, popovers, dialogs.", layers: layers("floating", rest(said.depths, "floating")) },
  { name: "Field, focus", key: "field-focus", says: "The soft halo of a field that's being typed in. Its stroke turns to the accent as well.", layers: [ring("focus-halo", 3)] },
  { name: "Field, wrong", key: "field-wrong", says: "The same on one that's wrong.", layers: [ring("bad-halo", 3)] },
];

// --- Faces: what's in full colour with light on it, which one colour can't say ---

const sheen = (from: string, to: string): FaceRow["stops"] => [{ at: 0, ...(from ? { colour: from } : {}) }, { at: 1, ...(to ? { colour: to } : {}) }];
const down = sheen("", "bevel-shade");
const lit = sheen("fill-rim", "");
const { grip } = said.tokens as unknown as Record<string, { light: Look["gradients"]; dark: Look["gradients"] }>;
add("grip-high", "Edge", "fill", grip!.light[0]!.stops[0]!.color, grip!.dark[0]!.stops[0]!.color, "The top of a grip: a slider's, a switch's. Always light, whatever the page.", true);
add("grip-low", "Edge", "fill", grip!.light[0]!.stops[1]!.color, grip!.dark[0]!.stops[1]!.color, "Its bottom.", true);
const faces: FaceRow[] = [
  { name: "Raised", key: "raised", says: "A raised button at rest.", colour: "control", stops: down },
  { name: "Raised, hover", key: "raised-hover", says: "Under the pointer.", colour: "control-hover", stops: down },
  { name: "Raised, pressed", key: "raised-pressed", says: "Pressed.", colour: "surface-3", stops: down },
  { name: "Raised, danger", key: "danger-hover", says: "A raised button with red words, pointed at or pressed.", colour: "bad-soft", stops: down },
  { name: "In colour", key: "fill", says: "The main button at rest.", colour: "accent", stops: lit },
  { name: "In colour, hover", key: "fill-hover", says: "Pointed at or pressed.", colour: "accent-hover", stops: lit },
  { name: "In red", key: "grave", says: "The solid red that confirms, in a dialog.", colour: "bad-fill", stops: lit },
  { name: "Grip", key: "grip", says: "What a hand takes: the thumb of a switch or a slider.", stops: sheen("grip-high", "grip-low") },
];

// --- What the raw colours are called ---

const HUES: [until: number, name: string][] = [[15, "rose"], [40, "red"], [66, "orange"], [100, "amber"], [135, "olive"], [180, "green"], [262, "blue"], [285, "indigo"], [320, "violet"], [360, "rose"]];
const byHex = new Map<string, Hue>();
for (const token of Object.values(said.tokens)) if (token.kind === "color") for (const mode of ["light", "dark"] as const) byHex.set(token[mode].hex, token[mode].oklch);

/** Enough of OKLab to say how light a colour is that no token has. */
function oklch(hex: string): Hue {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt) as [number, number, number];
  const [A, B] = [1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(A, B), h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360, alpha: parseInt(hex.slice(7), 16) / 255 };
}
const channels = (hex: string) => [1, 3, 5, 7].map((i) => parseInt(hex.slice(i, i + 2), 16));

const palette: PaletteRow[] = [];
const called = new Map<string, string>();
for (const hex of [...new Set(colours.flatMap(({ light, dark }) => [light, dark]))].sort()) {
  // Two that round to neighbours are one colour.
  const near = palette.find((one) => channels(one.hex).every((v, i) => Math.abs(v - channels(hex)[i]!) <= (i === 3 ? 0 : 1)));
  if (near) {
    called.set(hex, near.name);
    continue;
  }
  const { l, c, h, alpha } = byHex.get(hex) ?? oklch(hex);
  const [r, g, b] = channels(hex) as [number, number, number, number];
  const pure = r === 255 && g === 255 && b === 255 ? "white" : r + g + b === 0 ? "black" : null;
  const grey = c < 0.0125 || (c < 0.017 && h > 75 && h < 100);
  const family = pure ?? (grey ? (h > 180 && h < 300 ? "slate" : "stone") : HUES.find(([until]) => h < until)![1]);
  const light = Math.round(l * 1000) / 10;
  const share = (channels(hex)[3]! / 255) * 100;
  // A dot in a variable's name is refused, so 98.2 is 98-2.
  const name = (step: number, clear: number) => `${family}/${pure ? "" : step}${share < 100 ? `${pure ? "" : " "}at ${clear}` : pure ? "solid" : ""}`.replace(/(\d)\.(\d)/g, "$1-$2");
  let own = name(Math.round(light), Math.round(share));
  if (palette.some((one) => one.name === own)) own = name(light, Math.round(share * 10) / 10);
  for (let n = 2; palette.some((one) => one.name === own); n++) own = `${name(light, Math.round(share * 10) / 10)} (${n})`;
  palette.push({ name: own, hex, order: [family, -light, -alpha] });
  called.set(hex, own);
}
const FAMILIES = ["stone", "slate", "white", "black", ...new Set(HUES.map(([, name]) => name))];
palette.sort((a, b) => FAMILIES.indexOf(a.order[0]) - FAMILIES.indexOf(b.order[0]) || a.order[1] - b.order[1] || a.order[2] - b.order[2]);
for (const colour of colours) Object.assign(colour, { light: called.get(colour.light), dark: called.get(colour.dark) });

// --- Numbers ---

const num = (name: string) => said.tokens[name]!.light as number;
const row = (collection: NumberRow["collection"], name: string, scopes: string, value: number, says: string, more: Partial<NumberRow> = {}): NumberRow => ({ collection, name, scopes, value, says, ...more });
const SPACES = [0, 1, 2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32, 36, 40, 48, 56, 64, 80, 96, 120];
const numbers: NumberRow[] = [
  ...Object.entries(said.corners).map(([name, { radius, use }]) => row("Shape", `corner/${name}`, "corner", radius, `${use}.`, { web: `var(--bisel-radius-${name})`, native: `radius.${name}` })),
  row("Shape", "corner/area", "corner", 16, "A field with several lines.", { web: "var(--radius-area)" }),
  row("Shape", "edge/width", "stroke", num("edge-width"), "How wide the edge is.", { web: "var(--bisel-edge-width)" }),
  row("Shape", "focus/width", "stroke", 2, "How wide the ring round what has the keyboard is."),
  row("Shape", "focus/away", "gap", 2, "How far away it stands."),
  ...Object.entries(said.controls).map(([name, { height, touch }]) => row("Size", `control/${name}`, "size", height, said.tokens[`control-${name}`]!.meaning, { finger: touch.height, web: `var(--bisel-control-${name})`, native: `control.${name}.height` })),
  ...SPACES.map((value) => row("Size", `space/${value}`, value ? "space" : "gap", value, value ? `${value / 4} of Tailwind's steps.` : "None.", value ? { web: `calc(var(--spacing) * ${value / 4})` } : { web: "0" })),
  ...[14, 16, 18, 20, 24].map((value) => row("Size", `icon/${value}`, "size", value, value === 16 ? "An icon beside text." : value === 18 ? "One in navigation, or in a large button." : value === 14 ? "One in a small button, or a mark." : "A larger one.")),
  // A line keeps its weight when its icon is made larger, so each size says its own.
  ...[14, 16, 18, 20, 24].map((value) => row("Size", `icon-line/${value}`, "stroke", Math.round((value / 24) * 1.75 * 1000) / 1000, `The line of an icon of ${value}: 1.75 on a drawing of 24.`)),
  row("Shape", "opacity/off", "opacity", 50, "What can't be pressed now."),
  row("Size", "icon-line/strong", "stroke", 1.313, "The line of a check, an arrow or another mark of 14 or less: 2.25 on a drawing of 24."),
];
const type: TypeRow[] = Object.entries(said.type.sizes).map(([name, { size, line, weight, spacing, use }]) => ({ name, size, line, weight, spacing: Math.round(spacing.em * 1000) / 10, says: `${use}.` }));
const weights = said.type.weights;
const times = Object.fromEntries(Object.keys(said.motion.motions.settled!.times).map((name) => [name, Object.values(said.motion.motions).map((motion) => motion.times[name]!)]));
const curves = Object.fromEntries(["ease-out", "ease-move", "ease-drawer"].map((name) => [name, (said.tokens[name]!.light as unknown as { bezier: number[] }).bezier]));
const points = (said.tokens["ease-settled"]!.light as unknown as { points: [number, number][] }).points;
const springs = Object.fromEntries(Object.entries(said.motion.motions.settled!.springs).filter(([, spring]) => spring).map(([name, { ms, stiffness, damping }]) => [name, [ms, stiffness, damping]]));
const motionSays = Object.fromEntries(Object.keys(times).map((name) => [name, said.tokens[name]?.meaning ?? ""]));

// --- Icons ---

const kinds = createRequire(join(root, "package.json")).resolve("lucide-react").replace(/dist\/.*$/, "dist/esm/");
const names = new Map<string, string>();
const index = readFileSync(readdirSync(kinds).includes("lucide-react.mjs") ? `${kinds}lucide-react.mjs` : `${kinds}lucide-react.js`, "utf8");
for (const [, list, file] of index.matchAll(/export \{([^}]*)\} from ['"]\.\/icons\/([\w-]+)\.m?js['"]/g)) for (const [, name] of list!.matchAll(/default as (\w+)/g)) names.set(name!, file!);

const wanted = new Set<string>();
const sources = (folder: string): string[] => readdirSync(join(root, folder), { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? (["dist", ".ssr", ".bisel", "node_modules"].includes(entry.name) ? [] : sources(`${folder}/${entry.name}`)) : /\.tsx?$/.test(entry.name) ? [`${folder}/${entry.name}`] : []));
for (const file of [...sources("src"), ...sources("site")]) {
  const text = read(file);
  for (const [, list] of text.matchAll(/import \{([^}]*)\} from "lucide-react"/g)) for (const one of list!.split(",")) wanted.add(one.replace(/\btype\b/, "").trim().split(/\s+as\s+/)[0]!);
}
for (const [, name] of read("src/lib/icons.tsx").matchAll(/export const (\w+) = \/\* @__PURE__ \*\/ icon/g)) wanted.add(name!);

type Drawn = [tag: string, props: Record<string, string>][];
const n = (props: Record<string, string>, key: string) => Number(props[key] ?? 0);
function outline([tag, props]: Drawn[number]): string {
  if (tag === "path") return props.d!;
  if (tag === "line") return `M${n(props, "x1")} ${n(props, "y1")}L${n(props, "x2")} ${n(props, "y2")}`;
  if (tag === "polyline" || tag === "polygon") return `M${props.points!.trim().replace(/\s+/g, " ")}${tag === "polygon" ? "Z" : ""}`;
  if (tag === "circle" || tag === "ellipse") {
    const [rx, ry, cx, cy] = [n(props, "r") || n(props, "rx"), n(props, "r") || n(props, "ry"), n(props, "cx"), n(props, "cy")];
    return `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;
  }
  if (tag === "rect") {
    const [x, y, w, h] = ["x", "y", "width", "height"].map((key) => n(props, key)) as [number, number, number, number];
    const r = n(props, "rx") || n(props, "ry");
    return r ? `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}Z` : `M${x} ${y}h${w}v${h}h${-w}Z`;
  }
  throw new Error(`An icon has a <${tag}>, which nobody has said how to draw`);
}
const short = (list: Piece[]) => list.map(({ c, p }) => ({ c, p: p.map((v) => Math.round(v * 100) / 100) }) as Piece);
const found = new Map<string, Set<string>>();
for (const name of wanted) {
  const file = names.get(name);
  // A type or a helper, and not an icon.
  if (!file) continue;
  (found.get(file) ?? found.set(file, new Set()).get(file)!).add(name);
}
const icons: IconRow[] = [];
for (const file of [...found.keys()].sort()) {
  const { __iconData } = (await import(`${kinds}icons/${file}.mjs`)) as { __iconData: { node: Drawn } };
  const list = short(__iconData.node.flatMap((node) => pieces(outline(node))));
  const box = bounds([list]);
  const plain = file.replace(/(^|-)(\w)/g, (_, _dash: string, c: string) => c.toUpperCase());
  const other = [...found.get(file)!].filter((name) => name !== plain);
  icons.push({ name: file, d: written(list), x: Math.round(box.x * 100) / 100, y: Math.round(box.y * 100) / 100, ...(other.length ? { also: other } : {}) });
}

// --- The pages of the site ---

const { catalog } = (await import(`${root}site/catalog.ts`)) as { catalog: { group: string; entries: Omit<CatalogEntry, "group">[] }[] };
const pages: CatalogEntry[] = catalog.flatMap(({ group, entries }) => entries.map(({ slug, name, about, exports, keys }) => ({ slug, name, group, about, exports, ...(keys ? { keys } : {}) })));

// --- Written ---

const HEAD = "/* Written by scripts/data.ts. Change what it's made from and run it again, never this. */\n";
const list = (rows: unknown[]) => `[\n${rows.map((one) => `  ${JSON.stringify(one)},`).join("\n")}\n]`;
const files: Record<string, string> = {
  "tokens.ts": `${HEAD}import type { ColourRow, NumberRow } from "./types.ts";\n
/** Every raw colour. The number is how light it is, from 0 to 100, as OKLCH counts. */
export const palette: [name: string, hex: string][] = ${list(palette.map(({ name, hex }) => [name, hex]))};
export const colours: ColourRow[] = ${list(colours)};
export const numbers: NumberRow[] = ${list(numbers)};
/** Milliseconds, or a size to go to: settled, fluid and lively. */
export const times: Record<string, number[]> = ${JSON.stringify(times)};
export const timesSay: Record<string, string> = ${JSON.stringify(motionSays)};
`,
  "styles.ts": `${HEAD}import type { Layer, Look, Named, TypeRow } from "./types.ts";\n
/* What they're called is apart from what they're drawn with: only the styles themselves need that. */
export const depths: Named[] = ${list(depths.map(({ layers: _, ...named }) => named))};
export const layers: Record<string, Layer[]> = ${JSON.stringify(Object.fromEntries(depths.map(({ key, layers: all }) => [key, all])), null, 2)};
export const faces: Named[] = ${list(faces.map(({ name, key, says }) => ({ name, key, says })))};
export const looks: Record<string, Look> = ${JSON.stringify(Object.fromEntries(faces.map(({ key, colour, stops }) => [key, { ...(colour ? { colour } : {}), stops }])), null, 2)};
export const type: TypeRow[] = ${list(type)};
export const weights = ${JSON.stringify(weights)};
`,
  "motion.ts": `${HEAD}/** Curves as cubic-bezier. */
export const curves: Record<string, number[]> = ${JSON.stringify(curves)};
/** Milliseconds, stiffness and damping, for a mass of 1. */
export const springs: Record<string, number[]> = ${JSON.stringify(springs)};
/** What moves in Bisel, from the table in STYLE.md: what, how long, by which token, on which curve, and how. */
export const moves: [what: string, ms: number, token: string, ease: string, how: string][] = ${list(said.motion.moves.map(({ what, ms, duration, ease, how }) => [what, ms, duration ?? "", ease, how]))};
/** The spring as it is, from 0 to 1 and from 0 to 1. */
export const settled: [number, number][] = ${JSON.stringify(points)};
`,
  "icons.ts": `${HEAD}/* The drawings are Lucide's, under the ISC licence, some of them Feather's under MIT. See THIRD-PARTY.md. */
import type { IconRow } from "./types.ts";\n\nexport const icons: IconRow[] = ${list(icons)};\n`,
  "catalog.ts": `${HEAD}import type { CatalogEntry } from "./types.ts";\n\nexport const catalog: CatalogEntry[] = ${list(pages)};\n`,
};

const into = fileURLToPath(new URL("../src/data/", import.meta.url));
let stale = false;
for (const [name, text] of Object.entries(files)) {
  let was = "";
  try {
    was = readFileSync(into + name, "utf8");
  } catch {
    // It's the first time.
  }
  if (was === text) continue;
  if (process.argv.includes("--check")) {
    stale = true;
    console.error(`src/data/${name} isn't what the sources say any more. Run node scripts/data.ts`);
  } else writeFileSync(into + name, text);
}
if (stale) process.exit(1);
if (!process.argv.includes("--check") && !process.argv.includes("--quiet")) console.log(`${palette.length} raw colours, ${colours.length} colours, ${depths.length} depths, ${numbers.length} numbers, ${icons.length} icons, ${pages.length} pages`);
