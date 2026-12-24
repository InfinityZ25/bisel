import type { Clock, Unit } from "../time.js";

import type { Bars } from "./bars.js";

/*
 * Where bars stand, in whole pixels of the screen. A candle that begins half
 * way through a pixel is a blur, and one whose wick isn't in its middle is seen
 * at once by anybody who looks at candles all day. So what a bar takes is
 * always a whole number of them once the chart is at rest, and on the way there
 * each is put on the nearest.
 */

/** The narrowest and the widest a bar gets with a pixel or more to itself, in the page's pixels. */
export const WIDEST = 60;

/** The nearest width of a bar that's a whole number of the screen's pixels. Under one, a whole number of bars to a pixel. */
export const whole = (step: number) => (step >= 1 ? Math.round(step) : 1 / Math.round(1 / step));
/**
 * The widest a bar can be so that this many are all in view: a whole number of
 * pixels again, always the smaller. Under two there's no air between bars that
 * could come out uneven, so then it's exactly what fits: at half a pixel a bar
 * the next whole step would show twice what was asked for.
 */
export const holding = (width: number, count: number) => (width < count * 2 ? width / count : Math.floor(width / count));

/** What's left empty after the last bar at first, in bars. */
export const airOf = (width: number) => Math.max(3, Math.round(width * 0.045));

/**
 * What has to be in view for two bars and all between them to be, by their
 * places, and how wide a bar is then. When the last there is, at `end`, is one
 * of them it has the usual air after it, and what's left over goes to the
 * beginning; otherwise it's shared out.
 */
export function framed(first: number, last: number, end: number, width: number, [least, most]: readonly [number, number]): { range: [number, number]; step: number } {
  const count = Math.max(2, Math.min(last, end) - first + 1);
  const air = airOf(count * 1.05);
  const atEnd = last >= end - 1e-6 && last <= end + air;
  const step = Math.min(most, Math.max(least, holding(width, atEnd ? count + air : Math.max(2, last - first + 1))));
  const long = width / step;
  if (!atEnd) return { range: [(first + last - long) / 2, (first + last + long) / 2], step };
  const right = end + 0.5 + Math.min(airOf(long), long - count);
  return { range: [right - long, right], step };
}

/**
 * Where a step out begins that's taken about a place, `times` as much as is
 * shown now. It keeps that place where it is, unless that would leave more
 * empty at one end while there are bars to be seen past the other: then it
 * goes to the bars. `air` is what's left after the last one anyway.
 */
export function outward([from, to]: readonly [number, number], times: number, about: number, [first, last]: readonly [number, number], air: number): number {
  const width = (to - from) * times;
  const after = Math.max(air, (to - last) * times);
  const before = Math.max(0, (first - from) * times);
  return Math.min(Math.max(about - (about - from) * times, first - before), last + after - width);
}

export type Shape = {
  /** Of the body and of the wick, and how much of the bar's place is left as air. They add up so that the wick is in the middle. */
  body: number;
  wick: number;
  gap: number;
  /** Too narrow for a body wider than its wick: they're as wide, and the wick is fainter. */
  slim: boolean;
};

/** What a candle looks like in so many pixels of the screen, on a screen with `ratio` of them to each of the page's. */
export function shapeOf(step: number, ratio: number): Shape {
  const room = Math.max(1, Math.floor(step + 1e-6));
  if (room < 4) return { body: Math.max(1, room - 1), wick: Math.max(1, room - 1), gap: room > 1 ? 1 : 0, slim: true };
  const wide = Math.max(1, Math.floor(ratio));
  // Thin candles have a thin wick, where the screen is sharp enough for one.
  const wick = room < 7 * wide ? Math.max(1, wide >> 1) : wide;
  // About a quarter is air, and past a point it's enough.
  const air = Math.min(room * 0.26, 11 * ratio);
  let body = Math.round(room - air);
  if ((body - wick) % 2) body += room - air > body && body + 1 < room ? 1 : -1;
  return { body, wick, gap: room - body, slim: false };
}

/** The bars in view, and where each is. In pixels of the screen. */
export type Slots = {
  /** From this bar to that one, not included. When several share a pixel, they begin at a whole one of them. */
  from: number;
  to: number;
  /** How many bars are drawn as one. */
  each: number;
  /** How wide one is, or a pixel's worth of them. */
  step: number;
  /** The middle of a bar by its index, not rounded. */
  at: (index: number) => number;
  /** The left edge of its place, on a whole pixel, and the same for all where the step is whole. */
  edge: (index: number) => number;
};

