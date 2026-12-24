/** Linear sRGB from OKLCH, unclipped. */
function oklchToLinear(l: number, c: number, h: number): [number, number, number] {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const [x, y, z] = [l + 0.3963377774 * a + 0.2158037573 * b, l - 0.1055613458 * a - 0.0638541728 * b, l - 0.0894841775 * a - 1.291485548 * b].map((value) => value ** 3);
  return [4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z, -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z];
}

function hexToLinear(hex: string): [number, number, number] {
  const digits = hex.replace("#", "");
  const full = digits.length === 3 ? [...digits].map((digit) => digit + digit).join("") : digits;
  if (!/^[\da-f]{6}$/i.test(full)) throw new Error(`Not a hex colour: ${hex}`);
  return [0, 2, 4].map((at) => {
    const value = Number.parseInt(full.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
}

/** The WCAG luminance of a hex colour or an [L, C, H] triple. */
export function luminance(color: string | [number, number, number]): number {
  const [r, g, b] = (typeof color === "string" ? hexToLinear(color) : oklchToLinear(...color)).map((value) => Math.min(1, Math.max(0, value)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast between two colours: 4.5 is the floor for text, 3 for a control's edge. */
export function contrast(one: string | [number, number, number], other: string | [number, number, number]): number {
  const [low, high] = [luminance(one), luminance(other)].sort((a, b) => a - b);
  return (high + 0.05) / (low + 0.05);
}

/** An OKLCH colour as #rrggbb, with what a screen can't show cut off. */
export function oklchToHex(l: number, c: number, h: number): string {
  return `#${oklchToLinear(l, c, h)
    .map((value) => Math.min(1, Math.max(0, value)))
    .map((value) => Math.round(255 * (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055)))
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("")}`;
}

/**
 * The two numbers that theme Bisel, taken from a brand colour. Lightness is left
 * out on purpose: the tokens fix it, so white on the accent stays readable
 * whatever colour comes in. Chroma is held to what the tokens can carry.
 */
export function accentFromHex(hex: string): { hue: number; chroma: number } {
  const [r, g, b] = hexToLinear(hex);
  const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { hue: Math.round(((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360), chroma: Math.round(Math.min(0.14, Math.hypot(a, bb)) * 1000) / 1000 };
}
