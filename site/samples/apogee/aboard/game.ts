import { feelOf } from "bisel";

import type { Vec } from "./maths.js";
import { goal, pilot } from "./pilot.js";
import { getBook, resume, stateOf, write } from "./saved.js";
import { whereIn, type Picture } from "./stage.js";
import { begin, deed, go, placeOf, type Chapter, type Deed, type Happened, type Input, type Trip } from "./trip.js";
import { createView, type Look } from "./view.js";
import { lamps, said, told } from "./words.js";

/* The clock of it, and every hand that's on it. React is told only when there's something else to say. */

/** What there is to say, a few times a second at most. */
export type Shown = { chapter: Chapter; say: string; why: string; deed: Deed | null; lamps: ReturnType<typeof lamps>; auto: boolean; /** It goes by faster. */ hurry: boolean; /** Nobody's touched it for a while, and it's waiting. */ resting: boolean; over: boolean; told: { id: number; text: string } | null };
/** Where the one place is that takes it on, in the window. */
export type Mark = { name: string; x: number; y: number; far: number; /** It's done from here. */ here: boolean };
export type Frame = { trip: Trip; picture: Picture; mark: Mark | null; /** Where you are in it yourself. */ you: { x: number; y: number }; seconds: number };
export type Game = ReturnType<typeof createGame>;

/** Seconds without a hand on it before it stops, and how long it goes on by itself once it's over. */
const RESTS = 45;
/** Which way each key is. */
const ways: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], a: [-1, 0], d: [1, 0], w: [0, 1], s: [0, -1] };

