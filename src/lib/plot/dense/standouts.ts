import type { Crossfilter, Filter, Tally } from "./cross.js";

/*
 * What there's more of among the things that are filtered than among all of
 * them. A chart shows it to whoever looks at the right one of six; this says it.
 */

/** A column to look in: kinds, or figures cut into steps. */
export type StandoutColumn = string | { column: string; /** Kinds that follow each other, as hours do: those side by side are one finding. Figures always do. */ ordered?: boolean; /** How wide a step of figures is. By default a fiftieth of all there is. */ step?: number };
export type Standout = {
  column: string;
  /** What picks them, for `things.filter(column, filter)`. */
  filter: Filter;
  /** How many times as often as among all of them, and how many there are. */
  times: number;
  count: number;
};

/** Less than this is no news, and neither is what chance alone gives: so many spreads over what there would be. */
const [NEWS, CHANCE] = [1.5, 4];

/**
 * The part of a list of counts that stands out most from what's usual, by its
 * places: one of them, or with `ordered` the ones beside it as well that are
 * more than half as unusual.
 */
export function standoutIn(counts: ArrayLike<number>, usual: ArrayLike<number>, size: number, left: number, all: number, least: number, ordered: boolean): { from: number; to: number; times: number; count: number } | null {
  if (!left || !all) return null;
  const share = left / all;
  const times = (place: number) => (usual[place] ? counts[place] / (usual[place] * share) : 0);
  let best = -1;
  for (let place = 0; place < size; place += 1) {
    const due = usual[place] * share;
    if (counts[place] >= least && times(place) >= NEWS && counts[place] - due > CHANCE * Math.sqrt(due) && (best < 0 || times(place) > times(best))) best = place;
  }
  if (best < 0) return null;
  let [from, to] = [best, best + 1];
  if (ordered) {
    const enough = Math.max(NEWS, 1 + (times(best) - 1) / 2);
    while (from > 0 && times(from - 1) >= enough) from -= 1;
    while (to < size && times(to) >= enough) to += 1;
  }
  let [count, due] = [0, 0];
  for (let place = from; place < to; place += 1) {
    count += counts[place];
    due += usual[place] * share;
  }
  return { from, to, times: count / due, count };
}

type Kept = { tally: Tally; size: number; ordered: boolean; filterOf: (from: number, to: number) => Filter };
/** What's counted for it stays with the things, and goes when they do. */
const counted = new WeakMap<Crossfilter, Map<string, Kept>>();
function countedBy(things: Crossfilter, given: Exclude<StandoutColumn, string>): Kept {
  let mine = counted.get(things);
  if (!mine) counted.set(things, (mine = new Map()));
  const key = JSON.stringify(given);
  const known = mine.get(key);
  if (known) return known;
  const { column, ordered = false } = given;
  const { values, names, low, high } = things.column(column);
  const step = names ? 1 : (given.step ?? ((high - low) / 50 || 1));
  const first = names ? 0 : Math.floor(low / step) * step;
  const size = names ? names.length : Math.floor((high - first) / step) + 1;
  const places = new Uint16Array(things.count);
  for (let index = 0; index < places.length; index += 1) {
    const value = values[index];
    places[index] = value === value ? Math.min(size, Math.floor((value - first) / step)) : size;
  }
  const made: Kept = {
    tally: things.tally({ places, size }),
    size,
    ordered: ordered || !names,
    filterOf: (from, to) => (names ? { only: Array.from({ length: to - from }, (_, index) => from + index) } : { from: first + from * step, to: first + to * step }),
  };
  mine.set(key, made);
  return made;
}

/** The most unusual of each column that isn't filtered itself, the greatest first. */
export function standoutsOf(things: Crossfilter, columns: readonly StandoutColumn[], least = 30): Standout[] {
  if (!things.filters.size) return [];
  return columns
    .flatMap((each): Standout[] => {
      const given = typeof each === "string" ? { column: each } : each;
      if (things.filters.has(given.column)) return [];
      const { tally, size, ordered, filterOf } = countedBy(things, given);
      const found = standoutIn(tally.counts, tally.whole.counts, size, things.left, things.count, least, ordered);
      return found ? [{ column: given.column, filter: filterOf(found.from, found.to), times: found.times, count: found.count }] : [];
    })
    .sort((one, other) => other.times - one.times);
}
