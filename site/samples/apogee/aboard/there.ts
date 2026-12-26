import { chance } from "../chance.js";
import { LEVEL, buildLand, put, together } from "./land.js";
import { at, cross, minus, turned, unit, type Vec } from "./maths.js";
import { sculpt, type Mesh, type Sculptor } from "./mesh.js";
import { PAINT as P } from "./paints.js";
import { buildRock, smooth } from "./things.js";
import { worldOf } from "./worlds.js";

/* What's on the other worlds, and on the way to them. */

/** How many crystals and rocks go in one shape, each a part of its own. */
export const GEMS = 20;
export const ROCKS = 8;

/** Cut, not turned: every face is flat. From [how wide, how high] to the next, upwards. */
function facets(it: Sculptor, line: readonly (readonly [number, number])[], sides: number, [x, y, z]: Vec = [0, 0, 0]) {
  const corner = ([wide, high]: readonly [number, number], side: number): Vec => {
    const turn = (side / sides) * Math.PI * 2;
    return [x + wide * Math.sin(turn), y + high, z + wide * Math.cos(turn)];
  };
  line.slice(1).forEach((above, row) => {
    for (let side = 0; side < sides; side += 1) {
      const [a, b, c, d] = [corner(line[row], side), corner(line[row], side + 1), corner(above, side + 1), corner(above, side)];
      const out = unit(line[row][0] ? cross(minus(b, a), minus(d, a)) : cross(minus(c, a), minus(d, a)));
      it.sheet([a, b, c, d], out);
    }
  });
}
export function buildGems(): Mesh {
  const it = sculpt();
  for (let each = 0; each < GEMS; each += 1) {
    it.on(each, P.crystal);
    facets(it, [[0, -0.37], [0.165, -0.09], [0.165, 0.09], [0, 0.37]], 6);
  }
  return it.done();
}
export function buildRocks(): Mesh {
  const all = Array.from({ length: ROCKS }, (_, each) => {
    const rock = buildRock(each + 20, P.rock, 22);
    for (let row = 0; row < rock.kinds.length; row += 4) rock.kinds[row] = each;
    return rock;
  });
  return together(all);
}
/** Lit from inside, and wide enough for anyone. */
export function buildGate(): Mesh {
  const it = sculpt();
  const stood = turned(at(), "x", Math.PI / 2);
  it.on(0, P.enamel, stood).ring([0, 0, 0], 5.4, 0.2, 72);
  it.in(P.crystal, stood).ring([0, 0, 0], 5.16, 0.075, 72);
  for (let each = 0; each < 12; each += 1) {
    const turn = (each / 12) * Math.PI * 2;
    it.in(each % 3 ? P.metal : P.stripe, turned(at(5.4 * Math.sin(turn), 5.4 * Math.cos(turn), 0), "z", -turn)).box([0, 0, 0], [0.7, 0.56, 0.62], 0.1);
  }
  return it.done();
}

