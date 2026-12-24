/*
 * Colours for a picker, as Björn Ottosson's Okhsv: hue, saturation and value
 * like the square everybody knows, but laid out by eye. The hue stays the same
 * from pale to vivid, every hue takes as much of the rail as it looks like it
 * should, and the square holds each colour a screen can show once.
 * https://bottosson.github.io/posts/colorpicker/
 */
export type Rgb = [number, number, number];
/** Hue in degrees, the rest from 0 to 1. */
export type Hsva = { h: number; s: number; v: number; a: number };

const toLinear = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
const toGamma = (value: number) => (value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055);
const unit = (value: number) => Math.max(0, Math.min(1, value));

function labToLinear(l: number, a: number, b: number): Rgb {
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z, -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z];
}

function rgbToLab([red, green, blue]: Rgb): [number, number, number] {
  const [r, g, b] = [toLinear(red), toLinear(green), toLinear(blue)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

const degrees = (a: number, b: number) => ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;

/** The most vivid colours, going round: one channel full, one empty, and one on its way. */
function vivid(turn: number): Rgb {
  const at = ((turn % 6) + 6) % 6;
  const part = at % 1;
  return ([[1, part, 0], [1 - part, 1, 0], [0, 1, part], [0, 1 - part, 1], [part, 0, 1], [1, 0, 1 - part]] as Rgb[])[Math.floor(at)];
}

const SAMPLES = 96;

/** The most vivid colour of a hue: how light it is, and how much colour it has. */
export function cuspOf(hue: number): { l: number; c: number } {
  const look = (turn: number) => {
    const [l, a, b] = rgbToLab(vivid(turn));
    return { l, c: Math.hypot(a, b), off: ((degrees(a, b) - hue + 540) % 360) - 180 };
  };
  // Just before blue the hue goes a little past it and comes back, so there can be more than one place to look.
  let best = { l: 0.5, c: 0 };
  let before = look(0);
  for (let index = 1; index <= SAMPLES; index += 1) {
    const after = look((index / SAMPLES) * 6);
    if (before.off * after.off <= 0 && Math.abs(before.off) + Math.abs(after.off) < 90) {
      let [low, high] = [((index - 1) / SAMPLES) * 6, (index / SAMPLES) * 6];
      for (let step = 0; step < 20; step += 1) {
        const middle = (low + high) / 2;
        if (look(middle).off * before.off > 0) low = middle;
        else high = middle;
      }
      const found = look(high);
      if (found.c > best.c) best = { l: found.l, c: found.c };
    }
    before = after;
  }
  return best;
}

// Oklab's lightness, corrected to what people call halfway.
const [K1, K2] = [0.206, 0.03];
const K3 = (1 + K1) / (1 + K2);
const toe = (x: number) => 0.5 * (K3 * x - K1 + Math.sqrt((K3 * x - K1) ** 2 + 4 * K2 * K3 * x));
const untoe = (x: number) => (x * x + K1 * x) / (K3 * (x + K2));

const S0 = 0.5;
const edges = ({ l, c }: { l: number; c: number }) => ({ most: c / (1 - l), k: 1 - S0 / (c / l) });
/** How much brighter a colour can get before a channel is full. */
const headroom = (l: number, a: number, b: number) => Math.cbrt(1 / Math.max(...labToLinear(l, a, b), 1e-9));

/** One hue at full value, for a saturation: what every darker colour under it is made from. */
function column(cusp: { l: number; c: number }, cos: number, sin: number, s: number) {
  const { most, k } = edges(cusp);
  const under = S0 + most - most * k * s;
  const l = 1 - (s * S0) / under;
  const c = (s * most * S0) / under;
  const low = untoe(l);
  const scale = headroom(low, (cos * c * low) / l, (sin * c * low) / l);
  return { l, c, scale };
}

function shade({ l, c, scale }: ReturnType<typeof column>, cos: number, sin: number, v: number): Rgb {
  if (v <= 0) return [0, 0, 0];
  const light = untoe(v * l);
  const colour = (c / l) * light * scale;
  return labToLinear(light * scale, colour * cos, colour * sin).map((value) => unit(toGamma(value))) as Rgb;
}

const directions = (hue: number) => [Math.cos((hue * Math.PI) / 180), Math.sin((hue * Math.PI) / 180)] as const;

export function okhsvToRgb({ h, s, v }: Pick<Hsva, "h" | "s" | "v">): Rgb {
  const [cos, sin] = directions(h);
  return shade(column(cuspOf(h), cos, sin, s), cos, sin, v);
}

export function rgbToOkhsv(rgb: Rgb): Pick<Hsva, "h" | "s" | "v"> {
  const [light, a, b] = rgbToLab(rgb);
  const chroma = Math.hypot(a, b);
  if (light < 1e-4) return { h: 0, s: 0, v: 0 };
  if (chroma < 1e-4) return { h: 0, s: 0, v: unit(toe(light)) };
  const [cos, sin] = [a / chroma, b / chroma];
  const { most, k } = edges(cuspOf(degrees(a, b)));
  const t = most / (chroma + light * most);
  const [l, c] = [t * light, t * chroma];
  const low = untoe(l);
  const scale = headroom(low, (cos * c * low) / l, (sin * c * low) / l);
  return { h: degrees(a, b), s: unit(((S0 + most) * c) / (most * S0 + most * k * c)), v: unit(toe(light / scale) / l) };
}

/** Every colour of one hue: saturation across, value up. */
export function paintHue(context: CanvasRenderingContext2D, hue: number) {
  const { width, height } = context.canvas;
  const image = context.createImageData(width, height);
  const [cos, sin] = directions(hue);
  const cusp = cuspOf(hue);
  for (let x = 0; x < width; x += 1) {
    const top = column(cusp, cos, sin, x / (width - 1));
    for (let y = 0; y < height; y += 1) {
      const at = (y * width + x) * 4;
      const [r, g, b] = shade(top, cos, sin, 1 - y / (height - 1));
      image.data[at] = r * 255 + 0.5;
      image.data[at + 1] = g * 255 + 0.5;
      image.data[at + 2] = b * 255 + 0.5;
      image.data[at + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
}

const pair = (value: number) => Math.round(unit(value) * 255).toString(16).padStart(2, "0");

/** "#1f6fa3", and with less than full opacity "#1f6fa380". */
export function toHex(rgb: Rgb, alpha = 1): string {
  const opacity = pair(alpha);
  return `#${rgb.map(pair).join("")}${opacity === "ff" ? "" : opacity}`;
}

export function hexToRgba(hex: string): { rgb: Rgb; a: number } {
  const [r, g, b, a = 255] = (hex.slice(1).match(/../g) ?? []).map((each) => Number.parseInt(each, 16));
  return { rgb: [r / 255, g / 255, b / 255], a: a / 255 };
}

/** An OKLCH colour in hex. One no screen can show loses colour, not lightness or hue, until one can. */
function oklchToHex(l: number, c: number, h: number, alpha: number): string {
  const [cos, sin] = directions(h);
  const at = (chroma: number) => labToLinear(l, chroma * cos, chroma * sin);
  const fits = (chroma: number) => at(chroma).every((value) => value > -0.0005 && value < 1.0005);
  let [low, high] = [0, c];
  if (fits(c)) low = c;
  else for (let step = 0; step < 18; step += 1) fits((low + high) / 2) ? (low = (low + high) / 2) : (high = (low + high) / 2);
  return toHex(at(low).map((value) => toGamma(Math.max(0, value))) as Rgb, alpha);
}

const number = (text: string | undefined, whole = 1) => (text === undefined ? NaN : text.endsWith("%") ? (Number.parseFloat(text) / 100) * whole : Number.parseFloat(text));

/** Reads "#1f6fa3", "1f6", "#1f6fa380", "oklch(0.52 0.11 241)" or "rgb(31 111 163)", and answers in hex. Null for anything else. */
export function readColor(text: string): string | null {
  const typed = text.trim().toLowerCase();
  const digits = /^#?([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.exec(typed)?.[1];
  if (digits) {
    const full = digits.length < 6 ? [...digits].map((each) => each + each).join("") : digits;
    return `#${full.endsWith("ff") && full.length === 8 ? full.slice(0, 6) : full}`;
  }
  const [, kind, inside] = /^(oklch|rgba?)\(([^)]+)\)?$/.exec(typed) ?? [];
  if (!kind) return null;
  const parts = inside.split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3 || parts.length > 4) return null;
  const alpha = parts[3] === undefined ? 1 : number(parts[3]);
  const [one, two, three] = kind === "oklch" ? [number(parts[0]), number(parts[1], 0.4), number(parts[2])] : parts.map((part) => number(part, 255) / 255);
  if (![one, two, three, alpha].every(Number.isFinite)) return null;
  return kind === "oklch" ? oklchToHex(unit(one), Math.max(0, two), three, alpha) : toHex([one, two, three], alpha);
}
