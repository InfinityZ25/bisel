import { between } from "../steps.js";

/**
 * Where a value goes, and back. Call it with a value for the pixel, and `back`
 * with a pixel for the value. Turned round, `start` past `end`, it runs the
 * other way: that's what a height is, and time where people read from the right.
 */
export type Scale = {
  (value: number): number;
  back: (pixel: number) => number;
  /** What it shows, from one value to another. */
  readonly from: number;
  readonly to: number;
  /** Where that is, in pixels. */
  readonly start: number;
  readonly end: number;
  readonly log: boolean;
};

const make = (from: number, to: number, start: number, end: number, log: boolean): Scale => {
  const [low, high] = log ? [Math.log10(from), Math.log10(to)] : [from, to];
  const per = (end - start) / (high - low || 1);
  const scale = log ? (value: number) => start + (Math.log10(value) - low) * per : (value: number) => start + (value - low) * per;
  const back = log ? (pixel: number) => 10 ** (low + (pixel - start) / per) : (pixel: number) => low + (pixel - start) / per;
  return Object.assign(scale, { back, from, to, start, end, log });
};

/** Even steps: `const y = linear(0, 100, height, 0)`. Time is one of these too, in milliseconds. */
export const linear = (from: number, to: number, start: number, end: number): Scale => make(from, to, start, end, false);

/** Even factors: twice as much is always as far. Only for what's above zero; the rest comes back as NaN, which is drawn as a gap. Say on the chart that it is one. */
export const log = (from: number, to: number, start: number, end: number): Scale => make(from, to, start, end, true);

export type Bands = {
  /** Where the slot of the nth begins, in pixels. */
  (index: number): number;
  /** Which slot a pixel is in, the gap after it included. */
  back: (pixel: number) => number;
  readonly width: number;
  readonly count: number;
};

/** Slots of the same width for things that have names: `bands(12, 0, width, 0.2)`, with a fifth of each left as the gap between them. */
export function bands(count: number, start: number, end: number, gap = 0): Bands {
  const step = (end - start) / Math.max(1, count);
  const width = Math.abs(step) * (1 - gap);
  const inset = (Math.abs(step) - width) / 2;
  return Object.assign((index: number) => (step < 0 ? start + (index + 1) * step : start + index * step) + inset, {
    back: (pixel: number) => between(Math.floor((pixel - start) / step), 0, Math.max(0, count - 1)),
    width,
    count,
  });
}

const tidy = (value: number) => Number(value.toPrecision(12));

/** The step a person would choose, 1, 2, 2.5 or 5 of something, for at most this many over a span. */
export function roundStep(span: number, most: number): number {
  const rough = Math.abs(span) / Math.max(1, most);
  if (!(rough > 0) || !Number.isFinite(rough)) return 1;
  const power = 10 ** Math.floor(Math.log10(rough));
  return tidy([1, 2, 2.5, 5, 10].map((each) => each * power).find((each) => each >= rough * (1 - 1e-9))!);
}

/** The round values inside a stretch, at most this many. For a scale that has to cover its data instead, `ticks` in curve.ts goes on to the next one. */
export function roundTicks(from: number, to: number, most: number): number[] {
  const [low, high] = from < to ? [from, to] : [to, from];
  const step = roundStep(high - low, most);
  const first = Math.ceil(low / step - 1e-9);
  const count = Math.floor(high / step + 1e-9) - first + 1;
  return Array.from({ length: Math.max(0, Math.min(count, 200)) }, (_, index) => tidy((first + index) * step));
}

/** The same for a log scale: 1, 10, 100, with 2 and 5 between them where there's room. Seen from close by, less than a tenfold, the round values. */
export function logTicks(from: number, to: number, most: number): number[] {
  const [low, high] = from < to ? [from, to] : [to, from];
  const tens = Math.log10(high / low);
  if (!(low > 0) || tens < 1) return roundTicks(low, high, most);
  const every = Math.max(1, Math.ceil(tens / Math.max(1, most)));
  const between = tens * 3 <= most ? [1, 2, 5] : tens * 2 <= most ? [1, 3] : [1];
  const out: number[] = [];
  for (let power = Math.floor(Math.log10(low) / every) * every; 10 ** power <= high; power += every)
    for (const each of between) {
      const value = tidy(each * 10 ** power);
      if (value >= low * (1 - 1e-9) && value <= high * (1 + 1e-9)) out.push(value);
    }
  return out;
}

/** The ticks of a scale, whichever it is. */
export const ticksOf = (scale: Scale, most: number) => (scale.log ? logTicks : roundTicks)(scale.from, scale.to, most);

/** How many decimals these need so that each can be told from the next: 0.25 and 0.5 need two. */
export const decimalsOf = (values: readonly number[]) => Math.min(12, Math.max(0, ...values.map((value) => (String(value).includes("e-") ? Number(String(value).split("e-")[1]) : (String(value).split(".")[1] ?? "").length))));

/** The nearest whole pixel of the screen, so an edge there is sharp. */
export const crisp = (pixel: number, ratio: number) => Math.round(pixel * ratio) / ratio;
