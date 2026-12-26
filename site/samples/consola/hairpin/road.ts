/*
 * Three roads that come back to where they began. Each is a handful of places
 * it goes near, and everything else about it is worked out from those: where
 * its edges are, how far it leans, the quickest way round, and how fast that can
 * be driven. In metres, with x to the east, z to the south and y up. A heading of
 * 0 looks east, and more of it is to the right.
 */
import { BRAKES, GRIP } from "./feet.js";

export type RoadId = "lantern" | "harbour" | "pass";
export type Plan = {
  id: RoadId;
  name: string;
  about: string;
  hard: 1 | 2 | 3;
  /** Half as wide as it is. */
  half: number;
  /** Where it goes near, and how high. It begins at the first of them. */
  by: [x: number, z: number, y: number][];
};

export const plans: Plan[] = [
  {
    id: "lantern", name: "Lantern Way", about: "Wide bends, and a light every so often", hard: 1, half: 6.5,
    by: [[-40, 176, 5], [40, 178, 5], [120, 172, 5], [186, 140, 6], [206, 70, 8], [176, 10, 10], [122, -22, 11], [104, -76, 11], [132, -132, 10], [120, -186, 9], [50, -204, 8], [-24, -176, 7], [-58, -116, 6], [-112, -92, 6], [-176, -116, 6], [-214, -70, 6], [-206, 4, 5], [-160, 40, 5], [-150, 96, 5], [-176, 140, 5], [-130, 178, 5]],
  },
  {
    id: "harbour", name: "Pell Harbour", about: "Along the quay, round the light and back up", hard: 2, half: 6,
    by: [[60, 116, 4], [0, 122, 4], [-70, 118, 4], [-136, 126, 4], [-196, 154, 4], [-228, 150, 4], [-232, 118, 4], [-196, 88, 5], [-128, 66, 8], [-86, 26, 12], [-112, -26, 15], [-168, -50, 17], [-190, -104, 18], [-150, -152, 18], [-84, -150, 19], [-34, -112, 20], [22, -104, 20], [58, -146, 19], [112, -178, 17], [172, -150, 14], [180, -92, 11], [132, -52, 9], [120, -2, 7], [168, 34, 5], [186, 84, 4], [136, 114, 4]],
  },
  {
    id: "pass", name: "Tamsin Pass", about: "Up one side and down the other, all of it corners", hard: 3, half: 5.5,
    by: [[-20, 196, 6], [60, 200, 6], [140, 190, 7], [200, 150, 9], [214, 88, 13], [168, 58, 17], [96, 84, 21], [38, 104, 24], [6, 84, 26], [26, 54, 28], [92, 26, 31], [164, -2, 35], [196, -36, 38], [174, -66, 40], [104, -54, 43], [30, -26, 46], [-14, -44, 47], [-2, -84, 47], [52, -118, 45], [68, -168, 42], [20, -206, 38], [-56, -196, 33], [-92, -148, 29], [-150, -136, 26], [-206, -168, 23], [-234, -128, 20], [-206, -84, 17], [-138, -62, 15], [-108, -20, 13], [-146, 20, 11], [-210, 36, 9], [-226, 84, 8], [-178, 104, 7], [-116, 98, 7], [-92, 134, 6], [-120, 176, 6], [-86, 202, 6]],
  },
];
export const planOf = (id: string | undefined) => plans.find((plan) => plan.id === id);

export type Road = Plan & {
  /** How many places it's known at, and how far it is from one to the next. */
  count: number;
  step: number;
  long: number;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  /** Which way it goes there, as a heading, and as how far along each way. */
  heading: Float32Array;
  ahead: Float32Array;
  across: Float32Array;
  /** How steep, and how much it turns for each metre: to the right is more. */
  slope: Float32Array;
  bend: Float32Array;
  /** How much higher it is for each metre further to the right. */
  bank: Float32Array;
  /** The quickest way round: so far to the right of its middle, and how fast there. */
  line: Float32Array;
  pace: Float32Array;
};

