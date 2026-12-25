import { createView, type View } from "../view.js";
import type { Box } from "./outline.js";

/*
 * A flat place seen from above, with as many pixels to a step across as to one
 * down. It's two views that a pair of hands can move, one for each way, told of
 * the same width for the same height so they always come closer together.
 */
export type Plane = {
  readonly x: View;
  readonly y: View;
  /** Pixels for each step of the place. */
  readonly scale: number;
  toX: (x: number) => number;
  toY: (y: number) => number;
  backX: (pixel: number) => number;
  backY: (pixel: number) => number;
  /** Where all of it is, and how large the plot. Whoever was close is taken back to all of it when either is another. */
  fit: (box: Box, width: number, height: number) => void;
  /** Goes to where all of these are seen, no closer than so many times. */
  show: (box: Box, closest?: number) => void;
};

/** So much closer than all of it, and no more. */
const CLOSEST = 24;

export function createPlane(): Plane {
  const [x, y] = [createView(), createView()];
  const me = {};
  let [width, height, known] = [1, 1, ""];
  const scale = () => width / (x.to - x.from || 1);
  return {
    x,
    y,
    get scale() { return scale(); },
    toX: (at) => (at - x.from) * scale(),
    // A view counts a height from below, and a map its rows from above.
    toY: (at) => height + (at + y.from) * scale(),
    backX: (pixel) => x.from + pixel / scale(),
    backY: (pixel) => (pixel - height) / scale() - y.from,
    fit({ left, top, right, bottom }, wide, tall) {
      const key = [left, top, right, bottom, wide, tall].join();
      if (key === known || !(wide > 0 && tall > 0)) return;
      known = key;
      [width, height] = [wide, tall];
      const by = Math.max((right - left || 1) / wide, (bottom - top || 1) / tall);
      const [across, up] = [(by * wide) / 2, (by * tall) / 2];
      const [cx, cy] = [(left + right) / 2, -(top + bottom) / 2];
      x.reach(me, [cx - across, cx + across], (across * 2) / CLOSEST);
      y.reach(me, [cy - up, cy + up], (up * 2) / CLOSEST);
      x.home(true);
      y.home(true);
    },
    show({ left, top, right, bottom }, closest = 6) {
      const [wide, tall] = [x.whole[1] - x.whole[0], y.whole[1] - y.whole[0]];
      const share = Math.min(1, Math.max((right - left) / wide, (bottom - top) / tall, 1 / closest));
      const [cx, cy] = [(left + right) / 2, -(top + bottom) / 2];
      x.go(cx - (wide * share) / 2, cx + (wide * share) / 2);
      y.go(cy - (tall * share) / 2, cy + (tall * share) / 2);
    },
  };
}

/** The one of these that's next in the direction of an arrow: past where it is, and as little to the side of it as can be. */
export function nextTo(from: { x: number; y: number }, all: Iterable<{ at: number; x: number; y: number }>, key: string): number {
  const way = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[key];
  if (!way) return -1;
  let [best, near] = [-1, Infinity];
  for (const { at, x, y } of all) {
    const [dx, dy] = [x - from.x, y - from.y];
    const along = dx * way[0] + dy * way[1];
    const aside = Math.abs(dx * way[1]) + Math.abs(dy * way[0]);
    if (along <= 0.5 || aside > along * 2.4) continue;
    const far = along + aside * 1.8;
    if (far < near) [near, best] = [far, at];
  }
  return best;
}
