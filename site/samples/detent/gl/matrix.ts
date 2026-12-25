/* Sixteen figures, column after column, as the graphics card reads them. */
export type Matrix = readonly number[];
export type Point = readonly [number, number, number];
export const TURN = Math.PI * 2;
export const rad = (degrees: number) => (degrees * Math.PI) / 180;

export const times = (a: Matrix, b: Matrix): Matrix => {
  const out = new Array<number>(16);
  for (let column = 0; column < 4; column++) for (let row = 0; row < 4; row++) out[column * 4 + row] = a[row] * b[column * 4] + a[4 + row] * b[column * 4 + 1] + a[8 + row] * b[column * 4 + 2] + a[12 + row] * b[column * 4 + 3];
  return out;
};
export const move = (x: number, y: number, z = 0): Matrix => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
/** Turned about its own upright axis, and then put somewhere. */
export const spin = (angle: number, x = 0, y = 0, z = 0): Matrix => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, x, y, z, 1];
};
/** Three directions of its own, and where it is. */
export const pose = (x: Point, y: Point, z: Point, at: Point): Matrix => [...x, 0, ...y, 0, ...z, 0, ...at, 1];

/** From one place to another: what points up now points there, and is as long as it's far. `wide` is for what grows with it. */
export function along(from: Point, to: Point, long = 1): Matrix {
  const [dx, dy, dz] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const length = Math.hypot(dx, dy, dz) || 1;
  const z: Point = [dx / length, dy / length, dz / length];
  const flat = Math.hypot(z[1], z[2]) || 1;
  const y: Point = [0, z[2] / flat, -z[1] / flat];
  const x: Point = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]];
  const stretch = length / long;
  return pose(x, y, [z[0] * stretch, z[1] * stretch, z[2] * stretch], from);
}

export const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = ([x, y, z]: Point): Point => {
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
};