/** Beside it there's a kerb, then grass, and where the grass ends a rail. */
export const KERB = 0.9;
export const VERGE = 5;
const STEP = 2;

const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
/** A round trip has no end: past the last is the first again. */
const round = (index: number, count: number) => ((index % count) + count) % count;

/** A curve that goes near all of them and never has a corner in it, however it's cut. */
function curve(by: Plan["by"], at: number, axis: 0 | 1 | 2) {
  const from = Math.floor(at);
  const t = at - from;
  const [a, b, c, d] = [-1, 0, 1, 2].map((next) => by[round(from + next, by.length)][axis]);
  return ((1 - t) ** 3 * a + (3 * t ** 3 - 6 * t ** 2 + 4) * b + (-3 * t ** 3 + 3 * t ** 2 + 3 * t + 1) * c + t ** 3 * d) / 6;
}

/** Each of them, somewhere between its neighbours. */
function soften(values: Float32Array, times: number) {
  let now = values;
  for (let turn = 0; turn < times; turn++) now = now.map((value, index) => (now[round(index - 1, now.length)] + value * 2 + now[round(index + 1, now.length)]) / 4);
  return now;
}

const laid = new Map<RoadId, Road>();
/** A road as it lies there. It's worked out once. */
export function lay(plan: Plan): Road {
  const kept = laid.get(plan.id);
  if (kept) return kept;
  const { by, half } = plan;
  // Finely first, to know how long it is, and then at even steps.
  const fine = Array.from({ length: by.length * 40 + 1 }, (_, index) => [0, 1, 2].map((axis) => curve(by, index / 40, axis as 0)));
  const far = [0];
  for (let index = 1; index < fine.length; index++) far.push(far[index - 1] + Math.hypot(fine[index][0] - fine[index - 1][0], fine[index][1] - fine[index - 1][1]));
  const long = far[far.length - 1];
  const count = Math.round(long / STEP);
  const step = long / count;
  const list = () => new Float32Array(count);
  const [x, y, z, heading, ahead, across, slope, bend] = Array.from({ length: 8 }, list);
  let after = 1;
  for (let index = 0; index < count; index++) {
    while (far[after] < index * step) after++;
    const share = (index * step - far[after - 1]) / (far[after] - far[after - 1]);
    [x[index], z[index], y[index]] = [0, 1, 2].map((axis) => fine[after - 1][axis] + (fine[after][axis] - fine[after - 1][axis]) * share);
  }
  const at = (index: number) => round(index, count);
  for (let index = 0; index < count; index++) {
    const [dx, dz] = [x[at(index + 1)] - x[at(index - 1)], z[at(index + 1)] - z[at(index - 1)]];
    const much = Math.hypot(dx, dz);
    [heading[index], ahead[index], across[index]] = [Math.atan2(dz, dx), dx / much, dz / much];
    slope[index] = (y[at(index + 1)] - y[at(index - 1)]) / much;
  }
  for (let index = 0; index < count; index++) bend[index] = turned(heading[at(index + 1)] - heading[at(index - 1)]) / (2 * step);
  const smooth = soften(bend, 4);
  // It leans into its bends, and less than it could: whoever stops there shouldn't slide off.
  const bank = soften(smooth.map((much) => between(-much * 2.6, -0.1, 0.1)), 12);
  const line = quickest(x, z, ahead, across, half - 1.5);
  const road: Road = { ...plan, count, step, long, x, y, z, heading, ahead, across, slope, bend: smooth, bank, line, pace: list() };
  road.pace = paceOf(road);
  laid.set(plan.id, road);
  return road;
}

/** The same turn, the short way round. */
export const turned = (angle: number) => angle - Math.PI * 2 * Math.round(angle / (Math.PI * 2));

