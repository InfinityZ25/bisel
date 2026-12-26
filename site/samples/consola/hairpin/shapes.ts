/*
 * What stands about, cut from as little as it takes to know it by. Each corner
 * is seven numbers: where it is, which way it looks, and what it's made of. What
 * a thing looks at is ahead of it, along x.
 */
import type { Kind } from "./land.js";
import { KERB, VERGE } from "./road.js";
import { stuff, type Stuff } from "./tones.js";

export type Point = [x: number, y: number, z: number];
export type Mesh = { points: Float32Array; faces: Uint16Array };
const { cos, sin, PI, hypot } = Math;

/** Something in the making. Everything in it is laid down one after the other, and what it's made of has a number. */
export function making<Of extends string>(numberOf: (of: Of) => number) {
  const points: number[] = [];
  const faces: number[] = [];
  /** A flat piece with three corners or four. */
  const flat = (of: Of, ...corners: Point[]) => {
    const [a, b, c] = corners;
    const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const long = hypot(...n) || 1;
    const first = points.length / 7;
    for (const corner of corners) points.push(...corner, n[0] / long, n[1] / long, n[2] / long, numberOf(of));
    for (let index = 2; index < corners.length; index++) faces.push(first, first + index - 1, first + index);
  };
  const box = (of: Of, [x, y, z]: Point, [wide, high, deep]: Point) => {
    const [a, b, c] = [wide / 2, high / 2, deep / 2];
    const at = (i: number, j: number, k: number): Point => [x + i * a, y + j * b, z + k * c];
    flat(of, at(1, -1, 1), at(1, -1, -1), at(1, 1, -1), at(1, 1, 1));
    flat(of, at(-1, -1, -1), at(-1, -1, 1), at(-1, 1, 1), at(-1, 1, -1));
    flat(of, at(-1, 1, 1), at(1, 1, 1), at(1, 1, -1), at(-1, 1, -1));
    flat(of, at(-1, -1, 1), at(1, -1, 1), at(1, 1, 1), at(-1, 1, 1));
    flat(of, at(1, -1, -1), at(-1, -1, -1), at(-1, 1, -1), at(1, 1, -1));
  };
  /** A bar from one place to another, as thick as this. */
  const bar = (of: Of, from: Point, to: Point, thick: number) => {
    const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    const long = hypot(...d);
    const [dx, dy, dz] = d.map((each) => each / long);
    const side: Point = Math.abs(dy) > 0.9 ? [1, 0, 0] : [dz / hypot(dx, dz), 0, -dx / hypot(dx, dz)];
    const up: Point = [dy * side[2] - dz * side[1], dz * side[0] - dx * side[2], dx * side[1] - dy * side[0]];
    const at = (end: Point, i: number, j: number): Point => [0, 1, 2].map((axis) => end[axis] + (side[axis] * i + up[axis] * j) * (thick / 2)) as Point;
    for (const [i, j, k, l] of [[1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1]]) flat(of, at(from, i, j), at(from, k, l), at(to, k, l), at(to, i, j));
  };
  /** Something turned on a lathe: how wide it is at each height. */
  const lathe = (of: Of, outline: [wide: number, high: number][], sides: number, [x, z]: [number, number] = [0, 0]) => {
    const first = points.length / 7;
    outline.forEach(([wide, high], row) => {
      const [before, after] = [outline[Math.max(0, row - 1)], outline[Math.min(outline.length - 1, row + 1)]];
      const [out, up] = [after[1] - before[1], before[0] - after[0]];
      const long = hypot(out, up) || 1;
      for (let index = 0; index <= sides; index++) {
        const angle = (index / sides) * PI * 2;
        points.push(x + cos(angle) * wide, high, z + sin(angle) * wide, (cos(angle) * out) / long, up / long, (sin(angle) * out) / long, numberOf(of));
      }
    });
    for (let row = 0; row < outline.length - 1; row++) for (let index = 0; index < sides; index++) {
      const corner = first + row * (sides + 1) + index;
      faces.push(corner, corner + sides + 1, corner + 1, corner + 1, corner + sides + 1, corner + sides + 2);
    }
  };
  const ball = (of: Of, [x, y, z]: Point, r: number, rows = 6, sides = 9) => lathe(of, Array.from({ length: rows + 1 }, (_, row) => [r * sin((row / rows) * PI), y - r * cos((row / rows) * PI)]), sides, [x, z]);
  /** A skin over ribs that all have as many places, as a hull has. */
  const loft = (of: Of, ribs: readonly (readonly Point[])[], closed = true) => {
    const first = points.length / 7;
    const many = ribs[0].length;
    const at = (rib: number, index: number) => ribs[Math.min(ribs.length - 1, Math.max(0, rib))][closed ? (index + many) % many : Math.min(many - 1, Math.max(0, index))];
    ribs.forEach((rib, row) => rib.forEach((corner, index) => {
      const [a, b, c, d] = [at(row + 1, index), at(row - 1, index), at(row, index + 1), at(row, index - 1)];
      const [ux, uy, uz, vx, vy, vz] = [a[0] - b[0], a[1] - b[1], a[2] - b[2], c[0] - d[0], c[1] - d[1], c[2] - d[2]];
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const long = hypot(...n) || 1;
      points.push(...corner, n[0] / long, n[1] / long, n[2] / long, numberOf(of));
    }));
    for (let row = 0; row < ribs.length - 1; row++) for (let index = 0; index < many - (closed ? 0 : 1); index++) {
      const [one, next] = [first + row * many + index, first + row * many + ((index + 1) % many)];
      faces.push(one, one + many, next, next, one + many, next + many);
    }
  };
  return { flat, box, bar, lathe, ball, loft, done: (): Mesh => ({ points: new Float32Array(points), faces: new Uint16Array(faces) }) };
}

