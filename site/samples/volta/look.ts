/*
 * What it wears. A mode isn't a word on a button: it's the light, the edges,
 * how round things are and how they move. And the light is whatever you chose
 * by hand, with the mode leaning on it. All of it is laid over what the sample
 * wears anyway, so in the visitor's own theme it's their theme that drives.
 */
import { keyboardInitiated, prefersReducedMotion, sound, type Theme } from "@bisel/react";
import { flushSync } from "react-dom";

import { wear } from "../../theme.js";
import { getCar, setCar } from "./garage.js";
import type { Car } from "./model/car.js";
import type { Mode } from "./model/drive.js";
import { say, world } from "./world.js";

const modeLooks: Record<Mode, Partial<Theme>> = {
  glide: { motion: "fluid", shape: "pill", round: 1.45, line: 0.8, shine: 0.6, cast: "soft", glow: 0.4 },
  tour: { motion: "settled" },
  storm: { motion: "lively", shape: "square", round: 0.55, line: 1.4, shine: 1.7, shadow: 1.4, cast: "crisp", glow: 1 },
};
/** Towards another place on the wheel, the short way round, and so much of the way. */
const lean = (hue: number, to: number, share: number) => Math.round((hue + ((((to - hue) % 360) + 540) % 360 - 180) * share + 360) % 360);

export function lookOf({ mode, light }: Pick<Car, "mode" | "light">, base: Partial<Theme>): Partial<Theme> {
  const { hue: own = 128, chroma = 0.12 } = base;
  const hue = light.hue ?? own;
  const chosen = light.hue !== null;
  const colour = {
    glide: { hue: lean(hue, 172, chosen ? 0 : 0.75), chroma: chroma * 0.72 },
    tour: { hue, chroma },
    storm: { hue: lean(hue, 36, chosen ? 0.35 : 1), chroma: Math.min(0.14, chroma * 1.25) },
  }[mode];
  return { ...base, ...colour, ...modeLooks[mode] };
}

let base: Partial<Theme> = {};
/** What's under it all has changed: the sample's own look, or the visitor's. */
export function dressIn(next: Partial<Theme>) {
  base = next;
  wear(lookOf(getCar(), base));
  world.repaint();
}
let settling: ReturnType<typeof setTimeout> | undefined;
/** The light under a hand: the controls follow at once, and the world outside a moment after it's let go. */
export function light(part: Partial<Car["light"]>) {
  setCar((car) => ({ light: { ...car.light, ...part } }));
  wear(lookOf(getCar(), base));
  clearTimeout(settling);
  settling = setTimeout(() => world.repaint(), 90);
}

const sweeps: Record<Mode, { duration: number; easing: string; slant: number }> = {
  glide: { duration: 1250, easing: "cubic-bezier(0.45, 0.05, 0.2, 1)", slant: 0 },
  tour: { duration: 820, easing: "cubic-bezier(0.5, 0.05, 0.15, 1)", slant: 8 },
  storm: { duration: 520, easing: "cubic-bezier(0.6, 0, 0.1, 1)", slant: 26 },
};
const said: Record<Mode, string> = { glide: "Glide. Long and soft, and nobody’s in a hurry.", tour: "Tour. As it comes.", storm: "Storm. Hold on to your tea." };

/**
 * The other mode comes across the glass from the driver's side, as a line that
 * leaves everything different behind it: the road, the figure, every button.
 * The page is only drawn twice while it does.
 */
export function changeMode(mode: Mode) {
  if (getCar().mode === mode) return;
  let changed = false;
  const change = () => {
    if (changed) return;
    changed = true;
    world.changed(getCar().mode, mode);
    flushSync(() => setCar({ mode }));
    wear(lookOf(getCar(), base));
    // Only now: what says it has to be measured in what it's going to wear.
    say(said[mode]);
    world.repaint();
  };
  sound(mode === "storm" ? "whoosh" : "slide", { pitch: { glide: -4, tour: 0, storm: 3 }[mode], from: -1 });
  const root = document.documentElement;
  // Where a frame takes that long there's nothing to see of a sweep, only a wait for it.
  if (!document.startViewTransition || prefersReducedMotion() || keyboardInitiated() || world.pace > 0.1) return change();
  const { duration, easing, slant } = sweeps[mode];
  root.dataset.voltaSweep = mode;
  const transition = document.startViewTransition(change);
  // It's a mode first and a sight second: whatever becomes of the pictures, it doesn't wait for them.
  setTimeout(change, 600);
  void transition.ready.then(() => {
    // Its top runs ahead of its foot by so much of the width. The light it pulls along ends on the same line.
    const line = (foot: number) => `polygon(0 0, ${foot + slant}% 0, ${foot}% 100%, 0 100%)`;
    root.animate({ clipPath: [line(-slant), line(100)] }, { duration, easing, fill: "both", pseudoElement: "::view-transition-new(root)" });
    const ahead = (slant / 100) * innerWidth;
    const skew = `skewX(${-Math.atan(ahead / innerHeight)}rad)`;
    document.querySelector(".volta-wave")?.animate({ transform: [`translateX(${-ahead}px) ${skew}`, `translateX(${innerWidth}px) ${skew}`], opacity: [1, 1] }, { duration, easing });
  }, () => {});
  // While it's two pictures a hand finds nothing to press. So a hand ends it, and presses what was under it.
  const pressed = ({ clientX, clientY }: PointerEvent) => {
    transition.skipTransition();
    void transition.finished.then(() => document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>("button, a")?.click());
  };
  addEventListener("pointerdown", pressed, { once: true });
  const done = () => {
    removeEventListener("pointerdown", pressed);
    delete root.dataset.voltaSweep;
  };
  transition.finished.then(done, done);
}
/** Everything about it was changed at once, back to the works or back again. */
export function redress() {
  wear(lookOf(getCar(), base), { melt: true });
  clearTimeout(settling);
  settling = setTimeout(() => world.repaint(), 640);
}
