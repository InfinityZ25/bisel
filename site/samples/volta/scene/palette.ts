/*
 * What the world outside is painted in: paper by day, black by night, and a
 * breath of the car's own light in both. Written as CSS, so it follows the
 * theme, and read all at once, because asking for a colour costs a look at the
 * whole page.
 */
const tone = (day: string, night: string) => `light-dark(oklch(${day}), oklch(${night}))`;
const [lamp, paper, dusk] = ["var(--bisel-hue)", "var(--bisel-paper-hue)", "var(--bisel-dusk-hue)"];

const written = {
  skyHigh: tone(`0.83 0.045 238`, `0.115 0.012 ${dusk}`),
  skyMid: tone(`0.925 0.026 232`, `0.16 0.018 ${dusk}`),
  skyLow: tone(`0.985 0.022 88`, `0.27 0.03 ${dusk}`),
  sun: tone(`0.998 0.02 92`, `0.93 0.02 ${lamp}`),
  glow: tone(`1 0 0`, `0.6 0.045 ${dusk}`),
  haze: tone(`0.965 0.024 86`, `0.28 0.03 ${dusk}`),
  cloud: tone(`0.995 0.008 90`, `0.215 0.018 ${dusk}`),
  cloudShade: tone(`0.905 0.018 245`, `0.17 0.016 ${dusk}`),
  hillFar: tone(`0.845 0.024 242`, `0.245 0.026 ${dusk}`),
  hillMid: tone(`0.8 0.028 190`, `0.2 0.02 ${dusk}`),
  hillNear: tone(`0.77 0.036 128`, `0.16 0.012 ${dusk}`),
  ridge: tone(`0.99 0.018 88`, `0.5 0.03 ${dusk}`),
  groundFar: tone(`0.9 0.032 92`, `0.18 0.014 ${dusk}`),
  groundNear: tone(`0.83 0.036 96`, `0.115 0.008 ${dusk}`),
  field: tone(`0.925 0.05 92`, `0.205 0.016 ${dusk}`),
  fieldDark: tone(`0.82 0.05 116`, `0.15 0.012 ${dusk}`),
  furrow: tone(`0.79 0.046 84`, `0.235 0.018 ${dusk}`),
  water: tone(`0.8 0.05 226`, `0.2 0.03 ${dusk}`),
  waterNear: tone(`0.68 0.062 222`, `0.13 0.02 ${dusk}`),
  shallow: tone(`0.84 0.05 195`, `0.26 0.034 ${dusk}`),
  glitter: tone(`1 0 0`, `0.62 0.03 ${dusk}`),
  wood: tone(`0.6 0.04 142`, `0.095 0.01 ${dusk}`),
  woodFar: tone(`0.72 0.036 160`, `0.13 0.014 ${dusk}`),
  bank: tone(`0.79 0.046 118`, `0.15 0.012 ${dusk}`),
  bankFar: tone(`0.845 0.032 130`, `0.19 0.016 ${dusk}`),
  rock: tone(`0.76 0.02 74`, `0.14 0.008 ${dusk}`),
  rockFar: tone(`0.85 0.018 90`, `0.19 0.014 ${dusk}`),
  gravel: tone(`0.915 0.018 84`, `0.2 0.008 ${dusk}`),
  pavement: tone(`0.93 0.01 84`, `0.21 0.008 ${dusk}`),
  /** What gardens are walled with. */
  stone: tone(`0.83 0.022 74`, `0.185 0.01 ${dusk}`),
  stoneTop: tone(`0.95 0.016 84`, `0.25 0.012 ${dusk}`),
  rail: tone(`0.965 0.004 90`, `0.34 0.01 ${dusk}`),
  /** Where the sun doesn't get to: a colder colour than what it lies on. */
  cast: tone(`0.4 0.045 268 / 0.27`, `0 0 0 / 0`),
  roadFar: tone(`0.835 0.008 80`, `0.225 0.012 ${dusk}`),
  roadNear: tone(`0.715 0.008 ${dusk}`, `0.165 0.007 ${dusk}`),
  seam: tone(`0.64 0.007 ${dusk}`, `0.135 0.006 ${dusk}`),
  line: tone(`0.995 0.004 ${paper}`, `0.72 0.012 ${paper}`),
  under: tone(`0.22 0.008 ${dusk}`, `0 0 0 / 0`),
  tunnelWall: tone(`0.31 0.01 ${dusk}`, `0.2 0.008 ${dusk}`),
  tunnelShade: tone(`0.22 0.008 ${dusk}`, `0.12 0.006 ${dusk}`),
  tunnelRoof: tone(`0.17 0.007 ${dusk}`, `0.15 0.008 ${dusk}`),
  leaf: tone(`0.735 0.066 122`, `0.2 0.018 ${dusk}`),
  leafShade: tone(`0.52 0.05 158`, `0.1 0.008 ${dusk}`),
  trunk: tone(`0.5 0.02 ${paper}`, `0.09 0.005 ${dusk}`),
  wall: tone(`0.985 0.012 88`, `0.205 0.01 ${dusk}`),
  wallShade: tone(`0.845 0.014 270`, `0.15 0.008 ${dusk}`),
  roof: tone(`0.62 0.055 52`, `0.12 0.008 ${dusk}`),
  // Too grey for anyone to see whose light it is, and a mode that changed it would have every house and figure drawn again.
  pane: tone(`0.72 0.02 ${dusk}`, `0.86 0.09 80`),
  concrete: tone(`0.79 0.008 ${paper}`, `0.2 0.008 ${dusk}`),
  concreteShade: tone(`0.6 0.01 ${paper}`, `0.12 0.006 ${dusk}`),
  board: tone(`0.36 0.02 ${dusk}`, `0.3 0.02 ${dusk}`),
  onBoard: tone(`0.98 0.003 ${paper}`, `0.93 0.005 ${paper}`),
  plate: tone(`1 0 0`, `0.9 0.004 ${paper}`),
  onPlate: tone(`0.24 0.01 ${dusk}`, `0.2 0.01 ${dusk}`),
  ban: tone(`0.6 0.19 27`, `0.6 0.18 26`),
  car: tone(`0.975 0.004 ${paper}`, `0.36 0.01 ${dusk}`),
  carDark: tone(`0.4 0.012 ${dusk}`, `0.2 0.01 ${dusk}`),
  carTint: tone(`0.68 0.05 ${lamp}`, `0.28 0.035 ${lamp}`),
  carGlass: tone(`0.45 0.012 ${dusk}`, `0.13 0.008 ${dusk}`),
  tail: tone(`0.6 0.2 26`, `0.7 0.2 25`),
  head: tone(`1 0 0`, `0.99 0.01 95`),
  faceHigh: tone(`0.33 0.012 ${dusk}`, `0.985 0.003 ${paper}`),
  faceLow: tone(`0.205 0.01 ${dusk}`, `0.83 0.012 ${dusk}`),
  bevel: tone(`0.66 0.02 ${dusk}`, `1 0 0`),
  bevelShade: tone(`0.13 0.01 ${dusk}`, `0.6 0.02 ${dusk}`),
  flankHigh: tone(`0.5 0.012 ${dusk}`, `0.5 0.02 ${dusk}`),
  flankLow: tone(`0.36 0.012 ${dusk}`, `0.24 0.02 ${dusk}`),
  shade: tone(`0.3 0.02 ${dusk}`, `0 0 0`),
  ink: "var(--bisel-ink)",
  ink3: "var(--bisel-ink-3)",
  lamp: "var(--bisel-lamp-accent)",
  warn: "var(--bisel-lamp-warn)",
  lampDeep: tone(`0.58 min(0.2, calc(var(--bisel-chroma) * 1.6)) ${lamp}`, `0.7 min(0.19, calc(var(--bisel-chroma) * 1.5)) ${lamp}`),
  groove: tone(`0.62 0.008 ${dusk}`, `0.1 0.008 ${dusk}`),
  grooveEdge: tone(`0.95 0.004 ${paper}`, `0.5 0.02 ${dusk}`),
};
export type Tone = keyof typeof written;
/** `noon` is a night with a day outside it: the inside of a tunnel. */
export type Palette = Record<Tone, string> & { night: boolean; noon: boolean; key: string };
const names = Object.keys(written) as Tone[];

