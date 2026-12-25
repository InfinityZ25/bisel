/*
 * Shapes on a flat map: where one is widest, whether a hand is in it, which of
 * them touch, and the same number of points round each so that one can turn
 * into another. An outline is x, y, x, y, and the rings after the first are
 * islands of the same place, or holes in it.
 */

export type Ring = ArrayLike<number>;
export type Box = { left: number; top: number; right: number; bottom: number };
export type Point = { x: number; y: number };

export const ringsOf = (outline: Ring | readonly Ring[]): readonly Ring[] => (typeof outline[0] === "number" ? [outline as Ring] : (outline as readonly Ring[]));

export function boxOf(rings: readonly Ring[]): Box {
  const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (const ring of rings)
    for (let at = 0; at < ring.length; at += 2) {
      box.left = Math.min(box.left, ring[at]);
      box.right = Math.max(box.right, ring[at]);
      box.top = Math.min(box.top, ring[at + 1]);
      box.bottom = Math.max(box.bottom, ring[at + 1]);
    }
  return box;
}
/** Around several of them, a little of it to spare if asked. What has no outline is nowhere. */
export function around(all: readonly Box[], air = 0): Box {
  const boxes = all.filter(({ left, right }) => right >= left);
  const box = { left: Math.min(...boxes.map(({ left }) => left)), top: Math.min(...boxes.map(({ top }) => top)), right: Math.max(...boxes.map(({ right }) => right)), bottom: Math.max(...boxes.map(({ bottom }) => bottom)) };
  if (!(box.right >= box.left)) return { left: 0, top: 0, right: 1, bottom: 1 };
  const [wide, tall] = [box.right - box.left, box.bottom - box.top];
  // A single point has room round it as well, or nothing could be measured by it.
  const more = wide && tall ? Math.max(wide, tall) * air : Math.max(wide, tall, 1) / 2;
  return { left: box.left - more, top: box.top - more, right: box.right + more, bottom: box.bottom + more };
}

/** Whether a place is inside. A hole is outside, since going out of it crosses two edges. */
export function inside(rings: readonly Ring[], x: number, y: number): boolean {
  let within = false;
  for (const ring of rings)
    for (let at = 0, before = ring.length - 2; at < ring.length; before = at, at += 2) {
      const [ax, ay, bx, by] = [ring[at], ring[at + 1], ring[before], ring[before + 1]];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) within = !within;
    }
  return within;
}

/** How far a place is from the nearest edge: less than nothing when it's outside. */
export function depthAt(rings: readonly Ring[], x: number, y: number): number {
  let near = Infinity;
  for (const ring of rings)
    for (let at = 0, before = ring.length - 2; at < ring.length; before = at, at += 2) {
      const [ax, ay] = [ring[before], ring[before + 1]];
      const [dx, dy] = [ring[at] - ax, ring[at + 1] - ay];
      const share = dx || dy ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))) : 0;
      near = Math.min(near, (x - ax - dx * share) ** 2 + (y - ay - dy * share) ** 2);
    }
  return Math.sqrt(near) * (inside(rings, x, y) ? 1 : -1);
}

/**
 * The place inside that's furthest from every edge, where a name has most room:
 * the middle of a crescent isn't in it. Squares are tried and the best of them
 * cut in four, as long as one could still hold a better place.
 */
export function innermost(rings: readonly Ring[]): Point & { deep: number } {
  const { left, top, right, bottom } = boxOf(rings);
  const size = Math.min(right - left, bottom - top);
  if (!(size > 0)) return { x: left, y: top, deep: 0 };
  type Square = { x: number; y: number; half: number; deep: number };
  const square = (x: number, y: number, half: number): Square => ({ x, y, half, deep: depthAt(rings, x, y) });
  const half = size / 2;
  const waiting: Square[] = [];
  for (let x = left; x < right; x += size) for (let y = top; y < bottom; y += size) waiting.push(square(x + half, y + half, half));
  let best = square((left + right) / 2, (top + bottom) / 2, 0);
  for (let turns = 0; waiting.length && turns < 400; turns += 1) {
    let at = 0;
    for (let index = 1; index < waiting.length; index += 1) if (waiting[index].deep + waiting[index].half * Math.SQRT2 > waiting[at].deep + waiting[at].half * Math.SQRT2) at = index;
    const [one] = waiting.splice(at, 1);
    if (one.deep > best.deep) best = one;
    if (one.deep + one.half * Math.SQRT2 - best.deep <= size * 0.01) break;
    const next = one.half / 2;
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) waiting.push(square(one.x + x * next, one.y + y * next, next));
  }
  return { x: best.x, y: best.y, deep: best.deep };
}

/** How far it is from a place to the first edge before it and the first one after. */
export function edgesAt(rings: readonly Ring[], x: number, y: number): [before: number, after: number] {
  let [before, after] = [Infinity, Infinity];
  for (const ring of rings)
    for (let at = 0, last = ring.length - 2; at < ring.length; last = at, at += 2) {
      const [ax, ay, bx, by] = [ring[at], ring[at + 1], ring[last], ring[last + 1]];
      if (ay > y === by > y) continue;
      const cross = ((bx - ax) * (y - ay)) / (by - ay) + ax - x;
      if (cross < 0) before = Math.min(before, -cross);
      else after = Math.min(after, cross);
    }
  // From outside there's an edge on one side only, or on neither.
  return before + after < Infinity ? [before, after] : [0, 0];
}
/** How much room there is to both sides of a place before the first edge. */
export const roomAt = (rings: readonly Ring[], x: number, y: number) => 2 * Math.min(...edgesAt(rings, x, y));

