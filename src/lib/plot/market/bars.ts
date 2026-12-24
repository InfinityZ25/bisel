import { createPyramid, type Pyramid } from "../pyramid.js";

/*
 * Prices as bars: when each began, what it opened at, how high and how low it
 * went, where it closed and how much changed hands. By column, so half a
 * million are six rows of numbers and not half a million objects.
 *
 * Bars stand next to one another whatever time passed between them, so nights
 * and weekends take no room. Where one stands is its position. More put in
 * front get positions before the first, and the rest keep theirs: a chart
 * doesn't move because somebody fetched last year.
 */

export type Bar = { /** When it began, in milliseconds. */ time: number; open: number; high: number; low: number; close: number; volume?: number };
/** A row for each, plain or typed. Times one by one, growing, or evenly apart from a start. */
export type BarColumns = {
  time: ArrayLike<number> | { start: number; step: number };
  open: ArrayLike<number>;
  high: ArrayLike<number>;
  low: ArrayLike<number>;
  close: ArrayLike<number>;
  volume?: ArrayLike<number>;
};
/** What `bars` takes: a list of bars, the oldest first, or the same by column, which is quicker for a lot of them. */
export type BarData = BarColumns | readonly Bar[];
/** The rows themselves. They may be longer than there are bars: the rest is room for more. */
export type BarRows = { readonly open: Float64Array; readonly high: Float64Array; readonly low: Float64Array; readonly close: Float64Array; readonly volume: Float64Array };
/** What's different: every bar from this one on, and how many were put in front. */
export type BarsChange = { from: number; before: number };

export type Bars = BarRows & {
  readonly length: number;
  readonly time: Float64Array;
  /** Whether anybody said how much changed hands. */
  readonly traded: boolean;
  /** Goes up with every change. */
  readonly edition: number;
  /** The position of the first. 0 until more are put in front, and then less. */
  readonly origin: number;
  /** How long one usually lasts, in milliseconds. */
  readonly step: number;
  /** The last bar that had begun by a moment, or -1. */
  before: (time: number) => number;
  /** The position of a moment, between two bars or past the last as well. */
  place: (time: number) => number;
  /** The moment at a position, the other way. */
  moment: (position: number) => number;
  /** The lowest low and the highest high of any stretch, at once. */
  readonly lows: ReturnType<typeof createPyramid>;
  readonly highs: ReturnType<typeof createPyramid>;
  /** What's happening now: another price for the last bar, by its time, or the next bar. Charts that show it follow by themselves. */
  update: (bar: Bar) => void;
  /** Puts earlier ones in front, all of them before the first. */
  prepend: (data: BarData) => void;
  subscribe: (listener: (change: BarsChange) => void) => () => void;
};

const names = ["open", "high", "low", "close", "volume"] as const;

const byColumn = (data: BarData): BarColumns => {
  if (!Array.isArray(data)) return data as BarColumns;
  const list = data as readonly Bar[];
  // One that isn't there is no number, and nothing is drawn for it.
  const row = (name: keyof Bar) => Float64Array.from(list, (bar) => bar[name] ?? (name === "volume" ? 0 : Number.NaN));
  return { time: row("time"), open: row("open"), high: row("high"), low: row("low"), close: row("close"), volume: list.some(({ volume }) => volume !== undefined) ? row("volume") : undefined };
};
const timesOf = (time: BarColumns["time"], length: number) => {
  if (!("step" in time)) return time instanceof Float64Array ? time : Float64Array.from(time);
  const row = new Float64Array(length);
  for (let index = 0; index < length; index += 1) row[index] = time.start + index * time.step;
  return row;
};
const rowOf = (row: ArrayLike<number> | undefined, length: number) => (row instanceof Float64Array ? row : row ? Float64Array.from(row) : new Float64Array(length));

