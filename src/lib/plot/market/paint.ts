import type { Pyramid } from "../pyramid.js";

import type { BarRows } from "./bars.js";
import type { Shape, Slots } from "./slots.js";

/*
 * Bars and lines on a canvas, in pixels of the screen and on whole ones. All of
 * one colour go together, since to change it is what's dear.
 */

/** The height of a value, in pixels of the screen from the top. */
export type Rise = (value: number) => number;

/** Each bar in view, or each pixel's worth of them, as the four heights a candle has. Used again every frame. */
export type Boxes = { count: number; left: Int32Array; wide: Int32Array; high: Int32Array; low: Int32Array; top: Int32Array; bottom: Int32Array; /** Whether it closed where it opened or higher. */ up: Uint8Array; /** The same against the close before it. */ rose: Uint8Array };

export function createBoxes(): Boxes {
  const make = (room: number) => ({ left: new Int32Array(room), wide: new Int32Array(room), high: new Int32Array(room), low: new Int32Array(room), top: new Int32Array(room), bottom: new Int32Array(room), up: new Uint8Array(room), rose: new Uint8Array(room) });
  return { count: 0, ...make(0) };
}
const grow = (boxes: Boxes, room: number) => {
  if (boxes.left.length >= room) return;
  for (const key of ["left", "wide", "high", "low", "top", "bottom"] as const) boxes[key] = new Int32Array(room);
  boxes.up = new Uint8Array(room);
  boxes.rose = new Uint8Array(room);
};

/** Past so many to a pixel, the lowest and highest are asked for and not looked for. */
const MANY = 24;

/** Works out where they all are. */
export function boxesOf(boxes: Boxes, slots: Slots, rows: BarRows, y: Rise, reach?: { lows: Pyramid; highs: Pyramid }): Boxes {
  const { from, to, each, edge } = slots;
  const { open, high, low, close } = rows;
  grow(boxes, Math.ceil((to - from) / each) + 1);
  let count = 0;
  for (let index = from; index < to; index += each) {
    const last = Math.min(index + each, to) - 1;
    let [lowest, highest, first, end] = [low[index], high[index], open[index], close[last]];
    if (each >= MANY && reach) {
      lowest = reach.lows.read(index, last + 1).low;
      highest = reach.highs.read(index, last + 1).high;
    } else
      for (let more = index + 1; more <= last; more += 1) {
        if (!(low[more] >= lowest) && low[more] === low[more]) lowest = low[more];
        if (!(high[more] <= highest) && high[more] === high[more]) highest = high[more];
      }
    // A bar that's missing isn't drawn, and of several to a pixel those that are there are.
    for (let more = index + 1; first !== first && more <= last; more += 1) first = open[more];
    for (let more = last - 1; end !== end && more >= index; more -= 1) end = close[more];
    if (end !== end || lowest !== lowest) continue;
    const up = end >= first;
    const left = edge(index);
    boxes.left[count] = left;
    boxes.wide[count] = edge(index + each) - left;
    boxes.high[count] = Math.round(y(highest));
    boxes.low[count] = Math.round(y(lowest));
    boxes.top[count] = Math.round(y(up ? end : first));
    boxes.bottom[count] = Math.round(y(up ? first : end));
    boxes.up[count] = up ? 1 : 0;
    boxes.rose[count] = index ? (end > close[index - 1] ? 1 : end < close[index - 1] ? 0 : up ? 1 : 0) : up ? 1 : 0;
    count += 1;
  }
  boxes.count = count;
  return boxes;
}

export type BarInks = { up: string; down: string; /** What a body that went up is filled with, inside its edge. */ upBody: string; /** Wicks where they're as wide as the body. */ upFaint: string; downFaint: string; surface: string };

type Context = CanvasRenderingContext2D;

/** Where candles are so narrow that a body can't be told by its width, it's told by its strength. */
function slim(context: Context, boxes: Boxes, shape: Shape, inks: BarInks, by: Uint8Array) {
  const { count, left, wide, high, low, top, bottom } = boxes;
  for (const up of [1, 0]) {
    context.fillStyle = up ? inks.upFaint : inks.downFaint;
    for (let index = 0; index < count; index += 1) if (by[index] === up) context.fillRect(left[index], high[index], shape.gap ? shape.body : wide[index], Math.max(1, low[index] - high[index]));
    context.fillStyle = up ? inks.up : inks.down;
    for (let index = 0; index < count; index += 1) if (by[index] === up) context.fillRect(left[index], top[index], shape.gap ? shape.body : wide[index], Math.max(1, bottom[index] - top[index]));
  }
}

/**
 * Candles. One that went up is an edge with a little of its colour inside, and
 * one that went down is solid: they're told apart without seeing either colour.
 * `hollow` says it the older way: empty when it closed above where it opened,
 * and coloured by whether it closed above the one before.
 */
