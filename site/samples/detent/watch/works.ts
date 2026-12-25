/*
 * The escapement as shapes on a plane, and what they do to each other when they
 * touch. The wheel is at the middle, the fork's pivot above it, and the balance
 * above that. Angles are in degrees, as a watchmaker gives them.
 */
import { rad } from "../gl/matrix.js";
import type { Ring, Spot } from "../gl/shape.js";

export const TEETH = 15;
export const PITCH = 360 / TEETH;
const R = 40;
/** The pallets touch the wheel 60 degrees apart, where lines from the pivot only just graze it. */
const HALF = 30;
export const PIVOT: Spot = [0, R / Math.cos(rad(HALF))];
const ARM = R * Math.tan(rad(HALF));
/** The fork swings five degrees each way, from one pin to the other. */
export const SWING = 5;
const LOCK = 2;
const LEAN = 12;
/** For how many degrees of the fork a tooth pushes each stone before it lets go: a little short of the next lock. */
const PUSH = [6.85, 8.15];
const STONE = { wide: 4.4, long: 11 };
const HEEL = { back: 4.1, up: 1.4 };

export const FORK = 52;
/** The pin that reaches into the fork: as far out as makes 26 degrees of the balance into 5 of the fork. */
export const PIN = (() => {
  const t = Math.tan(rad(SWING));
  return (t * FORK) / (Math.sin(rad(26)) + t * Math.cos(rad(26)));
})();
export const BALANCE: Spot = [0, PIVOT[1] + FORK];

const turn = ([x, y]: Spot, about: Spot, degrees: number): Spot => {
  const c = Math.cos(rad(degrees));
  const s = Math.sin(rad(degrees));
  const [dx, dy] = [x - about[0], y - about[1]];
  return [about[0] + dx * c - dy * s, about[1] + dx * s + dy * c];
};
export const swung = (points: Ring, beta: number) => points.map((point) => turn(point, PIVOT, beta));

/** One tooth of the wheel, its tip at an angle. It leans back, so that only the tip ever locks. */
export function tooth(at: number): Ring {
  const spot = (r: number, back: number): Spot => [r * Math.cos(rad(at + back)), r * Math.sin(rad(at + back))];
  return [spot(29.6, 4.6), spot(32, 4.1), spot(35.6, 2.4), spot(R, 0), spot(R + HEEL.up, HEEL.back), spot(38.4, 5), spot(34.6, 6.9), spot(31.6, 9.6), spot(29.8, 13.6)];
}

/** The two stones with the fork at rest in the middle. */
function stone(at: number, push: number): Ring {
  const er: Spot = [Math.cos(rad(at)), Math.sin(rad(at))];
  // The way a tooth is going when it gets here.
  const et: Spot = [er[1], -er[0]];
  const step = (ARM * Math.PI) / 180;
  const high = R + (SWING - LOCK) * step;
  const low = high - (push * step - HEEL.up);
  const up: Spot = [er[0] * Math.cos(rad(LEAN)) + et[0] * Math.sin(rad(LEAN)), er[1] * Math.cos(rad(LEAN)) + et[1] * Math.sin(rad(LEAN))];
  const lock: Spot = [er[0] * high, er[1] * high];
  const leave: Spot = [er[0] * low + et[0] * STONE.wide, er[1] * low + et[1] * STONE.wide];
  return [lock, leave, [leave[0] + up[0] * STONE.long, leave[1] + up[1] * STONE.long], [lock[0] + up[0] * (STONE.long - 1.6), lock[1] + up[1] * (STONE.long - 1.6)]];
}
export const STONES: readonly Ring[] = [stone(90 + HALF, PUSH[0]), stone(90 - HALF, PUSH[1])];

const side = (a: Spot, b: Spot, p: Spot) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
function within(p: Spot, polygon: Ring) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, ay] = polygon[j];
    const [bx, by] = polygon[i];
    if (by > p[1] !== ay > p[1] && p[0] < ((ax - bx) * (p[1] - by)) / (ay - by) + bx) inside = !inside;
  }
  return inside;
}
/** Whether two shapes overlap. */
export function touching(one: Ring, other: Ring) {
  for (let i = 0; i < one.length; i++) {
    const [a, b] = [one[i], one[(i + 1) % one.length]];
    for (let j = 0; j < other.length; j++) {
      const [c, d] = [other[j], other[(j + 1) % other.length]];
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
    }
  }
  return within(one[0], other) || within(other[0], one);
}

/** Whether a stone is in the way of the wheel when it has gone `wheel` degrees on, clockwise. */
export function blocked(stoneIndex: number, beta: number, wheel: number) {
  const shape = swung(STONES[stoneIndex], beta);
  const middle = stoneIndex ? 90 - HALF : 90 + HALF;
  const past = (((middle + wheel) % PITCH) + PITCH) % PITCH;
  // Only the teeth on either side of the stone can reach it.
  for (const near of [-1, 0, 1, 2]) if (touching(tooth(middle - past + near * PITCH), shape)) return true;
  return false;
}

export const STEPS = 100;
export const betaOf = (step: number) => -SWING + (2 * SWING * step) / STEPS;

/**
 * For every place of the fork, from which angle to which each stone keeps the wheel out, within one
 * tooth. This is all the page needs to know of the shapes, and it takes a while: `table.ts` has it
 * worked out, and a test says when that's no longer true.
 */
export type Table = readonly (readonly (readonly [from: number, to: number] | null)[])[];
export function solve(): Table {
  const table: ([number, number] | null)[][] = [[], []];
  for (const index of [0, 1])
    for (let step = 0; step <= STEPS; step++) {
      const beta = betaOf(step);
      const count = 480;
      const hits = Array.from({ length: count }, (_, i) => blocked(index, beta, (i / count) * PITCH));
      if (!hits.includes(true)) {
        table[index].push(null);
        continue;
      }
      const edge = (free: number, hit: number) => {
        for (let i = 0; i < 14; i++) {
          const mid = (free + hit) / 2;
          if (blocked(index, beta, mid)) hit = mid;
          else free = mid;
        }
        return free;
      };
      const from = hits.findIndex((hit, i) => hit && !hits[(i + count - 1) % count]);
      let to = from;
      while (hits[(to + 1) % count]) to++;
      table[index].push([edge(((from - 1) / count) * PITCH, (from / count) * PITCH), edge(((to + 1) / count) * PITCH, (to / count) * PITCH)]);
    }
  return table;
}
