/*
 * Colours written as CSS, in Figma's numbers: what figma.util reads, and what
 * an SVG says. [typings: UtilAPI]
 */
export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

const NAMES: Record<string, string> = {
  black: "#000",
  white: "#fff",
  red: "#f00",
  green: "#008000",
  blue: "#00f",
  gray: "#808080",
  grey: "#808080",
  silver: "#c0c0c0",
  yellow: "#ff0",
  orange: "#ffa500",
  purple: "#800080",
  transparent: "#0000",
};

const kept = (n: number) => Math.min(1, Math.max(0, n));

/** From light to what a screen is sent. */
const gamma = (n: number) => (Math.abs(n) > 0.0031308 ? Math.sign(n) * (1.055 * Math.abs(n) ** (1 / 2.4) - 0.055) : 12.92 * n);

function fromOklab(l: number, a: number, b: number): [number, number, number] {
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S, -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S, -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S].map(gamma) as [number, number, number];
}

function fromLab(l: number, a: number, b: number): [number, number, number] {
  const y = (l + 16) / 116;
  const f = (t: number) => (t > 6 / 29 ? t ** 3 : 3 * (6 / 29) ** 2 * (t - 4 / 29));
  // D50, brought over to D65 with Bradford's numbers.
  const [X, Y, Z] = [0.96422 * f(y + a / 500), f(y), 0.82521 * f(y - b / 200)];
  const x65 = 0.9554734 * X - 0.0230985 * Y + 0.0632593 * Z;
  const y65 = -0.0283697 * X + 1.0099955 * Y + 0.0210414 * Z;
  const z65 = 0.0123140 * X - 0.0205077 * Y + 1.3303659 * Z;
  return [3.2404542 * x65 - 1.5371385 * y65 - 0.4985314 * z65, -0.969266 * x65 + 1.8760108 * y65 + 0.041556 * z65, 0.0556434 * x65 - 0.2040259 * y65 + 1.0572252 * z65].map(gamma) as [number, number, number];
}

function fromHsl(h: number, s: number, l: number): [number, number, number] {
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)];
}

/** Null when it isn't a colour. */
export function colour(css: string): Rgba | null {
  const text = css.trim().toLowerCase();
  const said = NAMES[text] ?? text;
  const hex = /^#([0-9a-f]{3,8})$/.exec(said)?.[1];
  if (hex && [3, 4, 6, 8].includes(hex.length)) {
    const full = hex.length < 5 ? [...hex].map((c) => c + c).join("") : hex;
    const [r, g, b, a] = [0, 2, 4, 6].map((i) => (full.length > i ? parseInt(full.slice(i, i + 2), 16) / 255 : 1));
    return { r: r!, g: g!, b: b!, a: a! };
  }
  const call = /^(rgba?|hsla?|lab|oklab|oklch)\(([^)]*)\)$/.exec(said);
  if (!call) return null;
  const parts = call[2]!.split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3 || parts.length > 4) return null;
  const number = (text: string, whole: number) => (text.endsWith("%") ? (parseFloat(text) / 100) * whole : parseFloat(text));
  const a = parts[3] === undefined ? 1 : kept(number(parts[3], 1));
  const [p, q, s] = parts as [string, string, string];
  const rad = (deg: number) => (deg * Math.PI) / 180;
  let rgb: [number, number, number];
  switch (call[1]) {
    case "rgb":
    case "rgba":
      rgb = [number(p, 255) / 255, number(q, 255) / 255, number(s, 255) / 255];
      break;
    case "hsl":
    case "hsla":
      // Figma's own example gives a hue in percent. [typings: UtilAPI.rgb]
      rgb = fromHsl(number(p, 360), number(q, 1), number(s, 1));
      break;
    case "lab":
      rgb = fromLab(number(p, 100), number(q, 125), number(s, 125));
      break;
    case "oklab":
      rgb = fromOklab(number(p, 1), number(q, 0.4), number(s, 0.4));
      break;
    default: {
      const c = number(q, 0.4);
      rgb = fromOklab(number(p, 1), c * Math.cos(rad(parseFloat(s))), c * Math.sin(rad(parseFloat(s))));
    }
  }
  if ([...rgb, a].some(Number.isNaN)) return null;
  return { r: kept(rgb[0]), g: kept(rgb[1]), b: kept(rgb[2]), a };
}

const two = (n: number) => Math.round(kept(n) * 255);

/** For a style sheet. */
export function css({ r, g, b }: { r: number; g: number; b: number }, alpha = 1) {
  return alpha >= 1 ? `rgb(${two(r)} ${two(g)} ${two(b)})` : `rgb(${two(r)} ${two(g)} ${two(b)} / ${Math.round(kept(alpha) * 1e4) / 1e4})`;
}
