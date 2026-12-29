/* Figures that jump off whatever was hit. */
import { prefersReducedMotion } from "@bisel/react";

import type { Spot } from "./throw.js";

const { cos, max, min, PI } = Math;
export type Leap = { text: string; tone: "hit" | "burn" | "hurt" | "good" | "held"; /** From 0 to 1. */ size: number; /** Who it's about, if more may follow. */ of?: string };

/** The last figure of each creature: with a second blow it's part of what grows. */
const alone = new Map<string, HTMLElement>();
const growing = new Map<string, { figure: HTMLElement; end: ReturnType<typeof setTimeout> }>();

function put(air: HTMLElement, at: Spot, text: string, tone: Leap["tone"]) {
  const box = air.getBoundingClientRect();
  const figure = document.createElement("span");
  figure.textContent = text;
  figure.dataset.tone = tone;
  figure.style.left = `${at.x - box.left}px`;
  figure.style.top = `${at.y - box.top}px`;
  air.append(figure);
  return figure;
}

/** One that jumps off the way it was hit, and is gone. */
export function leap(air: HTMLElement | null, at: Spot, angle: number, { text, tone, size, of }: Leap) {
  if (!air) return;
  const figure = put(air, at, text, tone);
  if (size > 0.5) figure.dataset.large = "";
  if (of) alone.set(of, figure);
  const [across, up] = [cos((angle * PI) / 180) * (34 + size * 40), -46 - size * 34];
  const calm = prefersReducedMotion();
  const flown = figure.animate(
    calm
      ? [{ opacity: 1, transform: "translate(-50%, -50%)" }, { opacity: 1, offset: 0.8, transform: "translate(-50%, -50%)" }, { opacity: 0, transform: "translate(-50%, -50%)" }]
      : [
          { opacity: 1, transform: `translate(-50%, -50%) scale(${1.5 + size * 0.5})`, easing: "cubic-bezier(.2,.9,.3,1)" },
          { opacity: 1, transform: `translate(calc(-50% + ${across * 0.7}px), calc(-50% + ${up}px)) scale(1)`, offset: 0.34, easing: "ease-in" },
          { opacity: 1, transform: `translate(calc(-50% + ${across}px), calc(-50% + ${up * 0.86}px)) scale(1)`, offset: 0.72, easing: "ease-in" },
          { opacity: 0, transform: `translate(calc(-50% + ${across * 1.2}px), calc(-50% + ${up * 0.4}px)) scale(.9)` },
        ],
    { duration: calm ? 900 : 760 + size * 260, fill: "forwards" },
  );
  flown.onfinish = flown.oncancel = () => figure.remove();
}

/** Blow after blow on the same one: a single figure, that's kicked to and fro and is larger each time. The last of them stays for a moment, to be read. */
export function grow(air: HTMLElement | null, of: string, at: Spot, sum: number, times: number) {
  if (!air) return;
  alone.get(of)?.remove();
  alone.delete(of);
  const known = growing.get(of);
  if (known) clearTimeout(known.end);
  const figure = known?.figure.isConnected && times > 2 ? known.figure : put(air, at, "", "hit");
  if (known && known.figure !== figure) known.figure.remove();
  figure.dataset.sum = "";
  figure.textContent = `−${sum}`;
  // Drawn at the size it ends with, and made smaller until then: its edges stay sharp.
  const size = min(1, 0.42 + (times - 2) * 0.145);
  const side = times % 2 ? 1 : -1;
  const calm = prefersReducedMotion();
  const still = `translate(-50%, -50%) scale(${size})`;
  figure.style.transform = still;
  if (!calm) figure.animate([{ transform: `translate(calc(-50% + ${side * 16}px), calc(-50% - 10px)) rotate(${side * 9}deg) scale(${max(0.6, size) * 1.32})` }, { transform: `translate(calc(-50% - ${side * 3}px), -50%) rotate(${side * -2}deg) scale(${size * 0.97})`, offset: 0.55 }, { transform: still }], { duration: 230, easing: "cubic-bezier(.2,.8,.3,1)" });
  const end = setTimeout(() => {
    growing.delete(of);
    const gone = figure.animate(calm ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: still }, { opacity: 0, transform: `translate(-50%, calc(-50% + 26px)) scale(${size * 0.9})` }], { duration: 220, easing: "ease-in", fill: "forwards" });
    gone.onfinish = gone.oncancel = () => figure.remove();
  }, 520);
  growing.set(of, { figure, end });
}
