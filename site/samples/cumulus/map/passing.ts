/*
 * The weather over the whole map, half an hour at a time. Working out one of
 * those takes a few milliseconds, so they're done ahead while nothing else is
 * going on, and what's drawn is what lies between two of them.
 */
import { AHEAD } from "../model/ahead.js";
import { sunAt } from "../model/heavens.js";
import { ceil, floor, max, min, mix, ramp, sqrt } from "../model/maths.js";
import { lowsAt, overhead } from "../model/systems.js";
import { summer } from "../model/weather.js";
import type { Grid } from "./contours.js";
import type { Sight } from "./draw.js";

export const layers = ["rain", "cover", "u", "v", "pressure"] as const;
type Layer = (typeof layers)[number];
export type Passing = Record<Layer, Float32Array>;
const PART = 0.5;
/** Where it's worked out: a little more than what's in sight, and never many more than a thousand places. */
let grid = { across: 3, down: 3, step: 20, left: 0, top: 0 };
const blank = () => Object.fromEntries(layers.map((layer) => [layer, new Float32Array(grid.across * grid.down)])) as Passing;
let between: Passing;
/** Looks at another part of the map, or at the same one in another shape. */
export function lookAt({ left, top, width, height, scale }: Sight) {
  const [wide, high] = [width / scale, height / scale];
  const step = max(20, sqrt((wide * high) / 900));
  grid = { across: ceil(wide / step) + 3, down: ceil(high / step) + 3, step, left: left - step, top: top - step };
  known.clear();
  between = blank();
}

const known = new Map<number, Passing>();
function work(part: number): Passing {
  let page = known.get(part);
  if (page) return page;
  const at = part * PART;
  page = blank();
  const lows = lowsAt(at);
  const warmth = ramp(sunAt(at).high, 10, 50) * (0.35 + 0.65 * summer(at)) * 0.7;
  for (let index = 0; index < grid.across * grid.down; index++) {
    const over = overhead(lows, grid.left + (index % grid.across) * grid.step, grid.top + floor(index / grid.across) * grid.step, at, warmth);
    for (const layer of layers) page[layer][index] = over[layer];
  }
  if (known.size > 220) known.delete(known.keys().next().value!);
  known.set(part, page);
  return page;
}
/** Works out one more of what the rail's about to need. Says whether there was anything left to do. */
export function prepare(from: number): boolean {
  for (let part = floor(from / PART); part <= ceil((from + AHEAD) / PART); part++) {
    if (known.has(part)) continue;
    work(part);
    return true;
  }
  return false;
}
/** What passes at an hour. The same arrays every time: read them, and don't keep them. */
export function passingAt(at: number): Passing {
  const [one, other, share] = [work(floor(at / PART)), work(floor(at / PART) + 1), (at / PART) % 1];
  for (const layer of layers) {
    const [from, to, into] = [one[layer], other[layer], between[layer]];
    for (let index = 0; index < into.length; index++) into[index] = mix(from[index], to[index], share);
  }
  return between;
}
/** A value anywhere on the map. */
export function sample(values: Float32Array, x: number, y: number): number {
  const column = max(0, min(grid.across - 1.001, (x - grid.left) / grid.step));
  const row = max(0, min(grid.down - 1.001, (y - grid.top) / grid.step));
  const [c, r] = [floor(column), floor(row)];
  const [a, b] = [column - c, row - r];
  const at = r * grid.across + c;
  return (values[at] * (1 - a) + values[at + 1] * a) * (1 - b) + (values[at + grid.across] * (1 - a) + values[at + grid.across + 1] * a) * b;
}
/**
 * Spreads a layer over a picture of so many dots, each of them `every` pixels
 * across. Between the places that were worked out it's rounded off, so that a
 * cloud is round and not made of tiles.
 */
export function spreader({ left, top, scale }: Sight, every: number, wide: number, high: number): (values: Float32Array) => Float32Array {
  const { across, down, step } = grid;
  const shares = (count: number, from: number, most: number) => Array.from({ length: count }, (_, index) => {
    const at = (from + ((index + 0.5) * every) / scale) / step;
    const t = at - floor(at);
    const weights = [(1 - t) ** 3, 3 * t ** 3 - 6 * t ** 2 + 4, -3 * t ** 3 + 3 * t ** 2 + 3 * t + 1, t ** 3];
    return weights.map((weight, by) => [max(0, min(most - 1, floor(at) - 1 + by)), weight / 6] as const);
  });
  const [columns, rows] = [shares(wide, left - grid.left, across), shares(high, top - grid.top, down)];
  const [half, whole] = [new Float32Array(wide * down), new Float32Array(wide * high)];
  return (values) => {
    for (let row = 0; row < down; row++) for (let x = 0; x < wide; x++) {
      let sum = 0;
      for (const [column, weight] of columns[x]) sum += values[row * across + column] * weight;
      half[row * wide + x] = sum;
    }
    for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) {
      let sum = 0;
      for (const [row, weight] of rows[y]) sum += half[row * wide + x] * weight;
      whole[y * wide + x] = sum;
    }
    return whole;
  };
}
export const pressures = (passing: Passing): Grid => ({ ...grid, values: passing.pressure });
