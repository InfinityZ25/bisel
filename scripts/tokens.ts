/*
 * Writes tokens/: every value of the library for whoever has no browser. Figma,
 * React Native, a slide. The stylesheets stay the only place where anything is
 * decided. This loads them in Chromium, asks what each comes to in light and in
 * dark, and writes that down: node scripts/tokens.ts
 *
 * tokens.json says it all. The rest is the same in the format of the Design
 * Tokens Community Group (tokens.dtcg.ts).
 *
 * Any other theme can be asked for by its code, and goes somewhere of its own:
 * node scripts/tokens.ts --theme 46Z0T-0H259-51T2X --out /tmp/moss
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { compile } from "@tailwindcss/node";
import { chromium, type BrowserContextOptions } from "@playwright/test";
import { runnerImport } from "vite";

import { nearestBezier, nearestSpring, springOf, type Bezier, type Point } from "./tokens.curves.ts";
import { designTokens } from "./tokens.dtcg.ts";
import { readTables, readTheme, readTokens, readUtilities } from "./tokens.read.ts";
import { buttons as variants, groups, kinds, moves, weights } from "./tokens.words.ts";

export type Colour = { hex: string; oklch: { l: number; c: number; h: number; alpha: number } };
export type Layer = { x: number; y: number; blur: number; spread: number; color: Colour; inset: boolean };
export type Stop = { at: number; color: Colour };
export type Gradient = { type: "linear"; angle: number; stops: Stop[] } | { type: "radial"; shape: string; stops: Stop[] };
export type Curve = { type: "cubic-bezier"; bezier: Bezier } | { type: "linear"; points: Point[]; bezier: Bezier; bezierOff: number; spring: { ratio: number; turns: number; off: number; ms?: number; mass?: number; stiffness?: number; damping?: number } };

const modes = ["light", "dark"] as const;
type Mode = (typeof modes)[number];
type Pair<Value> = Record<Mode, Value>;
const both = <Value>(make: (mode: Mode) => Value): Pair<Value> => ({ light: make("light"), dark: make("dark") });

const root = resolve(import.meta.dirname, "..");
const styles = resolve(root, "src/styles");
const round = (value: number, places = 4) => Number(value.toFixed(places)) || 0;

const { values: asked } = parseArgs({ options: { theme: { type: "string" }, out: { type: "string" } } });
if (asked.theme && !asked.out) throw new Error("tokens/ is Bisel's own. Say where another theme goes with --out.");
const out = asked.out ? resolve(asked.out) : resolve(root, "tokens");

const declared = readTokens();
const words = new Map(Object.entries(groups).flatMap(([group, all]) => Object.entries(all).map(([name, meaning]) => [name, { group, meaning }] as const)));
const wordless = declared.filter(({ name }) => !words.has(name)).map(({ name }) => name);
const gone = [...words.keys()].filter((name) => !declared.some((token) => token.name === name));
if (wordless.length || gone.length) throw new Error(`scripts/tokens.words.ts says what each token is for.${wordless.length ? `\n  It has nothing for: ${wordless.join(", ")}` : ""}${gone.length ? `\n  There's no longer a: ${gone.join(", ")}` : ""}`);

/* ---- What's put on the page to be looked at ---- */

const load = async <Module>(file: string) => (await runnerImport<Module>(resolve(root, file), { configFile: false, logLevel: "error" })).module;
const { buttonClass } = await load<{ buttonClass: (variant: string, size?: string) => string }>("src/components/button.tsx");
const { readThemeCode, themeStyle } = await load<typeof import("../src/lib/theme.js")>("src/lib/theme.ts");
if (asked.theme && !readThemeCode(asked.theme)) throw new Error(`${asked.theme} isn't the code of a theme.`);
const knobs = asked.theme ? Object.entries(themeStyle(asked.theme)).map(([name, said]) => `${name}: ${said}`).join("; ") : "";

