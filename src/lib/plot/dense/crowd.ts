import { between } from "../../steps.js";

/*
 * What a cloud of points has to know that isn't drawing: where each is on a
 * scale from 0 to 1, how crowded the part is that's looked at, how each edge is
 * spread, and which points can have their name beside them.
 */

/** An axis, from 0 at its beginning to 1 at its end. */
export type Along = { log: boolean; /** Where it begins and ends, in the figures it's given in. */ from: number; to: number; place: (value: number) => number; back: (place: number) => number };

/** From the least to the most there is, or from and to what's said. */
export function alongOf(values: ArrayLike<number>, { log = false, from, to }: { log?: boolean; from?: number; to?: number } = {}): Along {
  let [low, high] = [Infinity, -Infinity];
  if (from === undefined || to === undefined)
    for (let index = 0; index < values.length; index += 1) {
      const value = values[index];
      if (value - value !== 0 || (log && value <= 0)) continue;
      if (value < low) low = value;
      if (value > high) high = value;
    }
  low = from ?? low;
  high = to ?? high;
  if (!(high >= low)) [low, high] = log ? [1, 10] : [0, 1];
  // All of them the same: there's room on both sides of it.
  if (high === low) [low, high] = log ? [low / 2, high * 2] : [low - (Math.abs(low) || 1) / 2, high + (Math.abs(high) || 1) / 2];
  const [first, last] = log ? [Math.log10(low), Math.log10(high)] : [low, high];
  const wide = last - first;
  return log ? { log, from: low, to: high, place: (value) => (Math.log10(value) - first) / wide, back: (place) => 10 ** (first + place * wide) } : { log, from: low, to: high, place: (value) => (value - first) / wide, back: (place) => first + place * wide };
}

/** Where each is. NaN for what isn't known, and for what has no place on the axis. */
export function placed(values: ArrayLike<number>, { log, from, to }: Along): Float32Array {
  const places = new Float32Array(values.length);
  const [first, per] = log ? [Math.log10(from), 1 / (Math.log10(to) - Math.log10(from))] : [from, 1 / (to - from)];
  for (let index = 0; index < places.length; index += 1) {
    const value = log ? Math.log10(values[index]) : values[index];
    places[index] = value - value === 0 ? (value - first) * per : Number.NaN;
  }
  return places;
}

/** A crowd is counted in so many squares each way, and each edge in so many bars. */
export const SIDE = 128;
export const BARS = 4096;
/** Which square each is in. What's outside or not known is in the one after the last. */
export function squaresOf(xs: Float32Array, ys: Float32Array): Uint16Array {
  const squares = new Uint16Array(xs.length);
  for (let index = 0; index < squares.length; index += 1) {
    const [x, y] = [xs[index], ys[index]];
    squares[index] = x >= 0 && x <= 1 && y >= 0 && y <= 1 ? Math.min(SIDE - 1, Math.floor(y * SIDE)) * SIDE + Math.min(SIDE - 1, Math.floor(x * SIDE)) : SIDE * SIDE;
  }
  return squares;
}
/** Which bar of an edge each is in. `others` is where they are the other way: what's outside there isn't in the picture either. */
export function barsOf(places: Float32Array, others: Float32Array = places): Uint16Array {
  const bars = new Uint16Array(places.length);
  for (let index = 0; index < bars.length; index += 1) bars[index] = places[index] >= 0 && places[index] <= 1 && others[index] >= 0 && others[index] <= 1 ? Math.min(BARS - 1, Math.floor(places[index] * BARS)) : BARS;
  return bars;
}
/** The least and the most place anybody has. */
export function reachOf(places: Float32Array): [low: number, high: number] {
  let [low, high] = [Infinity, -Infinity];
  for (let index = 0; index < places.length; index += 1) {
    if (places[index] < low) low = places[index];
    if (places[index] > high) high = places[index];
  }
  return low <= high ? [low, high] : [0, 1];
}

type Reach = readonly [from: number, to: number];
/** How many are in a part of it, near enough, and how many there are to a square where it's fullest. */
export function crowdIn(counts: Int32Array, across: Reach, up: Reach): { many: number; fullest: number } {
  let [many, fullest] = [0, 0];
  const [left, right] = [between(across[0], 0, 1) * SIDE, between(across[1], 0, 1) * SIDE];
  const [low, high] = [between(up[0], 0, 1) * SIDE, between(up[1], 0, 1) * SIDE];
  for (let row = Math.floor(low); row < Math.ceil(high); row += 1) {
    const tall = Math.min(row + 1, high) - Math.max(row, low);
    for (let column = Math.floor(left); column < Math.ceil(right); column += 1) {
      const count = counts[row * SIDE + column];
      if (!count) continue;
      many += count * tall * (Math.min(column + 1, right) - Math.max(column, left));
      if (count > fullest) fullest = count;
    }
  }
  return { many, fullest };
}