/** Walls with a roof that comes to an edge, and windows that are lit when it's dark. */
function house(wide: number, deep: number, high: number, floors: number, across: number) {
  const { flat, box, done } = making<Stuff>(stuff);
  const [a, b] = [deep / 2, wide / 2];
  const top = high + wide * 0.36;
  const [out, under] = [0.42, 0.3];
  flat("wall", [a, -2, b], [a, -2, -b], [a, high, -b], [a, top, 0], [a, high, b]);
  flat("wall", [-a, -2, -b], [-a, -2, b], [-a, high, b], [-a, top, 0], [-a, high, -b]);
  flat("wall", [-a, -2, b], [a, -2, b], [a, high, b], [-a, high, b]);
  flat("wall", [a, -2, -b], [-a, -2, -b], [-a, high, -b], [a, high, -b]);
  flat("roof", [-a - out, high - under, b + out], [a + out, high - under, b + out], [a + out, top + 0.14, 0], [-a - out, top + 0.14, 0]);
  flat("roof", [a + out, high - under, -b - out], [-a - out, high - under, -b - out], [-a - out, top + 0.14, 0], [a + out, top + 0.14, 0]);
  box("wall", [-a * 0.4, top - 0.1, b * 0.34], [0.8, 1.9, 0.8]);
  const [tall, broad] = [1.25, 0.86];
  for (let floor = 0; floor < floors; floor++) {
    const y = 1.5 + floor * 2.7;
    for (let each = 0; each < across; each++) {
      const z = ((each + 0.5) / across - 0.5) * wide * 0.86;
      if (!floor && each === (across >> 1)) flat("dark", [a + 0.03, 0, z + 0.5], [a + 0.03, 0, z - 0.5], [a + 0.03, 2.1, z - 0.5], [a + 0.03, 2.1, z + 0.5]);
      else flat("pane", [a + 0.03, y, z + broad / 2], [a + 0.03, y, z - broad / 2], [a + 0.03, y + tall, z - broad / 2], [a + 0.03, y + tall, z + broad / 2]);
      if ((each + floor) % 2) flat("pane", [-a - 0.03, y, z - broad / 2], [-a - 0.03, y, z + broad / 2], [-a - 0.03, y + tall, z + broad / 2], [-a - 0.03, y + tall, z - broad / 2]);
    }
    for (const side of [-1, 1]) for (const x of [-deep * 0.24, deep * 0.24]) flat("pane", [x - (broad / 2) * side, y, side * (b + 0.03)], [x + (broad / 2) * side, y, side * (b + 0.03)], [x + (broad / 2) * side, y + tall, side * (b + 0.03)], [x - (broad / 2) * side, y + tall, side * (b + 0.03)]);
  }
  return done();
}

function board(way: 1 | -1) {
  const { box, flat, done } = making<Stuff>(stuff);
  for (const z of [-0.8, 0.8]) box("steel", [-0.08, 0.4, z], [0.1, 1.9, 0.1]);
  box("board", [0, 1.4, 0], [0.08, 1.24, 2.3]);
  for (const from of [-0.62, 0.36]) {
    const at = (z: number, y: number): Point => [0.05, 1.4 + y, (z + from) * way];
    const halves: Point[][] = [[at(-0.26, 0), at(0.16, 0), at(0.5, 0.5), at(0.08, 0.5)], [at(-0.26, 0), at(0.08, -0.5), at(0.5, -0.5), at(0.16, 0)]];
    for (const half of halves) flat("arrow", ...half);
  }
  return done();
}