/** What a state asks of the browser, or of the element. */
const states: Record<string, { force?: string[]; attributes?: string }> = {
  rest: {},
  hover: { force: ["hover"] },
  pressed: { force: ["hover", "active"] },
  focus: { force: ["focus", "focus-visible"] },
  disabled: { attributes: "disabled" },
  invalid: { attributes: 'aria-invalid="true"' },
  "invalid-focus": { attributes: 'aria-invalid="true"', force: ["focus", "focus-visible"] },
  readonly: { attributes: "readonly" },
};
type Sample = { tag: string; look: string; states: string[]; /** Which button it is. */ variant?: string };
const buttonOf = (variant: string): Sample => ({ tag: "button", look: buttonClass(variant), states: ["rest", "hover", "pressed", "focus", "disabled"], variant });
const depths: Record<string, Sample> = {
  well: { tag: "div", look: "well", states: ["rest"] },
  field: { tag: "input", look: "field-control rounded-control", states: ["rest", "hover", "focus", "invalid", "invalid-focus", "disabled", "readonly"] },
  card: { tag: "div", look: "edge rounded-card lifted", states: ["rest"] },
  raised: buttonOf("secondary"),
  "raised-fill": buttonOf("primary"),
  floating: { tag: "div", look: "floating-surface rounded-float", states: ["rest"] },
  bar: { tag: "div", look: "frosted", states: ["rest"] },
};
/** The focus ring inside something that clips. The one round a button and the halo of a field are among the states above. */
const rings: Record<string, Sample> = { inside: { tag: "button", look: "focus-ring-inset", states: ["focus"] } };
/** The other looks a button has. The first two are the raised ones above. */
const buttons = Object.fromEntries(Object.keys(variants).slice(2).map((name) => [name, buttonOf(name)]));
const sizes = ["sm", "md", "lg"];
const letters = Object.keys(weights);

const quoted = (text: string) => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
const attributes = (id: string, look: string, more = "") => `id="${id}" class="${quoted(look)}" ${more}`;
const samples = (all: Record<string, Sample>, mode: Mode) => Object.entries(all).flatMap(([name, { tag, look, states: said }]) => said.map((state) => `<${tag} ${attributes(`${mode}-${name}-${state}`, look, states[state].attributes)}>${tag === "input" ? "" : `</${tag}>`}`)).join("");
const measured = sizes.map((size) => `<button ${attributes(`size-${size}`, buttonClass("secondary", size))}><svg></svg>Words</button>`).join("") + letters.map((name) => `<p ${attributes(`text-${name}`, `text-${name}`)}>Words</p>`).join("");
const body = modes.map((mode) => `<div id="${mode}" dir="ltr" data-appearance="${mode}" style="${quoted(knobs)}"><i id="${mode}-probe"></i>${samples(depths, mode)}${samples(buttons, mode)}${samples(rings, mode)}${mode === "light" ? measured : ""}</div>`).join("");