export function candles(context: Context, boxes: Boxes, shape: Shape, inks: BarInks, hollow = false) {
  const { count, left, high, low, top, bottom, up, rose } = boxes;
  const by = hollow ? rose : up;
  if (shape.slim) return slim(context, boxes, shape, inks, by);
  const { body, wick, gap } = shape;
  const inset = gap >> 1;
  const middle = inset + (body - wick) / 2;
  // The edge is as thick as the wick, so the two are one line.
  const line = Math.max(1, wick);
  const inside = body - line * 2;
  for (const way of [1, 0]) {
    context.fillStyle = way ? inks.up : inks.down;
    for (let index = 0; index < count; index += 1) {
      if (by[index] !== way) continue;
      const [start, tall] = [left[index], Math.max(line, bottom[index] - top[index])];
      context.fillRect(start + middle, high[index], wick, Math.max(1, low[index] - high[index]));
      context.fillRect(start + inset, top[index], body, tall);
    }
  }
  if (inside < 1) return;
  context.fillStyle = hollow ? inks.surface : inks.upBody;
  for (let index = 0; index < count; index += 1) {
    const tall = bottom[index] - top[index] - line * 2;
    if (up[index] && tall >= 1) context.fillRect(left[index] + inset + line, top[index] + line, inside, tall);
  }
}

/** The older drawing of the same: a stem from the lowest to the highest, what it opened at to the left and where it closed to the right. */
export function stems(context: Context, boxes: Boxes, shape: Shape, inks: BarInks) {
  if (shape.slim) return slim(context, boxes, shape, inks, boxes.up);
  const { count, left, high, low, top, bottom, up } = boxes;
  const { body, wick, gap } = shape;
  const inset = gap >> 1;
  const arm = (body - wick) / 2;
  for (const way of [1, 0]) {
    context.fillStyle = way ? inks.up : inks.down;
    for (let index = 0; index < count; index += 1) {
      if (up[index] !== way) continue;
      const start = left[index] + inset;
      const [opened, closed] = way ? [bottom[index], top[index]] : [top[index], bottom[index]];
      const most = Math.max(high[index] + wick, low[index]);
      context.fillRect(start + arm, high[index], wick, most - high[index]);
      context.fillRect(start, Math.min(opened, most - wick), arm, wick);
      context.fillRect(start + arm + wick, Math.min(closed, most - wick), arm, wick);
    }
  }
}

/** Columns from a height, one to a bar: how much changed hands, or how far two averages are apart. `strong` says which stand out. */
export function columnsOf(context: Context, slots: Slots, shape: Shape, row: Float64Array, y: Rise, floor: number, paint: (index: number) => number, inks: readonly string[]) {
  const { from, to, each, edge } = slots;
  const inset = shape.gap >> 1;
  const base = Math.round(floor);
  const room = Math.ceil((to - from) / each) + 1;
  if (stood.length < room) [stood, inked] = [new Int32Array(room), new Int8Array(room)];
  let count = 0;
  for (let index = from; index < to; index += each) {
    let at = index;
    let most = Math.abs(row[index]);
    // Of a pixel's worth, the one that sticks out furthest.
    for (let more = index + 1, end = Math.min(index + each, to); more < end; more += 1) {
      const much = Math.abs(row[more]);
      if (much > most || most !== most) [at, most] = [more, much];
    }
    inked[count] = most > 0 ? paint(at) : -1;
    stood[count] = most > 0 ? Math.round(y(row[at])) : base;
    count += 1;
  }
  inks.forEach((ink, which) => {
    context.fillStyle = ink;
    for (let column = 0; column < count; column += 1) {
      if (inked[column] !== which) continue;
      const height = stood[column];
      const left = edge(from + column * each);
      const width = shape.gap ? shape.body : edge(from + (column + 1) * each) - left;
      context.fillRect(left + (shape.gap ? inset : 0), Math.min(height, base), width, Math.max(1, Math.abs(height - base)));
    }
  });
}
/** Where each column ends and which ink it has, used again every frame. */
let [stood, inked] = [new Int32Array(0), new Int8Array(0)];

