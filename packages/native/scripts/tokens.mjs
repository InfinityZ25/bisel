/*
 * Writes src/theme/tokens.ts from the library's own tokens/tokens.json: every
 * size and time as a number, and every colour and shadow as the sum it is in the
 * stylesheet, so a hue or an edge that's changed here gives what it gives there.
 *
 *   npm run tokens               writes it
 *   npm run tokens -- --check    says whether it's up to date, and whether its
 *                                sums agree with the stylesheet's in ten themes
 *
 * A phone can't read oklch(), light-dark() or calc(). What this does is read
 * them once, here, leave out whatever comes to nothing in Bisel's own, and write
 * the rest as TypeScript.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const library = resolve(import.meta.dirname, "..");
const root = resolve(library, "../..");
const file = resolve(library, "src/theme/tokens.ts");
const { tokens, depths, corners, controls, type, motion } = JSON.parse(readFileSync(resolve(root, "tokens/tokens.json"), "utf8"));
const web = await import(pathToFileURL(resolve(root, "src/lib/theme.ts")));
/** What one class of the stylesheet says, for a depth that only a component has and that isn't among the tokens. */
const ruleOf = (sheet, name) => rules(new RegExp(`\\.${name} \\{([^{&]*)`).exec(readFileSync(resolve(root, "src/styles/components", sheet), "utf8"))[1].replace(/\s+/g, " "));

/** What a theme can change here. The rest of the web's knobs stand still: glass and glow ask a phone for what it hasn't got. */
const knobs = ["hue", "chroma", "highlight-turn", "third-turn", "paper-hue", "dusk-hue", "tint", "shade-light", "shade-dark", "edge-line", "edge-light", "edge-shadow", "edge-width", "edge-hard", "sun", "cast-base", "cast-soft", "cast-far", "cast-blur", "cast-near", "cast-wide", "cast-own", "cast-rim"];
/** The colours a component may ask for, by their group. Those of charts can come when there's a chart. */
const groups = ["Surfaces", "Ink", "Accent", "Highlight and third", "Lamps", "Meaning", "Inverse", "Tags"];
const alone = ["scrim", "well-edge", "groove-shade", "groove-rim", "grip-ring", "control", "control-hover", "bar", "metal-high", "metal", "metal-low", "metal-face", "metal-ring"];

const camel = (name) => name.replace(/-(\w)/g, (_, letter) => letter.toUpperCase());

/* ---- Numbers. An expression is a number, or a tree of them with a name somewhere in it. ---- */

const isNumber = (each) => typeof each === "number";
const tidy = (value) => Number(value.toPrecision(12));

function sum(op, a, b) {
  if (isNumber(a) && isNumber(b)) return tidy({ "+": a + b, "-": a - b, "*": a * b, "/": a / b }[op]);
  if (op === "*" && (a === 0 || b === 0)) return 0;
  if (op === "*" && a === 1) return b;
  if ((op === "*" || op === "/") && b === 1) return a;
  if (op === "+" && a === 0) return b;
  if ((op === "+" || op === "-") && b === 0) return a;
  // The number goes first, and two numbers become one.
  if (op === "*" && isNumber(b)) return sum("*", b, a);
  if (op === "*" && isNumber(a) && b.op === "*" && isNumber(b.args[0])) return sum("*", tidy(a * b.args[0]), b.args[1]);
  return { op, args: [a, b] };
}
function limit(name, args) {
  if (args.every(isNumber)) return Math[name](...args);
  return { op: name, args };
}
const strength = { "+": 1, "-": 1, "*": 2, "/": 2 };
/** As TypeScript, with only the brackets it needs. */
function print(each) {
  if (isNumber(each)) return String(each);
  if (each.name) return each.name;
  if (each.op === "min" || each.op === "max") return `Math.${each.op}(${each.args.map(print).join(", ")})`;
  const [a, b] = each.args;
  const wrap = (side, last) => (side.op && strength[side.op] && (strength[side.op] < strength[each.op] || (last && strength[side.op] === strength[each.op] && "-/".includes(each.op))) ? `(${print(side)})` : print(side));
  return `${wrap(a, false)} ${each.op} ${wrap(b, true)}`;
}

