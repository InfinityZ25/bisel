/*
 * The car's own shape: a dozen measurements along its length, and the cross
 * section that goes through them. In metres, with x forward from its tail, y up
 * and z to its right. Doors, bonnet and boot aren't separate things here: they're
 * parts of the same skin, and the shader knows which part is whose.
 */
export const LONG = 4.5;
export const WHEELS = { rear: 0.86, front: 3.68, high: 0.355, grown: 1.06, out: 0.83 };

type Line = [x: number, value: number][];
/** The top of it down the middle, the shoulder, the ground side, half as wide as it is at the shoulder, and at the edge of the roof. */
const top: Line = [[0, 0.7], [0.05, 0.88], [0.14, 1.0], [0.45, 1.13], [0.95, 1.315], [1.5, 1.415], [2, 1.44], [2.45, 1.41], [2.9, 1.265], [3.3, 1.06], [3.48, 0.985], [3.85, 0.915], [4.15, 0.83], [4.35, 0.735], [4.46, 0.63], [4.5, 0.54]];
const belt: Line = [[0, 0.64], [0.05, 0.82], [0.14, 0.925], [0.5, 0.965], [1.2, 0.955], [2.2, 0.925], [3, 0.9], [3.5, 0.875], [3.9, 0.82], [4.2, 0.735], [4.38, 0.64], [4.5, 0.5]];
const sill: Line = [[0, 0.44], [0.08, 0.33], [0.4, 0.235], [1.4, 0.2], [3, 0.2], [4, 0.215], [4.35, 0.25], [4.5, 0.36]];
const wide: Line = [[0, 0.66], [0.06, 0.78], [0.2, 0.865], [0.6, 0.93], [1.1, 0.945], [2.2, 0.93], [3.2, 0.94], [3.75, 0.925], [4.1, 0.85], [4.3, 0.745], [4.43, 0.6], [4.5, 0.46]];
const roof: Line = [[0, 0.56], [0.06, 0.66], [0.2, 0.7], [0.6, 0.66], [1.2, 0.625], [2.2, 0.61], [2.8, 0.635], [3.2, 0.7], [3.5, 0.745], [3.9, 0.72], [4.2, 0.62], [4.4, 0.46], [4.5, 0.32]];

/** Through every point, and never past one. */
function along(line: Line, x: number): number {
  const after = Math.max(1, line.findIndex(([at]) => at >= x));
  const [[x0, y0], [x1, y1]] = [line[after - 1], line[after]];
  const slope = (one: number, other: number) => (line[other] && line[one] ? (line[other][1] - line[one][1]) / (line[other][0] - line[one][0]) : null);
  const middle = slope(after - 1, after)!;
  const tangent = (beside: number | null) => (beside === null ? middle : beside * middle <= 0 ? 0 : (2 * beside * middle) / (beside + middle));
  const [m0, m1] = [tangent(slope(after - 2, after - 1)), tangent(slope(after, after + 1))];
  const [t, long] = [(x - x0) / (x1 - x0), x1 - x0];
  return (2 * t ** 3 - 3 * t ** 2 + 1) * y0 + (t ** 3 - 2 * t ** 2 + t) * long * m0 + (-2 * t ** 3 + 3 * t ** 2) * y1 + (t ** 3 - t ** 2) * long * m1;
}
export const measures = (x: number) => ({ top: along(top, x), belt: along(belt, x), sill: along(sill, x), wide: along(wide, x), roof: along(roof, x) });

/** Half a slice through it at x, from under it to the middle of its roof: eight corners that a curve goes through. Between 5 and 6 are the side windows, over 6 the roof. */
function corners(x: number): [z: number, y: number][] {
  const { top, belt, sill, wide, roof } = measures(x);
  const high = belt - sill;
  const crown = Math.min(0.055, (top - belt) * 0.42);
  return [[0, sill], [wide * 0.84, sill], [wide * 0.95, sill + high * 0.14], [wide, sill + high * 0.55], [wide * 0.988, belt - high * 0.13], [wide * 0.945, belt], [roof, top - crown], [0, top]];
}
const EACH = 6;
const curve = (points: [number, number][], s: number): [number, number] => {
  const index = Math.min(points.length - 2, Math.floor(s));
  const t = s - index;
  const at = (which: number): [number, number] => (which < 0 ? [-points[1][0], points[1][1]] : which >= points.length ? [-points.at(-2)![0], points.at(-2)![1]] : points[which]);
  const [a, b, c, d] = [at(index - 1), at(index), at(index + 1), at(index + 2)];
  // Not as round as it might be: a car has shoulders.
  const pull = [0.32, 0.42, 0.45, 0.45, 0.34, 0.2, 0.34][index];
  return [0, 1].map((axis) => {
    const [m0, m1] = [(c[axis] - a[axis]) * pull, (d[axis] - b[axis]) * pull];
    return (2 * t ** 3 - 3 * t ** 2 + 1) * b[axis] + (t ** 3 - 2 * t ** 2 + t) * m0 + (-2 * t ** 3 + 3 * t ** 2) * c[axis] + (t ** 3 - t ** 2) * m1;
  }) as [number, number];
};