/** The part of a row that's drawn, as a line. `shift` moves it by so many bars, `end` is the first bar there's nothing at yet, and at a `cut` it begins again: what counts by the day isn't joined to the day before. With hundreds of them to a pixel the lowest and highest come from `reach`. */
export function lineThrough(path: Pick<Path2D, "moveTo" | "lineTo">, row: Float64Array, slots: Slots, y: Rise, shift = 0, end = Number.POSITIVE_INFINITY, cut?: (index: number) => boolean, reach?: Pyramid) {
  const { each, at } = slots;
  const [from, to] = [Math.max(0, slots.from - shift - each), Math.min(end, row.length, slots.to - shift + each)];
  const start = at(shift);
  const apart = at(shift + 1) - start;
  let on = false;
  const go = (index: number, value: number) => {
    const x = start + index * apart;
    const height = y(value);
    if (on) path.lineTo(x, height);
    else path.moveTo(x, height);
    on = true;
  };
  if (each === 1) {
    for (let index = from; index < to; index += 1) {
      const value = row[index];
      if (cut?.(index)) on = false;
      if (value === value) go(index, value);
      else on = false;
    }
    return;
  }
  const first = from - (from % each);
  if (each >= MANY && reach && !cut) {
    const seen = { low: 0, high: 0, sum: 0, count: 0 };
    for (let index = first; index < to; index += each) {
      const last = Math.min(index + each, to) - 1;
      const { low, high, count } = reach.read(Math.max(0, index), last + 1, seen);
      if (!count) {
        on = false;
        continue;
      }
      // Both at the pixel's middle, the way it went: it's one stroke of the pen from the one to the other.
      const down = row[Math.max(0, index)] > row[last];
      const middle = (index + last) / 2;
      go(middle, down ? high : low);
      if (Math.abs(y(high) - y(low)) > 0.5) go(middle, down ? low : high);
    }
    return;
  }
  for (let index = first; index < to; index += each) {
    let [low, high] = [-1, -1];
    for (let more = Math.max(0, index); more < Math.min(index + each, to); more += 1) {
      const value = row[more];
      if (cut?.(more)) on = false;
      if (value !== value) continue;
      if (low < 0 || value < row[low]) low = more;
      if (high < 0 || value > row[high]) high = more;
    }
    if (low < 0) {
      on = false;
      continue;
    }
    // In the order they came, so a peak is on the side it was.
    const one = low < high ? low : high;
    const other = low < high ? high : low;
    go(one, row[one]);
    // Less than half a pixel between them is the same place, and an average is that nearly everywhere.
    if (other !== one && Math.abs(y(row[other]) - y(row[one])) > 0.5) go(other, row[other]);
  }
}

/** What's between a row and a height, each stretch without a hole in it by itself. */
export function areaThrough(row: Float64Array, slots: Slots, y: Rise, floor: number, end?: number, reach?: Pyramid): Path2D {
  const path = new Path2D();
  let [first, last] = [Number.NaN, 0];
  const close = () => {
    if (first !== first) return;
    path.lineTo(last, floor);
    path.lineTo(first, floor);
    path.closePath();
  };
  lineThrough({
    moveTo(x, height) {
      close();
      path.moveTo(x, height);
      first = last = x;
    },
    lineTo(x, height) {
      path.lineTo(x, height);
      last = x;
    },
  }, row, slots, y, 0, end, undefined, reach);
  close();
  return path;
}

/** What's between two rows: one path where the first is above the second, and one where it's below. They change over exactly where the lines cross. */
export function between2(one: Float64Array, other: Float64Array, slots: Slots, y: Rise, shift = 0, end = Number.POSITIVE_INFINITY, cut?: (index: number) => boolean): { over: Path2D; under: Path2D } {
  const { each, at } = slots;
  const paths = { over: new Path2D(), under: new Path2D() };
  const [from, to] = [Math.max(0, slots.from - shift - each), Math.min(end, one.length, slots.to - shift + each)];
  let edge: [x: number, one: number, other: number][] = [];
  let over = true;
  const close = () => {
    if (edge.length > 1) {
      const path = over ? paths.over : paths.under;
      edge.forEach(([x, a], index) => (index ? path.lineTo(x, a) : path.moveTo(x, a)));
      for (let index = edge.length - 1; index >= 0; index -= 1) path.lineTo(edge[index][0], edge[index][2]);
      path.closePath();
    }
    edge = [];
  };
  for (let index = from - (from % each); index < to; index += each) {
    const [a, b] = [one[index], other[index]];
    if (cut) for (let more = index; more < index + each; more += 1) if (cut(more)) close();
    if (a !== a || b !== b) {
      close();
      continue;
    }
    const point: [number, number, number] = [at(index + shift), y(a), y(b)];
    const now: boolean = a === b ? over : a > b;
    const last = edge[edge.length - 1];
    if (last && now !== over) {
      const [d0, d1] = [last[1] - last[2], point[1] - point[2]];
      const share = d0 === d1 ? 0 : d0 / (d0 - d1);
      const [x, height] = [last[0] + (point[0] - last[0]) * share, last[1] + (point[1] - last[1]) * share];
      edge.push([x, height, height]);
      close();
      over = now;
      edge.push([x, height, height]);
    } else if (!last) over = now;
    edge.push(point);
  }
  close();
  return paths;
}