/** Which touch which: those that have at least two corners in the same place. */
export function touching(all: readonly (readonly Ring[])[]): number[][] {
  const { left, top, right, bottom } = around(all.map(boxOf));
  const grain = Math.max(right - left, bottom - top) / 4000 || 1;
  const corners = new Map<string, Set<number>>();
  all.forEach((rings, index) => rings.forEach((ring) => {
    for (let at = 0; at < ring.length; at += 2) {
      const key = `${Math.round(ring[at] / grain)} ${Math.round(ring[at + 1] / grain)}`;
      const here = corners.get(key);
      if (here) here.add(index);
      else corners.set(key, new Set([index]));
    }
  }));
  const shared = all.map(() => new Map<number, number>());
  for (const here of corners.values()) if (here.size > 1) for (const one of here) for (const other of here) if (one !== other) shared[one].set(other, (shared[one].get(other) ?? 0) + 1);
  return shared.map((others) => [...others].filter(([, corners]) => corners > 1).map(([other]) => other).sort((one, other) => one - other));
}

/** So many points round a ring, evenly apart, the first straight above the middle and on with the clock: two rings like that can turn into each other without twisting. */
export function resampled(ring: Ring, count: number, middle: Point): Float64Array {
  const many = ring.length / 2;
  const lengths = new Float64Array(many + 1);
  let area = 0;
  for (let at = 0; at < many; at += 1) {
    const next = (at + 1) % many;
    lengths[at + 1] = lengths[at] + Math.hypot(ring[next * 2] - ring[at * 2], ring[next * 2 + 1] - ring[at * 2 + 1]);
    area += ring[at * 2] * ring[next * 2 + 1] - ring[next * 2] * ring[at * 2 + 1];
  }
  const whole = lengths[many];
  const points = new Float64Array(count * 2);
  let side = 0;
  for (let index = 0; index < count; index += 1) {
    const along = (index / count) * whole;
    while (side < many - 1 && lengths[side + 1] < along) side += 1;
    const next = (side + 1) % many;
    const share = (along - lengths[side]) / (lengths[side + 1] - lengths[side] || 1);
    // The way the clock goes, with y counted downwards.
    const place = area >= 0 ? index : (count - index) % count;
    points[place * 2] = ring[side * 2] + (ring[next * 2] - ring[side * 2]) * share;
    points[place * 2 + 1] = ring[side * 2 + 1] + (ring[next * 2 + 1] - ring[side * 2 + 1]) * share;
  }
  let [first, best] = [0, Infinity];
  for (let index = 0; index < count; index += 1) {
    const [x, y] = [points[index * 2] - middle.x, points[index * 2 + 1] - middle.y];
    const off = Math.abs(Math.atan2(x, -y));
    if (off < best) [first, best] = [index, off];
  }
  const turned = new Float64Array(count * 2);
  for (let index = 0; index < count * 2; index += 1) turned[index] = points[(index + first * 2) % (count * 2)];
  return turned;
}

/**
 * A square of a grid for each place, near to where it is: every one as large as
 * the next, so what's empty and wide doesn't shout. Whoever is furthest out
 * chooses first, and then any two change places as long as it helps.
 */
export function evenly(middles: readonly Point[], box: Box): { columns: number; rows: number; cells: Point[] } {
  const many = middles.length;
  if (!many) return { columns: 1, rows: 1, cells: [] };
  const [wide, tall] = [box.right - box.left || 1, box.bottom - box.top || 1];
  const columns = Math.max(1, Math.round(Math.sqrt((many * 1.35 * wide) / tall)));
  const rows = Math.ceil((many * 1.35) / columns);
  const goal = middles.map(({ x, y }) => ({ x: ((x - box.left) / wide) * columns - 0.5, y: ((y - box.top) / tall) * rows - 0.5 }));
  const free = new Set(Array.from({ length: columns * rows }, (_, cell) => cell));
  const away = (index: number, cell: number) => (goal[index].x - (cell % columns)) ** 2 + (goal[index].y - Math.floor(cell / columns)) ** 2;
  const taken = new Array<number>(many);
  const far = ({ x, y }: Point) => (x - (columns - 1) / 2) ** 2 + (y - (rows - 1) / 2) ** 2;
  for (const index of goal.map((_, index) => index).sort((one, other) => far(goal[other]) - far(goal[one]) || one - other)) {
    let best = -1;
    for (const cell of free) if (best < 0 || away(index, cell) < away(index, best)) best = cell;
    free.delete(best);
    taken[index] = best;
  }
  for (let turn = 0, better = true; better && turn < 12; turn += 1) {
    better = false;
    for (let one = 0; one < many; one += 1) {
      for (const cell of free) {
        if (away(one, cell) >= away(one, taken[one]) - 1e-9) continue;
        free.delete(cell);
        free.add(taken[one]);
        taken[one] = cell;
        better = true;
      }
      for (let other = one + 1; other < many; other += 1) {
        if (away(one, taken[other]) + away(other, taken[one]) >= away(one, taken[one]) + away(other, taken[other]) - 1e-9) continue;
        [taken[one], taken[other]] = [taken[other], taken[one]];
        better = true;
      }
    }
  }
  return { columns, rows, cells: taken.map((cell) => ({ x: cell % columns, y: Math.floor(cell / columns) })) };
}
