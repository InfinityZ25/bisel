import type { CrossColumn } from "./cross.js";

/*
 * What some things have in common that the rest haven't. Each trait is looked
 * at by itself, and the ones that tell the two apart most come first.
 */

/** Something known of each thing: a figure, or with `names` which of them it is. */
export type Trait = { name: string; values: ArrayLike<number>; names?: readonly string[] | null; format?: (value: number) => string };
export type Common = {
  trait: number;
  /** Which kind they have more of, when it's kinds. */
  kind: number | null;
  /** The share of them that are of that kind, or their middle figure. And the same of the rest. */
  chosen: number;
  rest: number;
  /** How far apart, in spreads: a half can be seen, and one is plain. */
  apart: number;
};

const STEPS = 200;
/** The middle one of figures that are only counted. */
function middleOf(counts: Float64Array, low: number, step: number) {
  const half = counts.reduce((sum, each) => sum + each, 0) / 2;
  let sum = 0;
  for (let index = 0; index < counts.length; index += 1) {
    if (sum + counts[index] >= half && counts[index]) return low + (index + (half - sum) / counts[index]) * step;
    sum += counts[index];
  }
  return Number.NaN;
}
/** How many spreads apart two groups are, from how often one of the first is over one of the second. */
const spreads = (over: number) => Math.min(6, 4.91 * Math.abs(Math.max(0.0001, Math.min(0.9999, over)) ** 0.14 - (1 - Math.max(0.0001, Math.min(0.9999, over))) ** 0.14) * Math.SQRT2);

type Known = Trait & Partial<Pick<CrossColumn, "low" | "high">>;
/** How a trait's figures are counted: from where, in what steps, and how many of them. null when they're all the same. */
function stepsOf({ values, names, ...ends }: Known, count: number): { low: number; step: number; size: number } | null {
  if (names) return names.length > 1 ? { low: 0, step: 1, size: names.length } : null;
  let [low, high] = [ends.low ?? Infinity, ends.high ?? -Infinity];
  if (ends.low === undefined)
    for (let index = 0; index < count; index += 1) {
      if (values[index] < low) low = values[index];
      if (values[index] > high) high = values[index];
    }
  return high > low ? { low, step: (high - low) / STEPS, size: STEPS } : null;
}
const placeOf = (value: number, { low, step, size }: { low: number; step: number; size: number }) => Math.max(0, Math.min(size - 1, Math.floor((value - low) / step)));

/** What they're like altogether: the middle figure of each trait, or the kind there's most of. */
export function altogether(traits: readonly Known[], count: number): Common[] {
  return traits.flatMap((given, trait): Common[] => {
    const steps = stepsOf(given, count);
    if (!steps) return [];
    const counts = new Float64Array(steps.size);
    let all = 0;
    for (let index = 0; index < count; index += 1) {
      const value = given.values[index];
      if (value !== value) continue;
      counts[placeOf(value, steps)] += 1;
      all += 1;
    }
    if (!all) return [];
    if (!given.names) return [{ trait, kind: null, chosen: middleOf(counts, steps.low, steps.step), rest: Number.NaN, apart: 0 }];
    const kind = counts.indexOf(Math.max(...counts));
    return [{ trait, kind, chosen: counts[kind] / all, rest: Number.NaN, apart: 0 }];
  });
}

/** What sets the chosen apart, strongest first. `part` says of each thing whether it's chosen, 1, one of the rest, 0, or neither, anything else. */
export function inCommon(traits: readonly Known[], part: (index: number) => number, count: number): Common[] {
  const parts = new Uint8Array(count);
  const sizes = [0, 0];
  for (let index = 0; index < count; index += 1) {
    const one = part(index);
    parts[index] = one === 0 || one === 1 ? one : 2;
    if (parts[index] < 2) sizes[parts[index]] += 1;
  }
  if (sizes[1] < 3 || sizes[0] < 3) return [];
  const found: Common[] = [];
  traits.forEach((given, trait) => {
    const steps = stepsOf(given, count);
    if (!steps) return;
    const { values, names } = given;
    const { low, step, size } = steps;
    const all = [new Float64Array(size), new Float64Array(size), new Float64Array(size)];
    for (let index = 0; index < count; index += 1) {
      const value = values[index];
      if (value === value) all[parts[index]][placeOf(value, steps)] += 1;
    }
    const [rest, chosen] = all;
    const [others, ours] = [rest, chosen].map((counts) => counts.reduce((sum, each) => sum + each, 0));
    if (!others || !ours) return;
    let best: Common | null = null;
    if (names)
      names.forEach((_, kind) => {
        const [a, b] = [chosen[kind] / ours, rest[kind] / others];
        const apart = 2 * Math.asin(Math.sqrt(a)) - 2 * Math.asin(Math.sqrt(b));
        if (!best || apart > best.apart) best = { trait, kind, chosen: a, rest: b, apart };
      });
    else {
      let [under, over] = [0, 0];
      for (let index = 0; index < size; index += 1) {
        over += chosen[index] * (under + rest[index] / 2);
        under += rest[index];
      }
      best = { trait, kind: null, chosen: middleOf(chosen, low, step), rest: middleOf(rest, low, step), apart: spreads(over / ours / others) };
    }
    // What chance alone would give so few of them isn't worth a word.
    if (best!.apart > 0.25 && best!.apart * Math.sqrt((ours * others) / (ours + others)) > 4) found.push(best!);
  });
  return found.sort((one, other) => other.apart - one.apart);
}

export type Fitted = { /** y = from + slope × x, in the units they're given in. */ slope: number; from: number; /** How much of the ups and downs it accounts for, from 0 to 1. */ explains: number; count: number };
/** The straight line nearest to some points, by least squares. */
export function lineThrough(xs: ArrayLike<number>, ys: ArrayLike<number>, passes?: (index: number) => boolean): Fitted | null {
  let [count, mx, my, xx, yy, xy] = [0, 0, 0, 0, 0, 0];
  for (let index = 0; index < xs.length; index += 1) {
    const [x, y] = [xs[index], ys[index]];
    if (x - x !== 0 || y - y !== 0 || (passes && !passes(index))) continue;
    count += 1;
    // By how far each is from the average so far: sums of squares alone lose their last figures.
    const [dx, dy] = [x - mx, y - my];
    mx += dx / count;
    my += dy / count;
    xx += dx * (x - mx);
    yy += dy * (y - my);
    xy += dx * (y - my);
  }
  if (count < 3 || !xx) return null;
  const slope = xy / xx;
  return { slope, from: my - slope * mx, explains: yy ? (xy * xy) / (xx * yy) : 1, count };
}
