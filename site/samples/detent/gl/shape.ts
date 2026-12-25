/*
 * Solids for the graphics card: outlines cut out of a sheet, things turned on a
 * lathe, and wire. All of them lose their upper edge to a bevel, because that's
 * where the light is.
 */
import { TURN, type Point } from "./matrix.js";

export type Spot = readonly [number, number];
export type Ring = readonly Spot[];
export type Mesh = { points: Float32Array; faces: Uint32Array };
/** A place and the way it faces, one after another. */
export const STRIDE = 6;

/** Corners flatter than this are part of a curve, and shine as one. */
const SMOOTH = Math.cos(0.62);

const areaOf = (ring: Ring) => ring.reduce((sum, [x, y], i) => {
  const [X, Y] = ring[(i + 1) % ring.length];
  return sum + x * Y - X * y;
}, 0);
const turned = (ring: Ring, left: boolean) => (areaOf(ring) > 0 === left ? ring : [...ring].reverse());

/** Points round a circle, or something that's nearly one. */
export const circle = (r: number | ((angle: number) => number), count = 48, x = 0, y = 0, from = 0): Spot[] =>
  Array.from({ length: count }, (_, i) => {
    const angle = from + (i / count) * TURN;
    const far = typeof r === "number" ? r : r(angle);
    return [x + Math.cos(angle) * far, y + Math.sin(angle) * far];
  });
export const arc = (r: number, from: number, to: number, count: number): Spot[] =>
  Array.from({ length: count + 1 }, (_, i) => {
    const angle = from + ((to - from) * i) / count;
    return [Math.cos(angle) * r, Math.sin(angle) * r];
  });

/** A polygon with its corners rounded, each as much as it says. One that turns inwards is rounded inwards. */
export function rounded(corners: readonly (readonly [x: number, y: number, r: number])[], steps = 8): Spot[] {
  return corners.flatMap(([x, y, r], i) => {
    if (!r) return [[x, y] as Spot];
    const [px, py] = corners[(i + corners.length - 1) % corners.length];
    const [nx, ny] = corners[(i + 1) % corners.length];
    const [before, after] = [Math.hypot(px - x, py - y), Math.hypot(nx - x, ny - y)];
    const [ax, ay, bx, by] = [(px - x) / before, (py - y) / before, (nx - x) / after, (ny - y) / after];
    // How far from the corner the curve begins, for a corner of any angle.
    const half = Math.acos(Math.max(-1, Math.min(1, ax * bx + ay * by))) / 2;
    const back = Math.min(r / Math.tan(half), before / 2, after / 2);
    const real = back * Math.tan(half);
    const deep = real / Math.sin(half);
    const middle = Math.hypot(ax + bx, ay + by) || 1;
    const [cx, cy] = [x + ((ax + bx) / middle) * deep, y + ((ay + by) / middle) * deep];
    const start = Math.atan2(y + ay * back - cy, x + ax * back - cx);
    const end = Math.atan2(y + by * back - cy, x + bx * back - cx);
    const sweep = ((end - start + Math.PI * 3) % TURN) - Math.PI;
    return Array.from({ length: steps + 1 }, (_, step): Spot => [cx + Math.cos(start + (sweep * step) / steps) * real, cy + Math.sin(start + (sweep * step) / steps) * real]);
  });
}

/** Turned and put somewhere, on the flat. */
export const placed = (ring: Ring, angle: number, x = 0, y = 0): Spot[] => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return ring.map(([px, py]) => [x + px * c - py * s, y + px * s + py * c]);
};

export type Cut = {
  /** How much of its upper edge is taken off. */
  bevel?: number;
  /** Where it is, if it isn't where its outline says. */
  at?: Point;
};

export type Solid = ReturnType<typeof solid>;

