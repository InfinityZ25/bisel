/*
 * The car: a single-seater, all wings and wheels, with somebody's helmet
 * sticking out of it. Its middle is halfway between its axles, on the road, and
 * it looks along x. In metres.
 */
import { making, type Mesh, type Point } from "./shapes.js";

/** What it's made of, by the number its skin knows it by. */
const parts = ["coat", "second", "carbon", "tyre", "rim", "tail", "head", "helmet", "visor", "band"] as const;
export type Part = (typeof parts)[number];
export const part = (name: Part) => parts.indexOf(name);

/** Where its wheels are, how large, how wide, and which of them turn. */
export const WHEELS = [
  { x: -1.78, z: -0.8, round: 0.37, wide: 0.42, turns: false },
  { x: -1.78, z: 0.8, round: 0.37, wide: 0.42, turns: false },
  { x: 1.74, z: -0.83, round: 0.355, wide: 0.33, turns: true },
  { x: 1.74, z: 0.83, round: 0.355, wide: 0.33, turns: true },
];
/** From one end to the other. */
export const LONG = 5.4;
/** Where its lamps are: two in the nose, one at its tail, and one down each side of its wing. */
export const LAMPS = { head: { x: 2.32, y: 0.4, z: 0.2 }, tail: { x: -2.3, y: 0.36 }, wing: { x: -2.5, y: 0.72, z: 0.6 } };

const { cos, sin, PI, abs, sign } = Math;
/** A rib: round where it's soft, and squarer the more it has of corners. */
const rib = (x: number, y: number, z: number, wide: number, high: number, square = 2.6, count = 16): Point[] => Array.from({ length: count }, (_, index) => {
  const angle = (index / count) * PI * 2;
  const bent = (value: number) => sign(value) * abs(value) ** (2 / square);
  return [x, y + high * bent(sin(angle)), z - wide * bent(cos(angle))];
});

