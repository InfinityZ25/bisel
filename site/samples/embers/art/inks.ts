/* The inks everything is printed in, mixed from whatever theme the page wears. */
export type Inks = {
  /** What's left of the block. */
  block: string;
  /** The light on a creature: close to the coal, further away, and far. */
  near: string;
  mid: string;
  far: string;
  /** What reaches it from anywhere else. */
  moon: string;
  flash: string;
  glow: string;
  paper: string;
  /** The second ink of a card: what the light does behind things. */
  warm: string;
  shade: string;
  /** Snow that no light falls on. */
  ground: string;
  /** And what's drawn on it. */
  cold: string;
  glowNear: string;
  glowMid: string;
  glowFar: string;
  /** The morning after: the sky by the sun and away from it, the snow under both, and what stands between. */
  dawn: string;
  sky: string;
  field: string;
  shadow: string;
  /** The lines of the room, from the coal outwards. */
  room: string[];
  /** How much of the ground is printed where the light doesn't reach: none in the dark, where that's black already. */
  dusk: number;
};

const mixes = {
  dark: {
    block: "oklch(0.11 0.006 var(--bisel-dusk-hue))",
    near: "oklch(0.86 0.13 calc(var(--bisel-hue) + 14))", mid: "oklch(0.76 0.105 calc(var(--bisel-hue) + 6))", far: "oklch(0.62 0.045 var(--bisel-hue))",
    moon: "oklch(0.5 0.03 var(--bisel-dusk-hue))", flash: "oklch(0.97 0.05 calc(var(--bisel-hue) + 30))", glow: "oklch(0.8 0.16 calc(var(--bisel-hue) + 8))", paper: "oklch(0.88 0.03 calc(var(--bisel-hue) + 20))",
    warm: "oklch(0.58 0.105 calc(var(--bisel-hue) + 6))", shade: "oklch(0.13 0.006 var(--bisel-dusk-hue))", ground: "oklch(0.125 0.006 var(--bisel-dusk-hue))", cold: "oklch(0.5 0.03 var(--bisel-dusk-hue))",
    glowNear: "oklch(0.36 0.085 var(--bisel-hue))", glowMid: "oklch(0.225 0.026 var(--bisel-hue))", glowFar: "oklch(0.18 0.01 var(--bisel-dusk-hue) / 0)",
    dawn: "oklch(0.7 0.165 calc(var(--bisel-hue) + 12))", sky: "oklch(0.3 0.085 calc(var(--bisel-hue) - 14))", field: "oklch(0.46 0.075 calc(var(--bisel-hue) + 6))", shadow: "oklch(0.2 0.03 var(--bisel-dusk-hue))",
  },
  light: {
    block: "oklch(0.24 0.012 var(--bisel-dusk-hue))",
    near: "oklch(0.93 0.07 calc(var(--bisel-hue) + 24))", mid: "oklch(0.96 0.03 calc(var(--bisel-hue) + 24))", far: "oklch(0.98 0.004 var(--bisel-paper-hue))",
    moon: "oklch(0.72 0.02 var(--bisel-paper-hue))", flash: "oklch(1 0 0)", glow: "oklch(0.74 0.17 calc(var(--bisel-hue) + 4))", paper: "oklch(0.97 0.01 calc(var(--bisel-hue) + 20))",
    warm: "oklch(0.64 0.115 calc(var(--bisel-hue) + 6))", shade: "oklch(0.53 0.028 var(--bisel-paper-hue))", ground: "oklch(0.74 0.02 var(--bisel-paper-hue))", cold: "oklch(0.9 0.012 var(--bisel-paper-hue))",
    glowNear: "oklch(0.96 0.055 calc(var(--bisel-hue) + 26))", glowMid: "oklch(0.9 0.04 calc(var(--bisel-hue) + 24) / 0.62)", glowFar: "oklch(0.86 0.01 var(--bisel-paper-hue) / 0)",
    dawn: "oklch(0.86 0.125 calc(var(--bisel-hue) + 30))", sky: "oklch(0.8 0.085 calc(var(--bisel-hue) + 6))", field: "oklch(0.93 0.03 calc(var(--bisel-hue) + 34))", shadow: "oklch(0.72 0.045 var(--bisel-dusk-hue))",
  },
} as const;
const rooms = {
  dark: (part: number) => `oklch(${0.62 - part ** 0.7 * 0.29} ${0.125 - part ** 0.7 * 0.105} var(--bisel-hue))`,
  light: (part: number) => `oklch(${0.992 - part * 0.02} ${0.04 - part * 0.036} calc(var(--bisel-hue) + 34))`,
};

/** Asks the page what each comes to here: a canvas doesn't know a variable. */
export function inksOf(root: HTMLElement): Inks {
  const ask = document.createElement("span");
  ask.hidden = true;
  // Where the page is given a handful of colours, a picture is still a picture.
  ask.style.setProperty("forced-color-adjust", "none");
  root.append(ask);
  const read = (color: string) => {
    ask.style.color = color;
    return getComputedStyle(ask).color;
  };
  ask.style.color = "light-dark(#fff, #000)";
  const mode = getComputedStyle(ask).color === "rgb(0, 0, 0)" ? "dark" : "light";
  const inks = Object.fromEntries(Object.entries(mixes[mode]).map(([name, color]) => [name, read(color)])) as Omit<Inks, "room" | "dusk">;
  const room = Array.from({ length: 7 }, (_, shade) => read(rooms[mode](shade / 6)));
  ask.remove();
  return { ...inks, room, dusk: mode === "dark" ? 0 : 1 };
}

let grain: OffscreenCanvas | null = null;
/** Specks too faint to see, for what would show its steps without them. */
export function grainOf(pen: CanvasRenderingContext2D): CanvasPattern {
  if (!grain) {
    grain = new OffscreenCanvas(192, 192);
    const own = grain.getContext("2d")!;
    const specks = own.createImageData(192, 192);
    for (let at = 0; at < specks.data.length; at += 4) {
      const wild = Math.sin(at * 12.9898) * 43758.5453;
      const part = wild - Math.floor(wild);
      specks.data.fill(part > 0.5 ? 255 : 0, at, at + 3);
      specks.data[at + 3] = Math.abs(part - 0.5) * 11;
    }
    own.putImageData(specks, 0, 0);
  }
  return pen.createPattern(grain, "repeat")!;
}

/* ---- The same for whoever prints something small. They all share one set, and hear when the page changes its clothes. ---- */

let shared: Inks | null = null;
let signed = "";
let asked = 0;
let watching: (() => void) | null = null;
const listeners = new Set<() => void>();

function look() {
  asked = 0;
  const now = inksOf(document.body);
  const sign = JSON.stringify(now);
  if (sign === signed) return;
  [shared, signed] = [now, sign];
  listeners.forEach((listener) => listener());
}
/** Tells you when the inks are others. */
export function onInks(listener: () => void) {
  listeners.add(listener);
  if (!watching) {
    const soon = () => void (asked ||= requestAnimationFrame(look));
    const page = new MutationObserver(soon);
    page.observe(document.documentElement, { attributes: true });
    const night = matchMedia("(prefers-color-scheme: dark)");
    night.addEventListener("change", soon);
    watching = () => {
      page.disconnect();
      night.removeEventListener("change", soon);
      cancelAnimationFrame(asked);
      asked = 0;
    };
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    watching?.();
    watching = null;
    // Whatever changes while nobody looks is found out when somebody does.
    shared = null;
    signed = "";
  };
}
export function getInks(): Inks {
  if (!shared) look();
  return shared!;
}