/** Something to add shapes to, which are one thing from then on. */
export function solid() {
  const points: number[] = [];
  const faces: number[] = [];
  const point = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => points.push(x, y, z, nx, ny, nz) / STRIDE - 1;
  const quad = (a: number, b: number, c: number, d: number) => faces.push(a, b, c, a, c, d);

  const made = {
    /** A sheet cut to an outline, with holes in it, from one height to another. */
    cut(outline: Ring, holes: readonly Ring[], z0: number, z1: number, { bevel = 0.35, at = [0, 0, 0] }: Cut = {}) {
      const [ox, oy, oz] = at;
      const loops = [turned(outline, true), ...holes.map((hole) => turned(hole, false))];
      const tops = loops.map((ring) => {
        const count = ring.length;
        const out = ring.map(([x, y], i): Spot => {
          const [X, Y] = ring[(i + 1) % count];
          const long = Math.hypot(X - x, Y - y) || 1;
          return [(Y - y) / long, (x - X) / long];
        });
        const inset = ring.map(([x, y], i): Spot => {
          const [a, b] = [out[(i + count - 1) % count], out[i]];
          // As far from both edges, but a sharp corner doesn't give up more than twice that.
          const share = Math.min(2, 1 / Math.max(0.01, 1 + a[0] * b[0] + a[1] * b[1])) * bevel;
          return [x - (a[0] + b[0]) * share, y - (a[1] + b[1]) * share];
        });
        for (let i = 0; i < count; i++) {
          const j = (i + 1) % count;
          const faced = (other: Spot): Spot => {
            const flat = out[i][0] * other[0] + out[i][1] * other[1];
            if (flat < SMOOTH) return out[i];
            const long = Math.hypot(out[i][0] + other[0], out[i][1] + other[1]);
            return [(out[i][0] + other[0]) / long, (out[i][1] + other[1]) / long];
          };
          const [from, to] = [faced(out[(i + count - 1) % count]), faced(out[j])];
          const [[ax, ay], [bx, by]] = [ring[i], ring[j]];
          const low = z1 - bevel;
          quad(point(ax + ox, ay + oy, z0 + oz, ...from, 0), point(bx + ox, by + oy, z0 + oz, ...to, 0), point(bx + ox, by + oy, low + oz, ...to, 0), point(ax + ox, ay + oy, low + oz, ...from, 0));
          if (!bevel) continue;
          const half = Math.SQRT1_2;
          const [[cx, cy], [dx, dy]] = [inset[i], inset[j]];
          quad(point(ax + ox, ay + oy, low + oz, from[0] * half, from[1] * half, half), point(bx + ox, by + oy, low + oz, to[0] * half, to[1] * half, half), point(dx + ox, dy + oy, z1 + oz, to[0] * half, to[1] * half, half), point(cx + ox, cy + oy, z1 + oz, from[0] * half, from[1] * half, half));
        }
        return inset;
      });
      return made.sheet(tops[0], tops.slice(1), z1, at);
    },
    /** The same without any thickness: what's printed on something. */
    sheet(outline: Ring, holes: readonly Ring[], z: number, at: Point = [0, 0, 0]) {
      const flat = [outline, ...holes].flat();
      const first = points.length / STRIDE;
      for (const [x, y] of flat) point(x + at[0], y + at[1], z + at[2], 0, 0, 1);
      for (const corner of triangles(turned(outline, true), holes.map((hole) => turned(hole, false)), flat)) faces.push(first + corner);
      return made;
    },
    /** Turned on a lathe: how wide it is at each height, from the bottom up. */
    turn(profile: Ring, { at = [0, 0, 0], count = 40 }: { at?: Point; count?: number } = {}) {
      const way = profile.slice(1).map(([r, z], i): Spot => {
        const [r0, z0] = profile[i];
        const long = Math.hypot(r - r0, z - z0) || 1;
        return [(z - z0) / long, (r0 - r) / long];
      });
      way.forEach((own, i) => {
        const faced = (other: Spot | undefined): Spot => {
          if (!other || own[0] * other[0] + own[1] * other[1] < SMOOTH) return own;
          const long = Math.hypot(own[0] + other[0], own[1] + other[1]);
          return [(own[0] + other[0]) / long, (own[1] + other[1]) / long];
        };
        const [from, to] = [faced(way[i - 1]), faced(way[i + 1])];
        const [[r0, z0], [r1, z1]] = [profile[i], profile[i + 1]];
        const first = points.length / STRIDE;
        for (let step = 0; step <= count; step++) {
          const angle = (step / count) * TURN;
          const [c, s] = [Math.cos(angle), Math.sin(angle)];
          point(at[0] + c * r0, at[1] + s * r0, at[2] + z0, c * from[0], s * from[0], from[1]);
          point(at[0] + c * r1, at[1] + s * r1, at[2] + z1, c * to[0], s * to[0], to[1]);
        }
        for (let step = 0; step < count; step++) quad(first + step * 2, first + step * 2 + 2, first + step * 2 + 3, first + step * 2 + 1);
      });
      return made;
    },
    /** A pin, or anything else that's as wide all the way up. */
    pin(r: number, z0: number, z1: number, { at, bevel = Math.min(0.5, r * 0.25), count }: Cut & { count?: number } = {}) {
      return made.turn([[r, z0], [r, z1 - bevel], [r - bevel, z1], [0, z1]], { at, count });
    },
    ball(r: number, { at = [0, 0, 0], count = 36, from = -1 }: { at?: Point; count?: number; /** How much of it there is: -1 is all, and 0 the upper half. */ from?: number } = {}) {
      const low = Math.asin(from);
      const steps = Math.round(count * 0.5);
      return made.turn(Array.from({ length: steps + 1 }, (_, i): Spot => {
        const angle = low + ((Math.PI / 2 - low) * i) / steps;
        return [Math.cos(angle) * r, Math.sin(angle) * r];
      }), { at, count });
    },
    /** A wire through the places it's given. */
    wire(way: readonly Point[], r: number, sides = 8) {
      const first = points.length / STRIDE;
      way.forEach((spot, i) => {
        const [a, b] = [way[Math.max(0, i - 1)], way[Math.min(way.length - 1, i + 1)]];
        const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
        const t = [(b[0] - a[0]) / long, (b[1] - a[1]) / long, (b[2] - a[2]) / long];
        const flat = Math.hypot(t[0], t[1]) || 1;
        const side = [-t[1] / flat, t[0] / flat, 0];
        const up = [t[1] * side[2] - t[2] * side[1], t[2] * side[0] - t[0] * side[2], t[0] * side[1] - t[1] * side[0]];
        for (let step = 0; step <= sides; step++) {
          const angle = (step / sides) * TURN;
          const n = [0, 1, 2].map((axis) => side[axis] * Math.cos(angle) + up[axis] * Math.sin(angle));
          point(spot[0] + n[0] * r, spot[1] + n[1] * r, spot[2] + n[2] * r, n[0], n[1], n[2]);
        }
      });
      for (let i = 0; i + 1 < way.length; i++) for (let step = 0; step < sides; step++) {
        const at = first + i * (sides + 1) + step;
        quad(at, at + 1, at + sides + 2, at + sides + 1);
      }
      return made;
    },
    /** For what the card bends into shape itself: places that mean something else to it. */
    raw(more: readonly number[], corners: readonly number[]) {
      const first = points.length / STRIDE;
      points.push(...more);
      for (const corner of corners) faces.push(first + corner);
      return made;
    },
    done: (): Mesh => ({ points: new Float32Array(points), faces: new Uint32Array(faces) }),
  };
  return made;
}

