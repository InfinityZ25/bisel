import { at, minus, placed, times, towards, type Mat, type Vec } from "./maths.js";

/* What everything up there is made of: turned on a lathe, rounded at the edges, or drawn out between two points. Each part of it moves by itself, and each has its paint. */

export type Mesh = { /** Six numbers a point: where it is, and which way is out. */ points: Float32Array; /** Four a point: which part it belongs to, what it's painted with, and one or two things that paint wants to know. */ kinds: Uint8Array; index: Uint32Array };
export type Sculptor = ReturnType<typeof sculpt>;

/** Two faces that meet at less than this are one that bends. In radians. */
const CREASE = 0.7;

export function sculpt() {
  const points: number[] = [];
  const kinds: number[] = [];
  const index: number[] = [];
  let [part, paint] = [0, 0];
  let frame: Mat = at();

  const point = (where: Vec, out: Vec, more = 0) => {
    const turn: Vec = [frame[0] * out[0] + frame[4] * out[1] + frame[8] * out[2], frame[1] * out[0] + frame[5] * out[1] + frame[9] * out[2], frame[2] * out[0] + frame[6] * out[1] + frame[10] * out[2]];
    points.push(...placed(frame, where), ...turn);
    kinds.push(part, paint, more, 0);
    return kinds.length / 4 - 1;
  };
  const four = (a: number, b: number, c: number, d: number) => index.push(a, b, c, a, c, d);

  const made = {
    /** What comes next belongs to this part, is painted with this, and stands here. */
    on(next: number, what = paint, where: Mat = at()) {
      [part, paint, frame] = [next, what, where];
      return made;
    },
    in(what: number, where: Mat = at()) {
      return made.on(part, what, where);
    },
    point,
    four,

    /** Turned round its own middle, from [how wide, how high] to the next, upwards. Downwards, or `inside`, it's seen from within. */
    lathe(line: readonly (readonly [number, number])[], { sides = 48, from = 0, to = Math.PI * 2, inside = false }: { sides?: number; from?: number; to?: number; inside?: boolean } = {}) {
      const faces = line.slice(1).map(([wide, high], row) => {
        const [dw, dh] = [wide - line[row][0], high - line[row][1]];
        const long = Math.hypot(dw, dh) || 1;
        return [dh / long, -dw / long] as const;
      });
      const soft = (row: number, other: number) => {
        const [a, b] = [faces[row], faces[other]];
        if (!b || Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1])) > CREASE) return a;
        const long = Math.hypot(a[0] + b[0], a[1] + b[1]);
        return [(a[0] + b[0]) / long, (a[1] + b[1]) / long] as const;
      };
      const way = inside ? -1 : 1;
      faces.forEach((_, row) => {
        const rows = [[line[row], soft(row, row - 1)], [line[row + 1], soft(row, row + 1)]] as const;
        const [below, above] = rows.map(([[wide, high], [out, over]]) =>
          Array.from({ length: sides + 1 }, (_, side) => {
            const turn = from + ((to - from) * side) / sides;
            const [s, c] = [Math.sin(turn), Math.cos(turn)];
            return point([wide * s, high, wide * c], [out * s * way, over * way, out * c * way]);
          }));
        for (let side = 0; side < sides; side += 1) {
          if (inside) four(below[side + 1], below[side], above[side], above[side + 1]);
          else four(below[side], below[side + 1], above[side + 1], above[side]);
        }
      });
      return made;
    },

    /** An egg, as wide as it's told each way. */
    ball([x, y, z]: Vec, size: number | Vec, sides = 24) {
      const [wide, high, deep] = typeof size === "number" ? [size, size, size] : size;
      const rows = Math.ceil(sides / 2);
      const ring = (row: number) => {
        const lat = (row / rows - 0.5) * Math.PI;
        return Array.from({ length: sides + 1 }, (_, side) => {
          const turn = (side / sides) * Math.PI * 2;
          const n: Vec = [Math.cos(lat) * Math.sin(turn), Math.sin(lat), Math.cos(lat) * Math.cos(turn)];
          const out: Vec = [n[0] / wide, n[1] / high, n[2] / deep];
          const long = Math.hypot(...out);
          return point([x + n[0] * wide, y + n[1] * high, z + n[2] * deep], [out[0] / long, out[1] / long, out[2] / long]);
        });
      };
      let below = ring(0);
      for (let row = 1; row <= rows; row += 1) {
        const above = ring(row);
        for (let side = 0; side < sides; side += 1) four(below[side], below[side + 1], above[side + 1], above[side]);
        below = above;
      }
      return made;
    },

    /** Drawn out from one point to another, and round at both ends. */
    limb(from: Vec, to: Vec, thick: number, thin = thick, sides = 18) {
      const before = frame;
      const long = Math.hypot(...minus(to, from));
      frame = times(before, towards(from, to));
      const round = (much: number, high: number, start: number) => Array.from({ length: 6 }, (_, step) => {
        const turn = start + (step / 5) * (Math.PI / 2);
        return [Math.max(0, Math.cos(turn) * much), high + Math.sin(turn) * much] as const;
      });
      made.lathe([...round(thick, 0, -Math.PI / 2), ...round(thin, long, 0)], { sides });
      frame = before;
      return made;
    },

    /** A block whose edges have been taken off. */
    box([x, y, z]: Vec, [wide, high, deep]: Vec, round = 0.03, fine = 3) {
      const half: Vec = [wide / 2 - round, high / 2 - round, deep / 2 - round];
      const rows: number[][] = [];
      for (const over of [-1, 1])
        for (let step = 0; step <= fine; step += 1) {
          const lat = over < 0 ? (step / fine - 1) * (Math.PI / 2) : (step / fine) * (Math.PI / 2);
          const row: number[] = [];
          for (let quarter = 0; quarter < 4; quarter += 1)
            for (let turn = 0; turn <= fine; turn += 1) {
              const lon = ((quarter + turn / fine) * Math.PI) / 2;
              const n: Vec = [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
              const [sx, sz] = [quarter < 2 ? 1 : -1, quarter === 0 || quarter === 3 ? 1 : -1];
              row.push(point([x + sx * half[0] + n[0] * round, y + over * half[1] + n[1] * round, z + sz * half[2] + n[2] * round], n));
            }
          rows.push(row);
        }
      const many = rows[0].length;
      for (let row = 1; row < rows.length; row += 1)
        for (let side = 0; side < many; side += 1) four(rows[row - 1][side], rows[row - 1][(side + 1) % many], rows[row][(side + 1) % many], rows[row][side]);
      const [foot, top] = [rows[0], rows.at(-1)!].map((row) => [0, 1, 2, 3].map((quarter) => row[quarter * (fine + 1)]));
      four(top[0], top[1], top[2], top[3]);
      four(foot[3], foot[2], foot[1], foot[0]);
      return made;
    },

    /** A ring lying flat, and how thick. */
    ring(where: Vec, wide: number, thick: number, sides = 40) {
      const before = frame;
      frame = times(before, at(...where));
      made.lathe(Array.from({ length: 11 }, (_, step) => {
        const turn = (step / 10) * Math.PI * 2 - Math.PI / 2;
        return [wide + Math.cos(turn) * thick, Math.sin(turn) * thick] as const;
      }), { sides });
      frame = before;
      return made;
    },
    /** A round lid, seen from above. */
    lid(high: number, wide: number, sides = 48) {
      return made.lathe([[wide, high], [0, high]], { sides });
    },
    /** A sheet between four corners, seen from where they go round against the clock. */
    sheet(corners: readonly [Vec, Vec, Vec, Vec], out: Vec) {
      const [a, b, c, d] = corners.map((corner) => point(corner, out));
      four(a, b, c, d);
      return made;
    },
    done: (): Mesh => ({ points: new Float32Array(points), kinds: new Uint8Array(kinds), index: new Uint32Array(index) }),
  };
  return made;
}
