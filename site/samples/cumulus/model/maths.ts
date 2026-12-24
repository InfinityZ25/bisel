/* The few sums everything here is made of. */
export const { abs, acos, atan2, asin, ceil, cos, exp, floor, hypot, max, min, PI, pow, round, sin, sqrt, tan } = Math;
export const TURN = PI * 2;
export const rad = PI / 180;
export const between = (value: number, low: number, high: number) => max(low, min(value, high));
export const mix = (from: number, to: number, share: number) => from + (to - from) * share;
/** From 0 to 1 as the value goes from one edge to the other, whichever is higher, easing at both. */
export const ramp = (value: number, from: number, to: number) => {
  const share = between((value - from) / (to - from), 0, 1);
  return share * share * (3 - 2 * share);
};
export const around = (value: number, whole: number) => ((value % whole) + whole) % whole;

/** A die that always falls the same way for the same two numbers: from 0 up to 1. */
export const dice = (one: number, other = 0) => {
  let mixed = Math.imul(one | 0, 0x27d4eb2d) ^ Math.imul((other | 0) + 0x165667b1, 0x9e3779b1);
  mixed = Math.imul(mixed ^ (mixed >>> 15), 0x85ebca6b);
  mixed = Math.imul(mixed ^ (mixed >>> 13), 0xc2b2ae35);
  return ((mixed ^ (mixed >>> 16)) >>> 0) / 4294967296;
};
const ease = (share: number) => share * share * (3 - 2 * share);
/** A line that wanders between 0 and 1, about once every unit. */
export const wander = (at: number, salt: number) => {
  const from = floor(at);
  return mix(dice(from, salt), dice(from + 1, salt), ease(at - from));
};
/** The same over a plane: patches about a unit across. */
export const patches = (x: number, y: number, salt: number) => {
  const [left, top] = [floor(x), floor(y)];
  const [across, down] = [ease(x - left), ease(y - top)];
  const at = (one: number, other: number) => dice(left + one + (top + other) * 7919, salt);
  return mix(mix(at(0, 0), at(1, 0), across), mix(at(0, 1), at(1, 1), across), down);
};
