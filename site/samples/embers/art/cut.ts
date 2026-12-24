/* Outlines, as the pieces of an svg path. */
export type Point = readonly [x: number, y: number];

const round = (value: number) => Math.round(value * 10) / 10;
const at = ([x, y]: Point) => `${round(x)} ${round(y)}`;
/** Straight cuts from point to point, closed. */
export const flat = (...points: Point[]) => `M${points.map(at).join("L")}Z`;
export const oval = (x: number, y: number, wide: number, high = wide, turn = 0) => {
  const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  return `M${at([x - wide * cos, y - wide * sin])}A${wide} ${high} ${turn} 1 1 ${at([x + wide * cos, y + wide * sin])}A${wide} ${high} ${turn} 1 1 ${at([x - wide * cos, y - wide * sin])}Z`;
};
/** Something long through several points, as thick at each end as it's told: an antler, a leg, a twig. */
export function limb(points: Point[], from: number, to = from * 0.35): string {
  // As many points again between them, so that it bends instead of breaking.
  const soft: Point[] = [];
  for (let index = 0; index < points.length - 1; index++) {
    const [a, b, c, d] = [points[Math.max(0, index - 1)], points[index], points[index + 1], points[Math.min(points.length - 1, index + 2)]];
    for (let part = 0; part < 1; part += 0.2) {
      const along = (axis: 0 | 1) => 0.5 * (2 * b[axis] + (c[axis] - a[axis]) * part + (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * part ** 2 + (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * part ** 3);
      soft.push([along(0), along(1)]);
    }
  }
  soft.push(points[points.length - 1]);
  const side = (sign: 1 | -1) => soft.map((point, index): Point => {
    const [before, after] = [soft[Math.max(0, index - 1)], soft[Math.min(soft.length - 1, index + 1)]];
    const [across, down] = [after[0] - before[0], after[1] - before[1]];
    const half = ((from + ((to - from) * index) / (soft.length - 1)) / 2) * sign;
    const long = Math.hypot(across, down) || 1;
    return [point[0] - (down / long) * half, point[1] + (across / long) * half];
  });
  return flat(...side(1), ...side(-1).reverse());
}
/** A tongue of flame, or a leaf: from its foot to its tip, leaning by `lean`. */
export function flame(x: number, y: number, wide: number, high: number, lean = 0): string {
  const to = (across: number, up: number, part: number) => at([x + wide * across + lean * part, y - high * up]);
  return `M${at([x, y])}C${to(-1.05, 0.05, 0)} ${to(-0.8, 0.46, 0)} ${to(-0.12, 0.7, 0.4)}C${to(0.02, 0.8, 0.6)} ${to(-0.05, 0.92, 0.9)} ${to(0, 1, 1)}C${to(0.3, 0.78, 0.9)} ${to(0.72, 0.52, 0.35)} ${to(0.72, 0.28, 0)}C${to(0.72, 0.1, 0)} ${to(0.36, 0, 0)} ${at([x, y])}Z`;
}