/** The bars of an edge for a part of it, none narrower than so many pixels. They begin at round places, so they go along with what's under them. */
export function edgeIn(counts: Int32Array, [from, to]: Reach, pixels: number, least = 3.5): { wide: number; first: number; sums: number[] } {
  let by = 1;
  while (by < BARS && (by / BARS / (to - from)) * pixels < least) by *= 2;
  const first = Math.max(0, Math.floor((from * BARS) / by));
  const last = Math.min(BARS / by, Math.ceil((to * BARS) / by));
  const sums: number[] = [];
  for (let bar = first; bar < last; bar += 1) {
    let sum = 0;
    for (let index = bar * by; index < (bar + 1) * by; index += 1) sum += counts[index];
    sums.push(sum);
  }
  return { wide: by / BARS, first: first * (by / BARS), sums };
}

/** One edge: where its bars begin, how wide one is, and how much of all there are is in each, and of those that are picked. */
export type Side = { first: number; wide: number; all: Float64Array; mine: Float64Array };
/** How those in a part of it are spread along two of its edges. Whoever is outside it one way isn't in the bars of the other, or they'd be about something nobody sees. */
export function sidesIn(xs: Float32Array, ys: Float32Array, failed: ArrayLike<number>, across: Reach, up: Reach, pixels: Reach, least = 3.5): { sides: [Side, Side]; many: number; mine: number } {
  const [one, other] = [across, up].map(([from, to], index): Side => {
    // As wide as those of the whole edge are, or halves of them, so they stay where they are when somebody gets closer.
    const wide = 2 ** Math.ceil(Math.log2(((to - from) * least) / pixels[index]));
    const first = Math.floor(from / wide);
    const count = Math.ceil(to / wide) - first;
    return { first: first * wide, wide, all: new Float64Array(count), mine: new Float64Array(count) };
  });
  let [many, mine] = [0, 0];
  for (let index = 0; index < xs.length; index += 1) {
    const [x, y] = [xs[index], ys[index]];
    if (!(x >= across[0] && x < across[1] && y >= up[0] && y < up[1])) continue;
    const [column, row] = [Math.floor((x - one.first) / one.wide), Math.floor((y - other.first) / other.wide)];
    one.all[column] += 1;
    other.all[row] += 1;
    many += 1;
    if (failed[index]) continue;
    one.mine[column] += 1;
    other.mine[row] += 1;
    mine += 1;
  }
  return { sides: [one, other], many, mine };
}
/** The bars of one edge as they'd be if they stood where those of another do: where those begin that become them. */
export const barsLike = (old: Side, like: Side): Side => {
  const of = (sums: Float64Array) => Float64Array.from({ length: like.all.length }, (_, bar) => sums[Math.floor((like.first + (bar + 0.5) * like.wide - old.first) / old.wide)] ?? 0);
  return { ...like, all: of(old.all), mine: of(old.mine) };
};

/** The squares in a part of it where hardly anybody is, those furthest from everybody first. */
export function loneSquares(counts: Int32Array, across: Reach, up: Reach, most: number): number[] {
  const [left, right] = [Math.floor(between(across[0], 0, 0.9999) * SIDE), Math.floor(between(across[1], 0, 0.9999) * SIDE)];
  const [low, high] = [Math.floor(between(up[0], 0, 0.9999) * SIDE), Math.floor(between(up[1], 0, 0.9999) * SIDE)];
  const found: { square: number; near: number }[] = [];
  for (let row = low; row <= high; row += 1)
    for (let column = left; column <= right; column += 1) {
      const count = counts[row * SIDE + column];
      if (!count || count > 2) continue;
      let near = 0;
      // Those further away count for less.
      for (let j = Math.max(0, row - 4); j <= Math.min(SIDE - 1, row + 4); j += 1) for (let i = Math.max(0, column - 4); i <= Math.min(SIDE - 1, column + 4); i += 1) near += counts[j * SIDE + i] / (1 + (i - column) ** 2 + (j - row) ** 2);
      if (near < 6) found.push({ square: row * SIDE + column, near });
    }
  return found.sort((one, other) => one.near - other.near || one.square - other.square).slice(0, most).map(({ square }) => square);
}

