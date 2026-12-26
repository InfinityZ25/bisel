/* Where a thing is and which way up, as the graphics card wants it: sixteen numbers, a column at a time. Metres and radians. */

export type Vec = [x: number, y: number, z: number];
export type Mat = Float32Array;

export const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
export const mix = (one: number, other: number, share: number) => one + (other - one) * share;
export const blend = (one: Vec, other: Vec, share: number): Vec => [mix(one[0], other[0], share), mix(one[1], other[1], share), mix(one[2], other[2], share)];
/** From 0 to 1 on the way from one place to another, setting off and arriving gently. */
export const ease = (value: number, from: number, to: number) => {
  const share = between((value - from) / (to - from), 0, 1);
  return share * share * (3 - 2 * share);
};
/** How much of the way there is gone after so many seconds, for what always goes the same share of what's left. */
export const soon = (seconds: number, takes: number) => 1 - Math.exp(-seconds / takes);

export const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: Vec): Vec => {
  const long = Math.hypot(...a) || 1;
  return [a[0] / long, a[1] / long, a[2] / long];
};

export const at = (x = 0, y = 0, z = 0): Mat => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
export function times(a: Mat, b: Mat): Mat {
  const out = new Float32Array(16);
  for (let column = 0; column < 16; column += 4)
    for (let row = 0; row < 4; row += 1) out[column + row] = a[row] * b[column] + a[row + 4] * b[column + 1] + a[row + 8] * b[column + 2] + a[row + 12] * b[column + 3];
  return out;
}
/* Each of these goes on from where the one before left off: moved, then turned there, then moved along what's now its own way. */
export const moved = (from: Mat, x: number, y: number, z = 0) => times(from, at(x, y, z));
export function turned(from: Mat, axis: "x" | "y" | "z", angle: number): Mat {
  if (!angle) return from;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const turn = at();
  if (axis === "x") [turn[5], turn[6], turn[9], turn[10]] = [c, s, -s, c];
  else if (axis === "y") [turn[0], turn[2], turn[8], turn[10]] = [c, -s, s, c];
  else [turn[0], turn[1], turn[4], turn[5]] = [c, s, -s, c];
  return times(from, turn);
}
export const grown = (from: Mat, x: number, y = x, z = x): Mat => {
  const out = from.slice();
  for (let row = 0; row < 4; row += 1) (out[row] *= x), (out[row + 4] *= y), (out[row + 8] *= z);
  return out;
};
/** Standing at one place with its own up pointing at another. */
export function towards(from: Vec, to: Vec): Mat {
  const up = unit(minus(to, from));
  const side = unit(cross(Math.abs(up[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], up));
  const back = cross(side, up);
  return new Float32Array([...side, 0, ...up, 0, ...back, 0, ...from, 1]);
}
export const placed = (by: Mat, [x, y, z]: Vec): Vec => [by[0] * x + by[4] * y + by[8] * z + by[12], by[1] * x + by[5] * y + by[9] * z + by[13], by[2] * x + by[6] * y + by[10] * z + by[14]];
/** The other way round. Only for what's been moved and turned, never made larger. */
export function undone(by: Mat): Mat {
  const out = new Float32Array([by[0], by[4], by[8], 0, by[1], by[5], by[9], 0, by[2], by[6], by[10], 0, 0, 0, 0, 1]);
  out.set(placed(out, [-by[12], -by[13], -by[14]]), 12);
  return out;
}

/** Looking from one place at another: to the right, up, and back at whoever's looking. */
export function facing(eye: Vec, to: Vec, up: Vec = [0, 1, 0]): { right: Vec; up: Vec; back: Vec; view: Mat } {
  const back = unit(minus(eye, to));
  const right = unit(cross(up, back));
  const over = cross(back, right);
  return { right, up: over, back, view: undone(new Float32Array([...right, 0, ...over, 0, ...back, 0, ...eye, 1])) };
}
export function lens(high: number, aspect: number, near: number, far: number): Mat {
  const out = new Float32Array(16);
  Object.assign(out, { 0: 1 / (high * aspect), 5: 1 / high, 10: (far + near) / (near - far), 11: -1, 14: (2 * far * near) / (near - far) });
  return out;
}
/** As the sun sees it: from nowhere in particular, everything as large as it is. */
export function flat(half: number, deep: number): Mat {
  const out = at();
  Object.assign(out, { 0: 1 / half, 5: 1 / half, 10: -1 / deep });
  return out;
}