/** All of them, as they are where the element stands. */
export function readPalette(near: Element): Palette {
  const probe = document.createElement("span");
  probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;forced-color-adjust:none";
  for (const name of names) probe.append(Object.assign(document.createElement("i"), { style: `color:${written[name]}` }));
  near.append(probe);
  const colours = [...probe.children].map((each) => getComputedStyle(each).color);
  const dark = (element: Element) => getComputedStyle(element).getPropertyValue("--bisel-night").trim() === "1";
  const night = dark(near);
  probe.remove();
  return { ...(Object.fromEntries(names.map((name, index) => [name, colours[index]])) as Record<Tone, string>), night, noon: night && !dark(document.documentElement), key: colours.join() + night };
}

/**
 * Keeps what's drawn, with the colours that went into it. Another mode has a
 * handful of other ones, and a tree has none of those: then it's the same tree,
 * and nothing has to be drawn while the mode comes across the glass.
 */
export function keeper<Drawn>() {
  const kept = new Map<string, { drawn: Drawn; of: Map<Tone, string> }[]>();
  return (key: string, palette: Palette, draw: (palette: Palette) => Drawn): Drawn => {
    const all = kept.get(key) ?? [];
    let one = all.find(({ of }) => [...of].every(([name, colour]) => palette[name] === colour));
    if (!one) {
      const of = new Map<Tone, string>();
      const watched = new Proxy(palette, { get: (from, name: Tone) => (of.set(name, from[name]), from[name]) });
      one = { drawn: draw(watched), of };
      // One for each mode.
      kept.set(key, [...all, one].slice(-3));
    }
    return one.drawn;
  };
}

/** The same colour, seen through. */
export function fade(colour: string, share: number): string {
  if (colour.startsWith("rgb")) return `rgb(${colour.replace(/^rgba?\(|\)$/g, "").split(/[ ,/]+/).slice(0, 3).join(" ")} / ${share})`;
  return `${colour.replace(/\s*\/[^)]*\)$/, ")").slice(0, -1)} / ${share})`;
}
