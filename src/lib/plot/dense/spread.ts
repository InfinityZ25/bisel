import { between } from "../../steps.js";

/*
 * How figures are spread: how many are under any of them, and which one a share
 * of them is under. From those two come the bars, the curves and the quarters,
 * whether the figures are there one by one or only counted.
 */
export type Spread = {
  readonly count: number;
  readonly low: number;
  readonly high: number;
  /** How many are under a value. */
  under: (value: number) => number;
  /** The value that this share of them is under: 0.5 is the middle one. NaN when there are none. */
  at: (share: number) => number;
};

/** The first in a growing list that isn't under a value. */
export function firstFrom(sorted: ArrayLike<number>, value: number): number {
  let [from, to] = [0, sorted.length];
  while (from < to) {
    const middle = (from + to) >> 1;
    if (sorted[middle] < value) from = middle + 1;
    else to = middle;
  }
  return from;
}

/** The spread of figures that are all at hand. null and NaN are nobody. */
export function spreadOf(values: ArrayLike<number | null>): Spread & { sorted: Float64Array } {
  const known = new Float64Array(values.length);
  let count = 0;
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index];
    if (value !== null && Number.isFinite(value)) known[count++] = value;
  }
  const sorted = known.subarray(0, count).sort();
  return {
    sorted,
    count,
    low: count ? sorted[0] : Number.NaN,
    high: count ? sorted[count - 1] : Number.NaN,
    under: (value) => firstFrom(sorted, value),
    at(share) {
      if (!count) return Number.NaN;
      const place = between(share, 0, 1) * (count - 1);
      const before = Math.floor(place);
      return sorted[before] + ((sorted[before + 1] ?? sorted[before]) - sorted[before]) * (place - before);
    },
  };
}

/** The spread of figures that are only counted, in narrow steps from `from`. Exact at the edges of the steps, and even between them. */
export function spreadOfCounts(counts: ArrayLike<number>, from: number, step: number, size = counts.length): Spread {
  const sums = new Float64Array(size + 1);
  let [first, last] = [-1, -1];
  for (let index = 0; index < size; index += 1) {
    sums[index + 1] = sums[index] + counts[index];
    if (!counts[index]) continue;
    if (first < 0) first = index;
    last = index;
  }
  const count = sums[size];
  return {
    count,
    low: count ? from + first * step : Number.NaN,
    high: count ? from + (last + 1) * step : Number.NaN,
    under(value) {
      // What a float leaves over at an edge isn't a part of the next step.
      const place = Math.round(((value - from) / step) * 1e6) / 1e6;
      if (place <= 0) return 0;
      if (place >= size) return count;
      const whole = Math.floor(place);
      return sums[whole] + counts[whole] * (place - whole);
    },
    at(share) {
      if (!count) return Number.NaN;
      const wanted = between(share, 0, 1) * count;
      const place = Math.max(0, firstFrom(sums, wanted) - 1);
      return from + (place + (counts[place] ? (wanted - sums[place]) / counts[place] : 0)) * step;
    },
  };
}

const tidy = (value: number) => Number(value.toPrecision(12));

/** The widths a bar may have for figures over a span: 1, 2 and 5 of something, from a four hundredth of it to a third. */
export function widthsFor(span: number, least = 0): number[] {
  if (!(span > 0)) return [1];
  const widths: number[] = [];
  for (let power = Math.floor(Math.log10(span / 400)); 10 ** power <= span / 3; power += 1)
    for (const each of [1, 2, 5]) {
      const width = tidy(each * 10 ** power);
      if (width >= Math.max(least, span / 400) * (1 - 1e-9) && width <= span / 3) widths.push(width);
    }
  return widths.length ? widths : [tidy(10 ** Math.floor(Math.log10(span)))];
}

/** The narrowest width that still says something about figures like these, by Freedman and Diaconis: the more there are and the closer together, the narrower. It's taken from the ones that are allowed. */
export function goodWidth(spreads: readonly Spread[], widths: readonly number[], most: number): number {
  // Between what each group would like: the narrowest of them would be a saw for the others.
  const each = spreads.filter(({ count, low, high }) => count > 1 && high > low).map((spread) => (2 * (spread.at(0.75) - spread.at(0.25) || (spread.high - spread.low) / 4)) / Math.cbrt(spread.count));
  const wanted = each.length ? Math.exp(each.reduce((sum, width) => sum + Math.log(width), 0) / each.length) : Infinity;
  const span = Math.max(...spreads.map(({ high }) => (high === high ? high : -Infinity))) - Math.min(...spreads.map(({ low }) => (low === low ? low : Infinity)));
  const allowed = widths.filter((width) => span / width <= most);
  const from = allowed.length ? allowed : widths.slice(-1);
  if (!Number.isFinite(wanted)) return from[Math.floor(from.length / 2)];
  return from.reduce((best, width) => (Math.abs(Math.log(width / wanted)) < Math.abs(Math.log(best / wanted)) ? width : best), from[0]);
}