/** A round thing's marks, as on a dial: thin plates that are printed and not raised. */
export function marks(into: Solid, count: number, { r, long, wide, z, major = 0, longer = long, at = [0, 0], from = 0 }: { r: number; long: number; wide: number; z: number; major?: number; longer?: number; at?: Spot; from?: number }) {
  for (let i = 0; i < count; i++) {
    const main = major > 0 && i % major === 0;
    const [inner, half] = [r - (main ? longer : long), (main ? wide * 1.7 : wide) / 2];
    into.sheet(placed([[inner, -half], [r, -half], [r, half], [inner, half]], from + (i / count) * TURN, ...at), [], z);
  }
  return into;
}
/** A line round something, printed. */
export const line = (into: Solid, r: number, wide: number, z: number, at: Spot = [0, 0], count = 96) => into.sheet(circle(r + wide / 2, count, ...at), [circle(r - wide / 2, count, ...at)], z);

/** Whether a corner has its inside toward that place. */
const opens = (a: Corner, to: Corner) => {
  const [after, before] = [side(a, a.after, to) >= 0, side(a.before, a, to) >= 0];
  return side(a.before, a, a.after) > 0 ? after && before : after || before;
};
type Corner = { i: number; x: number; y: number; before: Corner; after: Corner };
const side = (a: Corner, b: Corner, c: Corner) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const holds = (a: Corner, b: Corner, c: Corner, p: Corner) => side(a, b, p) >= 0 && side(b, c, p) >= 0 && side(c, a, p) >= 0;

