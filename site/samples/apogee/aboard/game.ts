import { feelOf } from "@bisel/react";

import { chipsOf, choose, shut, type Chip, type Choice } from "./choose.js";
import { ARM, isArmed, isOn, swap } from "./fight.js";
import { hudOf, type Hud } from "./hud.js";
import type { Vec } from "./maths.js";
import { goal, pilot } from "./pilot.js";
import { carry, empty, flagsOn, getBook, getPlace, resume, stateOf, usePlace, write, type Place } from "./saved.js";
import { underIn, whereIn, type Picture } from "./stage.js";
import { begin, chapters, placeOf, type By, type Chapter, type Deed, type Happened, type Input, type Trip, type Way } from "./state.js";
import { deed, go, pick } from "./trip.js";
import { createView, type Look } from "./view.js";
import { dials, lamps, placeName, said, told } from "./words.js";
import { MOON, worldBy } from "./worlds.js";

/* The clock of it, and every hand that's on it. React is told only when there's something else to say. */

/** What there is to say, a few times a second at most. */
export type Shown = { chapter: Chapter; place: string; /** What the two figures are of. */ dials: string; choice: { of: Choice["of"]; at: number; chips: Chip[] } | null; say: string; why: string; deed: Deed | null; lamps: ReturnType<typeof lamps>; auto: boolean; /** It goes by faster. */ hurry: boolean; /** Nobody's touched it for a while, and it's waiting. */ resting: boolean; over: boolean; told: { id: number; text: string } | null; hud: Hud; /** How often it's been put away where they'd want to know of it. */ saved: number };
/** Where the one place is that takes it on, in the window. */
export type Mark = { name: string; x: number; y: number; far: number; /** It's done from here. */ here: boolean };
export type Frame = { trip: Trip; picture: Picture; mark: Mark | null; /** Where you are in it yourself. */ you: { x: number; y: number }; /** Which way it's being sent, by whoever has it. */ hand: Readonly<Input>; seconds: number };
export type Game = ReturnType<typeof createGame>;

/** Seconds without a hand on it before it stops, and how long it goes on by itself once it's over. */
const RESTS = 45;
/** No hand on it at all. */
const NOBODY: Input = { x: 0, y: 0, press: false };
/** Seconds between putting away what's been picked up meanwhile. */
const SAVES = 4;
/** What's worth being told that it's safe. */
const LARGE = new Set<Happened>(["chapter", "plant", "wake", "make", "box", "safe", "friend"]);
/** Which way each key is. */
const ways: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], a: [-1, 0], d: [1, 0], w: [0, 1], s: [0, -1] };

/** What an address says to begin with: a part of it, a world, or a part of it on a world. */
function setting(from: string | undefined): Trip {
  const book = getBook();
  const [first = "", second] = from?.split("/") ?? [];
  const world = worldBy(first);
  const chapter = chapters.find((each) => each === (world ? (second ?? "walk") : first));
  if (!chapter) return resume(book);
  const trip = begin(chapter, 3, world ?? MOON);
  carry(trip, book);
  return trip;
}