export type Bars = { /** Where the first begins. */ from: number; width: number; counts: Float64Array };
/** How many there are in each bar, from the one that holds `from` to the one that holds `to`. Bars begin at whole numbers of their width, so nothing else moves them. */
export function barsOf(spread: Spread, width: number, from = spread.low, to = spread.high): Bars {
  const known = counted.get(spread);
  const key = `${width}|${from}|${to}`;
  const bars = known?.get(key) ?? countBars(spread, width, from, to);
  if (!known) counted.set(spread, new Map([[key, bars]]));
  else if (known.size < 8) known.set(key, bars);
  return bars;
}
/** They're asked for on every frame, and only others when the figures are. */
const counted = new WeakMap<Spread, Map<string, Bars>>();
function countBars(spread: Spread, width: number, from: number, to: number): Bars {
  const first = Math.floor(from / width + 1e-9);
  const last = Math.max(first + 1, Math.ceil(to / width - 1e-9));
  const size = Math.min(4000, Number.isFinite(last - first) ? last - first : 0);
  const counts = new Float64Array(size);
  // What a whole number is multiplied by leaves nothing over.
  const edge = (at: number) => (Number.isInteger(width) ? at * width : tidy(at * width));
  let under = size ? spread.under(edge(first)) : 0;
  for (let index = 0; index < size; index += 1) {
    const next = spread.under(edge(first + index + 1));
    counts[index] = next - under;
    under = next;
  }
  // The highest there is belongs to the last bar, though that's where it ends.
  if (size && spread.high === edge(first + size)) counts[size - 1] += spread.count - under;
  return { from: tidy(first * width), width, counts };
}

/**
 * How dense they are at evenly spaced places from one value to another, as a
 * share of them for each one of the scale. Smoothed by a bell as wide as
 * Silverman says for so many, which never makes a hump there wasn't one for;
 * and it stops where the figures do, instead of fading out past the lowest.
 */
export function curveOf(spread: Spread, from: number, to: number, places: number): Float64Array {
  const curve = new Float64Array(places);
  if (spread.count < 2 || !(to > from)) return curve;
  const step = (to - from) / (places - 1);
  const quarters = (spread.at(0.75) - spread.at(0.25)) / 1.349;
  const wide = (spread.at(0.977) - spread.at(0.023)) / 4;
  const bell = 0.9 * (Math.min(quarters || wide, wide || quarters) || (spread.high - spread.low) / 6 || step) * spread.count ** -0.2;
  const reach = Math.max(1, Math.ceil((bell * 3.2) / step));
  const weights = Array.from({ length: reach * 2 + 1 }, (_, index) => Math.exp(-0.5 * (((index - reach) * step) / bell) ** 2));
  const whole = weights.reduce((sum, weight) => sum + weight, 0);
  // Past the lowest and the highest what's there is seen as in a mirror, or the curve would sink at an end for no reason.
  const [first, last] = [Math.round((spread.low - from) / step), Math.round((spread.high - from) / step)];
  const known = (place: number) => spread.under(from + (place + 0.5) * step) - spread.under(from + (place - 0.5) * step);
  const top = known(last) + spread.count - spread.under(from + (last + 0.5) * step);
  const counts = Float64Array.from({ length: places + reach * 2 }, (_, index) => {
    const place = index - reach;
    const seen = place < first ? 2 * first - 1 - place : place > last ? 2 * last + 1 - place : place;
    return seen < first || seen > last ? 0 : seen === last ? top : known(seen);
  });
  for (let index = Math.max(0, first); index <= Math.min(places - 1, last); index += 1) {
    let sum = 0;
    for (let by = 0; by < weights.length; by += 1) sum += counts[index + by] * weights[by];
    curve[index] = sum / whole / step / spread.count;
  }
  return curve;
}

export type Box = { low: number; quarter: number; middle: number; three: number; high: number; /** As far as figures go that aren't far from the rest: Tukey's one and a half boxes. */ from: number; to: number };
export function boxOf(spread: Spread): Box {
  const [quarter, middle, three] = [0.25, 0.5, 0.75].map(spread.at);
  const reach = (three - quarter) * 1.5;
  return { low: spread.low, high: spread.high, quarter, middle, three, from: Math.max(spread.low, quarter - reach), to: Math.min(spread.high, three + reach) };
}
