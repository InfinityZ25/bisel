import { useSyncExternalStore } from "react";

import { arms, type Arm } from "./arms.js";
import { bestOf, parts } from "./choose.js";
import { beatenOf, recall } from "./fight.js";
import { FAR } from "./land.js";
import { bare, begin, chapters, crewOf, heartsOf, type Chapter, type Made, type Trip } from "./state.js";
import { jetsOf } from "./walk.js";
import { MOON, findsOn, worldOf, type World } from "./worlds.js";

/* What's kept of it: how far you'd got, and what you've left behind. There's no wind on the Moon, so footprints stay. */

export type Book = {
  /** Where to go on from. null when there's nothing under way. */
  chapter: Chapter | null;
  wing: number;
  parcel: boolean;
  flag: number | null;
  rocks: string[];
  /** Metres from the middle that she stands, while she stands there. */
  stands: number;
  /** All the times there have been. */
  trips: number;
  found: string[];
  best: number;
  softest: number | null;
  /** The flags on the Moon, and those everywhere else with the world they're on. */
  flags: number[];
  planted: [world: number, x: number][];
  /** Which world she's at, and which she's on her way to. null is home. */
  world: number;
  to: number | null;
  /** How many of them anyone knows the way to. */
  known: number;
  crystals: number;
  /** Those of what's been found that haven't been spent. */
  stones: number;
  /** Those that have been picked up where she stands. */
  taken: number[];
  made: Made;
  /** What the blaster can do, and what it was doing. */
  arms: Arm[];
  arm: Arm;
  /** Who's been seen off where she stands, where everybody has been, and the most waves of them that anyone's held out against. */
  beaten: number[];
  safe: number[];
  wave: number;
  /** Who's come along, by the world they're from. */
  friends: number[];
  prints: [x: number, y: number, face: number][];
  /** When it was last written in, in milliseconds. 0 if it never was. */
  saved: number;
};
/** There's room for three of them, for three people or for three goes at it. The first has the name there always was. */
export const places = [1, 2, 3] as const;
export type Place = (typeof places)[number];
const keyOf = (place: Place) => (place === 1 ? "bisel-apogee-trip" : `bisel-apogee-trip-${place}`);
const WHICH = "bisel-apogee-place";
const VERSION = 1;
const PRINTS = 420;
const FLAGS = 12;
/** As many worlds as anyone could want, and one more. */
const MOST = 999;
export const nothing: Book = { chapter: null, wing: 0, parcel: false, flag: null, rocks: [], stands: 3, trips: 0, found: [], best: 0, softest: null, flags: [], planted: [], world: 0, to: 0, known: 1, crystals: 0, stones: 0, taken: [], made: bare, arms: ["dart"], arm: "dart", beaten: [], safe: [], wave: 0, friends: [], prints: [], saved: 0 };

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const near = (value: unknown): value is number => isNumber(value) && Math.abs(value) <= FAR + 2;
const whole = (value: unknown, least: number, most: number) => (isNumber(value) ? Math.min(most, Math.max(least, Math.floor(value))) : least);
const wholes = (value: unknown, most: number) => (Array.isArray(value) ? [...new Set(value.filter((each) => isNumber(each) && each >= 0 && each <= most && each % 1 === 0))] : []) as number[];

/** Whatever's in there that can't be so is left out. */
export function readBook(text: string | null): Book {
  try {
    const said = JSON.parse(text ?? "") as Partial<Book> & { version?: number; probe?: boolean };
    if (said?.version !== VERSION) return nothing;
    // Before there was anywhere but the Moon, it only said whether something had been woken there.
    const known = Math.max(said.probe === true ? 2 : 1, whole(said.known, 1, MOST));
    const world = whole(said.world, 0, known - 1);
    const all = findsOn(known);
    const finds = (value: unknown): string[] => (Array.isArray(value) ? [...all].filter((id) => value.includes(id)) : []);
    const made = (said.made ?? {}) as Partial<Made>;
    const has = arms.filter((arm) => arm === "dart" || (Array.isArray(said.arms) && said.arms.includes(arm)));
    const found = finds(said.found);
    return {
      chapter: chapters.find((each) => each === (String(said.chapter) === "moon" ? "walk" : said.chapter)) ?? null,
      wing: [0, 1, 2, 3].find((each) => each === said.wing) ?? 0,
      parcel: said.parcel === true,
      flag: near(said.flag) ? said.flag : null,
      rocks: finds(said.rocks).filter((id) => worldOf(world).finds.some((find) => find.id === id)),
      stands: isNumber(said.stands) && Math.abs(said.stands) < 16 ? said.stands : 3,
      trips: isNumber(said.trips) && said.trips > 0 ? Math.floor(said.trips) : 0,
      found,
      best: isNumber(said.best) ? Math.min(40, Math.max(0, said.best)) : 0,
      softest: isNumber(said.softest) && said.softest >= 0 ? said.softest : null,
      planted: Array.isArray(said.planted) ? said.planted.filter((each) => Array.isArray(each) && each.length === 2 && isNumber(each[0]) && each[0] > 0 && each[0] < known && near(each[1])).slice(-FLAGS * 5) : [],
      world,
      to: said.to === null ? null : whole(said.to, 0, known - 1),
      known,
      crystals: whole(said.crystals, 0, 9999),
      taken: wholes(said.taken, worldOf(world).crystals.length - 1),
      // Before there was anything to have for them nobody counted. They were all still there.
      stones: said.stones === undefined ? found.length : whole(said.stones, 0, 9999),
      made: { ...(Object.fromEntries(parts.map((part) => [part, whole(made[part], 0, bestOf(part))])) as Made), engine: whole(made.engine, 0, MOST) },
      arms: has,
      arm: has.find((arm) => arm === said.arm) ?? "dart",
      beaten: wholes(said.beaten, 9),
      safe: wholes(said.safe, known - 1).filter(Boolean),
      wave: whole(said.wave, 0, MOST),
      saved: whole(said.saved, 0, 1e14),
      friends: wholes(said.friends, known - 1).filter((from) => worldOf(from).friend),
      flags: Array.isArray(said.flags) ? said.flags.filter(near).slice(-FLAGS) : [],
      prints: Array.isArray(said.prints) ? said.prints.filter((each) => Array.isArray(each) && each.length === 3 && near(each[0]) && isNumber(each[1]) && Math.abs(each[1]) < 1 && isNumber(each[2])).slice(-PRINTS) : [],
    };
  } catch {
    return nothing;
  }
}