export type Dot = { index: number; /** Its middle, in pixels, and how large it is. */ x: number; y: number; radius: number; text: string; wide: number };
export type Named = { dot: Dot; /** Where the name begins, from the middle of the point. */ dx: number; dy: number; /** A line from the point to its name when they stand apart, from its middle too. */ line: [x0: number, y0: number, x1: number, y1: number] | null };
type Box = readonly [left: number, top: number, right: number, bottom: number];
const TALL = 14;
/** How far from a point its name may be, and from where on a line joins them. */
const STEPS_OUT = [4, 10, 17];
const JOINED = 6;
/** No more names than this in any ninth of the picture, or they'd all be at the end where it's emptiest. */
const CORNER = 2;

/** How far each point is from the third nearest of the others: the loneliest have the longest way. In a crowd one near neighbour says nothing. */
export function lonelyOf(dots: readonly { x: number; y: number }[]): number[] {
  return dots.map(({ x, y }, index) => {
    const near = [Infinity, Infinity, Infinity];
    dots.forEach((other, each) => {
      if (each === index) return;
      const far = (other.x - x) ** 2 + (other.y - y) ** 2;
      if (far >= near[2]) return;
      near[2] = far;
      near.sort((one, two) => one - two);
    });
    return Math.sqrt(near.findLast((far) => far < Infinity) ?? 0);
  });
}
/** Whether a round mark reaches into a box. */
export const touches = ({ x, y, radius }: { x: number; y: number; radius: number }, [left, top, right, bottom]: Box, by = 0) => Math.hypot(x - between(x, left, right), y - between(y, top, bottom)) < radius + by;

/**
 * Names beside their points, the first of them first: each where it touches no
 * other name and no other point, which `free` says of a box and of the point it
 * belongs to. Close by when there's room, and else a little further out with a
 * line to it. Those with no such place go without.
 */
export function besides(dots: readonly Dot[], free: (box: Box, own: number) => boolean, width: number, height: number, most: number): Named[] {
  const taken: Box[] = [];
  const named: Named[] = [];
  const corners = new Map<number, number>();
  for (const dot of dots) {
    if (named.length >= most) break;
    const { x, y, radius, wide, index } = dot;
    const corner = Math.min(2, Math.floor((x / width) * 3)) + 3 * Math.min(2, Math.floor((y / height) * 3));
    if ((corners.get(corner) ?? 0) >= CORNER) continue;
    const place = STEPS_OUT.flatMap((out) => {
      const away = radius + out;
      const slant = away * 0.72;
      // Over it or under it, and pushed in from the side where it would end outside.
      const mid = between(-wide / 2, -x, width - x - wide);
      return ([[away, -TALL / 2], [-away - wide, -TALL / 2], [mid, -away - TALL], [mid, away], [slant, -slant - TALL], [slant, slant], [-slant - wide, -slant - TALL], [-slant - wide, slant]] as const).map(([dx, dy]) => ({ dx, dy, out }));
    }).find(({ dx, dy }) => {
      const box = [x + dx, y + dy, x + dx + wide, y + dy + TALL] as const;
      if (box[0] < 0 || box[1] < 0 || box[2] > width || box[3] > height) return false;
      return !taken.some(([left, top, right, bottom]) => box[0] < right + 4 && box[2] > left - 4 && box[1] < bottom + 1 && box[3] > top - 1) && free(box, index);
    });
    if (!place) continue;
    const { dx, dy, out } = place;
    // To the nearest of the name, from the edge of the point.
    const [tx, ty] = [between(0, dx, dx + wide), between(0, dy + 2, dy + TALL - 2)];
    const far = Math.hypot(tx, ty) || 1;
    const line: Named["line"] = out > JOINED ? [(tx / far) * (radius + 1), (ty / far) * (radius + 1), (tx / far) * (far - 2), (ty / far) * (far - 2)] : null;
    corners.set(corner, (corners.get(corner) ?? 0) + 1);
    taken.push([x + dx, y + dy, x + dx + wide, y + dy + TALL]);
    named.push({ dot, dx, dy, line });
  }
  return named;
}

/** The names of a few whose points can all be looked at. The loneliest first: that's where a name is asked for, and where there's room for one. Of two as lonely, the larger. */
export function nameFew(dots: readonly Dot[], width: number, height: number, most: number): Named[] {
  const lonely = new Map(lonelyOf(dots).map((far, place) => [dots[place].index, Math.round(far / 6) + dots[place].radius / 1000]));
  const free = (box: Box, own: number) => !dots.some((dot) => touches(dot, box, dot.index === own ? 0 : 1.5));
  return besides(dots.filter(({ text }) => text).sort((one, other) => lonely.get(other.index)! - lonely.get(one.index)!), free, width, height, most);
}

/** How large a point is drawn with so many in so many pixels: smaller the more there are, down to where it can still be seen. */
export const radiusFor = (many: number, area: number, [least, most]: Reach = [1.1, 4.5], share = 0.36) => between(share * Math.sqrt(area / Math.max(1, many)), least, most);