/** Splits at the top level only: what's in brackets stays together. */
function split(text, at) {
  const parts = [];
  let [deep, from] = [0, 0];
  for (let index = 0; index < text.length; index++) {
    if (text[index] === "(") deep++;
    else if (text[index] === ")") deep--;
    else if (!deep && (at === " " ? /\s/.test(text[index]) : text[index] === at)) {
      parts.push(text.slice(from, index));
      from = index + 1;
    }
  }
  return [...parts, text.slice(from)].map((part) => part.trim()).filter(Boolean);
}
/** "name(inside)" in two, or null. */
function call(text) {
  const [, name, inside] = /^([\w-]+)\((.*)\)$/s.exec(text) ?? [];
  return name && { name, inside };
}

/** Reads one file's worth of names: each is worked out the first time it's asked for, and written before whoever asked. */
function reader({ given = {}, lines = [], seen = new Map() } = {}) {
  /** calc(), min(), max(), plain numbers and names. A per cent is a share, and a rem is 16. */
  function number(text, own = {}) {
    const marks = text.match(/--[\w-]+|[a-z][\w-]*|\d*\.?\d+(?:rem|px|deg|ms|%)?|[()+*/,-]/g);
    let at = 0;
    const primary = () => {
      const mark = marks[at++];
      if (mark === "-") return sum("*", -1, primary());
      if (mark === "(") {
        const inside = additive();
        at++;
        return inside;
      }
      const [, digits, unit] = /^(\d*\.?\d+)(rem|px|deg|ms|%)?$/.exec(mark) ?? [];
      if (digits) return tidy(Number(digits) * ({ rem: 16, "%": 0.01 }[unit] ?? 1));
      if (mark in own) return { name: own[mark] };
      if (mark === "var") {
        const name = marks[at + 1];
        at += 3;
        return token(name.replace("--bisel-", ""));
      }
      if (["calc", "min", "max"].includes(mark)) {
        at++;
        const args = [additive()];
        while (marks[at] === ",") {
          at++;
          args.push(additive());
        }
        at++;
        return mark === "calc" ? args[0] : limit(mark, args);
      }
      throw new Error(`Can't read ${mark} in ${text}`);
    };
    const chain = (next, signs) => () => {
      let value = next();
      while (signs.includes(marks[at])) value = sum(marks[at++], value, next());
      return value;
    };
    const additive = chain(chain(primary, ["*", "/"]), ["+", "-"]);
    const value = additive();
    if (at !== marks.length) throw new Error(`Can't read the end of ${text}`);
    return value;
  }

  /** Something by its name: a knob, a number that never changes, or a line of its own. */
  function token(name) {
    if (name in given) return { name: given[name] };
    if (knobs.includes(name)) return { name: camel(name) };
    if (seen.has(name)) return seen.get(name);
    const { kind, source } = tokens[name] ?? {};
    if (!source) throw new Error(`There's no token ${name}`);
    let value;
    if (kind === "color") {
      const paint = colour(source);
      if (paint === none) value = none;
      else {
        lines.push(`const ${camel(name)} = ${paint};`);
        value = camel(name);
      }
    } else if (["number", "percentage", "dimension", "angle"].includes(kind)) {
      value = number(source);
      if (!isNumber(value) && !value.name) {
        lines.push(`const ${camel(name)} = ${print(value)};`);
        value = { name: camel(name) };
      }
    } else throw new Error(`${name} is ${kind}, which has no place here`);
    seen.set(name, value);
    return value;
  }

  /** A colour, as TypeScript. */
  function colour(text) {
    if (text === "transparent") return none;
    if (text === "white" || text === "black") return `rgb("${text === "white" ? "#ffffff" : "#000000"}")`;
    if (text.startsWith("#")) return `rgb("${text}")`;
    const { name, inside } = call(text) ?? {};
    if (name === "var") {
      const [wanted, otherwise] = split(inside, ",");
      const short = wanted.replace("--bisel-", "");
      if (short in given) return given[short];
      // One of a part's own, which it may have been given or not.
      if (!wanted.startsWith("--bisel-")) return colour(otherwise);
      if (short === "cast-colour") return "castColour";
      const value = token(short);
      return value;
    }
    if (name === "light-dark") {
      const [light, dark] = split(inside, ",").map(colour);
      return light === dark ? light : `day ? ${light} : ${dark}`;
    }
    if (name === "color-mix") {
      const [, one, other] = split(inside, ",");
      const parts = [one, other].map((each) => {
        const words = split(each, " ");
        // The share is said before the colour or after it.
        const share = words.findIndex((word, index) => words.length > 1 && /^(calc|min|max)\(|%$/.test(word) || (words.length > 1 && index > 0 && isShare(word)));
        return { paint: words.filter((_, index) => index !== share).join(" "), share: share < 0 ? null : number(words[share]) };
      });
      const share = parts[0].share ?? sum("-", 1, parts[1].share ?? 0.5);
      if (share === 0) return colour(parts[1].paint);
      if (share === 1) return colour(parts[0].paint);
      const [a, b] = parts.map(({ paint }) => colour(paint));
      if (a === none && b === none) return none;
      if (b === none) return `fade(${a}, ${print(share)})`;
      if (a === none) return `fade(${b}, ${print(sum("-", 1, share))})`;
      return `mix(${a}, ${print(share)}, ${b})`;
    }
    if (name === "rgb") {
      const [paint, clear] = split(inside, "/");
      const hex = `#${split(paint, " ").map((part) => Number(part).toString(16).padStart(2, "0")).join("")}`;
      if (!clear) return `rgb("${hex}")`;
      const alpha = number(clear);
      return alpha === 0 ? none : `rgb("${hex}", ${print(alpha)})`;
    }
    if (name === "oklch") {
      const [paint, clear] = split(inside, "/");
      const words = split(paint, " ");
      if (words[0] === "from") {
        const own = { l: "l", c: "c" };
        return `relight(${colour(words[1])}, (l, c) => [${print(number(words[2], own))}, ${print(number(words[3], own))}]${clear ? `, ${print(number(clear))}` : ""})`;
      }
      return `oklch(${words.map((word) => print(number(word))).join(", ")}${clear ? `, ${print(number(clear))}` : ""})`;
    }
    throw new Error(`Can't read the colour ${text}`);
  }
  /** Whether a word stands for how much and not for which. */
  const isShare = (word) => {
    const name = /^var\(--bisel-([\w-]+)\)$/.exec(word)?.[1];
    return Boolean(name && tokens[name] && ["percentage", "number"].includes(tokens[name].kind));
  };

  /** The layers of a shadow. Those that come to nothing in every theme aren't written. */
  function shadow(text) {
    return split(text, ",").flatMap((layer) => {
      const name = /^var\(--bisel-([\w-]+)\)$/.exec(layer)?.[1];
      if (name === "halo") return [];
      if (name) return shadow(tokens[name].source);
      const words = split(layer, " ");
      const inset = words[0] === "inset";
      if (inset) words.shift();
      const paint = words.pop();
      const [x, y, blur = 0, spread = 0] = words.map((word) => number(word));
      if ([x, y, blur, spread].every((each) => each === 0)) return [];
      const shade = colour(paint);
      if (shade === none) return [];
      return [`{ inset: ${inset}, x: ${print(x)}, y: ${print(y)}, blur: ${print(blur)}, spread: ${print(spread)}, color: ${shade} }`];
    });
  }

  function gradient(text) {
    return split(text, ",").flatMap((each) => {
      const name = /^var\(--bisel-([\w-]+)\)$/.exec(each)?.[1];
      if (name) return tokens[name].source === "none" ? [] : gradient(tokens[name].source);
      const { name: way, inside } = call(each);
      if (way !== "linear-gradient") throw new Error(`Can't read the gradient ${each}`);
      const parts = split(inside, ",");
      const turned = /^var\(--bisel-ray\)$|deg/.test(parts[0]);
      const angle = turned ? number(parts.shift()) : 180;
      const stops = parts.map((part) => {
        const words = split(part, " ");
        const at = words.length > 1 ? print(number(words.pop())) : null;
        return `[${colour(words.join(" "))}${at === null ? "" : `, ${at}`}]`;
      });
      return [`{ angle: ${print(angle)}, stops: [${stops.join(", ")}] }`];
    });
  }

  return { lines, seen, token, colour, shadow, gradient, number };
}
const none = "none";

/** A utility's text, by property. What it says under a condition is left out. */
function rules(text) {
  const said = {};
  for (const part of text.replace(/(?:@media|&)[^{]*\{(?:[^{}]|\{[^{}]*\})*\}/g, "").split(";")) {
    const at = part.indexOf(":");
    if (at > 0) said[part.slice(0, at).trim()] = part.slice(at + 1).trim();
  }
  return said;
}

function write() {
  const main = reader();
  const names = Object.keys(tokens).filter((name) => tokens[name].kind === "color" && (groups.includes(tokens[name].group) || alone.includes(name)));
  // The colours a shadow can be made of, before the shadows.
  const casts = ["shade", "sky", "tint", "ink", "light"].map((name) => `${name}: ${main.token(`cast-${name}`)}`);
  main.lines.push(`const castColour = { ${casts.join(", ")} }[knobs.castColour];`);
  names.forEach((name) => main.token(name));

  const raised = rules(depths.raised.source.raised);
  const card = rules(depths.card.source.lifted);
  const over = /&::after \{([^}]*)\}/.exec(depths.card.source.edge)[1];
  const well = rules(depths.well.source.well);
  const floating = rules(depths.floating.source["floating-surface"]);
  const channel = ruleOf("choice.css", "bisel-segmented");
  const list = (each) => (each.length > 1 ? `[\n      ${each.join(",\n      ")},\n    ]` : `[${each.join(", ")}]`);
  const looks = {
    raised: `{ background: ${main.colour(raised["background-color"])}, gradients: ${list(main.gradient(raised["background-image"]))}, shadows: ${list(main.shadow(raised["box-shadow"]))} }`,
    card: `{ background: ${main.colour(card["background-color"])}, gradients: [], shadows: ${list(main.shadow(card["box-shadow"]))}, over: ${list(main.shadow(rules(over)["box-shadow"]))} }`,
    well: `{ background: ${main.colour(well["background-color"])}, gradients: [], shadows: ${list(main.shadow(well["box-shadow"]))} }`,
    channel: `{ background: ${main.colour(channel["background-color"])}, gradients: [], shadows: ${list(main.shadow(channel["box-shadow"]))} }`,
    floating: `{ background: ${main.colour(floating["background-color"])}, gradients: [], shadows: ${list(main.shadow(floating["box-shadow"]))} }`,
    grip: `{ background: none, gradients: ${list(main.gradient(tokens.grip.source))}, shadows: ${list(main.shadow(`${tokens["grip-light"].source}, 0 0 0 var(--bisel-edge-width) var(--bisel-grip-ring), ${tokens["grip-drop"].source}`))} }`,
  };

  // The same cut in any colour: the main one, or the red that confirms.
  const filled = rules(depths["raised-fill"].source["raised-fill"]);
  const part = reader({ given: { "--raised-fill": "fill", "--raised-edge": "edge", "raised-fill": "fill", "raised-edge": "edge", "raised-cast": "cast", "--raised-cast": "cast" }, lines: [], seen: new Map(main.seen) });
  const cast = part.colour(filled["--raised-cast"]);
  const fill = `{ background: fill, gradients: ${list(part.gradient(filled["background-image"]))}, shadows: ${list(part.shadow(filled["box-shadow"]))} }`;
  if (part.lines.length) throw new Error(`raised-fill needs more than there is: ${part.lines.join(" ")}`);

  const motions = Object.entries(motion.motions).map(([name, { eases, times, springs }]) => {
    /** As damping and response, the two numbers every spring here is made of. */
    const spring = (key, ease) => {
      const own = springs[key] ?? {};
      const curve = tokens[ease].light.spring;
      const ms = own.ms ?? times[key];
      const turns = curve.turns / (ms / 1000);
      return `{ damping: ${Number(curve.ratio.toFixed(3))}, response: ${Number(((2 * Math.PI) / turns).toFixed(3))} }`;
    };
    return `  ${name}: {
    leave: ${times["duration-leave"]}, press: ${times["duration-press"]}, release: ${times["duration-release"]}, base: ${times["duration-base"]}, enter: ${times["duration-enter"]}, drawer: ${times["duration-drawer"]}, quick: ${times["duration-spring-fast"]}, slow: ${times["duration-spring"]}, roll: ${times["duration-roll"]},
    depth: ${times.press}, wide: ${times["press-wide"]}, reach: ${times.reach},
    springs: {
      quick: ${spring("duration-spring-fast", eases["ease-spring"])},
      slow: ${spring("duration-spring", eases["ease-spring"])},
      roll: ${spring("duration-roll", eases["ease-spring"])},
      glide: ${spring("duration-spring-fast", eases["ease-glide"])},
      rise: ${spring("duration-spring", eases["ease-glide"])},
    },
  },`;
  });
  const bezier = (name) => JSON.stringify(tokens[name].light.bezier).replaceAll(",", ", ");
  const radii = Object.fromEntries(["mark", "item", "float", "card", "dialog", "well"].map((name) => [name, print(reader({ given: { round: "round", ...Object.fromEntries(["item", "card"].map((each) => [`radius-${each}`, each])) } }).number(tokens[`radius-${name}`].source))]));
  const plain = web.themeStyle({});
  const castTable = ["soft", "crisp", "long", "deep", "tinted", "hard", "neon"].map((name) => {
    const style = web.themeStyle({ cast: name });
    const values = ["base", "soft", "far", "blur", "near", "wide", "own", "rim"].map((each) => `${camel(`cast-${each}`)}: ${style[`--bisel-cast-${each}`]}`);
    return `  ${name}: { ${values.join(", ")}, castColour: "${/cast-(\w+)/.exec(style["--bisel-cast-colour"])[1]}" },`;
  });
  const shapes = ["pill", "soft", "square", "sharp"].map((name) => `${name}: ${parseFloat(web.themeStyle({ shape: name })["--bisel-radius-control"])}`);

  return `/* Written by scripts/tokens.mjs from the library's own tokens.json. Not by hand: npm run tokens. */
import { fade, mix, none, oklch, relight, rgb, type Paint } from "../lib/color";

/** Seven sizes: how big the letters are, the line they stand on, and how heavy they usually are. */
export const text = {
${Object.entries(type.sizes).map(([name, { size, line, spacing, weight, use }]) => `  /** ${use}. */\n  ${name}: { fontSize: ${size}, lineHeight: ${line}, letterSpacing: ${Number(spacing.px.toFixed(3))}, weight: ${weight} },`).join("\n")}
} as const;

/** How tall what's pressed is under a finger, never less than 44, and what's inside of it. */
export const control = {
${Object.entries(controls).map(([name, each]) => `  ${name}: { height: ${each.touch.height}, padding: ${each.padding}, gap: ${each.gap}, icon: ${each.icon}, text: "${Object.keys(type.sizes).find((key) => type.sizes[key].size === each.size)}" },`).join("\n")}
} as const;

/** Corners. An outer one is the inner one and the space between them, so both are drawn from one centre. */
export function radii(round = ${plain["--bisel-round"]}, ends = ${corners.control.radius}) {
  const item = ${radii.item};
  const card = ${radii.card};
  return { mark: ${radii.mark}, item, float: ${radii.float}, card, dialog: ${radii.dialog}, well: ${radii.well}, control: ends };
}
export const shapes = { ${shapes.join(", ")} } as const;

/** Milliseconds, how deep a press goes, and the springs. Each is what the web's own curve is, let go. */
export const motions = {
${motions.join("\n")}
} as const;
export const curves = { out: ${bezier("ease-out")}, move: ${bezier("ease-move")}, drawer: ${bezier("ease-drawer")} } as const;

/** Five ways to cut an edge. */
export const cuts = {
${Object.entries(web.edges).map(([name, { line, shine, shadow, width, hard }]) => `  ${name}: { edgeLine: ${line}, edgeLight: ${shine}, edgeShadow: ${shadow}, edgeWidth: ${width}, edgeHard: ${Number(hard)} },`).join("\n")}
} as const;

/** Seven ways a shadow falls. */
export const casts = {
${castTable.join("\n")}
} as const;

/** Every number a theme is worked out from, as Bisel has them. */
export const plain = {
${knobs.map((name) => `  ${camel(name)}: ${Number(tokens[name].light)},`).join("\n")}
  castColour: "shade" as "shade" | "sky" | "tint" | "ink" | "light",
};
export type Numbers = { [Name in keyof typeof plain]: (typeof plain)[Name] extends number ? number : (typeof plain)[Name] };

export type Layer = { inset: boolean; x: number; y: number; blur: number; spread: number; color: Paint };
export type Gradient = { angle: number; stops: [color: Paint, at?: number][] };
/** What something is drawn with, from the bottom: a colour, what's laid over it, and its shadows with the first on top. */
export type Look = { background: Paint; gradients: Gradient[]; shadows: Layer[]; over?: Layer[] };

/** Every colour and every depth, by day or by night. */
export function sums(day: boolean, knobs: Numbers) {
  const { ${knobs.map(camel).filter((name) => used(name, [...main.lines, ...Object.values(looks), cast, fill])).join(", ")} } = knobs;
  ${main.lines.join("\n  ")}

  /** What's raised, in a colour of its own. */
  const raisedFill = (fill: Paint, edge: Paint): Look => {
    const cast = ${cast};
    return ${fill};
  };
  const colors = { ${names.map(camel).join(", ")} };
  const looks = {
    ${Object.entries(looks).map(([name, look]) => `${name}: ${look} as Look,`).join("\n    ")}
    primary: raisedFill(accent, accentEdge),
    grave: raisedFill(badFill, mix(badFill, 0.72, rgb("#000000"))),
  };
  return { colors, looks };
}
`;
}
const used = (name, lines) => lines.some((line) => new RegExp(`(?<![\\w.])${name}\\b`).test(line));

const written = write();

if (!process.argv.includes("--check")) {
  writeFileSync(file, written);
  console.log(`Written: ${file}, ${(written.length / 1000).toFixed(1)} kB`);
} else {
  if (readFileSync(file, "utf8") !== written) {
    console.error("src/theme/tokens.ts isn't what the tokens say any more. Run npm run tokens.");
    process.exit(1);
  }
  await compare();
}

/** The sums against the stylesheet's own, as the library's tests work them out, in Bisel's look and nine others. */
async function compare() {
  const { readTokens } = await import(pathToFileURL(resolve(root, "tests/tokens.ts")));
  const here = mkdtempSync(join(tmpdir(), "bisel-tokens-"));
  writeFileSync(join(here, "color.ts"), readFileSync(resolve(library, "src/lib/color.ts"), "utf8"));
  writeFileSync(join(here, "tokens.ts"), written.replace("../lib/color", "./color.ts"));
  const { sums, plain } = await import(pathToFileURL(join(here, "tokens.ts")));
  const { toHex } = await import(pathToFileURL(join(here, "color.ts")));
  rmSync(here, { recursive: true });
  const sheet = readTokens();
  const themes = [{}, { hue: 20 }, { hue: 150, chroma: 0.14, highlight: 180 }, { chroma: 0 }, { paper: "main", tint: 6, light: 3, dark: 2 }, { paper: "third", tint: 3, light: 0, dark: 0 }, { ...web.edges.ink, cast: "hard", sun: -0.5 }, { ...web.edges.deep, cast: "tinted" }, { ...web.edges.fine, cast: "crisp", sun: 1 }, { cast: "neon", hue: 300 }];
  let [counted, worst] = [0, { off: 0 }];
  for (const theme of themes)
    for (const mode of ["light", "dark"]) {
      const style = web.themeStyle(theme);
      // Only what can be changed here: neon and a low sun bring light on the page as well, which a phone's page hasn't got.
      const said = Object.fromEntries(Object.entries(style).map(([name, value]) => [name.slice("--bisel-".length), value]).filter(([name]) => knobs.includes(name) || name === "cast-colour"));
      const numbers = { ...plain };
      for (const name of knobs) numbers[camel(name)] = sheet.number(name, said);
      numbers.castColour = /cast-(\w+)/.exec(said["cast-colour"])[1];
      const { colors } = sums(mode === "light", numbers);
      for (const [name, paint] of Object.entries(colors)) {
        const css = Object.keys(tokens).find((each) => camel(each) === name);
        const theirs = sheet.paint(css, mode, said);
        const mine = toHex(paint).slice(1);
        const channels = [0, 2, 4].map((at) => Number.parseInt(mine.slice(at, at + 2), 16));
        const byte = (value) => 255 * (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055);
        const alpha = mine.length > 6 ? Number.parseInt(mine.slice(6), 16) : 255;
        // As far as it can be seen: a colour that's hardly there can hardly be wrong.
        const off = Math.max(...channels.map((value, index) => Math.abs(value - byte(theirs.rgb[index])) * theirs.alpha), Math.abs(alpha - 255 * theirs.alpha));
        counted++;
        if (off > worst.off) worst = { off, name, mode, theme: JSON.stringify(theme) };
      }
    }
  if (worst.off > 1.5) {
    console.error(`${worst.name} is ${worst.off.toFixed(1)} of 255 away from the stylesheet's, in ${worst.mode} with ${worst.theme}`);
    process.exit(1);
  }
  console.log(`src/theme/tokens.ts is up to date. ${counted} colours in ${themes.length} themes agree with the stylesheet, the furthest ${worst.off.toFixed(2)} of 255 away.`);
}
