import { addDays, daysBetween, splitISO, weekday, type DateString } from "../../dates.js";

/*
 * A matrix as it's drawn: its figures as 255 steps of a scale, put in an order,
 * and several of them taken together where there are more than pixels.
 */

/** The steps of a figure. 0 is for where there's none, so the first is 1. */
export const STEPS = 254;
/** Which step each is, over a scale from low to high. What's past an end is at that end. */
export function stepped(values: ArrayLike<number | null>, low: number, high: number): Uint8Array {
  const into = new Uint8Array(values.length);
  const per = STEPS / (high - low || 1);
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index] as number;
    into[index] = value === null || value !== value ? 0 : value <= low ? 1 : value >= high ? STEPS + 1 : 1 + Math.round((value - low) * per);
  }
  return into;
}

/** A part of a matrix as so many places across and down, each for `by` of its cells. */
export type Part = { from: number; to: number; by: number };
/**
 * The steps of a part of a matrix, row after row, in the order it's drawn in.
 * Of the cells that come to one place, the one furthest from `rest` is kept: an
 * average would hide the one that matters.
 */
export function taken(steps: Uint8Array, columns: number, down: Part, across: Part, rowOrder: ArrayLike<number>, columnOrder: ArrayLike<number>, rest: number): { wide: number; tall: number; steps: Uint8Array } {
  const wide = Math.ceil((across.to - across.from) / across.by);
  const tall = Math.ceil((down.to - down.from) / down.by);
  const found = new Uint8Array(wide * tall);
  if (across.by === 1 && down.by === 1) {
    let at = 0;
    for (let row = down.from; row < down.to; row += 1) {
      const start = rowOrder[row] * columns;
      for (let column = across.from; column < across.to; column += 1) found[at++] = steps[start + columnOrder[column]];
    }
    return { wide, tall, steps: found };
  }
  for (let y = 0; y < tall; y += 1)
    for (let x = 0; x < wide; x += 1) {
      let [best, far] = [0, -1];
      for (let row = down.from + y * down.by; row < Math.min(down.to, down.from + (y + 1) * down.by); row += 1) {
        const start = rowOrder[row] * columns;
        for (let column = across.from + x * across.by; column < Math.min(across.to, across.from + (x + 1) * across.by); column += 1) {
          const step = steps[start + columnOrder[column]];
          const away = step ? Math.abs(step - rest) : -1;
          if (away > far) [best, far] = [step, away];
        }
      }
      found[y * wide + x] = best;
    }
  return { wide, tall, steps: found };
}

/** What each row and each column comes to: its average, weighed by how many there are, and that many. NaN for one with nothing in it. */
export function edgesOf(values: ArrayLike<number | null>, counts: ArrayLike<number> | null, rows: number, columns: number): { rows: Float64Array; columns: Float64Array; inRows: Float64Array; inColumns: Float64Array } {
  const sums = [new Float64Array(rows), new Float64Array(columns)];
  const many = [new Float64Array(rows), new Float64Array(columns)];
  for (let row = 0, index = 0; row < rows; row += 1)
    for (let column = 0; column < columns; column += 1, index += 1) {
      const value = values[index] as number;
      if (value === null || value !== value) continue;
      const weight = counts ? counts[index] : 1;
      sums[0][row] += value * weight;
      sums[1][column] += value * weight;
      many[0][row] += weight;
      many[1][column] += weight;
    }
  return { rows: sums[0].map((sum, index) => sum / many[0][index]), columns: sums[1].map((sum, index) => sum / many[1][index]), inRows: many[0], inColumns: many[1] };
}

/** An order as where each one goes, instead of who goes where. */
export function placesOf(order: ArrayLike<number>): Float64Array {
  const places = new Float64Array(order.length);
  for (let place = 0; place < order.length; place += 1) places[order[place]] = place;
  return places;
}

export type Year = {
  weeks: number;
  /** Where a day goes, counted from the first: its row and its column. */
  at: (day: number) => [row: number, column: number];
  /** The day in a place, or -1 where there's none. */
  day: (row: number, column: number) => number;
  /** The first day of each month there is, counted from the first day. */
  months: { day: number; date: DateString }[];
};
/** Days as a calendar with a column for each week: the first is where its day of the week belongs. `firstDay` is what a week begins with, 0 for Sunday. */
export function yearOf(start: DateString, days: number, firstDay: number): Year {
  const before = (weekday(start) - firstDay + 7) % 7;
  const months: Year["months"] = [];
  const { year, month, day } = splitISO(start);
  for (let next = day === 1 ? 0 : 1; ; next += 1) {
    const at = month - 1 + next;
    const date = `${year + Math.floor(at / 12)}-${String((at % 12) + 1).padStart(2, "0")}-01`;
    const away = daysBetween(start, date);
    if (away >= days) break;
    months.push({ day: away, date });
  }
  return {
    weeks: Math.ceil((before + days) / 7),
    at: (each) => [(each + before) % 7, Math.floor((each + before) / 7)],
    day(row, column) {
      const each = column * 7 + row - before;
      return each >= 0 && each < days ? each : -1;
    },
    months,
  };
}
export const dayOf = (start: DateString, day: number): DateString => addDays(start, day);

/** Places next to each other, as stretches: from, and to, which isn't in it any more. */
export function runsOf(places: readonly number[]): [from: number, to: number][] {
  const runs: [number, number][] = [];
  for (const place of [...places].sort((one, other) => one - other)) {
    const last = runs.at(-1);
    if (last && last[1] === place) last[1] = place + 1;
    else runs.push([place, place + 1]);
  }
  return runs;
}
/** How many are passed over for each that's named, so that names so far apart have room: numbers people count by. */
export const strideFor = (each: number, room: number) => [1, 2, 3, 4, 5, 6, 8, 10, 12, 20, 24, 25, 30, 40, 50, 60, 80, 100, 120, 200, 240, 250, 300, 400, 500, 600, 1000].find((stride) => stride * each >= room) ?? 2000;