/** What's in view: `from` and `to` are positions less the first's, and `width` is the plot's in pixels of the screen. It goes on past the last bar, for what's drawn ahead of it. */
export function slotsOf(from: number, to: number, width: number): Slots {
  const exact = width / (to - from);
  const near = Math.round(exact);
  // Whole but for what's lost in dividing: then it's whole, or bars would lie a pixel off now and then.
  const step = near >= 1 && Math.abs(exact - near) < 1e-4 ? near : exact;
  const each = step >= 1 ? 1 : Math.ceil(1 / step - 1e-6);
  const base = Math.round((-0.5 - from) * step);
  const first = Math.max(0, Math.floor(from + 0.5) - 1);
  const start = Math.floor(first / each) * each;
  return { from: start, to: Math.max(start, Math.ceil(to + 0.5) + 1), each, step: step * each, at: (index) => base + (index + 0.5) * step, edge: step === near ? (index) => base + index * step : (index) => Math.round(base + index * step) };
}

export type BarTick = {
  /** The bar it stands at. */
  index: number;
  text: string;
  /** How much begins there: 0 is a tick like the rest, and a new day, month or year is more. */
  rank: number;
};

const [SECOND, MINUTE, HOUR, DAY] = [1000, 60_000, 3_600_000, 86_400_000];
/** What there's a tick for: every so many of a unit, or half of a week or a month, which is its beginning and its middle. */
type Rung = { unit: Unit; count: number; size: number; small: boolean };
const rungs = (unit: Unit, size: number, ...counts: number[]): Rung[] => counts.map((count) => ({ unit, count, size: count * size, small: count * size < DAY }));
const ladder = [
  ...rungs("second", SECOND, 1, 5, 15, 30),
  ...rungs("minute", MINUTE, 1, 5, 15, 30),
  ...rungs("hour", HOUR, 1, 2, 4, 6, 12),
  ...rungs("day", DAY, 1),
  ...rungs("week", 7 * DAY, 0.5, 1),
  ...rungs("month", 30.44 * DAY, 0.5, 1, 3, 6),
  ...rungs("year", 365.25 * DAY, 1, 2, 5, 10, 20, 50),
];
/** What begins less often than each, and is said louder. */
const louder: Partial<Record<Unit, Unit[]>> = { week: ["month", "year"], day: ["month", "year"], month: ["year"], year: [] };

/** When the next one begins. The middle of a month is the 15th, and that of a week four days before the next. */
function nextOf(clock: Clock, at: number, unit: Unit, count: number): number {
  if (count >= 1) return clock.next(at, unit, count);
  const next = clock.next(at, unit);
  // From the noon before, to the beginning of that day on the wall whatever the clocks do that week.
  let middle: number;
  if (unit === "week") middle = clock.next(next - 4.5 * DAY, "day");
  else {
    let begun = clock.next(at - 31 * DAY, "month");
    for (let more = clock.next(begun, "month"); more <= at; more = clock.next(more, "month")) begun = more;
    middle = clock.next(begun + 13.5 * DAY, "day");
  }
  return middle > at ? middle : next;
}

const inDay = new WeakMap<Bars, { edition: number; day: number }>();
/** How many bars there are to a day of the calendar. Nights and weekends are left out, so it's fewer than would fit in one. */
function barsInDay(bars: Bars) {
  const known = inDay.get(bars);
  if (known && (known.edition === bars.edition || bars.length > 400)) return known.day;
  const { length, time, step } = bars;
  const last = Math.max(0, length - 1);
  const first = Math.max(0, last - 20_000);
  const day = last > first ? Math.min(DAY / step, ((last - first) * DAY) / (time[last] - time[first])) : DAY / step;
  inDay.set(bars, { edition: bars.edition, day });
  return day;
}

const barsIn = ({ small, size }: Rung, step: number, day: number) => (small ? size / step : Math.max(1, (size / DAY) * day));
/** Which of them there's room for, `apart` bars from one to the next, or `near` for days and what's longer: those are shorter to say. */
function rungFor(bars: Bars, apart: number, near: number): number {
  const day = barsInDay(bars);
  // Hours only while there are a few to a day: of one that's six long, twelve say nothing.
  const at = ladder.findIndex((each) => barsIn(each, bars.step, day) >= (each.small ? apart : near) * 0.9 && !(each.small && barsIn(each, bars.step, day) > day * 0.75));
  return at < 0 ? ladder.length - 1 : at;
}
/** Every bar in a stretch that one of them begins at. */
function begun(bars: Bars, clock: Clock, unit: Unit, count: number, start: number, end: number, found: (index: number) => void) {
  const { time } = bars;
  for (let index = start, left = 600; index <= end && left > 0; left -= 1) {
    index = Math.max(index + 1, bars.before(nextOf(clock, time[index], unit, count) - 1) + 1);
    if (index <= end) found(index);
  }
}

