import { createPyramid, type Figures, type Pyramid } from "./pyramid.js";

/** When each point was: one by one in milliseconds, growing, or evenly apart from a start, which takes no memory. */
export type Times = ArrayLike<number> | { start: number; step: number };

/**
 * Figures over time, by column: one row of times, and a row of values as long
 * for each series, plain or typed. null and NaN are gaps. It can grow at the
 * end, and that costs what's added and not what's there.
 */
export type Columns = {
  readonly length: number;
  /** How many series there are. */
  readonly width: number;
  /** Goes up each time something is added. */
  readonly edition: number;
  /** The first and the last moment there's something at. */
  readonly range: readonly [from: number, to: number];
  /** How far apart two points usually are. */
  readonly step: number;
  time: (index: number) => number;
  /** The last point at or before a moment, or -1. */
  before: (time: number) => number;
  /** The point nearest to a moment. */
  nearest: (time: number) => number;
  value: (series: number, index: number) => number;
  /** The lowest, highest and average of any stretch of a series, at once. Made when it's first asked for. */
  pyramid: (series: number) => Pyramid;
  /** Another moment at the end, with a value for each series. Charts that show it follow by themselves. */
  add: (time: number, values: readonly (number | null)[]) => void;
  subscribe: (listener: () => void) => () => void;
};

/** What a chart takes: the figures as they are, or as `columns` made of them when more will come. */
export type ColumnData = Columns | { times: Times; values: readonly Figures[] };

const isEven = (times: Times): times is { start: number; step: number } => "step" in times;

/** Figures over time as charts read them: when each was, and a list of values for each line. `add` puts another at the end, and the charts that show it follow. */
export function columns(times: Times, values: readonly Figures[]): Columns {
  let stamps: ArrayLike<number> | null = isEven(times) ? null : times;
  const even = isEven(times) ? times : null;
  let rows = [...values];
  let length = Math.min(stamps?.length ?? Number.POSITIVE_INFINITY, ...rows.map((row) => row.length));
  if (!Number.isFinite(length)) length = 0;
  let edition = 0;
  let step = even?.step ?? 0;
  /** Whether the rows are ours to write in. They're copied the first time something's added. */
  let own = false;
  const pyramids: (Pyramid | undefined)[] = [];
  const listeners = new Set<() => void>();

  const time = (index: number) => (stamps ? stamps[index] : even!.start + index * even!.step);
  const usual = () => {
    if (step || length < 2) return step || 1;
    // The middle one of a few: a gap here or there doesn't count.
    const seen = Array.from({ length: Math.min(length - 1, 33) }, (_, index) => Math.floor((index * (length - 1)) / Math.min(length - 1, 33))).map((at) => time(at + 1) - time(at)).sort((a, b) => a - b);
    return (step = seen[seen.length >> 1] || 1);
  };
  const roomy = (old: Figures, room: number) => {
    const next = new Float64Array(room);
    for (let index = 0; index < length; index += 1) next[index] = old[index] ?? Number.NaN;
    return next;
  };

  const self: Columns = {
    get length() { return length; },
    get width() { return rows.length; },
    get edition() { return edition; },
    get range() { return [length ? time(0) : 0, length ? time(length - 1) : 0] as const; },
    get step() { return usual(); },
    time,
    before(at) {
      if (!length || at < time(0)) return -1;
      if (!stamps) return Math.min(length - 1, Math.floor((at - even!.start) / even!.step));
      let [low, high] = [0, length - 1];
      while (low < high) {
        const middle = (low + high + 1) >> 1;
        if (stamps[middle] <= at) low = middle;
        else high = middle - 1;
      }
      return low;
    },
    nearest(at) {
      const index = self.before(at);
      return index < 0 ? 0 : index < length - 1 && time(index + 1) - at < at - time(index) ? index + 1 : index;
    },
    value: (series, index) => (index >= 0 && index < length ? ((rows[series]?.[index] as number | null | undefined) ?? Number.NaN) : Number.NaN),
    pyramid(series) {
      const pyramid = (pyramids[series] ??= createPyramid(rows[series], length));
      if (pyramid.length !== length) pyramid.extend(rows[series], length);
      return pyramid;
    },
    add(at, next) {
      if (!own || length >= rows[0].length) {
        const room = Math.max(64, Math.ceil(length * 1.5));
        rows = rows.map((row) => roomy(row, room));
        if (stamps) stamps = roomy(stamps, room);
        own = true;
      }
      // Evenly apart until one isn't. From there on each has its own.
      if (!stamps && Math.abs(at - time(length)) > even!.step * 1e-6) {
        const written = new Float64Array(rows[0].length);
        for (let index = 0; index < length; index += 1) written[index] = time(index);
        stamps = written;
      }
      if (stamps) (stamps as Float64Array)[length] = at;
      rows.forEach((row, index) => ((row as Float64Array)[length] = next[index] ?? Number.NaN));
      length += 1;
      edition += 1;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
  return self;
}

const made = new WeakMap<object, { times: Times; values: readonly Figures[]; columns: Columns }>();
/** The same columns for the same figures, however often a page is drawn: they're known by their rows, so `data={{ times, values: [heights] }}` can be written in place. */
export function asColumns(data: ColumnData): Columns {
  if ("subscribe" in data) return data;
  const { times, values } = data;
  if (!values.length) return columns([], []);
  const known = made.get(values[0]);
  const sameTimes = known && (known.times === times || (isEven(known.times) && isEven(times) && known.times.start === times.start && known.times.step === times.step));
  if (sameTimes && known.values.length === values.length && known.values.every((row, index) => row === values[index]) && known.columns.length === Math.min(isEven(times) ? Number.POSITIVE_INFINITY : times.length, ...values.map((row) => row.length))) return known.columns;
  const next = columns(times, values);
  made.set(values[0], { times, values, columns: next });
  return next;
}