const compiler = await compile(`${readFileSync(resolve(styles, "styles.css"), "utf8")}\n@import "./base.css";\n@import "./charts.css";\n@layer utilities { @tailwind utilities source(none); }`, { base: styles, polyfills: 0, onDependency() {} });
const css = compiler.build([...new Set([...body.matchAll(/class="([^"]*)"/g)].flatMap(([, look]) => look.replaceAll("&amp;", "&").replaceAll("&quot;", '"').split(/\s+/)))]);
const html = `<!doctype html><html lang="en"><head><style>${css}\n*, ::before, ::after { transition-property: none !important; }</style></head><body>${body}</body></html>`;

/* ---- What the browser makes of it, as it writes it ---- */

type Raw = { kind: string; light: string; dark: string };
type Look = Record<"backgroundColor" | "backgroundImage" | "boxShadow" | "color" | "outline" | "outlineOffset" | "border" | "borderRadius" | "scale" | "opacity" | "filter" | "backdropFilter" | "over", string>;

/** Runs in the page. A token's kind is whatever will take it. */
function readRaw({ names, known }: { names: string[]; known: Record<string, string> }): Record<string, Raw> {
  const figures = [["number", "<number>", "-98765"], ["dimension", "<length>", "-98765px"], ["percentage", "<percentage>", "-98765%"], ["angle", "<angle>", "-98765deg"], ["duration", "<time>", "-98765s"]] as const;
  const properties = [["color", "color"], ["easing", "transition-timing-function"], ["shadow", "box-shadow"], ["filter", "filter"], ["gradient", "background-image"]] as const;
  for (const [kind, syntax, initialValue] of figures) CSS.registerProperty({ name: `--probe-${kind}`, syntax, inherits: false, initialValue });
  const probes = ["light", "dark"].map((mode) => document.getElementById(`${mode}-probe`)!);
  /** The bar of light is a list of stops: it's read as the gradient it's for. */
  const said = (name: string, kind: string) => (kind === "falloff" ? `linear-gradient(90deg, var(--bisel-${name}))` : `var(--bisel-${name})`);
  return Object.fromEntries(
    names.map((name) => {
      const read = (kind: string, property: string) => {
        const values = probes.map((probe) => {
          probe.style.cssText = kind === "falloff" ? "color: rgb(255 0 0)" : "";
          probe.style.setProperty(property, said(name, kind));
          return getComputedStyle(probe).getPropertyValue(property);
        });
        for (const probe of probes) probe.style.cssText = "";
        return { kind, light: values[0], dark: values[1] };
      };
      const text = getComputedStyle(probes[0]).getPropertyValue(`--bisel-${name}`).trim();
      if (known[name] === "falloff") return [name, read("falloff", "background-image")];
      if (!text || text === "none") return [name, { kind: known[name] ?? "nothing", light: "none", dark: "none" }];
      if (name.startsWith("font")) return [name, read("font", "font-family")];
      for (const [kind] of figures) {
        const found = read(kind, `--probe-${kind}`);
        if (!found.light.includes("98765")) return [name, found];
      }
      const [kind, property] = properties.find(([, each]) => CSS.supports(each, text)) ?? ["nothing", "color"];
      return [name, read(kind, property)];
    }),
  );
}

function readLooks(ids: string[]): Record<string, Look> {
  return Object.fromEntries(
    ids.map((id) => {
      const look = getComputedStyle(document.getElementById(id)!);
      const { backgroundColor, backgroundImage, boxShadow, color, outlineOffset, borderRadius, scale, opacity, filter, backdropFilter } = look;
      return [id, { backgroundColor, backgroundImage, boxShadow, color, outlineOffset, borderRadius, scale, opacity, filter, backdropFilter, outline: `${look.outlineStyle} ${look.outlineWidth} ${look.outlineColor}`, border: `${look.borderTopStyle} ${look.borderTopWidth} ${look.borderTopColor}`, over: getComputedStyle(document.getElementById(id)!, "::after").boxShadow }];
    }),
  );
}

/** What each colour is as figures, whatever it was written as. */
function readColours(all: string[]): Record<string, [string, string]> {
  const probe = document.getElementById("light-probe")!;
  const as = (text: string) => {
    probe.style.color = text;
    return getComputedStyle(probe).color;
  };
  return Object.fromEntries(all.map((color) => [color, [as(`color(from ${color} srgb r g b / alpha)`), as(`oklch(from ${color} l c h / alpha)`)]]));
}

const browser = await chromium.launch();
async function open(options: BrowserContextOptions) {
  const page = await browser.newPage(options);
  await page.setContent(html);
  // Bending what's behind is Chromium's alone, and this is for whoever isn't Chromium.
  await page.evaluate(() => {
    const strip = (rules: CSSRuleList, remove: (index: number) => void) => {
      for (let index = rules.length - 1; index >= 0; index--) {
        const rule = rules[index];
        if (rule instanceof CSSSupportsRule && rule.conditionText.includes("app-region")) remove(index);
        else if (rule instanceof CSSGroupingRule) strip(rule.cssRules, (at) => rule.deleteRule(at));
      }
    };
    for (const sheet of document.styleSheets) strip(sheet.cssRules, (at) => sheet.deleteRule(at));
  });
  return page;
}
type Page = Awaited<ReturnType<typeof open>>;

const names = declared.map(({ name }) => name);
const readAll = (page: Page) => page.evaluate(readRaw, { names, known: kinds });
const page = await open({});
const raw = await readAll(page);
const nothing = names.filter((name) => raw[name].kind === "nothing");
if (nothing.length) throw new Error(`Not a colour, a length or anything else that's known: ${nothing.join(", ")}`);

const devtools = await page.context().newCDPSession(page);
await devtools.send("DOM.enable");
await devtools.send("CSS.enable");
const { root: { nodeId: top } } = await devtools.send("DOM.getDocument");
const everySample = { ...depths, ...buttons, ...rings };
const ids = modes.flatMap((mode) => Object.entries(everySample).flatMap(([name, { states: said }]) => said.map((state) => ({ id: `${mode}-${name}-${state}`, force: states[state].force }))));
for (const { id, force } of ids) {
  if (!force) continue;
  const { nodeId } = await devtools.send("DOM.querySelector", { nodeId: top, selector: `#${id}` });
  await devtools.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: force });
}
const looks = await page.evaluate(readLooks, ids.map(({ id }) => id));

type Measured = { height: number; padding: number; gap: number; size: number; line: number; weight: number; icon: number };
const measure = (from: Page) =>
  from.evaluate((all) => Object.fromEntries(all.map((size) => {
    const element = document.getElementById(`size-${size}`)!;
    const look = getComputedStyle(element);
    const figure = (text: string) => Number.parseFloat(text);
    return [size, { height: figure(look.height), padding: figure(look.paddingInlineStart), gap: figure(look.columnGap), size: figure(look.fontSize), line: figure(look.lineHeight), weight: figure(look.fontWeight), icon: figure(getComputedStyle(element.querySelector("svg")!).width) }];
  })), sizes) as Promise<Record<string, Measured>>;
const controls = await measure(page);
const written = await page.evaluate((all) => Object.fromEntries(all.map((name) => {
  const { fontSize, lineHeight, letterSpacing } = getComputedStyle(document.getElementById(`text-${name}`)!);
  return [name, { size: Number.parseFloat(fontSize), line: Number.parseFloat(lineHeight), spacing: Number.parseFloat(letterSpacing) || 0 }];
})), letters);

/** The same under some condition: only what's another there. */
async function under(options: BrowserContextOptions) {
  const other = await open(options);
  const found = await readAll(other);
  const sized = await measure(other);
  await other.context().close();
  return { raw: Object.fromEntries(names.filter((name) => found[name].light !== raw[name].light || found[name].dark !== raw[name].dark).map((name) => [name, found[name]])), sized };
}
const touch = await under({ hasTouch: true, isMobile: true });
const contrast = await under({ contrast: "more" });

/** The three ways things move: what each time comes to when the knob says so. */
const motionNames = ["settled", "fluid", "lively"];
const motionTokens = Object.keys(groups["Motion: times"]);
const timed = await page.evaluate(({ tokens, many }) => {
  const host = document.getElementById("light")!;
  const before = host.style.cssText;
  const all = Array.from({ length: many }, (_, lively) => {
    host.style.setProperty("--bisel-lively", String(lively));
    return Object.fromEntries(tokens.map((name) => [name, getComputedStyle(host).getPropertyValue(`--bisel-${name}`)]));
  });
  host.style.cssText = before;
  return all;
}, { tokens: motionTokens, many: motionNames.length });

/* ---- And in figures ---- */

/** Splits at the top level only: commas inside brackets stay. */
function split(text: string, at: RegExp): string[] {
  const parts = [""];
  let deep = 0;
  for (const letter of text) {
    if (letter === "(") deep++;
    if (letter === ")") deep--;
    if (!deep && at.test(letter)) parts.push("");
    else parts[parts.length - 1] += letter;
  }
  return parts.map((part) => part.trim()).filter(Boolean);
}
const isColour = (text: string) => /^(#|rgb|hsl|hwb|lab|lch|oklab|oklch|color\(|transparent|white|black)/.test(text);
const coloursIn = (text: string): string[] => split(text, /[,\s]/).flatMap((part) => (isColour(part) ? [part] : part.includes("(") ? coloursIn(part.slice(part.indexOf("(") + 1, part.lastIndexOf(")"))) : []));

const every = [raw, touch.raw, contrast.raw].flatMap((all) => Object.values(all)).filter(({ kind }) => ["color", "shadow", "gradient", "falloff"].includes(kind)).flatMap(({ light, dark }) => [light, dark]);
const seen = [...new Set([...every, ...Object.values(looks).flatMap((look) => Object.values(look))].flatMap(coloursIn))];
const converted = await page.evaluate(readColours, seen);
await browser.close();

function colour(text: string): Colour {
  const figures = converted[text]?.map((each) => /\(([^)]*)\)/.exec(each)![1].split(/[\s/]+/).filter((part) => part && part !== "srgb").map((part) => (part === "none" ? 0 : Number.parseFloat(part))));
  if (!figures) throw new Error(`Not a colour: ${text}`);
  const [[r, g, b, alpha = 1], [l, c, h]] = figures;
  const strength = round(c);
  return {
    // What a screen shows: past what it can, a colour stops there, as it does in a browser.
    hex: `#${[r, g, b, alpha].map((part) => Math.round(Math.min(1, Math.max(0, part)) * 255).toString(16).padStart(2, "0")).join("")}`,
    oklch: alpha ? { l: round(l), c: strength, h: strength ? round(h, 2) : 0, alpha: opacity(alpha) } : { l: 0, c: 0, h: 0, alpha: 0 },
  };
}
/** Some are kept as one of 255 steps. It's the shortest figure for that step, as CSS has it: 0.17 and not 0.1686. */
function opacity(alpha: number) {
  const step = alpha * 255;
  if (Math.abs(step - Math.round(step)) > 0.001) return round(alpha);
  return [2, 3].map((places) => round(alpha, places)).find((each) => Math.round(each * 255) === Math.round(step)) ?? round(alpha);
}
const pixels = (text: string) => round(Number.parseFloat(text));

/** Layer by layer, the first on top. What draws nothing isn't there: the lights of a theme without any. */
function shadow(text: string): Layer[] {
  if (text === "none") return [];
  return split(text, /,/).flatMap((layer) => {
    const parts = split(layer, /\s/);
    const [x, y, blur = 0, spread = 0] = parts.filter((part) => /^-?[\d.]+(px)?$/.test(part)).map(pixels);
    const color = colour(parts.find(isColour)!);
    const inset = parts.includes("inset");
    return !color.oklch.alpha || (!x && !y && !blur && (inset ? !spread : spread <= 0)) ? [] : [{ x, y, blur, spread, color, inset }];
  });
}

function gradients(text: string): Gradient[] {
  return split(text, /,/).flatMap((image): Gradient[] => {
    if (image === "none") return [];
    const [, kind, inside] = /^(linear|radial)-gradient\((.*)\)$/s.exec(image) ?? [];
    if (!kind) throw new Error(`Not a gradient: ${image}`);
    const parts = split(inside, /,/);
    const way = isColour(parts[0]) ? "" : parts.shift()!;
    const said = parts.flatMap((part) => {
      const [color, ...places] = split(part, /\s/);
      return (places.length ? places : [""]).map((place) => ({ at: place ? round(Number.parseFloat(place) / 100) : NaN, color: colour(color) }));
    });
    if (Number.isNaN(said[0].at)) said[0].at = 0;
    if (Number.isNaN(said.at(-1)!.at)) said.at(-1)!.at = 1;
    // Those that don't say where they are stand evenly between the ones that do.
    const stops = said.map(({ at, color }, index) => {
      if (!Number.isNaN(at)) return { at, color };
      const from = said.findLastIndex((other, place) => place < index && !Number.isNaN(other.at));
      const to = said.findIndex((other, place) => place > index && !Number.isNaN(other.at));
      return { at: round(said[from].at + ((said[to].at - said[from].at) * (index - from)) / (to - from)), color };
    });
    if (stops.every(({ color }) => !color.oklch.alpha)) return [];
    return [kind === "linear" ? { type: "linear", angle: way ? round(Number.parseFloat(way)) : 180, stops } : { type: "radial", shape: way, stops }];
  });
}

const curves = new Map<string, Curve>();
function curve(text: string): Curve {
  const known = curves.get(text);
  if (known) return known;
  const inside = /\((.*)\)/.exec(text)![1].split(",");
  let found: Curve;
  if (text.startsWith("cubic-bezier")) found = { type: "cubic-bezier", bezier: inside.map((each) => round(Number(each))) as Bezier };
  else {
    const points = inside.flatMap((each): Point[] => {
      const [value, ...shares] = each.trim().split(/\s+/);
      return (shares.length ? shares : ["NaN"]).map((share) => [round(Number.parseFloat(share) / 100), round(Number(value))]);
    });
    if (Number.isNaN(points[0][0]) || !points[0][0]) points[0][0] = 0;
    if (!points.at(-1)![0]) points.at(-1)![0] = 1;
    const { bezier, off } = nearestBezier(points);
    found = { type: "linear", points, bezier, bezierOff: off, spring: nearestSpring(points) };
  }
  curves.set(text, found);
  return found;
}

/** One after the other, as they're put on. A filter that's a drawing of its own only says that it is. */
const filters = (text: string) => (text === "none" ? [] : split(text, /\s/).map((each) => (each.startsWith("url(") ? { name: "url", value: null } : { name: each.slice(0, each.indexOf("(")), value: round(Number.parseFloat(each.slice(each.indexOf("(") + 1))) })));

function value(kind: string, text: string): unknown {
  if (kind === "color") return colour(text);
  if (kind === "shadow") return shadow(text);
  if (kind === "gradient") return gradients(text);
  if (kind === "easing") return curve(text);
  if (kind === "font") return split(text, /,/).map((each) => each.replace(/^"|"$/g, ""));
  if (kind === "duration") return round(Number.parseFloat(text) * (text.endsWith("ms") ? 1 : 1000));
  if (kind === "falloff") return (gradients(text)[0] as Gradient).stops.map(({ at, color }) => ({ at, alpha: color.oklch.alpha }));
  if (kind === "filter") return filters(text);
  return round(Number.parseFloat(text));
}
const units: Record<string, string> = { dimension: "px", percentage: "%", angle: "deg", duration: "ms" };

const theme = [...readTheme()];
/** How long each curve usually takes, by what the browser calls it: as long as something large that arrives, in the motion it belongs to. */
const usual = new Map([["ease-settled", 0], ["ease-fluid", 1], ["ease-lively", 2], ["ease-hair", 2]].map(([ease, motion]) => [raw[ease].light, value("duration", timed[motion as number]["duration-spring"]) as number]));
/** A spring as an animation library asks for it, at that length. */
function timedCurve(text: string): Curve {
  const found = curve(text);
  const ms = usual.get(text);
  return found.type === "linear" && ms ? { ...found, spring: { ...found.spring, ms, ...springOf(found.spring, ms) } } : found;
}
const tokens = Object.fromEntries(declared.map(({ name, source, file, also }) => {
  const { kind, ...values } = raw[name];
  const called = theme.filter(([, said]) => said === `var(--bisel-${name})`).map(([each]) => each);
  const pair = (from: Pair<string>) => both((mode) => (kind === "easing" ? timedCurve(from[mode]) : value(kind, from[mode])));
  return [name, {
    css: `--bisel-${name}`,
    kind,
    ...(units[kind] && { unit: units[kind] }),
    group: words.get(name)!.group,
    meaning: words.get(name)!.meaning,
    ...pair(values),
    ...(touch.raw[name] && { touch: pair(touch.raw[name]) }),
    ...(contrast.raw[name] && { contrast: pair(contrast.raw[name]) }),
    ...(called.length && { theme: called }),
    source,
    ...(also.length && { also }),
    file,
  }];
}));

/* ---- What's made of them ---- */

const tables = readTables();
const table = (heading: string) => {
  const found = tables.get(heading);
  if (!found) throw new Error(`STYLE.md has no table under ${heading}.`);
  return found;
};

/** One look, without what isn't there: no border, no ring, no light. */
function look(id: string) {
  const said = looks[id];
  const line = (text: string) => {
    const [style, width, ...color] = split(text, /\s/);
    const found = style !== "none" && Number.parseFloat(width) ? { width: pixels(width), color: colour(color.join(" ")) } : null;
    return found?.color.oklch.alpha ? found : null;
  };
  const [border, outline, over, brightness] = [line(said.border), line(said.outline), shadow(said.over), /brightness\(([\d.]+)\)/.exec(said.filter)?.[1]];
  return {
    background: colour(said.backgroundColor),
    gradients: gradients(said.backgroundImage),
    shadow: shadow(said.boxShadow),
    ...(over.length && { over }),
    border,
    ...(outline && { outline: { ...outline, offset: pixels(said.outlineOffset) } }),
    ink: colour(said.color),
    radius: pixels(said.borderRadius),
    ...(said.scale !== "none" && { scale: round(Number(said.scale)) }),
    ...(said.opacity !== "1" && { opacity: round(Number(said.opacity)) }),
    ...(brightness && { brightness: round(Number(brightness)) }),
    ...(said.backdropFilter !== "none" && { behind: filters(said.backdropFilter) }),
  };
}
const shown = (all: Record<string, Sample>, more: (name: string) => object) => Object.fromEntries(Object.entries(all).map(([name, { look: classes, states: said, variant }]) => [name, { ...more(name), ...(variant && { variant }), classes, states: Object.fromEntries(said.map((state) => [state, both((mode) => look(`${mode}-${name}-${state}`))])) }]));
const said = readUtilities();
const utilityOf: Record<string, string[]> = { well: ["well"], field: ["field-control"], card: ["lifted", "edge"], raised: ["raised", "press", "focus-ring"], "raised-fill": ["raised-fill", "press", "focus-ring"], floating: ["floating-surface"], bar: ["frosted"] };
/** What STYLE.md says of it. A bar isn't one of the five: it's where content goes under. */
const depthRow = (name: string) => table("Depth").find(([, utility]) => utility.split(/,\s*/).includes(utilityOf[name][0])) ?? ["Bar", "", words.get(name)!.meaning];

const number = (token: string) => (tokens[token] as unknown as { light: number }).light;
/** A row of STYLE.md and the stylesheet say the same, or one of them is wrong. Another theme goes its own way. */
const agree = (what: string, table: number, sheet: number) => {
  if (table !== sheet && !asked.theme) throw new Error(`STYLE.md says ${what} is ${table} and the stylesheets ${sheet}.`);
  return sheet;
};

const type = Object.fromEntries(table("Type").map(([name, measures, use]) => {
  const [size, line] = measures.split("/").map(Number);
  const { spacing } = written[name];
  return [name, { size: agree(name, size, written[name].size), line: agree(`the line of ${name}`, line, written[name].line), weight: weights[name], spacing: { px: round(spacing), em: round(spacing / size) }, use }];
}));
const corners = Object.fromEntries(table("Corners").map(([name, radius, use]) => [name, { radius: agree(name, Number(radius), number(`radius-${name}`)), use }]));

const motion = {
  moves: table("Motion").map(([what, long, how]) => {
    const move = moves[what];
    if (!move) throw new Error(`scripts/tokens.words.ts has no "${what}".`);
    const { name, duration, ms, ease, fade, from, to } = move;
    const lasts = agree(what, Number.parseFloat(long), duration ? number(duration) : ms!);
    return { name, what, ms: lasts, ...(duration && { duration }), ease, ...(fade && { fade, fadeMs: number(fade) }), ...(from && { from }), ...(to && { to }), how };
  }),
  motions: Object.fromEntries(motionNames.map((name, index) => {
    const times = Object.fromEntries(motionTokens.map((token) => [token, value(/duration/.test(token) ? "duration" : "number", timed[index][token])])) as Record<string, number>;
    const [arrive, glide, release] = [name, name === "lively" ? "hair" : name, name === "settled" ? "out" : name].map((each) => `ease-${each}`);
    const spring = (ease: string, duration: string) => {
      const found = (tokens[ease] as unknown as { light: Curve }).light;
      return found.type === "linear" ? { ms: times[duration], ...springOf(found.spring, times[duration]) } : null;
    };
    return [name, {
      means: table("Motion 2")[index][1],
      eases: { "ease-spring": arrive, "ease-glide": glide, "ease-release": release },
      times,
      springs: { "duration-spring": spring(arrive, "duration-spring"), "duration-spring-fast": spring(arrive, "duration-spring-fast"), "duration-roll": spring(glide, "duration-roll"), "duration-release": spring(release, "duration-release") },
    }];
  })),
};

const about = [
  "Every value Bisel has, worked out from its stylesheets in light and in dark. Made by scripts/tokens.ts: change src/styles and run it again, never this.",
  "Lengths are in pixels with a root of 16, times in milliseconds, angles in degrees as CSS counts them: 180 is from top to bottom.",
  "A colour is what sRGB shows, #rrggbbaa, and what was asked for, in oklch. Where the two are apart the hex is what a browser paints.",
  "A shadow is a list of layers, the first on top. Layers that draw nothing are left out, so an empty list is no shadow.",
  "A curve made of points has the nearest spring and the nearest cubic-bezier beside it, and off is the furthest they're ever apart. ratio is how damped, turns the radians it goes in its whole time: stiffness is (turns / seconds)², damping 2 × ratio × turns / seconds, for a mass of 1. Both are there for the ms a curve usually takes.",
  "depths and buttons are what's really on an element, state by state. From the bottom: background, gradients with the first on top, shadow, and over, which goes over whatever it holds. ink is its words. A pressed one has the pointer on it.",
  "touch is what a token is under a finger, contrast what it is for whoever asked for more of it. Without them it's the same.",
  "source is what the stylesheet says. Whoever works the tokens out from the knobs can go by that.",
];
const file = {
  about,
  ...(asked.theme && { theme: asked.theme }),
  modes,
  tokens,
  type: { use: "Sentence case. 500 for controls and labels, 600 for titles and figures.", weights: { text: 400, control: 500, title: 600 }, sizes: type },
  corners,
  controls: Object.fromEntries(sizes.map((size) => [size, { ...controls[size], touch: { height: touch.sized[size].height } }])),
  depths: shown(depths, (name) => ({ depth: depthRow(name)[0], means: depthRow(name)[2], utilities: utilityOf[name], source: Object.fromEntries(utilityOf[name].map((each) => [each, said.get(each)])) })),
  buttons: shown(buttons, (name) => ({ means: variants[name] })),
  focus: {
    use: "Round what has the keyboard, and only then. It never fades in. Inside something that clips it's drawn inwards, and a field has a halo of its own.",
    ring: both((mode) => look(`${mode}-raised-focus`).outline),
    inside: both((mode) => look(`${mode}-inside-focus`).outline),
    field: both((mode) => look(`${mode}-field-focus`).outline),
  },
  motion,
};

/** Short things stay on a line, so that what changed can be read in a diff. */
function neat(data: unknown, indent = ""): string {
  const flat = JSON.stringify(data);
  if (typeof data !== "object" || data === null || flat.length + indent.length <= 150) return flat;
  const deeper = `${indent}  `;
  const lines = Array.isArray(data) ? data.map((each) => deeper + neat(each, deeper)) : Object.entries(data).filter(([, each]) => each !== undefined).map(([key, each]) => `${deeper}${JSON.stringify(key)}: ${neat(each, deeper)}`);
  const [open, close] = Array.isArray(data) ? "[]" : "{}";
  return `${open}\n${lines.join(",\n")}\n${indent}${close}`;
}

mkdirSync(out, { recursive: true });
const all = { "tokens.json": file, ...designTokens(file) };
for (const [name, data] of Object.entries(all)) writeFileSync(resolve(out, name), `${neat(data)}\n`);
console.log(`tokens: ${declared.length}, in ${Object.keys(all).join(", ")}`);