let book: Book | null = null;
let place: Place | null = null;
/** What's been written in each since the page was opened. All there is of it, where nothing can be kept. */
const written = new Map<Place, Book>();
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());
/** Nothing's kept where that isn't allowed. */
function ask<T>(what: (store: Storage) => T, instead: T): T {
  try {
    return what(localStorage);
  } catch {
    return instead;
  }
}
export const getPlace = (): Place => (place ??= places.find((each) => String(each) === ask((store) => store.getItem(WHICH), null)) ?? 1);
/** What's in one of them, whichever's being written in. */
export function bookIn(which: Place): Book {
  const [kept, own] = [readBook(ask((store) => store.getItem(keyOf(which)), null)), written.get(which)];
  // Another window may have gone on with it since.
  return own && own.saved >= kept.saved ? own : kept;
}
export const getBook = (): Book => (book ??= bookIn(getPlace()));
export function write(part: Partial<Book>) {
  book = { ...getBook(), ...part, saved: Date.now() };
  written.set(getPlace(), book);
  const text = JSON.stringify({ version: VERSION, ...book });
  // Full, or not allowed, it's remembered for as long as the page is open.
  ask((store) => store.setItem(keyOf(getPlace()), text), undefined);
  tell();
}
/** From here on it's another one that's read, and written in. */
export function usePlace(which: Place) {
  [place, book] = [which, null];
  ask((store) => store.setItem(WHICH, String(which)), undefined);
  tell();
}
export function empty(which: Place) {
  written.delete(which);
  ask((store) => store.removeItem(keyOf(which)), undefined);
  if (which === getPlace()) book = null;
  tell();
}
const watch = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useBook = () => useSyncExternalStore(watch, getBook, () => nothing);

/** The flags that stand there, from all the times there have been. */
export const flagsOn = ({ flags, planted }: Book, { index }: World) => (index ? planted.filter(([world]) => world === index).map(([, x]) => x) : flags);
const there = (chapter: Chapter) => ["landed", "walk", "up"].includes(chapter);

/** What they have goes with them, wherever they begin. */
export function carry(trip: Trip, { known, crystals, stones, made, arms: has, arm, safe, wave, friends }: Book) {
  const { index } = trip.world;
  trip.known = Math.max(trip.known, known);
  Object.assign(trip, { crystals, stones, arms: [...has], arm, safe: [...safe], wave, made: { ...made, engine: Math.max(trip.made.engine, made.engine) }, probe: trip.known > index + 1, friends: [...friends], crew: crewOf(friends) });
  if (friends.includes(index)) trip.friend = null;
  trip.hearts = heartsOf(trip);
  trip.you.jets = jetsOf(trip);
  recall(trip, []);
}

/** Goes on with it, from the start of whatever part it had got to. */
export function resume(book: Book): Trip {
  const { chapter, wing, parcel, flag, rocks, stands, world, to, taken, beaten } = book;
  const trip = begin(chapter ?? "aboard", stands, worldOf(world));
  carry(trip, book);
  if (!chapter) return trip;
  trip.to = to === null ? null : worldOf(to);
  if (chapter === "aboard" || chapter === "outside") {
    trip.wing = wing;
    trip.ship.right = trip.ship.right.map((_, piece) => (piece <= wing ? 1 : 0));
    if (parcel) trip.parcel.where = "in";
  }
  if (there(chapter)) Object.assign(trip, { flag, taken: [...taken] }), recall(trip, beaten);
  trip.rocks = [...rocks];
  return trip;
}
/** What to put away of it as it is now. */
export function stateOf(trip: Trip, before: Book): Partial<Book> {
  const { chapter, wing, flag, rocks, known, crystals, stones, made, arms: has, arm, safe, wave, friends, taken, world, to } = trip;
  // Everywhere else there's wind, or ice that doesn't take one.
  const steps = world === MOON ? trip.prints.map(({ x, y, face }): Book["prints"][number] => [Number(x.toFixed(2)), y, face]) : [];
  return {
    chapter, wing, parcel: trip.parcel.where === "in", flag, rocks: [...rocks], stands: there(chapter) ? Number(trip.ship.x.toFixed(2)) : before.stands,
    world: world.index, to: to?.index ?? null, known, crystals: crystals + trip.coming.length, stones, made: { ...made }, arms: [...has], arm, beaten: beatenOf(trip), safe: [...safe], wave, friends: [...friends], taken: [...taken], prints: [...before.prints, ...steps].slice(-PRINTS),
  };
}
