/* Outlines: M, L, C, Q and Z with every number in its place, which is all Figma takes. Whatever else SVG has is turned into those. */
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

const TAKES: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

/** Any outline of an SVG as Figma takes it: nothing relative, no arcs, a space between everything. */
export function simple(d: string): string {
  if (/^(?:[MLCQZ](?: -?\d*\.?\d+)* ?)+$/.test(d)) return d;
  const bits = d.match(/[a-zA-Z]|[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi) ?? [];
  const out: string[] = [];
  let [x, y, startX, startY, lastX, lastY, before] = [0, 0, 0, 0, 0, 0, ""];
  const add = (c: string, ...n: number[]) => void out.push([c, ...n.map((one) => round(one))].join(" "));
  for (let i = 0; i < bits.length; ) {
    let letter = bits[i++]!;
    if (!/[a-z]/i.test(letter)) throw new Error(`An outline begins with a letter, and this one doesn't: ${d.slice(0, 40)}`);
    const wide = TAKES[letter.toUpperCase()];
    if (wide === undefined) throw new Error(`“${letter}” isn't a command of an outline: ${d.slice(0, 40)}`);
    do {
      // The two flags of an arc may be written as one with what's after them.
      if (letter.toUpperCase() === "A") for (const at of [3, 4]) {
        const flag = bits[i + at]!;
        if (flag.length > 1 && /^[01]/.test(flag)) bits.splice(i + at, 1, flag[0]!, flag.slice(1));
      }
      const n = bits.slice(i, i + wide).map(Number);
      if (n.length < wide || n.some(Number.isNaN)) throw new Error(`There's a number missing after “${letter}”: ${d.slice(0, 40)}`);
      i += wide;
      const c = letter.toUpperCase();
      if (letter !== c) {
        if (c === "H") n[0]! += x;
        else if (c === "V") n[0]! += y;
        else if (c === "A") [n[5], n[6]] = [n[5]! + x, n[6]! + y];
        else n.forEach((one, k) => (n[k] = one + (k % 2 ? y : x)));
      }
      const mirrored = (of: string): [number, number] => (of.includes(before) && before ? [2 * x - lastX, 2 * y - lastY] : [x, y]);
      if (c === "Z") {
        out.push("Z");
        [x, y] = [startX, startY];
      } else if (c === "M" || c === "L") {
        add(c, n[0]!, n[1]!);
        [x, y] = [n[0]!, n[1]!];
        if (c === "M") {
          [startX, startY] = [x, y];
          // More numbers after a move are lines.
          letter = letter === "m" ? "l" : "L";
        }
      } else if (c === "H" || c === "V") {
        [x, y] = c === "H" ? [n[0]!, y] : [x, n[0]!];
        add("L", x, y);
      } else if (c === "A") {
        for (const p of bent(x, y, n as unknown as Bent)) add("C", ...p);
        [x, y] = [n[5]!, n[6]!];
      } else {
        const first = c === "S" ? mirrored("CS") : c === "T" ? mirrored("QT") : null;
        const p = first ? [...first, ...n] : n;
        add(c === "S" ? "C" : c === "T" ? "Q" : c, ...p);
        [lastX, lastY] = [p[p.length - 4]!, p[p.length - 3]!];
        [x, y] = [p[p.length - 2]!, p[p.length - 1]!];
      }
      before = c;
    } while (i < bits.length && !/[a-z]/i.test(bits[i]!) && wide);
  }
  return out.join(" ");
}

type Bent = [rx: number, ry: number, turn: number, large: number, sweep: number, x: number, y: number];
/** An arc as curves, a quarter of a turn each at the most. By the notes at the end of SVG's own description. */
function bent(x1: number, y1: number, [w, h, turn, large, sweep, x2, y2]: Bent): number[][] {
  let [rx, ry] = [Math.abs(w), Math.abs(h)];
  if (!rx || !ry) return [[x1, y1, x2, y2, x2, y2]];
  if (x1 === x2 && y1 === y2) return [];
  const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  const [dx, dy] = [(x1 - x2) / 2, (y1 - y2) / 2];
  const [px, py] = [cos * dx + sin * dy, -sin * dx + cos * dy];
  const over = (px / rx) ** 2 + (py / ry) ** 2;
  if (over > 1) [rx, ry] = [rx * Math.sqrt(over), ry * Math.sqrt(over)];
  const below = (rx * py) ** 2 + (ry * px) ** 2;
  const far = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, ((rx * ry) ** 2 - below) / below));
  const [qx, qy] = [(far * rx * py) / ry, (-far * ry * px) / rx];
  const [cx, cy] = [cos * qx - sin * qy + (x1 + x2) / 2, sin * qx + cos * qy + (y1 + y2) / 2];
  const from = Math.atan2((py - qy) / ry, (px - qx) / rx);
  let all = Math.atan2((-py - qy) / ry, (-px - qx) / rx) - from;
  if (sweep && all < 0) all += 2 * Math.PI;
  if (!sweep && all > 0) all -= 2 * Math.PI;
  const many = Math.max(1, Math.ceil(Math.abs(all) / (Math.PI / 2) - 1e-6));
  const step = all / many;
  const k = (4 / 3) * Math.tan(step / 4);
  const at = (u: number, v: number) => [cx + rx * u * cos - ry * v * sin, cy + rx * u * sin + ry * v * cos];
  return Array.from({ length: many }, (_, i) => {
    const [a, b] = [from + i * step, from + (i + 1) * step];
    const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
    return [...at(ca - k * sa, sa + k * ca), ...at(cb + k * sb, sb - k * cb), ...at(cb, sb)];
  });
}
