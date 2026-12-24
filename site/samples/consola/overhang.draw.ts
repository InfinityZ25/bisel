/* The tower, drawn: slabs seen a little from above, as everything on this machine is, with the light on their upper edges. */
import type { Tower } from "./overhang.js";

export type View = {
  width: number;
  height: number;
  /** Where the first one stands, from the top. */
  foot: number;
  /** How far the machine is let down while it's being played on. */
  low: number;
  unit: number;
  /** How far the whole of it has gone down, so that its top stays in view. */
  up: number;
  /** How far the top few give under what has just landed. */
  sink: number;
  dark: boolean;
  hue: number;
};

/** How wide the first one is, how high each, and how much of its top is seen. */
const [WIDE, TALL, DEEP] = [330, 34, 13];

export function drawTower(context: CanvasRenderingContext2D, { slabs, moving, offcuts, over }: Tower, view: View) {
  const { width, height, foot, unit, up, sink, dark, hue } = view;
  context.clearRect(0, 0, width, height);
  const [wide, tall, deep] = [WIDE * unit, TALL * unit, DEEP * unit];
  const across = (x: number) => width / 2 + x * wide;
  const colour = (level: number, light: number, much = 0.12) => `oklch(${light} ${much} ${(hue + level * 7) % 360})`;

  const slab = (x: number, own: number, y: number, level: number) => {
    const [left, w] = [across(x) - (own * wide) / 2, Math.max(1.5, own * wide)];
    const r = Math.min(7 * unit, w / 2);
    // Its top first, then the front over its near edge, and the light along the cut between the two.
    context.fillStyle = colour(level, dark ? 0.8 : 0.86, 0.09);
    context.beginPath();
    context.roundRect(left, y - deep, w, deep + r * 2, r);
    context.fill();
    const front = context.createLinearGradient(0, y, 0, y + tall);
    front.addColorStop(0, colour(level, dark ? 0.66 : 0.72));
    front.addColorStop(1, colour(level, dark ? 0.46 : 0.56));
    context.fillStyle = front;
    context.beginPath();
    context.roundRect(left, y, w, tall, r);
    context.fill();
    context.fillStyle = "rgb(255 255 255 / 0.75)";
    context.fillRect(left + r * 0.7, y, Math.max(0, w - r * 1.4), Math.max(1.5, 2.2 * unit));
  };

  // On the machine, and only on it: a shade where it stands.
  const ground = foot + up;
  if (ground < height + 40) {
    context.fillStyle = dark ? "rgb(0 0 0 / 0.55)" : "rgb(48 44 38 / 0.22)";
    context.beginPath();
    context.ellipse(across(0), ground - 1 * unit, wide * 0.56, 8 * unit, 0, 0, Math.PI * 2);
    context.fill();
  }
  const last = slabs.length - 1;
  slabs.forEach(({ x, width: own }, level) => {
    // The ones near the top give a little, and each less than the one over it.
    const y = ground - (level + 1) * tall + sink * Math.max(0, 1 - (last - level) / 5);
    if (y > height + tall || y < -tall * 2) return;
    slab(x, own, y, level);
    // What stands on it throws a shade on its top.
    const next = slabs[level + 1];
    if (next) {
      context.fillStyle = "rgb(0 0 0 / 0.16)";
      context.fillRect(across(next.x) - (next.width * wide) / 2 - 2, y - 2 * unit, next.width * wide + 4, 3 * unit);
    }
  });
  for (const { x, width: own, level, side, age } of offcuts) {
    context.save();
    const y = ground - (level + 1) * tall + 1500 * unit * age * age;
    context.translate(across(x) + side * age * 130 * unit, y);
    context.rotate(side * age * 2.4);
    context.globalAlpha = Math.max(0, 1 - age / 1.5);
    context.translate(-across(x), 0);
    slab(x, own, 0, level);
    context.restore();
  }
  if (!over) {
    const y = ground - (slabs.length + 1) * tall - 8 * unit;
    slab(moving.x, moving.width, y, slabs.length);
  }
}
