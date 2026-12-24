/*
 * Charging: the glass itself fills up. The world stands still behind it, light
 * rises in it like water to as far as the battery is full, and the figure is
 * the per cent now, standing in it up to its knees, with the ring breathing on
 * the surface round it.
 */
import type { Figure } from "./figure.js";
import { fade, type Palette } from "./palette.js";
import type { Eye } from "./view.js";

/** Where the surface is, from the top, for so much in the battery. Empty isn't quite at the bottom, and full leaves room for a head. */
export const surfaceAt = (full: number, height: number) => height * (0.93 - full * 0.64);
export const fullAt = (y: number, height: number) => (0.93 - y / height) / 0.64;

export type Pool = {
  full: number;
  /** How far it has come up since it was plugged in, from 0 to 1. */
  much: number;
  /** kW going in, against the most there is. */
  power: number;
  /** Up to where it's asked to fill. */
  limit: number;
  text: string;
  tall: number;
  time: number;
  calm: boolean;
  /** Where the figure and its ring are while there's no water under them: that's what lifts them. */
  foot: { base: number; y: number; across: number; down: number };
};

const bubbles = Array.from({ length: 46 }, (_, index) => {
  const [a, b, c] = [12.9898, 78.233, 37.719].map((by) => Math.abs(Math.sin((index + 1) * by) * 43758.5453) % 1);
  return { x: a, from: b, size: 0.8 + c * 2.6, pace: 0.05 + c * 0.09 + a * 0.03, sway: b * 9 };
});

/** Where the cable touches the ring something begins to run out of it, over the road and as far as the glass goes. */
export function puddle(pen: CanvasRenderingContext2D, { width }: Eye, palette: Palette, at: { x: number; y: number }, much: number) {
  if (much > 0.7) return;
  const wide = 8 + width * 1.15 * Math.min(1, much / 0.5) ** 1.3;
  pen.save();
  pen.translate(at.x, at.y);
  pen.scale(1, 0.2);
  const spill = pen.createRadialGradient(0, 0, 0, 0, 0, wide);
  const fades = 1 - Math.max(0, much - 0.4) / 0.3;
  spill.addColorStop(0, fade(palette.head, 0.9 * fades));
  spill.addColorStop(0.3, fade(palette.lamp, 0.62 * fades));
  spill.addColorStop(0.93, fade(palette.lamp, 0.42 * fades));
  spill.addColorStop(0.965, fade(palette.head, 0.8 * fades));
  spill.addColorStop(1, fade(palette.lamp, 0));
  pen.fillStyle = spill;
  pen.fillRect(-wide, -wide, wide * 2, wide * 2);
  pen.restore();
}

