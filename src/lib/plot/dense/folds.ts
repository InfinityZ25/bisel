import type { Columns } from "../columns.js";
import type { Pyramid, Summary } from "../pyramid.js";

/*
 * A chart cut in bands and folded into the height of one of them: what's past
 * the first band is laid over it in a stronger colour, and what's under zero is
 * turned up in another. Then forty of them are as tall as one was.
 */

/** Three are told apart at a glance. A fourth is one colour too many. */
export const BANDS = 3;

/** How large one band has to be for the highest of some figures to fit in all of them. One in two hundred may go past it, or a single spike would flatten everything. */
export function bandFor(distances: number[]): number {
  const known = distances.filter((each) => each > 0).sort((one, other) => one - other);
  if (!known.length) return 1;
  const high = known[Math.min(known.length - 1, Math.floor(known.length * 0.995))];
  const rough = high / BANDS;
  const power = 10 ** Math.floor(Math.log10(rough));
  return Number(([1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((each) => each * power).find((each) => each >= rough * 0.999) ?? rough).toPrecision(12));
}

/** Some of the figures of a series, evenly picked: enough to know what's usual without sorting a hundred thousand. */
export function some(pyramid: Pyramid, from = 0, to = pyramid.length, most = 600): number[] {
  const step = Math.max(1, (to - from) / most);
  const found: number[] = [];
  for (let at = from; at < to; at += step) {
    const value = pyramid.value(Math.floor(at));
    if (value === value) found.push(value);
  }
  return found;
}
export function middle(values: ArrayLike<number>): number {
  if (!values.length) return Number.NaN;
  // A typed one is sorted without asking which is larger.
  const sorted = Float64Array.from(values).sort();
  return (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2;
}

/** So many places a stretch is looked at in, whatever it's long. */
const PLACES = 1500;

/**
 * How odd each series is in a stretch: how far it goes from what the others do
 * at the same time, set against how far that is for the one in the middle. It's
 * measured twice and the larger counts, or one kind of odd would hide the other:
 * by the tenth of the time in which it's furthest, for what goes on for weeks,
 * and by its one furthest moment, for what's over in a day. One that goes up when
 * all go up isn't odd, however high it goes.
 */
export function oddness(columns: Columns, from: number, to: number, places = PLACES): number[] {
  const [first, last] = [Math.max(0, from), Math.min(columns.length, to)];
  const wide = Math.max(1, Math.ceil((last - first) / places));
  const count = Math.max(1, Math.ceil((last - first) / wide));
  const summary: Summary = { low: 0, high: 0, sum: 0, count: 0 };
  // Each against its own level: one that's always a little higher isn't odd for that.
  const away = Array.from({ length: columns.width }, (_, series) => {
    const pyramid = columns.pyramid(series);
    const row = Float64Array.from({ length: count }, (_, place) => {
      const { sum, count: known } = pyramid.read(first + place * wide, Math.min(last, first + (place + 1) * wide), summary);
      return known ? sum / known : Number.NaN;
    });
    const level = middle(row.filter((value) => value === value));
    return row.map((value) => value - level);
  });
  const now = new Float64Array(away.length);
  for (let place = 0; place < count; place += 1) {
    let known = 0;
    for (const row of away) if (row[place] === row[place]) now[known++] = row[place];
    const usual = middle(now.subarray(0, known));
    for (const row of away) row[place] -= usual;
  }
  const lasting = away.map((row) => {
    const sorted = row.filter((value) => value === value).map(Math.abs).sort();
    const top = sorted.subarray(Math.floor(sorted.length * 0.9));
    return top.length ? top.reduce((sum, value) => sum + value, 0) / top.length : 0;
  });
  const sudden = away.map((row) => {
    let far = 0;
    // Twice running and to the same side: once alone may be a slip of whatever measures it.
    for (let place = 1; place < count; place += 1) if (row[place] * row[place - 1] > 0) far = Math.max(far, Math.min(Math.abs(row[place]), Math.abs(row[place - 1])));
    return far;
  });
  // The one in the middle is as odd as anybody.
  const [often, once] = [lasting, sudden].map((all) => middle(all.filter((each) => each > 0)) || 1);
  return lasting.map((each, series) => Math.max(each / often, sudden[series] / once));
}