/** Bent as little as it can be between its edges, as a steel rule would be: wide on the way in, close in the middle, and wide again on the way out. */
function quickest(x: Float32Array, z: Float32Array, ahead: Float32Array, across: Float32Array, room: number) {
  const count = x.length;
  const line = new Float32Array(count);
  const place = (index: number) => [x[index] - across[index] * line[index], z[index] + ahead[index] * line[index]];
  for (const reach of [16, 8, 4, 2]) for (let turn = 0; turn < 90; turn++) for (let index = 0; index < count; index++) {
    const [a, b, c, d] = [-2, -1, 1, 2].map((each) => place(round(index + each * reach, count)));
    const [now, next] = [place(index), [0, 1].map((axis) => (4 * (b[axis] + c[axis]) - a[axis] - d[axis]) / 6)];
    line[index] = between(line[index] + (-(next[0] - now[0]) * across[index] + (next[1] - now[1]) * ahead[index]) * 0.8, -room, room);
  }
  return soften(line, 6);
}

/** How fast each place on that line can be driven, knowing what comes after it. */
function paceOf({ x, z, ahead, across, line, count, step }: Road) {
  const at = (index: number) => round(index, count);
  const place = (index: number) => [x[index] - across[index] * line[index], z[index] + ahead[index] * line[index]];
  const pace = new Float32Array(count);
  for (let index = 0; index < count; index++) {
    const [a, b, c] = [place(at(index - 3)), place(index), place(at(index + 3))];
    const turn = Math.abs(turned(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]))) / (3 * step);
    pace[index] = Math.min(70, Math.sqrt((GRIP * 0.9) / Math.max(turn, 0.002)));
  }
  // Twice round, so that what's just after the start is known at the end.
  for (let index = count * 2; index > 0; index--) pace[at(index - 1)] = Math.min(pace[at(index - 1)], Math.sqrt(pace[at(index)] ** 2 + 2 * BRAKES * 0.62 * step));
  return pace;
}

export type Spot = { /** The place before it, and how far on from there it is, from 0 to 1. */ index: number; share: number; /** From the start, in metres, and to the right of the middle. */ at: number; side: number };
/** Where somebody is on it, looking no further than a little way from where they were. */
export function find({ x, z, ahead, across, count, step }: Road, px: number, pz: number, near: number, reach = 5): Spot {
  let [best, least] = [near, Infinity];
  for (let index = near - reach; index <= near + reach; index++) {
    const each = round(index, count);
    const off = (x[each] - px) ** 2 + (z[each] - pz) ** 2;
    if (off < least) [best, least] = [each, off];
  }
  const [dx, dz] = [px - x[best], pz - z[best]];
  const on = between((dx * ahead[best] + dz * across[best]) / step, -0.5, 0.5);
  const index = on < 0 ? round(best - 1, count) : best;
  return { index, share: on < 0 ? on + 1 : on, at: round((best + on) * step, count * step), side: -dx * across[best] + dz * ahead[best] };
}
/** Wherever that is, from anywhere. */
export const locate = (road: Road, px: number, pz: number) => find(road, px, pz, 0, road.count / 2);

/** One of its lists, so many metres from the start. */
export function along(road: Road, list: Float32Array, at: number) {
  const place = round(at / road.step, road.count);
  const index = Math.floor(place);
  return list[index] + (list[(index + 1) % road.count] - list[index]) * (place - index);
}
/** A place on it or beside it, and which way it goes there. */
export function placeAt(road: Road, at: number, side: number) {
  const place = round(at / road.step, road.count);
  const index = Math.floor(place);
  const next = (index + 1) % road.count;
  const share = place - index;
  const heading = road.heading[index] + turned(road.heading[next] - road.heading[index]) * share;
  const [cos, sin] = [Math.cos(heading), Math.sin(heading)];
  return { x: road.x[index] + (road.x[next] - road.x[index]) * share - sin * side, z: road.z[index] + (road.z[next] - road.z[index]) * share + cos * side, y: highAt(road, at, side), heading };
}
/** How far the ground beside it lies under its edge. */
export const drop = (beside: number) => (beside <= KERB ? 0 : beside < KERB + 0.3 ? (beside - KERB) * 0.2 : 0.06 + (beside - KERB - 0.3) * 0.12);
export const highAt = (road: Road, at: number, side: number) => along(road, road.y, at) + along(road, road.bank, at) * between(side, -road.half - KERB, road.half + KERB) - drop(Math.abs(side) - road.half);