/** Somebody left it here. Its body, four wheels, and a head on a stalk that comes up when it's woken. */
export function buildRover(): Mesh {
  const it = sculpt();
  it.on(0, P.foil).box([0, 0.6, 0], [1.5, 0.26, 0.62], 0.06);
  it.in(P.enamel).box([0, 0.75, 0], [1.62, 0.07, 0.8], 0.03);
  it.in(P.cloth).box([-0.12, 0.85, 0], [0.52, 0.12, 0.52], 0.05).box([-0.44, 1.12, 0], [0.12, 0.56, 0.5], 0.05);
  it.in(P.stripe).box([0.5, 0.82, 0], [0.42, 0.12, 0.62], 0.04);
  it.in(P.metal).limb([0.38, 0.86, 0], [0.2, 1.22, 0], 0.025).limb([0.2, 1.22, -0.16], [0.2, 1.22, 0.16], 0.022);
  it.in(P.rubber).ball([0.2, 1.22, 0.17], 0.04, 12).ball([0.2, 1.22, -0.17], 0.04, 12);
  it.in(P.cells, turned(at(-0.98, 0.98, 0), "x", -Math.PI / 2)).sheet([[-0.34, -0.4, 0], [0.3, -0.4, 0], [0.3, 0.4, 0], [-0.34, 0.4, 0]], [0, 0, 1]);
  it.in(P.metal).box([-1, 0.955, 0], [0.7, 0.03, 0.86], 0.012).limb([-0.9, 0.7, 0], [-0.98, 0.95, 0], 0.03);
  for (const x of [-0.8, 0.8]) it.in(P.metal).limb([x * 0.7, 0.6, 0], [x, 0.36, 0], 0.045).limb([x, 0.36, -0.52], [x, 0.36, 0.52], 0.04);
  for (const x of [0.79]) for (const z of [-0.22, 0.22]) it.in(P.lamp).ball([x, 0.6, z], [0.03, 0.06, 0.06], 12);
  for (const [part, z] of [[1, -1], [2, -1], [3, 1], [4, 1]] as const) {
    // Turned about its own middle: where it goes is told as it's drawn.
    const wheel = turned(at(0, 0, 0), "x", Math.PI / 2);
    it.on(part, P.rubber, wheel).lathe([[0.26, -0.13], [0.33, -0.12], [0.36, -0.06], [0.36, 0.06], [0.33, 0.12], [0.26, 0.13]], { sides: 28 });
    it.in(P.metal, wheel).lathe([[0, 0.09], [0.26, 0.11]].map(([wide, high]) => [wide, high * z] as const), { sides: 28, inside: z > 0 });
    for (let spoke = 0; spoke < 6; spoke += 1) it.in(P.enamel, turned(at(0, 0, z * 0.115), "z", (spoke / 6) * Math.PI * 2)).box([0, 0.14, 0], [0.05, 0.22, 0.03], 0.01);
    for (let grip = 0; grip < 14; grip += 1) it.in(P.metal, turned(at(), "z", (grip / 14) * Math.PI * 2)).box([0, 0.36, 0], [0.045, 0.03, 0.22], 0.01, 2);
  }
  // Two round eyes, set a little apart.
  it.on(5, P.metal).limb([0, 0, 0], [0, 0.62, 0], 0.028);
  it.in(P.enamel).box([0, 0.72, 0], [0.18, 0.18, 0.4], 0.06);
  for (const z of [-0.1, 0.1]) {
    it.in(P.rubber, turned(at(0.08, 0.73, z), "z", -Math.PI / 2)).lathe([[0.075, 0], [0.085, 0.02], [0.085, 0.05], [0.07, 0.06]], { sides: 20 }).lid(0.045, 0.07, 20);
    it.in(P.teal).ball([0.115, 0.73, z], [0.02, 0.05, 0.05], 14);
    it.in(P.enamel).ball([0.13, 0.755, z + 0.015], 0.013, 8);
  }
  return it.done();
}
/** How each part of it stands: where, how far its wheels have turned, and how far up its head is. */
export const AXLE = { x: 0.8, y: 0.36, z: 0.52 };
export const STALK = { x: 0.62, y: 0.86 };

/** About as large as a melon, and all fur. The ears are a part of their own, one each. */
export function buildFriend(from: number): Mesh {
  const { hue, ears } = worldOf(from).friend ?? { hue: 0.1, ears: 0 };
  const it = sculpt();
  it.on(0, P.fur).ball([0, 0.27, 0], [0.27, 0.26, 0.25], 30).ball([0, 0.42, 0.02], [0.22, 0.2, 0.2], 26);
  for (const side of [-1, 1]) {
    it.in(P.fur).ball([side * 0.13, 0.03, 0.09], [0.085, 0.05, 0.13], 14).ball([side * 0.25, 0.26, 0.08], [0.06, 0.09, 0.06], 12);
    // Eyes a good deal larger than it needs, for the dark, and nearly all of them black.
    it.in(P.rubber).ball([side * 0.098, 0.445, 0.178], [0.062, 0.074, 0.04], 18);
    it.in(P.enamel).ball([side * 0.098 + 0.02, 0.474, 0.212], [0.02, 0.022, 0.012], 10).ball([side * 0.098 - 0.018, 0.42, 0.213], [0.009, 0.01, 0.006], 8);
  }
  it.in(P.red).ball([0, 0.372, 0.216], [0.03, 0.017, 0.014], 10);
  for (const [part, side] of [[1, -1], [2, 1]] as const) {
    it.on(part, P.fur);
    if (ears === 0) it.limb([0, 0, 0], [side * 0.05, 0.34, 0], 0.052, 0.036, 14).in(P.cloth).limb([side * 0.01, 0.05, 0.03], [side * 0.05, 0.31, 0.018], 0.03, 0.022, 10);
    else if (ears === 1) it.ball([side * 0.045, 0.05, 0], [0.105, 0.105, 0.05], 16).in(P.cloth).ball([side * 0.045, 0.05, 0.026], [0.066, 0.066, 0.034], 12);
    else it.limb([0, 0, 0], [side * 0.07, 0.24, 0], 0.017, 0.012, 8).in(P.crystal).ball([side * 0.075, 0.27, 0], 0.052, 14);
  }
  const mesh = it.done();
  for (let row = 0; row < mesh.kinds.length; row += 4) mesh.kinds[row + 2] = Math.round(hue * 255);
  return mesh;
}
/** Where its ears grow. */
export const EAR = { x: 0.1, y: 0.575 };

