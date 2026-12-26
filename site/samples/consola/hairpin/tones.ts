/*
 * What it's all painted in: paper by day, black by night, as the road through
 * Volta's glass is. Each thing has the colour it has in the light, the one it has
 * out of it, and the one a headlamp finds in it. Written as CSS, so that it goes
 * by the theme, and read all at once.
 */
const dusk = "var(--bisel-dusk-hue)";
/** By day in the light and out of it, by night the same, and in a headlamp. */
type Written = [day: string, shade: string, night: string, dark: string, lit: string];
const same = (day: string, night: string): Written => [day, day, night, night, night];

/** What things are made of. The order is what the shapes know them by. */
const stuffs = {
  leaf: ["0.735 0.075 124", "0.55 0.062 152", `0.225 0.02 ${dusk}`, `0.125 0.012 ${dusk}`, "0.62 0.06 130"],
  needle: ["0.62 0.062 150", "0.45 0.05 165", `0.2 0.02 ${dusk}`, `0.11 0.012 ${dusk}`, "0.52 0.05 150"],
  trunk: ["0.55 0.03 60", "0.42 0.025 50", `0.17 0.01 ${dusk}`, `0.1 0.008 ${dusk}`, "0.5 0.03 60"],
  wall: ["0.98 0.014 88", "0.83 0.018 275", `0.265 0.014 ${dusk}`, `0.175 0.012 ${dusk}`, "0.86 0.02 85"],
  roof: ["0.63 0.085 42", "0.5 0.07 36", `0.17 0.012 ${dusk}`, `0.115 0.01 ${dusk}`, "0.5 0.06 42"],
  steel: ["0.78 0.008 250", "0.6 0.012 260", `0.31 0.014 ${dusk}`, `0.2 0.012 ${dusk}`, "0.86 0.008 250"],
  white: ["0.99 0.004 90", "0.84 0.014 270", `0.42 0.014 ${dusk}`, `0.28 0.014 ${dusk}`, "0.98 0.004 90"],
  dark: ["0.34 0.014 270", "0.26 0.014 270", `0.13 0.008 ${dusk}`, `0.095 0.006 ${dusk}`, "0.3 0.01 270"],
  hot: ["0.67 0.19 var(--own-hue, 25)", "0.55 0.165 var(--own-hue, 25)", "0.4 0.13 var(--own-hue, 25)", "0.27 0.09 var(--own-hue, 25)", "0.66 0.19 var(--own-hue, 25)"],
  stone: ["0.86 0.016 80", "0.69 0.018 270", `0.24 0.012 ${dusk}`, `0.155 0.01 ${dusk}`, "0.7 0.014 80"],
  earth: ["0.66 0.05 62", "0.54 0.045 50", `0.165 0.012 ${dusk}`, `0.12 0.01 ${dusk}`, "0.5 0.04 60"],
  loam: ["0.56 0.05 52", "0.46 0.042 45", `0.14 0.01 ${dusk}`, `0.1 0.008 ${dusk}`, "0.4 0.04 50"],
  sea: ["0.66 0.085 226", "0.56 0.085 230", `0.16 0.035 ${dusk}`, `0.12 0.026 ${dusk}`, `0.2 0.04 ${dusk}`],
  lip: ["0.955 0.03 100", "0.86 0.03 110", `0.42 0.03 ${dusk}`, `0.3 0.024 ${dusk}`, "0.8 0.02 100"],
  /** These give light of their own, and are the same from every side. */
  pane: ["0.7 0.03 255", "0.6 0.03 265", "0.87 0.1 78", "0.87 0.1 78", "0.9 0.09 80"],
  lamp: ["0.98 0.02 90", "0.9 0.02 90", "0.95 0.07 82", "0.95 0.07 82", "0.97 0.05 85"],
  shines: ["0.95 0.03 60", "0.86 0.03 60", "0.62 0.09 60", "0.62 0.09 60", "0.98 0.08 75"],
  board: ["0.985 0.004 90", "0.93 0.008 90", "0.72 0.014 90", "0.62 0.014 90", "0.98 0.004 90"],
  arrow: ["0.6 0.2 var(--own-hue, 25)", "0.55 0.19 var(--own-hue, 25)", "0.63 0.19 var(--own-hue, 25)", "0.56 0.17 var(--own-hue, 25)", "0.7 0.19 var(--own-hue, 25)"],
  /** Whoever watches has a colour of their own instead. */
  someone: ["1 0 0", "0.8 0 0", "0.42 0 0", "0.3 0 0", "1 0 0"],
} satisfies Record<string, Written>;
export type Stuff = keyof typeof stuffs;
const names = Object.keys(stuffs) as Stuff[];
export const STUFFS = names.length;
export const stuff = (name: Stuff) => names.indexOf(name);