/**
 * The words along the bottom: where a day, a month or a year begins, and as
 * many hours or days between as there's room for. A bar has its tick or hasn't
 * whatever else is in view, so nothing comes and goes while the chart is dragged.
 * `apart` is how many bars there ought to be from one to the next. Two of
 * them are never nearer than two thirds of that. Dates may be `near`er.
 */
export function barTicks(bars: Bars, clock: Clock, from: number, to: number, apart: number, near = apart): BarTick[] {
  const { length, time, step } = bars;
  if (!length) return [];
  const rung = ladder[rungFor(bars, apart, near)];
  const { unit, count, small } = rung;
  // A short month is still a month: without some give, every other one would be missing here and there.
  const gap = Math.min(small ? apart : near, barsIn(rung, step, barsInDay(bars)) * 0.72);
  const units: [Unit, number][] = [[unit, count], ...(small ? (["day", "month", "year"] as const) : count < 1 ? (["month", "year"] as const) : louder[unit]!).map((each): [Unit, number] => [each, 1])];
  // One further than what's in view on both sides: what's near an edge gives way to what's just past it.
  const [start, end] = [Math.max(0, Math.floor(from - apart * 1.5)), Math.min(length - 1, Math.ceil(to + apart * 1.5))];
  const ranks = new Map<number, number>();
  units.forEach(([each, many], rank) => begun(bars, clock, each, many, start, end, (index) => ranks.set(index, rank)));
  const kept: BarTick[] = [];
  const free = (index: number) => kept.every((tick) => Math.abs(tick.index - index) >= gap);
  const all = [...ranks].sort(([one, a], [other, b]) => b - a || one - other);
  for (const [index, rank] of all) {
    // Half a month is a day of it.
    if (free(index)) kept.push({ index, rank, text: clock.word(time[index], rank || count >= 1 ? units[rank][0] : "day") });
  }
  return kept.filter(({ index }) => index >= from - apart && index <= to + apart).sort((one, other) => one.index - other.index);
}

/** Between those words, where each of the next smaller thing begins, if they're at least `room` bars from one another: with a stroke for every week, or every day of hours, a bar is counted from the nearest one. */
export function barStrokes(bars: Bars, clock: Clock, from: number, to: number, apart: number, near: number, room: number): number[] {
  if (!bars.length) return [];
  const day = barsInDay(bars);
  const said = barsIn(ladder[rungFor(bars, apart, near)], bars.step, day);
  const rung = ladder.slice(0, rungFor(bars, apart, near)).findLast((each) => each.count >= 1 && barsIn(each, bars.step, day) >= Math.max(1, room) && barsIn(each, bars.step, day) < said * 0.9 && !(each.small && barsIn(each, bars.step, day) > day * 0.75));
  const out: number[] = [];
  if (rung) begun(bars, clock, rung.unit, rung.count, Math.max(0, Math.floor(from) - 1), Math.min(bars.length - 1, Math.ceil(to) + 1), (index) => out.push(index));
  return out;
}

/** The bars that a day begins at, a week, a month and a year, as 1, 2, 3 and 4. From one bar on, and as long as the rows of the bars. */
export function beginnings(bars: Bars, clock: Clock, into: Uint8Array, from = 0): Uint8Array {
  const { length, time, step } = bars;
  const row = into.length >= time.length ? into : new Uint8Array(time.length);
  if (row !== into) row.set(into);
  row.fill(0, from, length);
  if (!from && length) row[0] = 4;
  (["day", "week", "month", "year"] as const).forEach((unit, rank) => {
    // Bars of a day or longer all begin one.
    if (unit === "day" && step >= DAY * 0.9) return void row.fill(1, Math.max(1, from), length);
    for (let index = Math.max(0, from - 1); index < length; ) {
      index = Math.max(index + 1, bars.before(clock.next(time[index], unit) - 1) + 1);
      if (index < length) row[index] = rank + 1;
    }
  });
  return row;
}