export function drawPool(pen: CanvasRenderingContext2D, eye: Eye, palette: Palette, figure: Figure, { full, much, power, limit, text, tall, time, calm, foot }: Pool) {
  const { width, height, cx } = eye;
  const { night } = palette;
  const { lamp } = palette;
  const rest = surfaceAt(full, height);
  const level = height + 30 - (height + 30 - rest) * much;
  const swell = calm ? 0 : 1.6 + power * 3.4;
  const run = calm ? 0 : time;
  const wet = much > 0.002;
  /** The nearer line of the surface, and the farther one. */
  const near = (x: number) => level + 9 + (Math.sin(x * 0.0085 + run * 0.9) + 0.6 * Math.sin(x * 0.017 - run * 1.35)) * swell;
  const far = (x: number) => level - 9 + (Math.sin(x * 0.0062 - run * 0.7 + 2) + 0.5 * Math.sin(x * 0.0142 + run)) * swell * 0.7;
  const line = (of: (x: number) => number, from: number, to: number) => {
    const steps = 48;
    for (let step = 0; step <= steps; step++) {
      const x = from + ((to - from) * step) / steps;
      pen.lineTo(x, of(x));
    }
  };

  if (wet) {
    // It lights what's over it. By day the sky is brighter than that, and it only colours the edge.
    const over = pen.createLinearGradient(0, level - height * 0.34, 0, level);
    over.addColorStop(0, fade(lamp, 0));
    over.addColorStop(0.6, fade(lamp, (night ? 0.09 : 0.05) * (0.5 + power * 0.5)));
    over.addColorStop(1, fade(lamp, (night ? 0.26 : 0.14) * (0.5 + power * 0.5)));
    pen.fillStyle = over;
    pen.fillRect(0, level - height * 0.34, width, height * 0.34);

    // The far side of it, seen from a little above.
    pen.beginPath();
    line(far, 0, width);
    line(near, width, 0);
    pen.closePath();
    const top = pen.createLinearGradient(0, level - 12, 0, level + 12);
    top.addColorStop(0, fade(night ? palette.lamp : palette.lampDeep, night ? 0.5 : 0.42));
    top.addColorStop(1, fade(palette.head, night ? 0.62 : 0.8));
    pen.fillStyle = top;
    pen.fill();
    pen.fillStyle = fade(lamp, night ? 0.42 : 0.24);
    pen.beginPath();
    line(far, 0, width);
    pen.lineTo(width, height);
    pen.lineTo(0, height);
    pen.closePath();
    pen.fill();
  }

  /** The ring lies on the surface. It's as far round as the battery is full, to where it's asked to stop. */
  const breath = calm ? 0.5 : 0.5 + 0.5 * Math.sin(time * (0.9 + power * 0.9));
  const afloat = Math.min(1, Math.max(0, (foot.y - level) / (height * 0.09)));
  const mix = (from: number, to: number) => from + (to - from) * afloat;
  const large = Math.min(width * 0.44, tall * 0.98);
  const [across, deep, lies] = [mix(foot.across, large), mix(foot.down, large * 0.17), Math.min(foot.y, level + 1)];
  // On the road it's a groove yet. It fills as the water comes.
  const filled = full * Math.min(1, much * 1.8);
  const start = Math.PI * 0.5;
  const arc = (from: number, to: number, grow: number, wide: number, colour: string, half: "back" | "front") => {
    // Angles go round from the front; the back is what's over the middle.
    const parts: [number, number][] = half === "front" ? [[0, Math.PI / 2], [Math.PI * 1.5, Math.PI * 2]] : [[Math.PI / 2, Math.PI * 1.5]];
    pen.strokeStyle = colour;
    for (const [low, high] of parts) {
      const [a, b] = [Math.max(from, low), Math.min(to, high)];
      if (a >= b) continue;
      pen.lineWidth = wide * (half === "front" ? 1.15 : 0.7);
      pen.beginPath();
      pen.ellipse(cx, lies, across + grow, deep + grow * 0.17, 0, start + a, start + b);
      pen.stroke();
    }
  };
  const ring = (half: "back" | "front") => {
    pen.lineCap = "butt";
    arc(0, Math.PI * 2, 0, 9, night ? fade(palette.skyHigh, 0.5) : fade(palette.head, 0.75), half);
    if (wet && power > 0.01 && !calm) for (const wave of [0, 0.5]) {
      const on = (time * 0.24 + wave) % 1;
      arc(0, Math.PI * 2, on * across * 0.62, 2.5, fade(palette.head, (1 - on) ** 2 * 0.5), half);
    }
    arc(0, Math.PI * 2 * filled, 0, 13 + breath * 7, fade(palette.head, 0.16 + breath * 0.14), half);
    arc(0, Math.PI * 2 * filled, 0, 6.5, palette.head, half);
    const stop = Math.PI * 2 * limit;
    arc(stop - 0.012, stop + 0.012, 0, 20, night ? palette.head : palette.ink, half);
  };
  ring("back");
  const standing = { x: cx, base: Math.min(foot.base, level + tall * 0.36 + (calm ? 0 : Math.sin(time * 0.8) * 2.5)), tall, away: { x: cx, y: level - height * 0.25 }, thick: 0.13, lean: 0, squash: 1, lit: 0.55 + breath * 0.3, passing: { at: 0, much: 0 }, fall: { x: 0, y: 0.5 }, onGround: 0 };
  figure.draw(pen, text, standing);

  if (!wet) return ring("front");
  // What's in front of it.
  pen.beginPath();
  line(near, 0, width);
  pen.lineTo(width, height);
  pen.lineTo(0, height);
  pen.closePath();
  const body = pen.createLinearGradient(0, level, 0, height);
  body.addColorStop(0, fade(lamp, night ? 0.5 : 0.34));
  body.addColorStop(Math.min(1, 90 / Math.max(91, height - level)), fade(lamp, night ? 0.62 : 0.5));
  body.addColorStop(1, fade(night ? palette.skyHigh : palette.lampDeep, night ? 0.86 : 0.72));
  pen.fillStyle = body;
  pen.fill();
  // The light goes down into it in shafts, from where it's brightest.
  pen.save();
  pen.clip();
  for (const { x, size, sway } of bubbles.slice(0, 9)) {
    const at = cx + (x - 0.5) * width * 0.9;
    const wide = 14 + size * 22;
    const lean = (at - cx) * 0.55;
    const shaft = pen.createLinearGradient(0, level, 0, level + (height - level) * 0.85);
    shaft.addColorStop(0, fade(palette.head, (night ? 0.13 : 0.3) * (0.6 + 0.4 * Math.sin(run * 0.6 + sway))));
    shaft.addColorStop(1, fade(palette.head, 0));
    pen.fillStyle = shaft;
    pen.beginPath();
    pen.moveTo(at - wide * 0.3, level);
    pen.lineTo(at + wide * 0.3, level);
    pen.lineTo(at + lean + wide * 1.5, height);
    pen.lineTo(at + lean - wide * 1.5, height);
    pen.fill();
  }
  pen.restore();
  // The line of the water: the brightest there is.
  pen.beginPath();
  line(near, 0, width);
  pen.strokeStyle = fade(palette.head, 0.9);
  pen.lineWidth = 2;
  pen.stroke();
  ring("front");

  if (calm) return;
  pen.fillStyle = palette.head;
  const under = height - level;
  const some = Math.ceil(bubbles.length * (0.15 + power * 0.85));
  for (const { x, from, size, pace, sway } of bubbles.slice(0, power > 0.01 ? some : 0)) {
    const up = (from + time * pace * (0.5 + power)) % 1;
    pen.globalAlpha = Math.min(1, up * 5, (1 - up) * 6) * 0.42;
    pen.beginPath();
    pen.arc(x * width + Math.sin(time * 1.3 + sway) * 5, height - up * (under - 12), size, 0, 7);
    pen.fill();
  }
  pen.globalAlpha = 1;
}