/** A pair of them, for wherever the air's thick enough: cloth on three ribs, each drawn from where it hangs. */
export function buildWings(): Mesh {
  const it = sculpt();
  const ribs: readonly Vec[][] = [[[0, 0, 0], [0.55, 0.3, -0.02], [1.75, 0.22, -0.1]], [[0, -0.06, 0], [0.5, -0.02, -0.08], [1.42, -0.36, -0.18]], [[0, -0.14, 0], [0.34, -0.32, -0.08], [0.74, -0.72, -0.16]]];
  for (const [part, side] of [[0, -1], [1, 1]] as const) {
    const on = ([x, y, z]: Vec): Vec => [side * x, y, z];
    it.on(part, P.enamel);
    for (const rib of ribs) it.limb(on(rib[0]), on(rib[1]), 0.022, 0.017, 8).limb(on(rib[1]), on(rib[2]), 0.017, 0.008, 8);
    for (const [row, [near, far]] of [[ribs[0], ribs[1]], [ribs[1], ribs[2]]].entries()) {
      it.in(row ? P.enamel : P.stripe);
      // Cut away between the tips, as a kite is.
      const mid = (a: Vec, b: Vec, share: number, pull = 1): Vec => [(a[0] + (b[0] - a[0]) * share) * pull, (a[1] + (b[1] - a[1]) * share) * pull, a[2] + (b[2] - a[2]) * share - 0.03];
      const grid = [0, 0.5, 1].map((down) => [mid(near[0], far[0], down), mid(near[1], far[1], down), mid(near[2], far[2], down, down === 0.5 ? 0.86 : 1)]);
      for (const over of [0, 1]) for (const along of [0, 1]) {
        const corners = [grid[over][along], grid[over][along + 1], grid[over + 1][along + 1], grid[over + 1][along]].map(on) as [Vec, Vec, Vec, Vec];
        it.sheet(side > 0 ? [corners[3], corners[2], corners[1], corners[0]] : corners, [0, 0, 1]);
      }
    }
  }
  return it.done();
}