export function createGame({ chapter, calm }: { chapter: Chapter | null; calm: () => boolean }) {
  let trip = chapter ? begin(chapter) : resume(getBook());
  let view = createView();
  let base = getBook();
  let auto = false;
  let idle = 0;
  let resting = false;
  let line: Shown["told"] = null;
  let seen: Pick<Look, "aspect" | "stripe"> = { aspect: 1.6, stripe: [0.72, 0.28, 0.06] };
  let last: Picture | null = null;

  const hands = { stick: [0, 0] as readonly [number, number], finger: null as readonly [number, number] | null, keys: new Set<string>(), press: new Set<string>() };
  const drawn = new Set<(frame: Frame) => void>();
  const listeners = new Set<() => void>();
  const ears = new Set<(trip: Trip, seconds: number) => void>();

  const input = (): Input => {
    if (auto) return pilot(trip);
    let [x, y] = hands.finger ?? hands.stick;
    for (const key of hands.keys) if (ways[key]) (x += ways[key][0]), (y += ways[key][1]);
    return { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)), press: hands.press.size > 0 };
  };

  let shown: Shown;
  let written = "";
  const tell = () => {
    const now = { chapter: trip.chapter, ...said(trip), deed: deed(trip), lamps: lamps(trip), auto, hurry: trip.hurry, resting, over: trip.chapter === "sea" && trip.since > 2.6, told: line };
    const text = JSON.stringify(now);
    if (text === written) return;
    written = text;
    shown = now;
    listeners.forEach((listener) => listener());
  };
  const save = () => {
    // What's in the book already isn't written in it twice.
    const next = stateOf(trip, base);
    write(next);
  };
  const keep = (what: Happened) => {
    const book = getBook();
    switch (what) {
      case "rock": write({ found: [...new Set([...book.found, trip.rocks.at(-1)!])] }); return save();
      case "plant": write({ flags: [...base.flags, Number(trip.flag!.toFixed(2))].slice(-12) }); return save();
      case "land": if (!trip.caught && !auto) write({ softest: Math.min(book.softest ?? Infinity, Number(trip.touched!.toFixed(2))) }); return;
      case "fell": if (trip.best > book.best + 0.05) write({ best: Number(trip.best.toFixed(2)) }); return;
      case "splash": return write({ trips: book.trips + 1 });
      case "pull": case "wake": case "chapter": return save();
    }
  };

  let [frame, before, hidden, waited] = [0, 0, false, 0];
  const paint = (seconds: number) => {
    const picture = view.picture(trip, { ...seen, calm: calm(), shakes: feelOf("shake"), sparks: feelOf("sparks"), flags: base.flags, prints: old }, seconds);
    last = picture;
    const to = goal(trip);
    const from = placeOf(trip);
    const inside = trip.you.inside;
    const spot: Vec | null = to && [inside ? trip.ship.x + to.x : to.x, inside ? trip.ship.y + to.y : to.y, 0.4];
    const mark = to && spot && !trip.you.looking ? { name: to.name, ...whereIn(picture, seen.aspect, spot), far: Math.hypot(spot[0] - from.x, spot[1] - from.y), here: deed(trip) === to.does } : null;
    const you = whereIn(picture, seen.aspect, [from.x, from.y, trip.you.z]);
    drawn.forEach((each) => each({ trip, picture, mark, you, seconds }));
  };
  const tick = (now: number) => {
    frame = 0;
    if (hidden || resting) return;
    const seconds = Math.min(0.25, before ? (now - before) / 1000 : 1 / 60);
    before = now;
    const hand = input();
    const busy = auto || hand.press || hand.x || hand.y;
    idle = busy && trip.chapter !== "sea" ? 0 : idle + seconds;
    go(trip, hand, seconds);
    ears.forEach((ear) => ear(trip, seconds));
    paint(seconds);
    for (const { what } of trip.news) {
      const text = told(what, trip);
      if (text) line = { id: (line?.id ?? 0) + 1, text };
      keep(what);
    }
    const loud = trip.news.length > 0;
    trip.news.length = 0;
    if (idle > (trip.chapter === "sea" ? 25 : RESTS)) {
      resting = true;
      save();
    }
    waited += seconds;
    if (loud || resting || waited > 0.12) (waited = 0), tell();
    if (!resting) frame = requestAnimationFrame(tick);
  };
  const run = () => {
    if (frame || hidden || resting) return;
    before = 0;
    frame = requestAnimationFrame(tick);
  };
  /** Somebody's there. */
  const wake = () => {
    idle = 0;
    if (!resting) return;
    resting = false;
    tell();
    run();
  };
  /** A hand on it is a hand on it: the computer lets go. */
  const mine = () => {
    wake();
    if (auto) (auto = false), tell();
  };
  let old: Trip["prints"] = base.prints.map(([x, y, face]) => ({ x, y, face }));
  tell();

  return {
    shown: () => shown,
    watch(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** After every picture, and before each one: what there is to hear. */
    each: (listener: (frame: Frame) => void) => (drawn.add(listener), () => void drawn.delete(listener)),
    hear: (listener: (trip: Trip, seconds: number) => void) => (ears.add(listener), () => void ears.delete(listener)),
    trip: () => trip,
    /** The same picture again, for another size or another light. */
    again(change: Partial<typeof seen> = {}) {
      Object.assign(seen, change);
      if (!frame || !last) paint(0);
    },
    steer(way: readonly [number, number]) {
      hands.stick = way;
      if (way[0] || way[1]) mine();
    },
    point(way: readonly [number, number] | null) {
      hands.finger = way;
      if (way) mine();
    },
    /** By each hand that can be on it, so that letting go with one doesn't let go for the other. */
    press(by: string, down: boolean) {
      if (down) (hands.press.add(by), mine());
      else hands.press.delete(by);
    },
    key(name: string, down: boolean): boolean {
      const key = name.length === 1 ? name.toLowerCase() : name;
      if (!ways[key]) return false;
      if (down) (hands.keys.add(key), mine());
      else hands.keys.delete(key);
      return true;
    },
    letGo() {
      hands.keys.clear();
      hands.press.clear();
      hands.stick = [0, 0];
      hands.finger = null;
    },
    setAuto(on: boolean) {
      auto = on;
      wake();
      tell();
    },
    wake,
    /** Five days in one, when there's nothing to do but wait. */
    hurry(on: boolean) {
      trip.hurry = on && (trip.chapter === "across" || trip.chapter === "back");
      wake();
      tell();
    },
    start(from: Chapter | null = null) {
      save();
      base = getBook();
      old = base.prints.map(([x, y, face]) => ({ x, y, face }));
      write({ chapter: from ?? "aboard", wing: 0, parcel: false, flag: null, rocks: [] });
      base = getBook();
      trip = from ? begin(from) : resume(base);
      trip.probe = base.probe;
      view = createView();
      line = null;
      auto = false;
      wake();
      tell();
      run();
    },
    hide(now: boolean) {
      if (now === hidden) return;
      hidden = now;
      if (hidden) (cancelAnimationFrame(frame), (frame = 0), save());
      else run();
    },
    run,
    stop() {
      hidden = true;
      cancelAnimationFrame(frame);
      frame = 0;
      save();
    },
  };
}
