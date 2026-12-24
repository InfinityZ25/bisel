/* As much of matrices as one car needs. Sixteen numbers, column by column. */
export type Matrix = Float32Array;
export const times = (a: Matrix, b: Matrix): Matrix => {
  const out = new Float32Array(16);
  for (let column = 0; column < 4; column++) for (let row = 0; row < 4; row++) for (let index = 0; index < 4; index++) out[column * 4 + row] += a[index * 4 + row] * b[column * 4 + index];
  return out;
};
export const move = (x: number, y: number, z: number) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
export const size = (x: number, y: number, z: number) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
/** Round one of the three axes. */
export function turn(axis: "x" | "y" | "z", angle: number): Matrix {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  if (axis === "x") return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
  if (axis === "y") return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
  return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}
/** About a point of its own. */
export const about = (x: number, y: number, z: number, axis: "x" | "y" | "z", angle: number) => times(times(move(x, y, z), turn(axis, angle)), move(-x, -y, -z));
export function lens(focal: number, aspect: number, near: number, far: number): Matrix {
  return new Float32Array([focal / aspect, 0, 0, 0, 0, focal, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
}
/** Where a point ends up: across and up from -1 to 1, and how far away. */
export const through = (m: Matrix, x: number, y: number, z: number) => {
  const w = m[3] * x + m[7] * y + m[11] * z + m[15];
  return { x: (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, y: (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, far: w };
};
