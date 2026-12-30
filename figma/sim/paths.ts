/*
 * Outlines: read, turned into the few commands Figma keeps, measured, moved
 * and stretched.
 */
import { no } from "./errors.ts";

/** One piece of an outline. Always absolute, and curves always cubic. */
export type Piece = { c: "M" | "L"; p: [number, number] } | { c: "C"; p: [number, number, number, number, number, number] } | { c: "Z"; p: [] };
export type Matrix = [a: number, b: number, c: number, d: number, e: number, f: number];

export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

export function times(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

export const at = (m: Matrix, x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

export function transformed(pieces: Piece[], m: Matrix): Piece[] {
  return pieces.map((piece) => {
    const p: number[] = [];
    for (let i = 0; i < piece.p.length; i += 2) p.push(...at(m, piece.p[i]!, piece.p[i + 1]!));
    return { c: piece.c, p } as Piece;
  });
}

const COUNT: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

/** The commands of an SVG path with their numbers, as they're written. */
function* commands(d: string): Generator<{ c: string; n: number[] }> {
  const token = /([a-zA-Z])|([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)/gi;
  let letter = "";
  let i = 0;
  const skip = () => {
    while (i < d.length && /[\s,]/.test(d[i]!)) i++;
  };
  const number = () => {
    skip();
    token.lastIndex = i;
    const found = token.exec(d);
    if (!found || found.index !== i || found[2] === undefined) throw new Error(`Expected a number at ${d.slice(i, i + 12)}`);
    i = token.lastIndex;
    return Number(found[2]);
  };
  // The two flags of an arc may be written without anything between them.
  const flag = () => {
    skip();
    const said = d[i];
    if (said !== "0" && said !== "1") return number();
    i++;
    return Number(said);
  };
  for (skip(); i < d.length; skip()) {
    if (/[a-z]/i.test(d[i]!)) letter = d[i++]!;
    else if (!letter || /z/i.test(letter)) throw new Error(`Expected a command at ${d.slice(i, i + 12)}`);
    const count = COUNT[letter.toUpperCase()];
    if (count === undefined) throw new Error(`Invalid command at ${letter}`);
    const n: number[] = [];
    for (let k = 0; k < count; k++) n.push(letter.toUpperCase() === "A" && (k === 3 || k === 4) ? flag() : number());
    yield { c: letter, n };
    // More numbers after a move are lines.
    if (letter === "M") letter = "L";
    else if (letter === "m") letter = "l";
  }
}

/** Any SVG path, in pieces. */
export function pieces(d: string): Piece[] {
  const out: Piece[] = [];
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  let cx = 0;
  let cy = 0;
  let last = "";
  const line = (nx: number, ny: number) => {
    out.push({ c: "L", p: [nx, ny] });
    x = nx;
    y = ny;
  };
  const curve = (a: number, b: number, c: number, e: number, nx: number, ny: number) => {
    out.push({ c: "C", p: [a, b, c, e, nx, ny] });
    x = nx;
    y = ny;
  };
  const quadratic = (qx: number, qy: number, nx: number, ny: number) => {
    curve(x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), nx + (2 / 3) * (qx - nx), ny + (2 / 3) * (qy - ny), nx, ny);
  };
  for (const { c, n } of commands(d)) {
    const C = c.toUpperCase();
    const dx = c === C ? 0 : x;
    const dy = c === C ? 0 : y;
    switch (C) {
      case "M":
        x = sx = n[0]! + dx;
        y = sy = n[1]! + dy;
        out.push({ c: "M", p: [x, y] });
        break;
      case "L":
        line(n[0]! + dx, n[1]! + dy);
        break;
      case "H":
        line(n[0]! + dx, y);
        break;
      case "V":
        line(x, n[0]! + dy);
        break;
      case "C":
        [cx, cy] = [n[2]! + dx, n[3]! + dy];
        curve(n[0]! + dx, n[1]! + dy, cx, cy, n[4]! + dx, n[5]! + dy);
        break;
      case "S": {
        const smooth = /[CS]/i.test(last);
        const [ax, ay] = smooth ? [2 * x - cx, 2 * y - cy] : [x, y];
        [cx, cy] = [n[0]! + dx, n[1]! + dy];
        curve(ax, ay, cx, cy, n[2]! + dx, n[3]! + dy);
        break;
      }
      case "Q":
        [cx, cy] = [n[0]! + dx, n[1]! + dy];
        quadratic(cx, cy, n[2]! + dx, n[3]! + dy);
        break;
      case "T":
        [cx, cy] = /[QT]/i.test(last) ? [2 * x - cx, 2 * y - cy] : [x, y];
        quadratic(cx, cy, n[0]! + dx, n[1]! + dy);
        break;
      case "A":
        for (const p of arc(x, y, n[0]!, n[1]!, n[2]!, n[3]!, n[4]!, n[5]! + dx, n[6]! + dy)) curve(...p);
        x = n[5]! + dx;
        y = n[6]! + dy;
        break;
      case "Z":
        out.push({ c: "Z", p: [] });
        x = sx;
        y = sy;
        break;
    }
    last = c;
  }
  return out;
}

/** An arc as curves of at most a quarter turn each. The sums are the SVG specification's, appendix B.2.4. */
function arc(x1: number, y1: number, rx: number, ry: number, turn: number, large: number, sweep: number, x2: number, y2: number): [number, number, number, number, number, number][] {
  if (!rx || !ry) return [[x1, y1, x2, y2, x2, y2]];
  if (x1 === x2 && y1 === y2) return [];
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  const phi = (turn * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const hx = (x1 - x2) / 2;
  const hy = (y1 - y2) / 2;
  const px = cos * hx + sin * hy;
  const py = -sin * hx + cos * hy;
  const over = (px * px) / (rx * rx) + (py * py) / (ry * ry);
  if (over > 1) {
    rx *= Math.sqrt(over);
    ry *= Math.sqrt(over);
  }
  const top = rx * rx * ry * ry - rx * rx * py * py - ry * ry * px * px;
  const f = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, top / (rx * rx * py * py + ry * ry * px * px)));
  const qx = (f * rx * py) / ry;
  const qy = (-f * ry * px) / rx;
  const ox = cos * qx - sin * qy + (x1 + x2) / 2;
  const oy = sin * qx + cos * qy + (y1 + y2) / 2;
  const from = Math.atan2((py - qy) / ry, (px - qx) / rx);
  let by = Math.atan2((-py - qy) / ry, (-px - qx) / rx) - from;
  if (sweep && by < 0) by += 2 * Math.PI;
  if (!sweep && by > 0) by -= 2 * Math.PI;
  const steps = Math.max(1, Math.ceil(Math.abs(by) / (Math.PI / 2) - 1e-9));
  const step = by / steps;
  const k = (4 / 3) * Math.tan(step / 4);
  const point = (u: number, v: number): [number, number] => [ox + cos * rx * u - sin * ry * v, oy + sin * rx * u + cos * ry * v];
  return Array.from({ length: steps }, (_, i) => {
    const a = from + i * step;
    const b = a + step;
    const end: [number, number] = i === steps - 1 ? [x2, y2] : point(Math.cos(b), Math.sin(b));
    return [...point(Math.cos(a) - k * Math.sin(a), Math.sin(a) + k * Math.cos(a)), ...point(Math.cos(b) + k * Math.sin(b), Math.sin(b) - k * Math.cos(b)), ...end];
  });
}

/** Four decimals are plenty, and the numbers stay readable. */
const say = (n: number) => String(Math.round(n * 1e4) / 1e4 || 0);

/** The only way Figma writes an outline: big letters, and one space between everything. [typings: VectorPath.data] */
export const written = (list: Piece[]) => list.map(({ c, p }) => [c, ...p.map(say)].join(" ")).join(" ");

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** How far the outline really goes: a curve turns back before its handles. */
export function bounds(lists: Piece[][]): Box {
  let [l, t, r, b] = [Infinity, Infinity, -Infinity, -Infinity];
  const add = (x: number, y: number) => {
    l = Math.min(l, x);
    r = Math.max(r, x);
    t = Math.min(t, y);
    b = Math.max(b, y);
  };
  for (const list of lists) {
    let [x, y] = [0, 0];
    for (const { c, p } of list) {
      if (c === "Z") continue;
      if (c === "C") {
        for (const v of [0, 1]) {
          const [p0, p1, p2, p3] = [v ? y : x, p[v]!, p[2 + v]!, p[4 + v]!];
          const a = -p0 + 3 * p1 - 3 * p2 + p3;
          const h = p0 - 2 * p1 + p2;
          const k = p1 - p0;
          const roots = Math.abs(a) < 1e-9 ? (Math.abs(h) < 1e-9 ? [] : [-k / (2 * h)]) : [1, -1].map((s) => (-h + s * Math.sqrt(h * h - a * k)) / a);
          for (const s of roots) {
            if (!(s > 0 && s < 1)) continue;
            const w = (q0: number, q1: number, q2: number, q3: number) => (1 - s) ** 3 * q0 + 3 * (1 - s) ** 2 * s * q1 + 3 * (1 - s) * s * s * q2 + s ** 3 * q3;
            add(w(x, p[0]!, p[2]!, p[4]!), w(y, p[1]!, p[3]!, p[5]!));
          }
        }
      }
      [x, y] = [p[p.length - 2]!, p[p.length - 1]!] as [number, number];
      add(x, y);
    }
  }
  return l === Infinity ? { x: 0, y: 0, width: 0, height: 0 } : { x: l, y: t, width: r - l, height: b - t };
}

export interface VectorPath {
  windingRule: "NONZERO" | "EVENODD" | "NONE";
  data: string;
}

/**
 * vectorPaths takes M, L, Q, C and Z and nothing else: no small letters, no H
 * or V, and no arcs. [typings: VectorPath.data] [notes: vectorPaths rejects
 * lowercase relative commands]
 */
export function checkedPath(data: string) {
  const bad = data.match(/[a-zA-Z]/g)?.find((letter) => !"MLQCZe".includes(letter));
  if (bad) no(`Failed to convert path. Invalid command at ${bad}`);
  try {
    return pieces(data);
  } catch (error) {
    return no(`Failed to convert path. ${(error as Error).message}`);
  }
}

interface Network {
  vertices: { x: number; y: number; strokeCap?: string; strokeJoin?: string; cornerRadius?: number }[];
  segments: { start: number; end: number; tangentStart: { x: number; y: number }; tangentEnd: { x: number; y: number } }[];
  regions: { windingRule: "NONZERO" | "EVENODD"; loops: number[][] }[];
}

/** The same outline as points and the lines between them. */
export function network(paths: VectorPath[]): Network {
  const out: Network = { vertices: [], segments: [], regions: [] };
  const vertex = (x: number, y: number) => out.vertices.push({ x, y }) - 1;
  for (const path of paths) {
    const loops: number[][] = [];
    let loop: number[] = [];
    let first = -1;
    let from = -1;
    const join = (to: number, a = { x: 0, y: 0 }, b = { x: 0, y: 0 }) => {
      loop.push(out.segments.push({ start: from, end: to, tangentStart: a, tangentEnd: b }) - 1);
      from = to;
    };
    const done = () => {
      if (loop.length) loops.push(loop);
      loop = [];
    };
    for (const { c, p } of pieces(path.data)) {
      if (c === "M") {
        done();
        first = from = vertex(p[0]!, p[1]!);
        continue;
      }
      const start = out.vertices[from]!;
      const isEnd = (x: number, y: number) => {
        const f = out.vertices[first]!;
        return Math.abs(f.x - x) < 1e-6 && Math.abs(f.y - y) < 1e-6 ? first : vertex(x, y);
      };
      if (c === "Z") {
        if (from !== first) join(first);
        done();
      } else if (c === "L") join(isEnd(p[0]!, p[1]!));
      else join(isEnd(p[4]!, p[5]!), { x: p[0]! - start.x, y: p[1]! - start.y }, { x: p[2]! - p[4]!, y: p[3]! - p[5]! });
    }
    done();
    if (path.windingRule !== "NONE" && loops.length) out.regions.push({ windingRule: path.windingRule, loops });
  }
  return out;
}

/** And back again. A region is one path; what no region has is drawn without a fill. */
export function fromNetwork(net: { vertices: readonly { x: number; y: number }[]; segments: readonly { start: number; end: number; tangentStart?: { x: number; y: number }; tangentEnd?: { x: number; y: number } }[]; regions?: readonly { windingRule: "NONZERO" | "EVENODD"; loops: readonly (readonly number[])[] }[] }): VectorPath[] {
  const used = new Set<number>();
  const draw = (list: readonly number[], close: boolean): Piece[] => {
    const out: Piece[] = [];
    let here = -1;
    list.forEach((index, i) => {
      used.add(index);
      const s = net.segments[index]!;
      const next = net.segments[list[(i + 1) % list.length]!]!;
      // A segment may be walked from its end.
      if (here < 0) here = list.length > 1 && (s.start === next.start || s.start === next.end) && !(s.end === next.start || s.end === next.end) ? s.end : s.start;
      const back = here === s.end && s.start !== s.end;
      const [from, to] = back ? [s.end, s.start] : [s.start, s.end];
      const [a, b] = back ? [s.tangentEnd, s.tangentStart] : [s.tangentStart, s.tangentEnd];
      const [p, q] = [net.vertices[from]!, net.vertices[to]!];
      if (!out.length) out.push({ c: "M", p: [p.x, p.y] });
      const curved = [a, b].some((t) => t && (t.x || t.y));
      if (curved) out.push({ c: "C", p: [p.x + (a?.x ?? 0), p.y + (a?.y ?? 0), q.x + (b?.x ?? 0), q.y + (b?.y ?? 0), q.x, q.y] });
      else out.push({ c: "L", p: [q.x, q.y] });
      here = to;
    });
    if (close) out.push({ c: "Z", p: [] });
    return out;
  };
  const paths: VectorPath[] = (net.regions ?? []).map((region) => ({ windingRule: region.windingRule, data: written(region.loops.flatMap((loop) => draw(loop, true))) }));
  const rest = net.segments.map((_, i) => i).filter((i) => !used.has(i));
  if (rest.length) paths.push({ windingRule: "NONE", data: written(rest.flatMap((i) => draw([i], false))) });
  return paths;
}

/** A rectangle with its corners, going round from the top left. */
export function rectangle(w: number, h: number, [tl, tr, br, bl]: [number, number, number, number], x = 0, y = 0): Piece[] {
  const most = Math.min(1, w / Math.max(tl + tr, 1e-9), h / Math.max(tr + br, 1e-9), w / Math.max(br + bl, 1e-9), h / Math.max(bl + tl, 1e-9));
  [tl, tr, br, bl] = [tl * most, tr * most, br * most, bl * most];
  const k = 0.5522847498;
  const out: Piece[] = [{ c: "M", p: [x + tl, y] }];
  const line = (px: number, py: number) => out.push({ c: "L", p: [px, py] });
  const corner = (r: number, ax: number, ay: number, bx: number, by: number, ex: number, ey: number) => {
    if (r > 0) out.push({ c: "C", p: [ax, ay, bx, by, ex, ey] });
  };
  line(x + w - tr, y);
  corner(tr, x + w - tr + tr * k, y, x + w, y + tr - tr * k, x + w, y + tr);
  line(x + w, y + h - br);
  corner(br, x + w, y + h - br + br * k, x + w - br + br * k, y + h, x + w - br, y + h);
  line(x + bl, y + h);
  corner(bl, x + bl - bl * k, y + h, x, y + h - bl + bl * k, x, y + h - bl);
  line(x, y + tl);
  corner(tl, x, y + tl - tl * k, x + tl - tl * k, y, x + tl, y);
  out.push({ c: "Z", p: [] });
  return out;
}

/** An ellipse, or the part of one an arc says: from where to where, and how much of the middle is left out. */
export function ellipse(w: number, h: number, from = 0, to = 2 * Math.PI, hole = 0): Piece[] {
  const [rx, ry] = [w / 2, h / 2];
  const whole = Math.abs(to - from) >= 2 * Math.PI - 1e-6;
  const point = (angle: number, r: number): [number, number] => [rx + rx * r * Math.cos(angle), ry + ry * r * Math.sin(angle)];
  const run = (a: number, b: number, r: number): Piece[] => {
    const steps = Math.max(1, Math.ceil(Math.abs(b - a) / (Math.PI / 2) - 1e-9));
    const step = (b - a) / steps;
    const k = (4 / 3) * Math.tan(step / 4);
    return Array.from({ length: steps }, (_, i) => {
      const s = a + i * step;
      const e = s + step;
      const [ps, pe] = [point(s, r), point(e, r)];
      return { c: "C", p: [ps[0] - rx * r * k * Math.sin(s), ps[1] + ry * r * k * Math.cos(s), pe[0] + rx * r * k * Math.sin(e), pe[1] - ry * r * k * Math.cos(e), pe[0], pe[1]] };
    });
  };
  const out: Piece[] = [{ c: "M", p: point(from, 1) }, ...run(from, to, 1)];
  if (whole) {
    out.push({ c: "Z", p: [] });
    if (hole > 0) out.push({ c: "M", p: point(to, hole) }, ...run(to, from, hole), { c: "Z", p: [] });
    return out;
  }
  out.push({ c: "L", p: hole > 0 ? point(to, hole) : [rx, ry] });
  if (hole > 0) out.push(...run(to, from, hole));
  out.push({ c: "Z", p: [] });
  return out;
}

/** A star, or with one radius a polygon, standing on its foot. */
export function star(w: number, h: number, points: number, inner: number | null): Piece[] {
  const count = inner === null ? points : points * 2;
  const out: Piece[] = [];
  for (let i = 0; i < count; i++) {
    const r = inner !== null && i % 2 ? inner : 1;
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / count;
    out.push({ c: i ? "L" : "M", p: [w / 2 + (w / 2) * r * Math.cos(angle), h / 2 + (h / 2) * r * Math.sin(angle)] });
  }
  out.push({ c: "Z", p: [] });
  return out;
}