/** All of them. The gantry has to be as wide as the road is. */
export function shapes(half: number): Record<Kind, Mesh> {
  const make = (draw: (of: ReturnType<typeof making<Stuff>>) => void) => {
    const of = making<Stuff>(stuff);
    draw(of);
    return of.done();
  };
  const legs = half + VERGE - 0.4;
  return {
    tree: make(({ lathe, ball }) => {
      lathe("trunk", [[0.24, -0.6], [0.17, 1.8]], 6);
      ball("leaf", [0, 3.2, 0], 1.75, 6, 10);
      ball("leaf", [1.15, 2.4, 0.35], 1.15);
      ball("leaf", [-1, 2.5, -0.45], 1.25);
    }),
    cypress: make(({ lathe }) => {
      lathe("trunk", [[0.2, -0.6], [0.17, 1.2]], 6);
      lathe("needle", [[0, 0.75], [0.72, 1.35], [1, 2.6], [0.98, 4], [0.7, 6.1], [0.33, 7.9], [0, 9.2]], 9);
    }),
    pine: make(({ lathe }) => {
      lathe("trunk", [[0.24, -0.8], [0.19, 1.4]], 6);
      for (const [wide, low, high] of [[1.75, 1, 4], [1.4, 2.8, 5.7], [0.98, 4.5, 7.6]]) lathe("needle", [[0, low + 0.3], [wide, low], [wide * 0.5, (low + high) / 2 - 0.1], [0, high]], 8);
    }),
    house: house(7.4, 9, 3.6, 1, 3),
    tall: house(9, 8, 8.6, 3, 4),
    pylon: make(({ bar }) => {
      const [low, waist, top] = [2.6, 0.9, 0.34];
      for (const [i, j] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
        bar("steel", [i * low, -1, j * low], [i * waist, 13, j * waist], 0.26);
        bar("steel", [i * waist, 13, j * waist], [i * top * 0.4, 24, j * top * 0.4], 0.22);
      }
      for (const j of [-1, 1] as const) for (const [y, w] of [[1, 2.4], [5, 1.92], [9, 1.4]] as const) {
        bar("steel", [-w, y, j * w], [w * 0.8, y + 4, j * w * 0.8], 0.14);
        bar("steel", [w, y, j * w], [-w * 0.8, y + 4, j * w * 0.8], 0.14);
      }
      for (const [y, out] of [[13.4, 5.2], [17.2, 6.4], [21, 4.4]] as const) for (const j of [-1, 1] as const) {
        bar("steel", [0, y, 0], [0, y, j * out], 0.2);
        bar("steel", [0, y + 1.5, 0], [0, y, j * out], 0.14);
        bar("dark", [0, y, j * out], [0, y - 1.1, j * out], 0.18);
      }
    }),
    lamp: make(({ lathe, bar, box }) => {
      lathe("steel", [[0.15, -0.8], [0.13, 0.6], [0.07, 7.3]], 6);
      bar("steel", [0, 7.2, 0], [1.1, 7.6, 0], 0.09);
      bar("steel", [1.1, 7.6, 0], [2.6, 7.6, 0], 0.09);
      box("dark", [2.25, 7.56, 0], [1.1, 0.14, 0.34]);
      box("lamp", [2.25, 7.46, 0], [0.94, 0.08, 0.28]);
    }),
    turbine: make(({ lathe, box }) => {
      lathe("white", [[1.15, -2], [0.95, 4], [0.52, 35]], 10);
      box("white", [-0.5, 35.4, 0], [3.8, 1.3, 1.3]);
    }),
    // Round its own middle, which hangs at the end of the tower.
    blades: make(({ flat, ball }) => {
      ball("white", [1.7, 0, 0], 0.75, 5, 8);
      for (let blade = 0; blade < 3; blade++) {
        const angle = (blade / 3) * PI * 2;
        const at = (far: number, side: number, x: number): Point => [1.9 + x, cos(angle) * far - sin(angle) * side, sin(angle) * far + cos(angle) * side];
        flat("white", at(0.5, -0.35, 0), at(4, -0.85, 0.1), at(4, 0.5, 0.1), at(0.5, 0.35, 0));
        flat("white", at(4, -0.85, 0.1), at(16, -0.18, 0), at(16, 0.1, 0), at(4, 0.5, 0.1));
      }
    }),
    left: board(1),
    right: board(-1),
    stand: make(({ box, bar }) => {
      for (let row = 0; row < 4; row++) box(row % 2 ? "stone" : "white", [2.3 - row * 1.35, -0.7 + row * 0.36, 0], [1.35, 1.5 + row * 0.72, 16]);
      box("stone", [-2.55, 1.2, 0], [0.3, 5.6, 16]);
      for (const z of [-7.6, 0, 7.6]) bar("steel", [-2.4, 0, z], [-2.4, 6.2, z], 0.18);
      box("hot", [0.1, 6.3, 0], [5.8, 0.24, 16.6]);
    }),
    fan: make(({ ball, box }) => {
      ball("someone", [0, 0.52, 0], 0.5, 6, 9);
      for (const z of [-0.17, 0.17]) box("dark", [0.45, 0.6, z], [0.12, 0.18, 0.12]);
    }),
    post: make(({ box }) => {
      box("steel", [0, 0.25, 0], [0.12, 1.1, 0.16]);
      for (const side of [-1, 1]) box("shines", [0.06, 0.84, side * 0.06], [0.1, 0.12, 0.08]);
    }),
    boat: make(({ flat, bar }) => {
      const rim = (x: number, z: number): Point => [x, 0.72, z];
      const keel = (x: number, z: number): Point => [x * 0.86, -0.3, z * 0.6];
      const around: [number, number][] = [[3.4, 0], [1.6, 1.05], [-2.6, 0.9], [-2.6, -0.9], [1.6, -1.05]];
      around.forEach(([x, z], index) => {
        const [nx, nz] = around[(index + 1) % around.length];
        flat(index < 3 ? "white" : "white", rim(nx, nz), rim(x, z), keel(x, z), keel(nx, nz));
      });
      flat("trunk", ...around.map(([x, z]) => [x * 0.94, 0.66, z * 0.9] as Point).reverse());
      bar("steel", [0.5, 0.5, 0], [0.5, 8.4, 0], 0.13);
      flat("board", [0.35, 1.5, 0.02], [-2.7, 1.6, 0.35], [0.35, 8.1, 0.02]);
      flat("hot", [0.68, 1.4, 0], [3.3, 1.2, 0], [0.6, 6.4, 0]);
    }),
    light: make(({ lathe }) => {
      lathe("stone", [[7.5, -5], [6.4, 0.6], [4.6, 1.5], [0, 1.6]], 9);
      const wide = (y: number) => 2.5 - y * 0.058;
      for (let band = 0; band < 5; band++) lathe(band % 2 ? "hot" : "white", [[wide(1.4 + band * 3.6), 1.4 + band * 3.6], [wide(5 + band * 3.6), 5 + band * 3.6]], 14);
      lathe("dark", [[1.6, 19.2], [2.15, 19.5], [2.15, 19.9], [1.2, 20]], 14);
      lathe("lamp", [[1.05, 20], [1.05, 22]], 10);
      lathe("hot", [[1.5, 21.9], [1.4, 22.3], [0, 23.8]], 14);
    }),
    gantry: make(({ box }) => {
      for (const side of [-1, 1]) {
        box("dark", [0, 3, side * legs], [0.7, 8, 0.7]);
        box("hot", [0, 0.4, side * legs], [1.1, 1.8, 1.1]);
      }
      box("dark", [0, 6.6, 0], [0.7, 1.5, legs * 2]);
      // Checks along its foot, as on the road under it.
      const across = Math.round(legs * 2.4);
      const wide = (legs * 2) / across;
      for (let each = 0; each < across; each++) for (const row of [0, 1]) if ((each + row) % 2) box("board", [0, 5.95 + row * 0.24, (each + 0.5) * wide - legs], [0.78, 0.24, wide]);
      // Where the lights are.
      box("dark", [-0.45, 7, 0], [0.4, 1.5, 6.4]);
    }),
    rock: make(({ ball }) => ball("stone", [0, 0.2, 0], 1.1, 4, 6)),
  };
}
/** Where the gantry's lights are: from its middle to the side, and how high. */
export const LIGHTS = [-2, 0, 2].map((z) => ({ x: -0.72, y: 7, z }));

/** A length of rail on both sides, all the way round: its face, its upper edge and its back. */
export const RAIL = [[0.06, 0.34], [0, 0.46], [0.06, 0.6], [0, 0.74], [0.05, 0.8], [0.13, 0.8], [0.13, 0.34]] as const;
/** A slice through the road: so far to the side, and whether it's still flat there. */
export const slice = (half: number) => [half, half + KERB, half + KERB + 0.35, half + VERGE + 1.6];
