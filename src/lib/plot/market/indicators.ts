import type { Bars } from "./bars.js";
import { anchorOf, type IndicatorKind, type Known, type Settings, type Source } from "./kinds.js";

/*
 * What the indicators come to. Each keeps all it has to remember in rows as
 * long as the bars, so it can go on from any bar: when a price changes at the
 * end, the last bar is worked out again and nothing else. A sum that has been
 * added to and taken from for long isn't quite the sum any more, so now and
 * then it's made anew.
 */

type Row = Float64Array;
type At = (index: number) => number;
export type Given = { bars: Bars; /** Where a day begins, a week, a month and a year: 1, 2, 3, 4. */ begins: Uint8Array };
type Work = (given: Given, rows: Row[], from: number, to: number, set: Settings) => void;

const ANEW = 512;

const priceOf = ({ open, high, low, close }: Bars, source: unknown): At =>
  ({
    open: (index: number) => open[index],
    high: (index: number) => high[index],
    low: (index: number) => low[index],
    close: (index: number) => close[index],
    hl2: (index: number) => (high[index] + low[index]) / 2,
    hlc3: (index: number) => (high[index] + low[index] + close[index]) / 3,
    ohlc4: (index: number) => (open[index] + high[index] + low[index] + close[index]) / 4,
  })[(source as Source) ?? "close"];

/** What the last `length` come to, kept in a row. */
function sums(of: At, length: number, row: Row, from: number, to: number) {
  for (let index = from; index < to; index += 1) {
    if (index % ANEW && index) row[index] = row[index - 1] + of(index) - (index >= length ? of(index - length) : 0);
    else {
      let sum = 0;
      for (let at = Math.max(0, index - length + 1); at <= index; at += 1) sum += of(at);
      row[index] = sum;
    }
  }
}

/** An average that takes a share of each new one. It begins with the plain average of the first `length` there are, from `first` on. */
function smooth(of: At, length: number, share: number, row: Row, from: number, to: number, first = 0) {
  const begins = first + length - 1;
  for (let index = from; index < to; index += 1) {
    if (index < begins) row[index] = Number.NaN;
    else if (index === begins) {
      let sum = 0;
      for (let at = first; at <= index; at += 1) sum += of(at);
      row[index] = sum / length;
    } else row[index] = row[index - 1] + share * (of(index) - row[index - 1]);
  }
}

/** Where the highest of the last `length` is, or the lowest with `sign` at -1. It's only looked for again once it has gone out of them. */
function furthest(of: Row, sign: 1 | -1, length: number, row: Row, from: number, to: number) {
  for (let index = from; index < to; index += 1) {
    const last = index ? row[index - 1] : -1;
    if (index && last > index - length) row[index] = of[index] * sign >= of[last] * sign ? index : last;
    else {
      let best = Math.max(0, index - length + 1);
      for (let at = best + 1; at <= index; at += 1) if (of[at] * sign >= of[best] * sign) best = at;
      row[index] = best;
    }
  }
}

const range = ({ high, low, close }: Bars): At => (index) => (index ? Math.max(high[index] - low[index], Math.abs(high[index] - close[index - 1]), Math.abs(low[index] - close[index - 1])) : high[0] - low[0]);
const plainMean = (of: Row, length: number, first: number, row: Row, from: number, to: number) => {
  for (let index = from; index < to; index += 1) {
    let sum = 0;
    for (let at = index - length + 1; at <= index; at += 1) sum += of[at] ?? Number.NaN;
    row[index] = index >= first + length - 1 ? sum / length : Number.NaN;
  }
};