/** Prices as a chart reads them. Keep what it gives back: `update` it as prices come in, `prepend` what was before when somebody goes there. */
export function bars(given: BarData): Bars {
  const data = byColumn(given);
  let length = Math.min(data.open.length, data.high.length, data.low.length, data.close.length, "step" in data.time ? Number.POSITIVE_INFINITY : data.time.length, data.volume?.length ?? Number.POSITIVE_INFINITY);
  let time = timesOf(data.time, length);
  let rows = Object.fromEntries(names.map((name) => [name, rowOf(data[name], length)])) as Record<(typeof names)[number], Float64Array>;
  let traded = data.volume !== undefined;
  let edition = 0;
  let origin = 0;
  let step = 0;
  /** Whether the rows are ours to write in. They're copied the first time there's something to write. */
  let own = false;
  let lows: Pyramid | null = null;
  let highs: Pyramid | null = null;
  const listeners = new Set<(change: BarsChange) => void>();
  const tell = (change: BarsChange) => {
    edition += 1;
    listeners.forEach((listener) => listener(change));
  };

  /** The same rows with room before them and after them. */
  const moved = (row: Float64Array, front: number, room: number) => {
    const next = new Float64Array(front + room);
    next.set(row.subarray(0, length), front);
    return next;
  };
  const makeRoom = () => {
    if (own && length < time.length) return;
    const room = Math.max(256, Math.ceil(length * 1.25));
    time = moved(time, 0, room);
    for (const name of names) rows[name] = moved(rows[name], 0, room);
    own = true;
  };
  const usual = () => {
    if (step || length < 2) return step || 60_000;
    // The middle one of a few: a night here or there doesn't count. Evenly apart they could all be the last hour of a day.
    const count = Math.min(length - 1, 65);
    const apart = Array.from({ length: count }, (_, index) => (count < 65 ? index : Math.floor(((index * 0.6180339887) % 1) * (length - 1)))).map((at) => time[at + 1] - time[at]).sort((a, b) => a - b);
    return (step = apart[apart.length >> 1] || 60_000);
  };

  const self: Bars = {
    get length() { return length; },
    get time() { return time; },
    get open() { return rows.open; },
    get high() { return rows.high; },
    get low() { return rows.low; },
    get close() { return rows.close; },
    get volume() { return rows.volume; },
    get traded() { return traded; },
    get edition() { return edition; },
    get origin() { return origin; },
    get step() { return usual(); },
    get lows() { return (lows ??= createPyramid(rows.low, length)); },
    get highs() { return (highs ??= createPyramid(rows.high, length)); },
    before(at) {
      if (!length || at < time[0]) return -1;
      let [low, high] = [0, length - 1];
      while (low < high) {
        const middle = (low + high + 1) >> 1;
        if (time[middle] <= at) low = middle;
        else high = middle - 1;
      }
      return low;
    },
    place(at) {
      if (!length) return 0;
      const index = self.before(at);
      if (index < 0) return origin + (at - time[0]) / usual();
      if (index === length - 1) return origin + index + (at - time[index]) / usual();
      return origin + index + (at - time[index]) / (time[index + 1] - time[index]);
    },
    moment(position) {
      if (!length) return 0;
      const index = Math.floor(position - origin);
      const share = position - origin - index;
      if (index < 0) return time[0] + (position - origin) * usual();
      if (index >= length - 1) return time[length - 1] + (position - origin - length + 1) * usual();
      return time[index] + share * (time[index + 1] - time[index]);
    },
    update({ time: at, volume, ...prices }) {
      let index = self.before(at);
      const known = index >= 0 && time[index] === at;
      // One that was left out long ago isn't squeezed in: put them all in again for that.
      if (!known && index < length - 1) return;
      if (!known) index = length;
      if (!own || index >= time.length) makeRoom();
      time[index] = at;
      for (const name of ["open", "high", "low", "close"] as const) rows[name][index] = prices[name];
      if (volume !== undefined) {
        rows.volume[index] = volume;
        traded = true;
      } else if (!known) rows.volume[index] = 0;
      length = Math.max(length, index + 1);
      if (index < length - 2) lows = highs = null;
      lows?.renew(rows.low, length);
      highs?.renew(rows.high, length);
      tell({ from: index, before: 0 });
    },
    prepend(earlier) {
      const more = byColumn(earlier);
      const count = Math.min(more.open.length, "step" in more.time ? more.open.length : more.time.length);
      if (!count) return;
      const early = timesOf(more.time, count);
      const room = Math.max(256, Math.ceil(length * 1.25));
      time = moved(time, count, room);
      time.set(early.subarray(0, count));
      for (const name of names) {
        rows[name] = moved(rows[name], count, room);
        rows[name].set(rowOf(more[name], count).subarray(0, count));
      }
      own = true;
      length += count;
      origin -= count;
      lows = highs = null;
      tell({ from: 0, before: count });
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
  return self;
}

const made = new WeakMap<object, { data?: BarColumns; long: number; bars: Bars }>();
/** The same bars for the same rows, however often a page is drawn. */
export function asBars(data: Bars | BarData): Bars {
  if ("subscribe" in data) return data;
  if (!("close" in data)) {
    const known = made.get(data);
    if (known?.long === data.length) return known.bars;
    const next = bars(data);
    made.set(data, { long: data.length, bars: next });
    return next;
  }
  const known = made.get(data.close);
  if (known && names.every((name) => known.data?.[name] === data[name]) && known.long === data.close.length) return known.bars;
  const next = bars(data);
  made.set(data.close, { data, long: data.close.length, bars: next });
  return next;
}

/** Which bar has the highest of a row's figures from one bar to another, not included, or the lowest. The first, if there are several, and -1 if there's none. */
export function farthestOf(row: Float64Array, from: number, to: number, highest: boolean, pyramid?: Pyramid): number {
  let [first, end] = [from, to];
  // It's in the half that reaches as far as all of it.
  const reach = (one: number, other: number) => (highest ? pyramid!.read(one, other).high : pyramid!.read(one, other).low);
  if (pyramid && end - first > 256)
    for (const most = reach(first, end); end - first > 64; ) {
      const middle = (first + end) >> 1;
      if (reach(first, middle) === most) end = middle;
      else first = middle;
    }
  let best = -1;
  for (let index = first; index < end; index += 1) if (row[index] === row[index] && (best < 0 || (highest ? row[index] > row[best] : row[index] < row[best]))) best = index;
  return best;
}

export type Averaged = BarRows & { catchUp: (change: BarsChange | null) => void };
/**
 * Heikin-Ashi: each bar averaged with the one before, so a trend is one colour
 * and a doubt is short. They aren't prices anybody paid, and what's read off
 * the chart is still what was.
 */
export function averaged(source: Bars): Averaged {
  let row = { open: new Float64Array(0), high: new Float64Array(0), low: new Float64Array(0), close: new Float64Array(0) };
  const work = (from: number) => {
    const { open, high, low, close, length } = source;
    const { open: o, high: h, low: l, close: c } = row;
    // The one it goes on from: the last there was, over a hole if there is one.
    let before = from - 1;
    while (before >= 0 && c[before] !== c[before]) before -= 1;
    for (let index = from; index < length; index += 1) {
      c[index] = (open[index] + high[index] + low[index] + close[index]) / 4;
      if (c[index] !== c[index]) {
        o[index] = h[index] = l[index] = Number.NaN;
        continue;
      }
      o[index] = before >= 0 ? (o[before] + c[before]) / 2 : (open[index] + close[index]) / 2;
      before = index;
      h[index] = Math.max(high[index], o[index], c[index]);
      l[index] = Math.min(low[index], o[index], c[index]);
    }
  };
  const self: Averaged = {
    get open() { return row.open; },
    get high() { return row.high; },
    get low() { return row.low; },
    get close() { return row.close; },
    get volume() { return source.volume; },
    catchUp(change) {
      const room = source.time.length;
      let from = change?.from ?? 0;
      if (row.open.length < room || change?.before) {
        const longer = (old: Float64Array) => {
          const next = new Float64Array(room);
          if (!change?.before) next.set(old);
          return next;
        };
        if (!row.open.length || change?.before) from = 0;
        row = { open: longer(row.open), high: longer(row.high), low: longer(row.low), close: longer(row.close) };
      }
      work(from);
    },
  };
  self.catchUp(null);
  return self;
}

/** Another's closing prices, one for each of these bars: the last there was by then, and NaN before its first. From one bar on. */
export function alongside(source: Bars, other: Bars, into: Float64Array, from = 0): Float64Array {
  const row = into.length >= source.time.length ? into : new Float64Array(source.time.length);
  if (row !== into) row.set(into);
  const [mine, theirs, close] = [source.time, other.time, other.close];
  let at = from < source.length ? Math.max(0, other.before(mine[from])) : 0;
  // Where the other has a hole, what it cost before that.
  while (at > 0 && close[at] !== close[at]) at -= 1;
  for (let index = from, next = at + 1; index < source.length; index += 1) {
    for (; next < other.length && theirs[next] <= mine[index]; next += 1) if (close[next] === close[next]) at = next;
    row[index] = other.length && theirs[at] <= mine[index] ? close[at] : Number.NaN;
  }
  return row;
}
