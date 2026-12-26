/*
 * What anything to drive is made of, and what it's put together with. Its middle
 * is halfway between its axles, on the road, and it looks along x. In metres.
 */
import { making, type Point } from "./shapes.js";

/** By the number its skin knows it by. */
const parts = ["coat", "second", "carbon", "tyre", "rim", "tail", "head", "helmet", "visor", "band", "metal"] as const;
export type Part = (typeof parts)[number];
export const part = (name: Part) => parts.indexOf(name);

const { cos, sin, PI, abs, sign, hypot, min } = Math;
const bent = (value: number, square: number) => sign(value) * abs(value) ** (2 / square);
/** A rib: round where it's soft, and squarer the more it has of corners. */
export const rib = (x: number, y: number, z: number, wide: number, high: number, square = 2.6, count = 16): Point[] => Array.from({ length: count }, (_, index) => {
  const angle = (index / count) * PI * 2;
  return [x, y + high * bent(sin(angle), square), z - wide * bent(cos(angle), square)];
});
/** The same down its middle, as five numbers, for what lies on top of it. */
export type Cut = readonly [x: number, y: number, wide: number, high: number, square: number];
export const ribs = (cuts: readonly Cut[], count = 24) => cuts.map(([x, y, wide, high, square]) => rib(x, y, 0, wide, high, square, count));

export function building() {
  const tools = making<Part>(part);
  const { flat, ball, loft } = tools;
  /** A plate that stands or lies: the same on both of its sides, and as thick as this. */
  const plate = (of: Part, outline: Point[], thick: Point) => {
    const [near, far] = [1, -1].map((way) => outline.map((each) => each.map((value, axis) => value + (thick[axis] / 2) * way) as Point));
    flat(of, ...near);
    flat(of, ...[...far].reverse());
    outline.forEach((_, index) => {
      const next = (index + 1) % outline.length;
      flat(of, near[next], near[index], far[index], far[next]);
    });
  };
  /** A wing from one side to the other: how it's cut, from its front edge to its back, and where it's lifted. */
  const wing = (of: Part, half: number, cut: [x: number, y: number][], lift = 0, back = 0) => {
    const all = Array.from({ length: 9 }, (_, index) => {
      const z = -half + (index / 8) * half * 2;
      const far = abs(z) / half;
      const over = cut.map(([x, y]): Point => [x - back * far, y + lift * far * far, z]);
      const under = [...cut].reverse().map(([x, y]): Point => [x - back * far, y + lift * far * far - 0.026, z]);
      return [...over, ...under];
    });
    loft(of, all.reverse());
  };
  /** An arm, a leg or a pipe: from place to place, and how thick it is at each. Two numbers are to the side and up. */
  const limb = (of: Part, places: readonly Point[], thick: readonly (number | readonly [wide: number, high: number])[], sides = 10) => {
    const rings = places.map((place, index) => {
      const [from, to] = [places[Math.max(0, index - 1)], places[min(places.length - 1, index + 1)]];
      const d = [0, 1, 2].map((axis) => to[axis] - from[axis]);
      const long = hypot(...d);
      const [dx, dy, dz] = d.map((each) => each / long);
      const across: Point = abs(dy) > 0.95 ? [0, 0, 1] : [-dz / hypot(dx, dz), 0, dx / hypot(dx, dz)];
      const up: Point = [across[1] * dz - across[2] * dy, across[2] * dx - across[0] * dz, across[0] * dy - across[1] * dx];
      const much = thick[min(thick.length - 1, index)];
      const [wide, high] = typeof much === "number" ? [much, much] : much;
      const ring = (share: number) => Array.from({ length: sides }, (_, side): Point => {
        const [c, s] = [cos((side / sides) * PI * 2) * wide * share, sin((side / sides) * PI * 2) * high * share];
        return [0, 1, 2].map((axis) => place[axis] + across[axis] * c + up[axis] * s) as Point;
      });
      // Both of its ends are closed.
      return index === 0 ? [ring(0.02), ring(1)] : index === places.length - 1 ? [ring(1), ring(0.02)] : [ring(1)];
    });
    loft(of, rings.flat());
  };
  /** Somebody's head, with a helmet on it. */
  const helmet = (x: number, y: number, round = 0.155, down = 0) => {
    ball("helmet", [x, y, 0], round, 8, 14);
    loft("visor", [-1, -0.5, 0, 0.5, 1].map((up) => Array.from({ length: 9 }, (_, index): Point => {
      const angle = -1.15 + (index / 8) * 2.3;
      const high = up * round * 0.29 + round * 0.065 - down;
      const wide = Math.sqrt((round * 1.026) ** 2 - high ** 2);
      return [x + cos(angle) * wide, y + high, sin(angle) * wide];
    })), false);
  };
  /** What lies on top of something, from so far to one side to so far to the other: a stripe, or a roof. */
  const over = (of: Part, cuts: readonly Cut[], from: number, to: number, out = 0.008) => {
    loft(of, cuts.map(([x, y, wide, high, square]) => Array.from({ length: 7 }, (_, index): Point => {
      const z = from + ((to - from) * index) / 6;
      return [x, y + high * (1 - min(1, abs(z) / wide) ** square) ** (1 / square) + out, z];
    })), false);
  };
  return { ...tools, plate, wing, limb, helmet, over };
}