/** Position, normal, and where on the slice it is: seven numbers a corner. */
export type Mesh = { points: Float32Array; faces: Uint16Array };
/** A surface from a grid of points, with its normals worked out from its neighbours. */
function weave(rows: number, columns: number, at: (row: number, column: number) => [x: number, y: number, z: number, s: number]): Mesh {
  const grid = Array.from({ length: rows * columns }, (_, index) => at(Math.floor(index / columns), index % columns));
  const points = new Float32Array(rows * columns * 7);
  const one = (row: number, column: number) => grid[Math.min(rows - 1, Math.max(0, row)) * columns + Math.min(columns - 1, Math.max(0, column))];
  grid.forEach(([x, y, z, s], index) => {
    const [row, column] = [Math.floor(index / columns), index % columns];
    const [a, b, c, d] = [one(row + 1, column), one(row - 1, column), one(row, column + 1), one(row, column - 1)];
    const [ux, uy, uz, vx, vy, vz] = [a[0] - b[0], a[1] - b[1], a[2] - b[2], c[0] - d[0], c[1] - d[1], c[2] - d[2]];
    const normal = [vy * uz - vz * uy, vz * ux - vx * uz, vx * uy - vy * ux];
    const long = Math.hypot(...normal) || 1;
    points.set([x, y, z, normal[0] / long, normal[1] / long, normal[2] / long, s], index * 7);
  });
  const faces = new Uint16Array((rows - 1) * (columns - 1) * 6);
  let next = 0;
  for (let row = 0; row < rows - 1; row++) for (let column = 0; column < columns - 1; column++) {
    const corner = row * columns + column;
    faces.set([corner, corner + 1, corner + columns, corner + 1, corner + columns + 1, corner + columns], next);
    next += 6;
  }
  return { points, faces };
}

/** The whole skin, closed at both ends. */
export function skin(): Mesh {
  const stations = [0, 0.012, 0.03, 0.06, 0.1, 0.16, 0.24];
  for (let x = 0.32; x < 4.14; x += 0.075) stations.push(x);
  stations.push(4.16, 4.23, 4.3, 4.36, 4.41, 4.45, 4.475, 4.492, 4.5);
  const half = 7 * EACH;
  // Two more rows at either end, drawn in to a point.
  const rows = stations.length + 2;
  return weave(rows, half * 2 + 1, (row, column) => {
    const station = Math.min(stations.length - 1, Math.max(0, row - 1));
    const points = corners(stations[station]);
    const s = (half - Math.abs(column - half)) / EACH;
    const [z, y] = curve(points, Math.min(7, s));
    const side = column < half ? -1 : 1;
    const closing = row === 0 || row === rows - 1;
    const middle = (points[0][1] + points[7][1]) / 2;
    return closing ? [stations[station] + (row ? 0.01 : -0.01), middle + (y - middle) * 0.05, side * z * 0.05, s] : [stations[station], y, side * z, s];
  });
}
/** Anything that's a box with its corners taken off, or a drum: a ball, pushed out to its sides. */
export function pillow(square: number, rows = 14, columns = 20): Mesh {
  const push = (value: number, power: number) => Math.sign(value) * Math.abs(value) ** power;
  return weave(rows + 1, columns + 1, (row, column) => {
    const [up, round] = [(row / rows - 0.5) * Math.PI, (column / columns) * Math.PI * 2];
    const out = push(Math.cos(up), square);
    return [out * push(Math.cos(round), square), push(Math.sin(up), square), out * push(Math.sin(round), square), 0];
  });
}
/** A wheel lying on its axle: a tyre with round shoulders and a flat face. `s` is how far from the middle of the face, or 2 on the tread. */
export function wheel(): Mesh {
  const outline: [r: number, z: number, s: number][] = [[0, 0.085, 0], [0.12, 0.09, 0.36], [0.225, 0.1, 0.67], [0.236, 0.118, 0.7], [0.262, 0.125, 0.78], [0.3, 0.12, 0.9], [0.326, 0.1, 1], [0.335, 0.07, 1.5], [0.335, -0.07, 2], [0.3, -0.12, 2], [0, -0.12, 2]];
  return weave(outline.length, 41, (row, column) => {
    const [r, z, s] = outline[row];
    const angle = (column / 40) * Math.PI * 2;
    return [Math.cos(angle) * r, Math.sin(angle) * r, z, s];
  });
}
