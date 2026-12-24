import type { Columns } from "../columns.js";

/*
 * Series over time as a graphics card wants them: evenly apart, as so many
 * bands from what's usual, and again for every two, every four and so on, so
 * that there's always one with about a figure to a pixel.
 */

/** Stands for no figure: no series goes that many bands under. */
export const NONE = -1000;
/** One row after another, each as long as `wide`. `weights` is how many things each stands for, when it's the average of some. */
export type Level = { size: number; wide: number; averages: Float32Array; peaks: Float32Array; weights: Float32Array | null };
export type Levels = { start: number; step: number; rows: number; levels: Level[] };

/** The next one up: every two as one, with their average and whichever goes furthest. */
export function halved({ size, wide, averages, peaks, weights }: Level, rows: number): Level {
  const room = () => new Float32Array(rows * Math.ceil(wide / 2));
  const next: Level = { size: size * 2, wide: Math.ceil(wide / 2), averages: room(), peaks: room(), weights: weights && room() };
  for (let row = 0; row < rows; row += 1)
    for (let at = 0; at < next.wide; at += 1) {
      const first = row * wide + at * 2;
      const into = row * next.wide + at;
      const [one, other] = [averages[first], at * 2 + 1 < wide ? averages[first + 1] : NONE];
      const [mine, theirs] = weights ? [weights[first], at * 2 + 1 < wide ? weights[first + 1] : 0] : [1, 1];
      next.averages[into] = one === NONE ? other : other === NONE ? one : (one * mine + other * theirs) / (mine + theirs);
      if (weights) next.weights![into] = mine + theirs;
      const [peak, after] = [peaks[first], at * 2 + 1 < wide ? peaks[first + 1] : NONE];
      next.peaks[into] = peak === NONE ? after : after === NONE || Math.abs(peak) >= Math.abs(after) ? peak : after;
    }
  return next;
}

/** All of them, for figures of which `base` is what's usual in a row and `band` how large a band is. `weight` says how many things a figure is the average of. Where there'd be more than `most` in all, they begin with several taken together. */
export function levelsOf(columns: Columns, base: (row: number) => number, band: number, most = 4_000_000, weight?: (row: number, index: number) => number): Levels {
  const rows = columns.width;
  const [from, to] = columns.range;
  const alone = columns.step;
  const steps = Math.max(1, Math.round((to - from) / alone) + 1);
  const by = Math.max(1, Math.ceil((steps * rows) / most));
  const wide = Math.ceil(steps / by);
  const first: Level = { size: 1, wide, averages: new Float32Array(rows * wide).fill(NONE), peaks: new Float32Array(rows * wide).fill(NONE), weights: weight ? new Float32Array(rows * wide) : null };
  const counts = new Float64Array(wide);
  const places = Uint32Array.from({ length: columns.length }, (_, index) => Math.min(wide - 1, Math.floor((Math.round((columns.time(index) - from) / alone) + 1e-9) / by)));
  for (let row = 0; row < rows; row += 1) {
    counts.fill(0);
    const usual = base(row);
    const start = row * wide;
    for (let index = 0; index < places.length; index += 1) {
      const value = (columns.value(row, index) - usual) / band;
      if (value !== value) continue;
      const at = places[index];
      const known = counts[at];
      const more = weight ? weight(row, index) : 1;
      counts[at] = known + more;
      first.averages[start + at] = known ? first.averages[start + at] + ((value - first.averages[start + at]) * more) / (known + more) : value;
      if (weight) first.weights![start + at] = known + more;
      if (!known || Math.abs(value) > Math.abs(first.peaks[start + at])) first.peaks[start + at] = value;
    }
  }
  const levels = [first];
  while (levels[levels.length - 1].wide > 64) levels.push(halved(levels[levels.length - 1], rows));
  return { start: from, step: alone * by, rows, levels };
}

/** Which of them has no more than one figure to a dot, when so many of the first come to one. */
export const levelFor = (levels: readonly Level[], perDot: number) => Math.max(0, Math.min(levels.length - 1, Math.ceil(Math.log2(Math.max(1, perDot)) - 0.05)));
