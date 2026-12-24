/*
 * The coal in its dish, and what's been put round it: stones for shelter, twigs
 * for kindling. It's cut again for every picture, so its flames are as tall as
 * it's strong, and go on for a moment after something has stirred them.
 */
import { flame, flat, limb, oval } from "./cut.js";
import { uneven } from "./engrave.js";
import type { Inks } from "./inks.js";

/** It's drawn on a sheet this wide and this high, with the middle of the coal here. */
export const DISH = { width: 240, height: 220, x: 120, y: 150 };

export type Fuel = { /** Stones round it. */ shelter: number; /** Twigs laid by. */ kindling: number };
export type Burning = Fuel & {
  /** From 0 to 1, and past it when it flares. */
  strength: number;
  /** Seconds of burning so far: the flames are where they are at that moment. */
  clock: number;
  /** How restless they are, from 0 to 1. */
  wild: number;
};

const { max, min, PI, round, sin, cos } = Math;
const [X, Y] = [DISH.x, DISH.y];
/** Each tongue: how far from the middle, how wide and how tall against the others, and when it moves. */
const tongues = [[-25, 9, 0.46, 1.3], [24, 10, 0.52, 4.1], [-12, 13, 0.76, 2.2], [13, 12, 0.68, 5.6], [0, 17, 1, 0]] as const;
const fillAll = (pen: CanvasRenderingContext2D, color: string, ...paths: string[]) => {
  pen.fillStyle = color;
  for (const path of paths) pen.fill(new Path2D(path));
};

const lump = flat([X - 34, Y + 4], [X - 27, Y - 14], [X - 8, Y - 23], [X + 14, Y - 20], [X + 31, Y - 7], [X + 34, Y + 8], [X, Y + 18]);
const cracks = [limb([[X - 26, Y - 6], [X - 12, Y - 2], [X - 14, Y + 10]], 4, 2), limb([[X - 12, Y - 2], [X + 4, Y - 8], [X + 8, Y - 20]], 3.6, 1.4), limb([[X + 4, Y - 8], [X + 18, Y], [X + 30, Y]], 3.4, 1.2), limb([[X + 18, Y], [X + 14, Y + 12]], 2.6, 1.6)];
const bowl = `M${X - 56} ${Y + 4}C${X - 52} ${Y + 42} ${X + 52} ${Y + 42} ${X + 56} ${Y + 4}C${X + 30} ${Y + 16} ${X - 30} ${Y + 16} ${X - 56} ${Y + 4}Z`;
const rim = `M${X - 58} ${Y + 1}C${X - 32} ${Y + 14} ${X + 32} ${Y + 14} ${X + 58} ${Y + 1}C${X + 34} ${Y + 20} ${X - 34} ${Y + 20} ${X - 58} ${Y + 1}Z`;
const legs = [limb([[X - 36, Y + 24], [X - 46, Y + 44], [X - 42, Y + 52]], 9, 5), limb([[X + 36, Y + 24], [X + 46, Y + 44], [X + 42, Y + 52]], 9, 5), limb([[X, Y + 28], [X, Y + 54]], 9, 6)];
/** The light that catches on the iron: strokes that follow it round. */
const iron = [-40, -28, -16, -4, 8, 20, 32, 42].map((across, at) => limb([[X + across, Y + 17 + (1 - (across / 56) ** 2) * 3], [X + across * 0.93, Y + 27 - Math.abs(across) * 0.12]], 3.6 - (at % 3) * 0.5, 1));
const twigs = [[-44, -60, -30, 6], [-52, -34, -20, 10], [46, -56, 26, 6], [54, -30, 20, 10], [-34, -74, -22, 4], [36, -72, 20, 4]].map(([a, b, c, d]) => limb([[X + a, Y + b], [X + (a + c) / 2 + 3, Y + (b + d) / 2], [X + c, Y + d]], 4, 6));

const stone = (at: number, count: number) => {
  const part = count === 1 ? 0.5 : at / (count - 1);
  const angle = PI * (0.06 + 0.88 * (count < 5 ? 0.5 + (part - 0.5) * (count / 5) : part));
  const [x, y] = [X - cos(angle) * 88, Y + 24 + sin(angle) * 31];
  return { x, y, wide: 13 + uneven(at + 3) * 4, high: 10 + uneven(at + 9) * 3 };
};

export function drawCoal(pen: CanvasRenderingContext2D, inks: Inks, { strength, clock, wild, shelter, kindling }: Burning) {
  const live = max(0, strength);
  fillAll(pen, inks.block, ...legs);
  // As many twigs as fit. More than that is only a number.
  for (const twig of twigs.slice(0, min(twigs.length, Math.ceil(kindling / 2)))) fillAll(pen, inks.block, twig), fillAll(pen, live > 0.05 ? inks.mid : inks.far, twig);

  const high = live <= 0 ? 0 : 20 + min(1.25, live) * 92;
  for (const [across, wide, tall, when] of tongues) {
    const beat = sin(clock * 11 + when * 2.3) * 0.6 + sin(clock * 19 + when * 5.1) * 0.4;
    const up = high * tall * (1 + beat * 0.17 * wild);
    const lean = (sin(clock * 7 + when * 1.7) * 9 * wild + across * -0.16 + (uneven(when + 2) - 0.5) * 9) * (0.4 + min(1, live));
    // The small ones give up first.
    if (up < 13 || live < (1 - tall) * 0.42) continue;
    const [x, y, size] = [X + across * (0.6 + min(1, live) * 0.4), Y + 2, wide * (0.7 + min(1.2, live) * 0.62)];
    fillAll(pen, inks.block, flame(x, y + 3, size * 1.36, up * 1.09 + 4, lean));
    fillAll(pen, inks.glow, flame(x, y, size, up, lean));
    if (up < 26) continue;
    // The heart of it is the brightest thing on the table.
    fillAll(pen, inks.block, flame(x + size * 0.06, y, size * 0.7, up * 0.76, lean * 0.62));
    fillAll(pen, inks.flash, flame(x + size * 0.06, y, size * 0.54, up * 0.62, lean * 0.48));
    fillAll(pen, inks.glow, flame(x + size * 0.06, y, size * 0.2, up * 0.24, lean * 0.2));
  }
  fillAll(pen, inks.block, lump);
  if (live > 0) fillAll(pen, inks.glow, ...cracks.slice(0, 1 + round(min(1, live) * 3)));
  fillAll(pen, inks.block, bowl);
  if (live > 0) {
    pen.globalAlpha = 0.35 + min(1, live) * 0.65;
    fillAll(pen, inks.near, rim);
    fillAll(pen, inks.far, ...iron);
    pen.globalAlpha = 1;
  }

  const stones = min(9, Math.ceil(shelter / 2));
  for (let at = 0; at < stones; at++) {
    // From the outside in, so that the nearest lies over the others.
    const which = at % 2 ? stones - 1 - (at >> 1) : at >> 1;
    const { x, y, wide, high: tall } = stone(which, stones);
    fillAll(pen, inks.block, oval(x, y, wide + 2.5, tall + 2.5));
    const from = Math.atan2(Y - 14 - y, X - x);
    for (let line = 0; line < 3; line++) {
      const [size, wideHere] = [1 - line * 0.3, 3.2 - line * 0.8];
      fillAll(pen, line ? inks.far : inks.near, limb([-0.9, -0.3, 0.3, 0.9].map((turn): [number, number] => [x + cos(from + turn) * (wide - 3) * size, y + sin(from + turn) * (tall - 2.5) * size]), wideHere * 0.5, wideHere));
    }
  }
}
