/* Outlines: M, L, C, Q and Z with every number in its place, which is all Figma takes. */
import { round } from "./file.ts";

/** Every number of an outline, larger and moved. */
export function moved(d: string, by: number, dx = 0, dy = 0) {
  let at = 0;
  return d.replace(/[MLCQZ]|-?\d*\.?\d+(?:e-?\d+)?/gi, (one) => {
    if (/[a-z]/i.test(one[0]!)) {
      at = 0;
      return one;
    }
    return String(round(Number(one) * by + (at++ % 2 ? dy : dx)));
  });
}

/** As small as it can be round it: a curve's own ends, and not its handles. */
export function boundsOf(d: string) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  let [x, y] = [0, 0];
  const take = (px: number, py: number) => {
    [x0, y0, x1, y1] = [Math.min(x0, px), Math.min(y0, py), Math.max(x1, px), Math.max(y1, py)];
  };
  for (const [, letter, rest] of d.matchAll(/([MLCQZ])([^MLCQZ]*)/g)) {
    const n = (rest!.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number);
    const wide = letter === "C" ? 6 : letter === "Q" ? 4 : 2;
    for (let i = 0; i + wide <= n.length; i += wide) {
      const p = n.slice(i, i + wide);
      const [ex, ey] = [p[wide - 2]!, p[wide - 1]!];
      if (wide > 2) {
        const [c1x, c1y] = wide === 6 ? [p[0]!, p[1]!] : [x + (2 / 3) * (p[0]! - x), y + (2 / 3) * (p[1]! - y)];
        const [c2x, c2y] = wide === 6 ? [p[2]!, p[3]!] : [ex + (2 / 3) * (p[0]! - ex), ey + (2 / 3) * (p[1]! - ey)];
        for (const [axis, s, a, b, e] of [[0, x, c1x, c2x, ex], [1, y, c1y, c2y, ey]] as const) {
          // Where it turns back: the roots of its slope.
          const [qa, qb, qc] = [-s + 3 * a - 3 * b + e, 2 * (s - 2 * a + b), a - s];
          const root = Math.sqrt(Math.max(0, qb * qb - 4 * qa * qc));
          for (const t of Math.abs(qa) < 1e-9 ? [-qc / qb] : [(-qb + root) / (2 * qa), (-qb - root) / (2 * qa)]) {
            if (!(t > 0 && t < 1)) continue;
            const v = (1 - t) ** 3 * s + 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3 * e;
            if (axis) take(ex, v);
            else take(v, ey);
          }
        }
      }
      take(ex, ey);
      [x, y] = [ex, ey];
    }
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