export function createGame({ from, calm }: { /** Where the address says to begin. */ from: string | undefined; calm: () => boolean }) {
  let trip = setting(from);
  let view = createView();
  let base = getBook();
  let old: Trip["prints"] = [];
  let auto = false;
  let idle = 0;
  let resting = false;
  let line: Shown["told"] = null;
  let paused = false;
  let by: By = "keys";
  /** What's been picked up and not put away yet, how long ago the last time was, and how many there have been. */
  let [loot, since, saves] = [false, 0, 0];
  let seen: Pick<Look, "aspect" | "stripe"> = { aspect: 1.6, stripe: [0.72, 0.28, 0.06] };
  let last: Picture | null = null;
  let hand: Input = { x: 0, y: 0, press: false };

  const hands = { stick: [0, 0] as readonly [number, number], finger: null as readonly [number, number] | null, keys: new Set<string>(), press: new Set<string>(), lean: null as Way | null, /** Where in the window the mouse or a finger is, from 0 to 1. */ spot: null as Way | null, shoot: new Set<string>(), dash: null as "there" | "aim" | null };
  /** What was put on it since it was last looked at, and what's been let go of again by then. That's only let go of once it's been seen: a quick press isn't lost on a slow screen. */
  const fresh = new Set<string>();
  const off = new Map<string, () => void>();
  /** Something's been let go of since then, and something's been put on it after that. Between the two there was nothing, and that has to be seen as well, or two presses are one. */
  let [loose, gap] = [false, false];
  const drawn = new Set<(frame: Frame) => void>();
  const listeners = new Set<() => void>();
  const ears = new Set<(trip: Trip, seconds: number) => void>();

  const input = (): Input => {
    if (auto) return pilot(trip);
    let [x, y] = hands.finger ?? hands.stick;
    for (const key of hands.keys) if (ways[key]) (x += ways[key][0]), (y += ways[key][1]);
    (x = Math.max(-1, Math.min(1, x))), (y = Math.max(-1, Math.min(1, y)));
    const aim = by === "pad" || hands.shoot.has("f") ? null : aimed();
    const there: Way = Math.hypot(x, y) > 0.3 ? [x, y] : (aim ?? [trip.you.face < 0 ? -1 : 1, 0]);
    return { x, y, press: hands.press.size > 0, lean: by === "pad" ? hands.lean : null, aim, shoot: hands.shoot.size > 0, dash: hands.dash && (hands.dash === "aim" ? (aim ?? there) : there) };
  };
  /** From where you are to what's under the mouse, as it's seen now. */
  const aimed = (): Way | null => {
    if (!hands.spot || !last) return null;
    const [x, y] = underIn(last, seen.aspect, hands.spot);
    const you = placeOf(trip);
    const [dx, dy] = [x - you.x, y - you.y - (trip.you.inside ? 0.1 : ARM.y)];
    const long = Math.hypot(dx, dy);
    return long < 0.2 ? null : [dx / long, dy / long];
  };
  /** A dash can be asked for wherever there's something to do it with. */
  const dashes = () => trip.made.jets > 0 && !trip.you.inside && !trip.choice;
  /** The picture's for shooting at, and not for walking to. A finger does both, so it only is while there's somebody there. */
  const shoots = (touch: boolean) => trip.chapter === "walk" && !trip.way && isArmed(trip) && !trip.rover?.on && (!touch || isOn(trip));

  let shown: Shown;
  let written = "";
  const tell = () => {
    const { chapter, choice } = trip;
    const now = { chapter, place: placeName(trip), dials: dials(trip).map(({ name, unit, most }) => `${name} ${unit} ${most}`).join(), choice: choice && { of: choice.of, at: choice.at, chips: chipsOf(trip) }, ...said(trip), deed: deed(trip), lamps: lamps(trip), auto, hurry: trip.hurry, resting, over: chapter === "sea" && trip.since > 2.6, told: line, hud: hudOf(trip), saved: saves };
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
    [loot, since] = [false, 0];
  };
  /** From here on it's what's in the book that was there before. */
  const turn = () => {
    base = getBook();
    old = base.prints.map(([x, y, face]) => ({ x, y, face }));
  };
  const keep = (what: Happened) => {
    const book = getBook();
    if (LARGE.has(what) && chapters.indexOf(trip.chapter) > 0) saves += 1;
    switch (what) {
      case "rock": write({ found: [...new Set([...book.found, trip.rocks.at(-1)!])] }); return save();
      case "plant": {
        const at = Number(trip.flag!.toFixed(2));
        write(trip.world === MOON ? { flags: [...base.flags, at].slice(-12) } : { planted: [...base.planted, [trip.world.index, at] as [number, number]].slice(-60) });
        return save();
      }
      case "land": if (!trip.caught && !auto) write({ softest: Math.min(book.softest ?? Infinity, Number(trip.touched!.toFixed(2))) }); return;
      case "fell": if (trip.best > book.best + 0.05) write({ best: Number(trip.best.toFixed(2)) }); return;
      case "splash": return write({ trips: book.trips + 1 });
      // What was left on the last one is in the book, and there's nothing on this one yet.
      case "chapter": if (trip.chapter === "above") turn(); return save();
      case "pull": case "wake": case "make": case "go": case "wave": case "friend": case "box": case "beaten": case "safe": case "swap": return save();
      case "crystal": case "pop": loot = true; return;
    }
  };

  let [frame, before, hidden, waited] = [0, 0, false, 0];
  const paint = (seconds: number) => {
    const picture = view.picture(trip, { ...seen, calm: calm(), shakes: feelOf("shake"), sparks: feelOf("sparks"), flags: flagsOn(base, trip.world), prints: trip.world === MOON ? old : [] }, seconds);
    last = picture;
    const to = goal(trip);
    const from = placeOf(trip);
    const inside = trip.you.inside;
    const spot: Vec | null = to && [inside ? trip.ship.x + to.x : to.x, inside ? trip.ship.y + to.y : to.y, 0.4];
    const mark = to && spot && !trip.you.looking ? { name: to.name, ...whereIn(picture, seen.aspect, spot), far: Math.hypot(spot[0] - from.x, spot[1] - from.y), here: deed(trip) === to.does } : null;
    const you = whereIn(picture, seen.aspect, [from.x, from.y, trip.you.z]);
    drawn.forEach((each) => each({ trip, picture, mark, you, hand, seconds }));
  };
  const tick = (now: number) => {
    frame = 0;
    if (hidden || resting || paused) return;
    const seconds = Math.min(0.25, before ? (now - before) / 1000 : 1 / 60);
    before = now;
    if (gap) go(trip, NOBODY, 1 / 120);
    [loose, gap] = [off.size > 0, false];
    trip.by = by;
    hand = input();
    fresh.clear();
    off.forEach((drop) => drop());
    off.clear();
    const busy = auto || hand.press || hand.x || hand.y || hand.lean || hand.shoot;
    idle = busy && trip.chapter !== "sea" ? 0 : idle + seconds;
    // Held over, the stick goes on along the chart. On a slow screen a tap lasts for a picture or two, and that isn't held.
    go(trip, hand, trip.choice ? Math.min(seconds, 0.12) : seconds);
    ears.forEach((ear) => ear(trip, seconds));
    paint(seconds);
    for (const { what } of trip.news) {
      const text = told(what, trip);
      if (text) line = { id: (line?.id ?? 0) + 1, text };
      keep(what);
    }
    since += seconds;
    if (loot && since > SAVES) save();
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
    if (frame || hidden || resting || paused) return;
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
  const take = (name: string, put: () => void) => {
    off.delete(name);
    fresh.add(name);
    gap ||= loose;
    put();
    mine();
  };
  const leave = (name: string, drop: () => void) => {
    if (fresh.has(name)) return void off.set(name, drop);
    drop();
    loose = true;
  };
  /** Whatever was going on, it's this now. */
  const afresh = (next: Trip) => {
    trip = next;
    view = createView();
    last = line = null;
    auto = false;
    wake();
    tell();
    if (paused) paint(0);
    run();
  };
  const letGo = () => {
    fresh.clear();
    off.clear();
    loose = true;
    for (const each of [hands.keys, hands.press, hands.shoot]) each.clear();
    Object.assign(hands, { stick: [0, 0], finger: null, lean: null, dash: null });
  };
  turn();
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
      const put = () => void (hands.stick = way);
      if (way[0] || way[1]) take("stick", put);
      else leave("stick", put);
    },
    point(way: readonly [number, number] | null) {
      const put = () => void (hands.finger = way);
      if (way) take("finger", put);
      else leave("finger", put);
    },
    /** By each hand that can be on it, so that letting go with one doesn't let go for the other. */
    press(by: string, down: boolean) {
      if (down) take(`press ${by}`, () => hands.press.add(by));
      else leave(`press ${by}`, () => hands.press.delete(by));
    },
    key(name: string, down: boolean): boolean {
      const key = name.length === 1 ? name.toLowerCase() : name;
      if (!ways[key]) return false;
      if (down) take(key, () => hands.keys.add(key));
      else leave(key, () => hands.keys.delete(key));
      return true;
    },
    letGo,
    /** What it's done with now. */
    by(what: By) {
      if (by === what) return;
      by = what;
      if (by === "pad") hands.spot = null;
      tell();
    },
    lean(way: Way | null) {
      const put = () => void (hands.lean = way);
      if (way) take("lean", put);
      else leave("lean", put);
    },
    /** Where in the window it's pointed at, and whether that's a hand on it. */
    look: (spot: Way | null) => void (hands.spot = spot),
    shoots,
    dashes,
    shoot(with_: string, down: boolean) {
      if (down) take(`shoot ${with_}`, () => hands.shoot.add(with_));
      else leave(`shoot ${with_}`, () => hands.shoot.delete(with_));
    },
    dash(down: boolean, to: "there" | "aim" = "there") {
      if (down) take("dash", () => (hands.dash = to));
      else leave("dash", () => (hands.dash = null));
    },
    /** The next thing for the blaster to do, or the one before. Or the one in that place, if they have it. */
    swap(way: number, of?: number) {
      if (trip.chapter !== "walk" || trip.choice) return;
      const { arms } = trip;
      if (of !== undefined && !arms[of]) return;
      mine();
      swap(trip, of === undefined ? way : of - arms.indexOf(trip.arm));
      tell();
    },
    /** A press on the duck itself, or with it in hand on wherever it's to go. True if it was one of those. */
    grab(): boolean {
      if (!hands.spot || !last || !trip.you.inside || trip.way || trip.choice) return false;
      const [x, y] = underIn(last, seen.aspect, hands.spot);
      if (trip.you.toy) take("press toss", () => hands.press.add("toss")), leave("press toss", () => hands.press.delete("toss"));
      else if (pick(trip, x - trip.ship.x, y - trip.ship.y)) mine();
      else return false;
      return true;
    },
    /** Stands still, with everything put away, until it's let go on. */
    pause(on: boolean) {
      if (paused === on) return;
      paused = on;
      letGo();
      if (on) (cancelAnimationFrame(frame), (frame = 0), save());
      else wake(), run();
    },
    /** Another place to keep it, and what's in there. */
    usePlace(which: Place) {
      if (which === getPlace()) return;
      save();
      usePlace(which);
      turn();
      afresh(resume(base));
    },
    /** Nothing's in it any more. It's the start of another. */
    empty(which: Place) {
      empty(which);
      if (which !== getPlace()) return;
      turn();
      afresh(resume(base));
    },
    setAuto(on: boolean) {
      auto = on;
      wake();
      tell();
    },
    wake,
    /** Puts one of the things there are to choose from in front, or so many further on. */
    choose(at: number, further = false) {
      if (!trip.choice) return;
      mine();
      choose(trip, further ? trip.choice.at + at : at);
      tell();
    },
    shut(): boolean {
      if (!trip.choice) return false;
      mine();
      shut(trip);
      return true;
    },
    /** Five days in one, when there's nothing to do but wait. */
    hurry(on: boolean) {
      trip.hurry = on && (trip.chapter === "across" || trip.chapter === "back");
      wake();
      tell();
    },
    start() {
      save();
      // The wing's only stuck once, and the parcel's been fetched.
      const been = getBook().trips > 0;
      write({ chapter: "aboard", wing: been ? 3 : 0, parcel: been, flag: null, rocks: [], taken: [], world: 0, to: 0 });
      turn();
      afresh(resume(base));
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