export function body(): Mesh {
  const { flat, box, bar, ball, loft, done } = making<Part>(part);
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
    const ribs = Array.from({ length: 9 }, (_, index) => {
      const z = -half + (index / 8) * half * 2;
      const far = abs(z) / half;
      const over = cut.map(([x, y]): Point => [x - back * far, y + lift * far * far, z]);
      const under = [...cut].reverse().map(([x, y]): Point => [x - back * far, y + lift * far * far - 0.026, z]);
      return [...over, ...under];
    });
    loft(of, ribs.reverse());
  };

  // Its nose and the tub somebody sits in.
  loft("coat", [rib(2.74, 0.25, 0, 0.02, 0.015), rib(2.7, 0.25, 0, 0.1, 0.05), rib(2.45, 0.3, 0, 0.15, 0.085), rib(2.05, 0.38, 0, 0.19, 0.125), rib(1.55, 0.445, 0, 0.235, 0.165), rib(1.05, 0.475, 0, 0.29, 0.2), rib(0.7, 0.485, 0, 0.34, 0.22), rib(0.2, 0.47, 0, 0.37, 0.24), rib(-0.35, 0.45, 0, 0.36, 0.24), rib(-0.75, 0.42, 0, 0.3, 0.22)]);
  loft("second", [rib(2.752, 0.25, 0, 0.02, 0.016), rib(2.712, 0.251, 0, 0.104, 0.054), rib(2.46, 0.302, 0, 0.154, 0.089), rib(2.36, 0.318, 0, 0.163, 0.099)]);
  // Where they climb in, and the rim they rest their arms on.
  const hole = (x: number) => 0.265 * Math.sqrt(Math.max(0, 1 - ((x - 0.18) / 0.56) ** 2));
  const xs = Array.from({ length: 11 }, (_, index) => 0.74 - (index / 10) * 1.12);
  flat("carbon", ...([...xs.map((x): Point => [x, 0.722 - abs(x - 0.18) * 0.012, hole(x)]), ...[...xs].reverse().slice(1, -1).map((x): Point => [x, 0.722 - abs(x - 0.18) * 0.012, -hole(x)])]));
  // Over their head and behind them: where it breathes, and all of the motor.
  loft("coat", [rib(-0.3, 0.84, 0, 0.12, 0.13, 2.2), rib(-0.42, 0.74, 0, 0.17, 0.245, 2.2), rib(-0.8, 0.66, 0, 0.22, 0.29, 2.2), rib(-1.2, 0.57, 0, 0.21, 0.29, 2.2), rib(-1.65, 0.49, 0, 0.16, 0.24, 2.2), rib(-2.05, 0.43, 0, 0.1, 0.15, 2.2), rib(-2.22, 0.4, 0, 0.07, 0.09, 2.2)]);
  flat("carbon", ...rib(-0.292, 0.85, 0, 0.095, 0.095, 2.2));
  plate("second", [[-0.72, 0.9, 0], [-2.0, 0.55, 0], [-2.0, 0.76, 0], [-1.0, 0.95, 0]], [0, 0, 0.022]);
  box("band", [-0.4, 1.0, 0], [0.2, 0.05, 0.09]);
  for (const side of [-1, 1]) {
    const at = (x: number, y: number, z: number, wide: number, high: number) => {
      const one = rib(x, y, z * side, wide, high, 3.4);
      return one;
    };
    // What cools it, at its sides: full in the middle, and drawn in towards the wheels behind.
    loft("coat", [at(0.62, 0.42, 0.55, 0.2, 0.15), at(0.45, 0.42, 0.57, 0.25, 0.185), at(0.05, 0.41, 0.57, 0.27, 0.19), at(-0.5, 0.37, 0.52, 0.27, 0.17), at(-1.0, 0.29, 0.4, 0.21, 0.12), at(-1.4, 0.22, 0.28, 0.13, 0.07)]);
    flat("carbon", ...rib(0.626, 0.425, 0.55 * side, 0.17, 0.12, 3.4));
    plate("second", [[0.3, 0.614, 0.55 * side], [-0.42, 0.553, 0.52 * side], [-0.42, 0.553, 0.44 * side], [0.3, 0.614, 0.46 * side]], [0, 0.012, 0]);
    // The floor's edge, turned up.
    plate("carbon", [[0.95, 0.13, 0.62 * side], [0.6, 0.11, 0.84 * side], [-1.15, 0.11, 0.84 * side], [-1.15, 0.2, 0.86 * side], [0.5, 0.2, 0.87 * side], [0.95, 0.24, 0.66 * side]], [0, 0, 0.02]);
    // Its arms.
    for (const [from, to] of [
      [[1.42, 0.5, 0.2], [1.74, 0.46, 0.68]], [[2.0, 0.46, 0.17], [1.74, 0.46, 0.68]], [[1.42, 0.33, 0.2], [1.74, 0.24, 0.68]], [[2.05, 0.32, 0.17], [1.74, 0.24, 0.68]],
      [[-1.35, 0.5, 0.14], [-1.78, 0.48, 0.6]], [[-2.0, 0.46, 0.08], [-1.78, 0.48, 0.6]], [[-1.35, 0.26, 0.14], [-1.78, 0.25, 0.6]], [[-2.05, 0.3, 0.08], [-1.78, 0.25, 0.6]],
    ] as [Point, Point][]) bar("carbon", [from[0], from[1], from[2] * side], [to[0], to[1], to[2] * side], 0.045);
    // Two small mirrors.
    bar("carbon", [0.72, 0.64, 0.3 * side], [0.7, 0.71, 0.5 * side], 0.025);
    box("second", [0.7, 0.74, 0.55 * side], [0.07, 0.085, 0.18]);
    // The hoop over their head.
    const hoop: Point[] = [[0.78, 0.95, 0], [0.62, 0.965, 0.16], [0.3, 0.955, 0.275], [-0.08, 0.93, 0.285], [-0.4, 0.86, 0.2]];
    for (let index = 0; index < hoop.length - 1; index++) bar("carbon", [hoop[index][0], hoop[index][1], hoop[index][2] * side], [hoop[index + 1][0], hoop[index + 1][1], hoop[index + 1][2] * side], 0.058);
    // The wing behind stands between two plates, with a light down the back of each.
    plate("coat", [[-1.98, 0.94, 0.6 * side], [-2.5, 0.99, 0.6 * side], [-2.5, 0.46, 0.6 * side], [-2.3, 0.3, 0.6 * side], [-2.05, 0.46, 0.6 * side]], [0, 0, 0.03]);
    box("tail", [-2.51, 0.72, 0.6 * side], [0.03, 0.42, 0.045]);
    bar("carbon", [-2.05, 0.46, 0.1 * side], [-2.2, 0.82, 0.1 * side], 0.04);
    // And the one in front, two smaller ones.
    plate("coat", [[2.72, 0.07, 0.97 * side], [2.72, 0.17, 0.97 * side], [2.3, 0.33, 0.97 * side], [2.1, 0.33, 0.97 * side], [2.1, 0.07, 0.97 * side]], [0, 0, 0.03]);
    box("head", [LAMPS.head.x, LAMPS.head.y, LAMPS.head.z * side], [0.1, 0.06, 0.09]);
  }
  bar("carbon", [0.98, 0.66, 0], [0.78, 0.95, 0], 0.05);
  // The floor, all of it.
  plate("carbon", [[1.0, 0.09, 0.42], [1.0, 0.09, -0.42], [0.6, 0.09, -0.84], [-1.2, 0.09, -0.84], [-1.45, 0.09, -0.5], [-2.25, 0.15, -0.42], [-2.25, 0.15, 0.42], [-1.45, 0.09, 0.5], [-1.2, 0.09, 0.84], [0.6, 0.09, 0.84]], [0, 0.04, 0]);
  wing("carbon", 0.96, [[2.8, 0.115], [2.66, 0.125], [2.48, 0.14]], 0.01, 0.2);
  wing("coat", 0.96, [[2.52, 0.17], [2.42, 0.19], [2.3, 0.235]], 0.03, 0.18);
  wing("second", 0.96, [[2.32, 0.255], [2.24, 0.28], [2.16, 0.33]], 0.03, 0.12);
  wing("carbon", 0.6, [[-2.0, 0.8], [-2.12, 0.8], [-2.3, 0.845]]);
  wing("coat", 0.6, [[-2.28, 0.875], [-2.36, 0.9], [-2.46, 0.985]]);
  wing("carbon", 0.6, [[-2.12, 0.46], [-2.24, 0.475], [-2.36, 0.51]]);
  // What's lit at its very tail.
  box("carbon", [-2.26, 0.35, 0], [0.12, 0.17, 0.16]);
  box("tail", [-2.33, 0.36, 0], [0.03, 0.12, 0.11]);
  // And whoever drives it.
  ball("helmet", [0.1, 0.83, 0], 0.155, 8, 14);
  loft("visor", [-1, -0.5, 0, 0.5, 1].map((up) => Array.from({ length: 9 }, (_, index): Point => {
    const angle = -1.15 + (index / 8) * 2.3;
    const y = up * 0.045;
    const wide = Math.sqrt(0.159 ** 2 - y ** 2);
    return [0.1 + cos(angle) * wide, 0.84 + y, sin(angle) * wide];
  })), false);
  return done();
}

/** One wheel as large and as wide as 1, round z, with its outside at z 1. */
export function wheel(): Mesh {
  const { loft, done } = making<Part>(part);
  const count = 28;
  const ring = (wide: number, z: number): Point[] => Array.from({ length: count }, (_, index) => [cos((index / count) * PI * 2) * wide, sin((index / count) * PI * 2) * wide, z]);
  loft("tyre", [ring(0.62, -0.5), ring(0.9, -0.5), ring(0.985, -0.42), ring(1, -0.3), ring(1, 0.3), ring(0.985, 0.42), ring(0.93, 0.49)].reverse());
  loft("band", [ring(0.93, 0.49), ring(0.85, 0.505)].reverse());
  loft("tyre", [ring(0.85, 0.505), ring(0.68, 0.5)].reverse());
  loft("rim", [ring(0.68, 0.5), ring(0.62, 0.44), ring(0.2, 0.4), ring(0.001, 0.42)].reverse());
  loft("rim", [ring(0.001, -0.45), ring(0.62, -0.5)].reverse());
  return done();
}