/** Everything else there is a colour for. */
const others = {
  skyHigh: same("0.76 0.075 242", `0.105 0.016 ${dusk}`),
  skyMid: same("0.885 0.045 232", `0.165 0.026 ${dusk}`),
  skyLow: same("0.975 0.028 82", `0.315 0.045 ${dusk}`),
  sun: same("0.995 0.035 92", `0.95 0.016 90`),
  cloud: same("0.998 0.006 90", `0.235 0.024 ${dusk}`),
  cloudShade: same("0.895 0.022 250", `0.18 0.022 ${dusk}`),
  hillFar: same("0.82 0.034 243", `0.245 0.034 ${dusk}`),
  hillMid: same("0.775 0.044 190", `0.195 0.026 ${dusk}`),
  hillNear: same("0.745 0.056 135", `0.15 0.016 ${dusk}`),
  ridge: same("0.98 0.024 90", `0.52 0.045 ${dusk}`),
  field: same("0.895 0.062 100", `0.235 0.02 ${dusk}`),
  fieldDark: same("0.8 0.075 122", `0.19 0.016 ${dusk}`),
  furrow: same("0.76 0.075 112", `0.275 0.022 ${dusk}`),
  meadow: same("0.62 0.08 128", "0.5 0.05 125"),
  water: same("0.79 0.062 226", `0.225 0.04 ${dusk}`),
  waterNear: same("0.62 0.08 226", `0.125 0.026 ${dusk}`),
  glitter: same("1 0 0", `0.7 0.035 ${dusk}`),
  road: same("0.655 0.01 270", `0.175 0.009 ${dusk}`),
  roadFar: same("0.75 0.012 262", `0.225 0.014 ${dusk}`),
  roadLit: same("0.8 0.01 80", "0.57 0.014 80"),
  seam: same("0.58 0.01 270", `0.14 0.007 ${dusk}`),
  paint: same("0.995 0.003 90", "0.74 0.014 85"),
  kerb: ["0.63 0.2 var(--own-hue, 25)", "0.63 0.2 var(--own-hue, 25)", "0.46 0.15 var(--own-hue, 25)", "0.46 0.15 var(--own-hue, 25)", "0.65 0.19 var(--own-hue, 25)"],
  gravel: same("0.88 0.022 84", `0.215 0.01 ${dusk}`),
  /** The dial that lies on the road. */
  dial: same("0.24 0.014 270", "0.05 0.006 270"),
  dialEdge: same("0.99 0.004 90", `0.62 0.02 ${dusk}`),
  figure: same("0.99 0.003 90", "0.97 0.004 90"),
  lampWarm: same("0.9 0.09 78", "0.86 0.11 74"),
  /** What a car has besides its own colour, and the ring round its tyres. */
  second: same("0.985 0.004 90", "0.8 0.008 90"),
  band: same("0.87 0.16 92", "0.8 0.15 90"),
  head: same("1 0 0", "0.97 0.02 95"),
  tail: same("0.62 0.23 27", "0.66 0.235 26"),
  charge: same("0.86 0.16 var(--own-hue, 25)", "0.78 0.17 var(--own-hue, 25)"),
} satisfies Record<string, Written>;
export type Tone = keyof typeof others;
export type Rgb = [number, number, number];
export type Tones = Record<Tone, Rgb> & {
  night: boolean;
  /** Three numbers for each stuff: in the light, out of it, and in a headlamp. */
  lit: Float32Array;
  shade: Float32Array;
  beam: Float32Array;
  /** What each car is painted in, by whoever sits in it. */
  coats: Rgb[];
};

const inked = (css: string) => `color-mix(in srgb, ${css}, ${css})`;
const figures = (said: string): Rgb => {
  const [, r, g, b] = /^color\(srgb (\S+) (\S+) ([^\s)]+)/.exec(said) ?? [];
  if (r !== undefined) return [r, g, b].map((part) => Math.min(1, Math.max(0, Number(part) || 0))) as Rgb;
  return (said.match(/[\d.]+/g) ?? ["255", "255", "255"]).slice(0, 3).map((part) => Number(part) / 255) as Rgb;
};

/** All of them, as they are where this stands. A coat is a hue. */
export function readTones(near: Element, night: boolean, hues: readonly number[]): Tones {
  const probe = document.createElement("span");
  probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;forced-color-adjust:none";
  const all: string[] = [];
  const ask = (css: string) => all.push(`oklch(${css})`) - 1;
  const three = names.map((name) => {
    const [day, shade, dark, darker, lit] = stuffs[name] as Written;
    return [ask(night ? dark : day), ask(night ? darker : shade), ask(lit)];
  });
  const rest = (Object.keys(others) as Tone[]).map((name) => [name, ask((others[name] as Written)[night ? 2 : 0])] as const);
  const coats = hues.map((hue) => ask(`${night ? 0.58 : 0.63} 0.175 ${hue}`));
  probe.append(...all.map((css) => Object.assign(document.createElement("i"), { style: `color:${inked(css)}` })));
  near.append(probe);
  const read = [...probe.children].map((each) => figures(getComputedStyle(each).color));
  probe.remove();
  const list = (which: number) => new Float32Array(three.flatMap((each) => read[each[which]]));
  return { ...(Object.fromEntries(rest.map(([name, index]) => [name, read[index]])) as Record<Tone, Rgb>), night, lit: list(0), shade: list(1), beam: list(2), coats: coats.map((index) => read[index]) };
}
