import { chance } from "../chance.js";
import { ease } from "./maths.js";
import type { Mesh } from "./mesh.js";
import { PAINT as P } from "./paints.js";
import { buildRock, smooth } from "./things.js";

/* The ground up there: how high it is wherever anyone asks, and the same ground to look at. What you walk on is the line along its middle. */

/** Where there's room to come down, on both sides of nought. */
export const LEVEL = 19;
/** How far you can walk. */
export const FAR = 76;
/** The rise the flag goes on, and the thing somebody left. */
export const RISE = 33;
export const PROBE = -47;

const holes = (() => {
  const luck = chance(20);
  // The large ones are where they are on purpose: something to go down into, and something to look at.
  const chosen: [x: number, z: number, wide: number][] = [[-31, -1, 6.5], [58, 1.5, 9], [-66, -6, 11], [16, -26, 9], [-22, -44, 17], [52, -62, 26], [-78, -84, 34]];
  const many = Array.from({ length: 150 }, (): [number, number, number] => [luck.between(-150, 150), luck.between(-150, 22), 0.5 + 3.6 * luck() ** 3]);
  // One after another in a row of numbers: every point of the ground asks all of them.
  return Float64Array.from([...chosen, ...many.filter(([x, z, wide]) => Math.abs(x) - wide > LEVEL || z < -14 - wide)].flat());
})();
const wave = (x: number, z: number, long: number, turn: number) => Math.sin((x * Math.cos(turn) + z * Math.sin(turn)) / long + turn * 5);

/** Metres above where she comes down. */
export function ground(x: number, z = 0): number {
  const near = Math.hypot(x, z * 0.8);
  let high = (0.5 * wave(x, z, 9, 0.7) + 0.7 * wave(x, z, 17, 2.1) + 0.28 * wave(x, z, 4.6, 1.3)) * ease(near, 12, 40);
  high += 3.1 * Math.exp(-(((x - RISE) / 9) ** 2) - ((z + 2) / 13) ** 2);
  // Hills all round, worn smooth.
  high += 34 * ease(-z, 70, 210) * (0.55 + 0.25 * wave(x, z, 46, 0.4) + 0.2 * wave(x, z, 23, 1.9));
  for (let hole = 0; hole < holes.length; hole += 3) {
    const wide = holes[hole + 2];
    const dx = x - holes[hole];
    if (dx > wide * 2.1 || dx < wide * -2.1) continue;
    const dz = z - holes[hole + 1];
    const off = Math.sqrt(dx * dx + dz * dz) / wide;
    high += wide * (0.09 * Math.exp(-(((off - 1.02) / 0.32) ** 2)) - 0.29 * (1 - ease(off, 0.12, 1.04)));
  }
  return high;
}

/** All of it that can be seen, finest where you walk, with stones on it. */
export function buildLand(): Mesh {
  const across = [...away(0.45, 190, 260, 26).reverse().map((x) => -x), 0, ...away(0.45, 190, 260, 26)];
  const deep = [...away(0.4, 24, 64, 20).reverse(), 0, ...away(0.4, 24, 300, 56).map((z) => -z)];
  const [wide, many] = [across.length, across.length * deep.length];
  // Written where it goes at once: there are sixty thousand of them, and a phone waits for each.
  const land: Mesh = { points: new Float32Array(many * 6), kinds: new Uint8Array(many * 4), index: new Uint32Array((wide - 1) * (deep.length - 1) * 6) };
  let face = 0;
  deep.forEach((z, row) => across.forEach((x, side) => {
    const here = row * wide + side;
    land.points[here * 6] = x;
    land.points[here * 6 + 1] = ground(x, z);
    land.points[here * 6 + 2] = z;
    land.kinds[here * 4 + 1] = P.ground;
    if (!row || !side) return;
    land.index.set([here - wide - 1, here - wide, here, here - wide - 1, here, here - 1], face);
    face += 6;
  }));
  smooth(land);

  const luck = chance(7);
  const shapes = [1, 2, 3, 4].map((seed) => buildRock(seed, P.rock, 14));
  const stones: Mesh[] = [land];
  for (let stone = 0; stone < 230; stone += 1) {
    const [x, z] = [luck.between(-95, 95), luck.between(-60, 7)];
    const size = 0.05 + 0.5 * luck() ** 4 + (z < -16 ? 0.9 * luck() ** 6 : 0);
    // None where she comes down, and none in the way of your feet.
    if (Math.abs(z) < 0.55 + size || (Math.abs(x) < LEVEL && Math.abs(z) < 8 && size > 0.14)) continue;
    stones.push(put(luck.of(shapes), x, ground(x, z) - size * 0.22, z, size, luck() * 6.28, 0.6 + 0.4 * luck()));
  }
  return together(stones);
}
/** Evenly at first, and then in longer and longer steps until it's far enough. */
function away(step: number, many: number, far: number, more: number) {
  const even = Array.from({ length: many }, (_, index) => (index + 1) * step);
  const from = many * step;
  // Each step is as much longer than the last as it takes to get there in so many.
  let [low, high] = [1, 3];
  for (let round = 0; round < 40; round += 1) {
    const grows = (low + high) / 2;
    if (from + (step * grows * (grows ** more - 1)) / (grows - 1) > far) high = grows;
    else low = grows;
  }
  let [now, long] = [from, step];
  return [...even, ...Array.from({ length: more }, () => (now += long *= low))];
}
function put({ points, kinds, index }: Mesh, x: number, y: number, z: number, size: number, turn: number, flat: number): Mesh {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const out = points.slice();
  for (let row = 0; row < out.length; row += 6) {
    const [a, b, d, i, j, k] = points.subarray(row, row + 6);
    out.set([x + (a * c + d * s) * size, y + b * size * flat, z + (d * c - a * s) * size, i * c + k * s, j, k * c - i * s], row);
  }
  return { points: out, kinds, index };
}
function together(all: Mesh[]): Mesh {
  const [points, kinds, index] = [new Float32Array(all.reduce((sum, each) => sum + each.points.length, 0)), new Uint8Array(all.reduce((sum, each) => sum + each.kinds.length, 0)), new Uint32Array(all.reduce((sum, each) => sum + each.index.length, 0))];
  let [point, face] = [0, 0];
  for (const each of all) {
    points.set(each.points, point * 6);
    kinds.set(each.kinds, point * 4);
    index.set(each.index.map((row) => row + point), face);
    point += each.kinds.length / 4;
    face += each.index.length;
  }
  return { points, kinds, index };
}
