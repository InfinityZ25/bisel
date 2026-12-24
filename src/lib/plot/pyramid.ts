/*
 * The lowest and highest of any stretch of a long row of figures, without
 * looking at them all. They're put together by sixteens, those by fours, and so
 * on up: a tenth more memory, made once, and a figure added at the end only
 * touches the last of each. It's what lets a million points be drawn as the
 * thousand pixels they come to, with every peak still in it.
 */

export type Figures = ArrayLike<number | null>;

/** What a stretch comes to. With nothing in it, count is 0 and low and high are NaN. */
export type Summary = { low: number; high: number; sum: number; count: number };

export type Pyramid = {
  /** How many figures it knows of. */
  readonly length: number;
  /** Takes in what's been added at the end. Give it the row again if that's been moved to a longer one. */
  extend: (values: Figures, length?: number) => void;
  /** The same when the last figure may be another one than it was, as a price that's still moving is. */
  renew: (values: Figures, length?: number) => void;
  /** What a stretch comes to, `to` not included. Give it an object to write in when it's asked for a thousand times. */
  read: (from: number, to: number, into?: Summary) => Summary;
  /** One figure, NaN where there's none. */
  value: (index: number) => number;
  /** The rows it keeps for stretches of this many or a few less, for whoever goes through thousands of them in a row. null when that's fewer than it puts together. */
  level: (size: number) => Level | null;
};

const FIRST = 16;
const NEXT = 4;

/** How many figures each of its places stands for, and what those come to. */
export type Level = { size: number; lows: Float64Array; highs: Float64Array; sums: Float64Array; counts: Uint32Array; /** How many figures it has been told of. */ known: number };
const longer = <T extends Float64Array | Uint32Array>(old: T, length: number): T => {
  const next = new (old.constructor as new (length: number) => T)(length);
  next.set(old);
  return next;
};

export function createPyramid(values: Figures, length = values.length): Pyramid {
  let row = values;
  let known = 0;
  const levels: Level[] = [];

  /** Adds single figures to what's there. null and NaN are both nothing. */
  const single = (from: number, to: number, into: Summary) => {
    let { low, high, sum, count } = into;
    for (let index = from; index < to; index += 1) {
      const value = row[index] as number;
      if (value === null || value !== value) continue;
      if (!(value >= low)) low = value;
      if (!(value <= high)) high = value;
      sum += value;
      count += 1;
    }
    into.low = low;
    into.high = high;
    into.sum = sum;
    into.count = count;
  };
  const whole = ({ lows, highs, sums, counts }: Level, from: number, to: number, into: Summary) => {
    for (let index = from; index < to; index += 1) {
      if (!counts[index]) continue;
      if (!(lows[index] >= into.low)) into.low = lows[index];
      if (!(highs[index] <= into.high)) into.high = highs[index];
      into.sum += sums[index];
      into.count += counts[index];
    }
  };
  const empty = (into: Summary) => {
    into.low = into.high = Number.NaN;
    into.sum = into.count = 0;
    return into;
  };
  const scratch = empty({ low: 0, high: 0, sum: 0, count: 0 });

  const pyramid: Pyramid = {
    get length() { return known; },
    extend(next, length = next.length) {
      row = next;
      known = length;
      for (let size = FIRST, depth = 0; size < length || !depth; size *= NEXT, depth += 1) {
        const count = Math.ceil(length / size);
        let level = levels[depth];
        if (!level) levels.push((level = { size, lows: new Float64Array(count), highs: new Float64Array(count), sums: new Float64Array(count), counts: new Uint32Array(count), known: 0 }));
        else if (count > level.counts.length) {
          const room = Math.ceil(count * 1.5);
          Object.assign(level, { lows: longer(level.lows, room), highs: longer(level.highs, room), sums: longer(level.sums, room), counts: longer(level.counts, room) });
        }
        // From the last one it had, which may not have been full.
        const under = levels[depth - 1];
        for (let index = Math.floor(Math.min(level.known, length) / size); index < count; index += 1) {
          const into = empty(scratch);
          if (under) whole(under, index * NEXT, Math.min((index + 1) * NEXT, Math.ceil(length / under.size)), into);
          else single(index * size, Math.min((index + 1) * size, length), into);
          level.lows[index] = into.low;
          level.highs[index] = into.high;
          level.sums[index] = into.sum;
          level.counts[index] = into.count;
        }
        level.known = length;
      }
    },
    renew(next, length = next.length) {
      // Told again of all but the last, it takes the last in as a new one.
      pyramid.extend(next, Math.max(0, Math.min(known, length) - 1));
      pyramid.extend(next, length);
    },
    read(from, to, into = { low: 0, high: 0, sum: 0, count: 0 }) {
      empty(into);
      let [start, end] = [Math.max(0, Math.floor(from)), Math.min(known, Math.floor(to))];
      if (end - start <= FIRST * 2) {
        single(start, end, into);
        return into;
      }
      const first = Math.ceil(start / FIRST);
      const last = Math.floor(end / FIRST);
      single(start, first * FIRST, into);
      single(last * FIRST, end, into);
      // Up from both ends, taking what sticks out at each level.
      [start, end] = [first, last];
      for (let depth = 0; start < end; depth += 1) {
        const level = levels[depth];
        const [up, down] = [Math.ceil(start / NEXT), Math.floor(end / NEXT)];
        if (up >= down || depth === levels.length - 1) {
          whole(level, start, end, into);
          break;
        }
        whole(level, start, up * NEXT, into);
        whole(level, down * NEXT, end, into);
        [start, end] = [up, down];
      }
      return into;
    },
    level: (size) => levels.findLast((level) => level.size <= size) ?? null,
    value: (index) => (index >= 0 && index < known ? ((row[index] as number | null) ?? Number.NaN) : Number.NaN),
  };
  pyramid.extend(values, length);
  return pyramid;
}