/* ---- What doesn't move, in one piece with the ground ---- */
/** A stalk with a hat on. A metre high. */
function cap(lean: number): Mesh {
  const it = sculpt();
  it.on(0, P.leafy).limb([0, -0.06, 0], [lean * 0.3, 0.42, 0], 0.075, 0.055, 9).limb([lean * 0.3, 0.42, 0], [lean * 0.4, 0.78, 0], 0.055, 0.05, 9);
  const hat = [[0.06, 0.02], [0.34, -0.06], [0.43, -0.02], [0.42, 0.06], [0.33, 0.17], [0.18, 0.25], [0, 0.28]] as const;
  it.in(P.bloom, turned(at(lean * 0.4, 0.74, 0), "z", -lean * 0.3)).lathe(hat, { sides: 18 });
  return it.done();
}
/** Something that hasn't made up its mind which way to grow. */
function coil(turns: number): Mesh {
  const it = sculpt();
  it.on(0, P.leafy);
  const along = (share: number): Vec => {
    const curl = Math.max(0, share - 0.45) / 0.55;
    const turn = curl * Math.PI * 2 * turns;
    const wide = 0.24 * (1 - curl * 0.72);
    return [0.12 * Math.sin(share * 3) + (curl ? wide * Math.sin(turn) : 0), share < 0.45 ? share * 1.5 : 0.675 + 0.24 - wide * Math.cos(turn), 0];
  };
  for (let step = 0; step < 16; step += 1) it.limb(along(step / 16), along((step + 1) / 16), 0.06 * (1 - step / 22), 0.06 * (1 - (step + 1) / 22), 7);
  it.in(P.bloom).ball(along(1), 0.07, 12);
  return it.done();
}
/** Grown, not cut, and still it comes out straight. */
function spire(seed: number): Mesh {
  const it = sculpt();
  const luck = chance(seed);
  for (let each = 0; each < 5; each += 1) {
    const [round, out] = [each * 1.26 + luck(), each ? 0.16 : 0];
    const high = each ? luck.between(0.35, 0.7) : 1;
    it.on(0, P.bloom, turned(turned(at(out * Math.sin(round), 0, out * Math.cos(round)), "z", -out * 2.2 * Math.sin(round)), "x", out * 2.2 * Math.cos(round)));
    facets(it, [[0.1 * high + 0.02, -0.1], [0.11 * high + 0.02, high * 0.72], [0, high]], 6);
  }
  return it.done();
}
/** Flat on top, and hung with whatever it brought along from below. */
function slab(seed: number, wide: number): Mesh {
  const rock = buildRock(seed, P.rock, 28);
  const { points } = rock;
  for (let row = 0; row < points.length; row += 6) {
    const [x, y, z] = [points[row], points[row + 1], points[row + 2]];
    // Down from there it narrows to a point or two.
    points[row] = x * (wide / 2) * 1.08;
    points[row + 1] = y > -0.1 ? Math.min(0.02, y * 0.4) : -0.04 + (y + 0.1) * (0.75 + 0.4 * Math.sin(x * 5 + seed));
    points[row + 2] = z * 0.95;
  }
  smooth(rock);
  return rock;
}
/** Where something comes out of the ground: a low cone, and the dark in the middle of it. */
function mouth(): Mesh {
  const it = sculpt();
  it.on(0, P.rock).lathe([[1.7, -0.2], [1.25, 0.02], [0.9, 0.2], [0.68, 0.26], [0.55, 0.2], [0.5, -0.05]], { sides: 30 });
  it.in(P.rubber).lathe([[0.52, 0.03], [0, 0.03]], { sides: 24 });
  return it.done();
}

/** The whole of a world that's there to be walked on. */
export function buildWorld(index: number): Mesh {
  const { ground, shape, stones, vents, grows, look } = worldOf(index);
  if (!index) return buildLand(ground, 7, 230);
  const luck = chance(shape.seed * 7 + 1);
  const more: Mesh[] = [];
  stones.forEach(({ x, y, wide }, which) => more.push(put(slab(which + index, wide), x, y, -0.1, 1, 0, 1)));
  const hole = vents.length ? mouth() : null;
  if (hole) for (const x of vents) more.push(put(hole, x, ground(x), 0, 1, x, 1));
  const sorts = [[cap(0.4), cap(-0.2)], [coil(1.3), coil(1.8)], [spire(3), spire(8)]] as const;
  grows.forEach((many, sort) => {
    for (let each = 0; each < many; each += 1) {
      // The large ones stand back. A few small ones lean over whoever's looking.
      const near = each % 5 === 0;
      const z = near ? luck.between(1.6, 4.5) : -1.8 - 46 * luck() ** 1.7;
      const x = luck.between(-74, 74);
      if (Math.abs(x) < LEVEL && z > -11) continue;
      const size = near ? luck.between(0.35, 0.8) : luck.between(0.7, 1.5) + Math.max(0, -z - 6) * luck.between(0.03, 0.14);
      more.push(put(luck.of(sorts[sort]), x, ground(x, z) - 0.05, z, size, luck() * 6.28, luck.between(0.85, 1.25)));
    }
  });
  return buildLand(ground, shape.seed, look.how[2] > 0.3 ? 90 : 190, more);
}