/** Cuts an outline with holes into triangles, an ear at a time. Each hole is first tied to what's round it. */
function triangles(outline: Ring, holes: readonly Ring[], flat: Ring): number[] {
  // Where each point is in the list the caller has, which may go round the other way.
  const known = new Map(flat.map((spot, index) => [spot, index]));
  const chain = (ring: Ring) => {
    const all = ring.map((spot) => ({ i: known.get(spot)!, x: spot[0], y: spot[1] }) as Corner);
    all.forEach((corner, i) => {
      corner.before = all[(i + all.length - 1) % all.length];
      corner.after = all[(i + 1) % all.length];
    });
    return all;
  };
  const round = chain(outline);
  let count = round.length;
  const start = round[0];
  const inner = holes.map(chain).map((ring) => ring.reduce((best, corner) => (corner.x > best.x ? corner : best))).sort((a, b) => b.x - a.x);
  for (const hole of inner) {
    // To the right of its last point, the nearest edge, and from there the corner that can be seen.
    let [best, near] = [null as Corner | null, Infinity];
    let at = start;
    do {
      const next = at.after;
      // Only an edge that has its inside on the hole's side: a tie made before this one is there twice, once each way.
      if (at.y <= hole.y && next.y > hole.y) {
        const x = at.x + ((hole.y - at.y) * (next.x - at.x)) / (next.y - at.y);
        if (x >= hole.x && x < near) [near, best] = [x, at.x > next.x ? at : next];
      }
      at = next;
    } while (at !== start);
    if (!best) continue;
    const goal = best;
    const edge = { x: near, y: hole.y } as Corner;
    let lean = Infinity;
    at = start;
    do {
      const inside = hole.y < goal.y ? holds(hole, edge, goal, at) : holds(hole, goal, edge, at);
      if (at !== goal && at.x > hole.x && inside && side(at.before, at, at.after) <= 0 && opens(at, hole)) {
        const tilt = Math.abs(at.y - hole.y) / (at.x - hole.x);
        if (tilt < lean) [lean, best] = [tilt, at];
      }
      at = at.after;
    } while (at !== start);
    // In along the tie, round the hole, and back out along it.
    const [there, back] = [{ ...best } as Corner, { ...hole } as Corner];
    let size = 1;
    for (let each = hole.after; each !== hole; each = each.after) size++;
    there.after = best.after;
    best.after.before = there;
    back.before = hole.before;
    hole.before.after = back;
    best.after = hole;
    hole.before = best;
    back.after = there;
    there.before = back;
    count += size + 2;
  }
  const out: number[] = [];
  let ear = start;
  let waited = 0;
  while (count > 3) {
    const [a, c] = [ear.before, ear.after];
    let clean = side(a, ear, c) > 0;
    // An ear with nothing in it. Only corners that turn inwards can be.
    for (let each = c.after; clean && each !== a; each = each.after) if (side(each.before, each, each.after) <= 0 && !same(each, a) && !same(each, ear) && !same(each, c) && holds(a, ear, c, each)) clean = false;
    if (clean || waited > count) {
      if (clean) out.push(a.i, ear.i, c.i);
      a.after = c;
      c.before = a;
      count--;
      waited = 0;
      ear = c.after;
    } else {
      ear = c;
      waited++;
    }
  }
  out.push(ear.before.i, ear.i, ear.after.i);
  return out;
}
const same = (a: Corner, b: Corner) => a.x === b.x && a.y === b.y;