export const works: Record<Exclude<IndicatorKind, "profile">, Work> = {
  sma({ bars }, [out, sum], from, to, { length, source }) {
    const long = Number(length);
    sums(priceOf(bars, source), long, sum, from, to);
    for (let index = from; index < to; index += 1) out[index] = index >= long - 1 ? sum[index] / long : Number.NaN;
  },
  ema: ({ bars }, [out], from, to, { length, source }) => smooth(priceOf(bars, source), Number(length), 2 / (Number(length) + 1), out, from, to),
  wma({ bars }, [out, sum, weighted], from, to, { length, source }) {
    const long = Number(length);
    const of = priceOf(bars, source);
    sums(of, long, sum, from, to);
    for (let index = from; index < to; index += 1) {
      if (index >= long && index % ANEW) weighted[index] = weighted[index - 1] + long * of(index) - sum[index - 1];
      else {
        let all = 0;
        for (let at = Math.max(0, index - long + 1); at <= index; at += 1) all += of(at) * (at - index + long);
        weighted[index] = all;
      }
      out[index] = index >= long - 1 ? weighted[index] / ((long * (long + 1)) / 2) : Number.NaN;
    }
  },
  bollinger({ bars }, [middle, upper, lower, sum, squares], from, to, { length, width, source }) {
    const long = Number(length);
    const of = priceOf(bars, source);
    // Counted from the first price: the squares of large figures leave nothing of their small differences.
    const zero = of(0);
    const less: At = (index) => of(index) - zero;
    sums(less, long, sum, from, to);
    sums((index) => less(index) ** 2, long, squares, from, to);
    for (let index = from; index < to; index += 1) {
      const mean = index >= long - 1 ? sum[index] / long : Number.NaN;
      const spread = Math.sqrt(Math.max(0, squares[index] / long - mean * mean)) * Number(width);
      middle[index] = mean + zero;
      upper[index] = mean + zero + spread;
      lower[index] = mean + zero - spread;
    }
  },
  vwap({ bars, begins }, rows, from, to, { anchor, width }) {
    const [traded, apart] = rows.slice(-2);
    const [mean, upper, lower] = rows.slice(0, -2);
    const least = anchorOf(anchor as string, bars.step);
    const { volume } = bars;
    const of = priceOf(bars, "hlc3");
    for (let index = from; index < to; index += 1) {
      const anew = !index || begins[index] >= least;
      const [before, sum, spread] = anew ? [0, 0, 0] : [mean[index - 1], traded[index - 1], apart[index - 1]];
      const [price, size] = [of(index), volume[index] || 0];
      const all = sum + size;
      const now = all ? (sum ? before : 0) + ((price - (sum ? before : 0)) * size) / all : Number.NaN;
      mean[index] = now;
      traded[index] = all;
      apart[index] = all ? spread + size * (price - (sum ? before : now)) * (price - now) : 0;
      if (!upper) continue;
      const wide = Number(width) * Math.sqrt(Math.max(0, all ? apart[index] / all : 0));
      upper[index] = now + wide;
      lower[index] = now - wide;
    }
  },
  ichimoku({ bars }, [conversion, base, leadA, leadB, lagging, ...kept], from, to, { fast, slow, long }) {
    const { high, low, close } = bars;
    const middles = [Number(fast), Number(slow), Number(long)].map((length, which) => {
      const [top, bottom] = [kept[which * 2], kept[which * 2 + 1]];
      furthest(high, 1, length, top, from, to);
      furthest(low, -1, length, bottom, from, to);
      return (index: number) => (index >= length - 1 ? (high[top[index]] + low[bottom[index]]) / 2 : Number.NaN);
    });
    for (let index = from; index < to; index += 1) {
      conversion[index] = middles[0](index);
      base[index] = middles[1](index);
      leadA[index] = (conversion[index] + base[index]) / 2;
      leadB[index] = middles[2](index);
      lagging[index] = close[index];
    }
  },
  supertrend({ bars }, [rising, falling, average, ceiling, floor, way], from, to, { length, width }) {
    const { high, low, close } = bars;
    const long = Number(length);
    smooth(range(bars), long, 1 / long, average, from, to);
    for (let index = from; index < to; index += 1) {
      const far = Number(width) * average[index];
      const middle = (high[index] + low[index]) / 2;
      const known = index >= long;
      // Each only comes nearer to the price, until the price goes through it.
      const [top, bottom] = [middle + far, middle - far];
      ceiling[index] = known && !(top < ceiling[index - 1] || close[index - 1] > ceiling[index - 1]) ? ceiling[index - 1] : top;
      floor[index] = known && !(bottom > floor[index - 1] || close[index - 1] < floor[index - 1]) ? floor[index - 1] : bottom;
      const up = known ? (way[index - 1] > 0 ? close[index] >= floor[index] : close[index] > ceiling[index]) : true;
      way[index] = up ? 1 : -1;
      const there = index >= long - 1;
      rising[index] = there && up ? floor[index] : Number.NaN;
      falling[index] = there && !up ? ceiling[index] : Number.NaN;
    }
  },
  volume({ bars }, [out, average, sum], from, to, { length }) {
    const { volume } = bars;
    const long = Number(length);
    sums((index) => volume[index], long, sum, from, to);
    for (let index = from; index < to; index += 1) {
      out[index] = volume[index];
      average[index] = index >= long - 1 ? sum[index] / long : Number.NaN;
    }
  },
  rsi({ bars }, [out, gains, losses], from, to, { length }) {
    const { close } = bars;
    const long = Number(length);
    smooth((index) => Math.max(0, close[index] - close[index - 1]), long, 1 / long, gains, from, to, 1);
    smooth((index) => Math.max(0, close[index - 1] - close[index]), long, 1 / long, losses, from, to, 1);
    for (let index = from; index < to; index += 1) out[index] = gains[index] + losses[index] === 0 ? 50 : (100 * gains[index]) / (gains[index] + losses[index]);
  },
  macd({ bars }, [apart, line, signal, quick, late], from, to, set) {
    const { close } = bars;
    const [fast, slow, long] = [Number(set.fast), Number(set.slow), Number(set.signal)];
    const of: At = (index) => close[index];
    smooth(of, fast, 2 / (fast + 1), quick, from, to);
    smooth(of, slow, 2 / (slow + 1), late, from, to);
    for (let index = from; index < to; index += 1) line[index] = quick[index] - late[index];
    smooth((index) => line[index], long, 2 / (long + 1), signal, from, to, Math.max(fast, slow) - 1);
    for (let index = from; index < to; index += 1) apart[index] = line[index] - signal[index];
  },
  stochastic({ bars }, [quick, slow, raw, top, bottom], from, to, set) {
    const { high, low, close } = bars;
    const [length, even, signal] = [Number(set.length), Number(set.smooth), Number(set.signal)];
    furthest(high, 1, length, top, from, to);
    furthest(low, -1, length, bottom, from, to);
    for (let index = from; index < to; index += 1) {
      const [highest, lowest] = [high[top[index]], low[bottom[index]]];
      raw[index] = index < length - 1 ? Number.NaN : highest === lowest ? 50 : (100 * (close[index] - lowest)) / (highest - lowest);
    }
    plainMean(raw, even, length - 1, quick, from, to);
    plainMean(quick, signal, length + even - 2, slow, from, to);
  },
  atr: ({ bars }, [out], from, to, { length }) => smooth(range(bars), Number(length), 1 / Number(length), out, from, to),
  obv({ bars }, [out], from, to) {
    const { close, volume } = bars;
    for (let index = from; index < to; index += 1) out[index] = index ? out[index - 1] + Math.sign(close[index] - close[index - 1]) * (volume[index] || 0) : 0;
  },
};

