import { useSyncExternalStore } from "react";

import { FAR } from "./land.js";
import { begin, chapters, rocks, type Chapter, type RockId, type Trip } from "./trip.js";

/* What's kept of it: how far you'd got, and the Moon as you left it. There's no wind up there, so footprints stay. */

export type Book = {
  /** Where to go on from. null when there's nothing under way. */
  chapter: Chapter | null;
  wing: number;
  parcel: boolean;
  flag: number | null;
  rocks: RockId[];
  /** Metres from the middle that she stands, while she stands there. */
  stands: number;
  /** All the times there have been. */
  trips: number;
  found: RockId[];
  best: number;
  softest: number | null;
  probe: boolean;
  flags: number[];
  prints: [x: number, y: number, face: number][];
};
const KEY = "bisel-apogee-trip";
const VERSION = 1;
const PRINTS = 420;
const FLAGS = 12;
export const nothing: Book = { chapter: null, wing: 0, parcel: false, flag: null, rocks: [], stands: 3, trips: 0, found: [], best: 0, softest: null, probe: false, flags: [], prints: [] };

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const near = (value: unknown): value is number => isNumber(value) && Math.abs(value) <= FAR + 2;
const known = (value: unknown): RockId[] => (Array.isArray(value) ? rocks.map(({ id }) => id).filter((id) => value.includes(id)) : []);

/** Whatever's in there that can't be so is left out. */
export function readBook(text: string | null): Book {
  try {
    const said = JSON.parse(text ?? "") as Partial<Book> & { version?: number };
    if (said?.version !== VERSION) return nothing;
    return {
      chapter: chapters.find((each) => each === said.chapter) ?? null,
      wing: [0, 1, 2, 3].find((each) => each === said.wing) ?? 0,
      parcel: said.parcel === true,
      flag: near(said.flag) ? said.flag : null,
      rocks: known(said.rocks),
      stands: isNumber(said.stands) && Math.abs(said.stands) < 16 ? said.stands : 3,
      trips: isNumber(said.trips) && said.trips > 0 ? Math.floor(said.trips) : 0,
      found: known(said.found),
      best: isNumber(said.best) ? Math.min(40, Math.max(0, said.best)) : 0,
      softest: isNumber(said.softest) && said.softest >= 0 ? said.softest : null,
      probe: said.probe === true,
      flags: Array.isArray(said.flags) ? said.flags.filter(near).slice(-FLAGS) : [],
      prints: Array.isArray(said.prints) ? said.prints.filter((each) => Array.isArray(each) && each.length === 3 && near(each[0]) && isNumber(each[1]) && Math.abs(each[1]) < 1 && isNumber(each[2])).slice(-PRINTS) : [],
    };
  } catch {
    return nothing;
  }
}

let book: Book | null = null;
const listeners = new Set<() => void>();
export const getBook = (): Book => {
  if (book) return book;
  try {
    book = readBook(localStorage.getItem(KEY));
  } catch {
    book = nothing;
  }
  return book;
};
export function write(part: Partial<Book>) {
  book = { ...getBook(), ...part };
  try {
    localStorage.setItem(KEY, JSON.stringify({ version: VERSION, ...book }));
  } catch {
    // Full, or not allowed. It's remembered for as long as the page is open.
  }
  listeners.forEach((listener) => listener());
}
const watch = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useBook = () => useSyncExternalStore(watch, getBook, () => nothing);

/** Goes on with it, from the start of whatever part it had got to. */
export function resume({ chapter, wing, parcel, flag, rocks: got, stands, probe }: Book): Trip {
  const trip = begin(chapter ?? "aboard", stands);
  trip.probe = probe;
  if (!chapter) return trip;
  if (chapter === "aboard" || chapter === "outside") {
    trip.wing = wing;
    trip.ship.right = trip.ship.right.map((_, piece) => (piece <= wing ? 1 : 0));
    if (parcel) trip.parcel.where = "in";
  }
  if (["landed", "moon", "up"].includes(chapter)) trip.flag = flag;
  trip.rocks = [...got];
  return trip;
}
/** What to put away of it as it is now. */
export function stateOf(trip: Trip, before: Book): Partial<Book> {
  const prints = [...before.prints, ...trip.prints.map(({ x, y, face }): Book["prints"][number] => [Number(x.toFixed(2)), y, face])].slice(-PRINTS);
  return { chapter: trip.chapter, wing: trip.wing, parcel: trip.parcel.where === "in", flag: trip.flag, rocks: trip.rocks, stands: ["landed", "moon", "up"].includes(trip.chapter) ? Number(trip.ship.x.toFixed(2)) : before.stands, probe: before.probe || trip.probe, prints };
}
