"use client";

import { useRef, useSyncExternalStore } from "react";

import { createCrossfilter, type Crossfilter, type Filter, type Table } from "./cross.js";
import { standoutsOf, type Standout, type StandoutColumn } from "./standouts.js";

const sameTable = (one: Table, other: Table) => {
  const names = Object.keys(one);
  return names.length === Object.keys(other).length && names.every((name) => {
    const [mine, theirs] = [one[name], other[name]];
    return mine === theirs || (theirs !== undefined && "names" in mine && "names" in theirs && mine.values === theirs.values);
  });
};

/**
 * A lot of things in columns, for several charts to show and each to filter for
 * all the others. Give it to them as `from`, and the names of the columns in
 * place of their figures. null while the things are on their way. It's made anew
 * only when a column is another array, so the table can be written where it's used.
 */
export function useCrossfilter<Given extends Table | null>(table: Given): Given extends null ? Crossfilter | null : Crossfilter {
  const kept = useRef<{ table: Table; things: Crossfilter } | null>(null);
  if (table && !(kept.current && sameTable(kept.current.table, table))) kept.current = { table, things: createCrossfilter(table) };
  return (table ? kept.current!.things : null) as Given extends null ? Crossfilter | null : Crossfilter;
}

export type Narrowed = {
  /** How many there are, and how many pass. */
  count: number;
  left: number;
  filters: ReadonlyMap<string, Filter>;
  /** Whether a hand is still drawing. What takes a while, or would move things under it, can wait until it isn't. */
  held: boolean;
};
/** A number for each list of things: to write one out would take longer than to filter by it. */
const lists = new WeakMap<Uint8Array, number>();
let listsSeen = 0;
const listed = (list: Uint8Array) => {
  if (!lists.has(list)) lists.set(list, (listsSeen += 1));
  return lists.get(list);
};
/** What's filtered, as one word to compare it by. */
const keyOf = ({ left, filters }: Crossfilter) => `${left}|${JSON.stringify([...filters], (_, value) => (value instanceof Uint8Array ? listed(value) : value === Infinity || value === -Infinity ? String(value) : value))}`;
const NOTHING: Narrowed = { count: 0, left: 0, filters: new Map(), held: false };
const quiet = () => () => {};

/** What's left of the things once they're filtered, for the words beside the charts. Drawn again each time that's something else, once a frame at most. */
export function useNarrowed(things: Crossfilter | null): Narrowed {
  const known = useRef<{ of: Crossfilter | null; key: string; now: Narrowed }>({ of: null, key: "", now: NOTHING });
  const read = () => {
    if (!things) return NOTHING;
    const { count, left, filters, held } = things;
    const key = `${held}|${keyOf(things)}`;
    if (known.current.of !== things || known.current.key !== key) known.current = { of: things, key, now: { count, left, filters: new Map(filters), held } };
    return known.current.now;
  };
  return useSyncExternalStore(things?.subscribe ?? quiet, read, () => (things ? { ...NOTHING, count: things.count, left: things.count } : NOTHING));
}

/**
 * What there's more of among what passes than among all of them, so a page can
 * say it: of each column that isn't filtered itself the most unusual, the
 * greatest first. Worked out once a hand lets go, and not while it's moving.
 * `least` is how few are still worth a word. null as long as nothing is filtered.
 */
export function useStandouts(things: Crossfilter | null, columns: readonly StandoutColumn[], least = 30): readonly Standout[] | null {
  const known = useRef<{ of: Crossfilter | null; key: string; found: readonly Standout[] | null }>({ of: null, key: "", found: null });
  const read = () => {
    if (!things) return null;
    const { current } = known;
    if (current.of === things && things.held) return current.found;
    const key = `${keyOf(things)}|${JSON.stringify(columns)}|${least}`;
    if (current.of !== things || current.key !== key) known.current = { of: things, key, found: things.filters.size && !things.held ? standoutsOf(things, columns, least) : null };
    return known.current.found;
  };
  return useSyncExternalStore(things?.subscribe ?? quiet, read, () => null);
}