/** Fills in the rows of an indicator from one bar to another. */
export function reckon(known: Known, given: Given, rows: Row[], from: number, to: number) {
  const { own, kind } = known;
  if (typeof own === "function") for (let index = from; index < to; index += 1) rows[0][index] = own(given.bars, index, index ? rows[0][index - 1] : Number.NaN);
  else if (own) own.work(given.bars, rows, from, to);
  else if (kind && kind !== "profile") works[kind](given, rows, from, to, known.settings);
}

/** How much changed hands at each height, over a stretch of bars. */
export type Profile = { /** The height of the lowest row, and how tall each is. */ low: number; tall: number; up: Float64Array; down: Float64Array; most: number; /** The row with the most, and the rows that hold seven tenths of all of it round that one. */ busiest: number; from: number; to: number };

/** No more bars than this are gone through for it one by one. */
const PLENTY = 6000;
/** Spreads what changed hands in each bar evenly from its low to its high. Of very many bars, several go together. */
export function profileOf({ low, high, open, close, volume }: Bars, from: number, to: number, rows: number, [bottom, top]: readonly [number, number]): Profile {
  const tall = (top - bottom) / rows || 1;
  const [up, down] = [new Float64Array(rows), new Float64Array(rows)];
  const each = Math.max(1, Math.ceil((to - from) / PLENTY));
  for (let index = from; index < to; index += each) {
    let [lowest, highest, sum] = [low[index], high[index], volume[index] || 0];
    const last = Math.min(index + each, to) - 1;
    for (let more = index + 1; more <= last; more += 1) {
      if (!(low[more] >= lowest)) lowest = low[more] === low[more] ? low[more] : lowest;
      if (!(high[more] <= highest)) highest = high[more] === high[more] ? high[more] : highest;
      sum += volume[more] || 0;
    }
    if (!(sum > 0) || lowest !== lowest) continue;
    const into = close[last] >= open[index] ? up : down;
    const [first, end] = [Math.max(0, Math.floor((lowest - bottom) / tall)), Math.min(rows - 1, Math.floor((highest - bottom) / tall))];
    const span = highest - lowest;
    if (first >= end || !span) {
      if (first < rows && end >= 0) into[Math.min(rows - 1, first)] += sum;
      continue;
    }
    for (let row = first; row <= end; row += 1) into[row] += (sum * (Math.min(highest, bottom + (row + 1) * tall) - Math.max(lowest, bottom + row * tall))) / span;
  }
  let [most, busiest, all] = [0, 0, 0];
  for (let row = 0; row < rows; row += 1) {
    const sum = up[row] + down[row];
    all += sum;
    if (sum > most) [most, busiest] = [sum, row];
  }
  // Out from the busiest, taking the busier neighbour each time.
  let [first, end, held] = [busiest, busiest, most];
  const at = (row: number) => (row >= 0 && row < rows ? up[row] + down[row] : -1);
  while (held < all * 0.7 && (first > 0 || end < rows - 1)) {
    if (at(end + 1) >= at(first - 1)) held += at((end += 1));
    else held += at((first -= 1));
  }
  return { low: bottom, tall, up, down, most, busiest, from: first, to: end };
}
