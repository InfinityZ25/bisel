/*
 * The hour that's shown, and everything that follows from it. Now is where it
 * rests; a hand on the rail pulls it away, and it springs back. The hour can
 * also be held somewhere: another day, or a time in the address.
 *
 * What's drawn reads `show` when it's told to. What's written uses useShown,
 * and is written again only when the words are different.
 */
import { prefersReducedMotion } from "@bisel/react";
import { useState, useSyncExternalStore } from "react";

import { DAY, hoursOf, midnight, readTime } from "../model/heavens.js";
import { towns, type Town } from "../model/island.js";
import { abs, between, exp, max, PI } from "../model/maths.js";
import { AHEAD } from "../model/ahead.js";
import { airAt, snowAt, type Air } from "../model/weather.js";
import { insideOf, lightOf, meltLight, type Inside, type Light } from "../sky/light.js";
import { run, type Mover } from "./loop.js";
import { useInSight, type Sight } from "./sight.js";

export type Place = { town: Town; air: Air; light: Light; /** Centimetres of snow. */ lying: number };
export type Show = {
  /** The hour that's shown, and the one it is. */
  at: number;
  now: number;
  /** Where the rail begins. Now, or the midnight of a day somebody chose. */
  from: number;
  /** The hour it's held at, or null when it goes with the clock. */
  held: number | null;
  /** There's a hand on it, or it's being played. */
  pulled: boolean;
  playing: boolean;
  here: Place;
  /** The other town, while two are compared. */
  there: Place | null;
  /** What the room gets of the light outside. */
  inside: Inside;
  /** How bright the lamp is, and how used to the dark eyes are that sit without it, both from 0 to 1. The lamp sees to these. */
  lamp: number;
  eyes: number;
  /** How much light there is of a stroke of lightning, and where in the window. */
  strike: { much: number; x: number };
};

const placeAt = (town: Town, at: number): Place => {
  const air = airAt(town, at);
  return { town, air, light: lightOf(at, air), lying: snowAt(town, at) };
};
/** What a server draws, and the first picture in the browser, before anyone knows what time it is. */
const FIRST = readTime("2027-05-14T10:00")!;
const opening = (): Show => {
  const here = placeAt(towns[1], FIRST);
  return { at: FIRST, now: FIRST, from: FIRST, held: null, pulled: false, playing: false, here, there: null, inside: insideOf(here.light), lamp: 0, eyes: 0, strike: { much: 0, x: 0.6 } };
};
export const show: Show = opening();

const drawers = new Map<(show: Show) => void, Sight | undefined>();
const writers = new Set<() => void>();
/** Something else is shown: it's called for each picture until it rests, and once at the start. Out of sight, only when it rests. */
export function onShow(draw: (show: Show) => void, sight?: Sight): () => void {
  drawers.set(draw, sight);
  draw(show);
  return () => void drawers.delete(draw);
}
const onWords = (write: () => void) => {
  writers.add(write);
  return () => void writers.delete(write);
};
/** A word, a figure or a yes from what's shown. It has to be something that's equal when it says the same. */
export function useShown<Value extends string | number | boolean | null>(read: (show: Show) => Value): Value {
  const sight = useInSight();
  const [kept] = useState<{ last?: Value }>(() => ({}));
  const look = () => (settled || sight.seen || kept.last === undefined ? (kept.last = read(show)) : kept.last);
  return useSyncExternalStore(onWords, look, () => read(show));
}

/** Where it's going, how fast, and how long it has to get there. */
let [goal, speed, response] = [FIRST, 0, 0.7];
/** How long the light takes over it, in seconds, when it hasn't just moved a little: another town, another day. */
let melt = 0;
let written = 0;
let fixed: number | null = null;
let settled = true;

const drawAll = (rests = settled) => drawers.forEach((sight, draw) => (rests || !sight || sight.seen) && draw(show));
/** Something that's written is different, and the hour isn't. */
export const writeAll = () => writers.forEach((write) => write());
/** The hour's the same and the light in the room isn't. `rests` when that's the last of it. */
export function redraw(rests: boolean) {
  drawAll(rests);
  if (rests) writeAll();
}

/** Moves the hour towards where it's going and the light after it. */
const move: Mover = (seconds, now) => {
  const before = show.at;
  const calm = prefersReducedMotion();
  if (calm) show.at = goal;
  else {
    const stiff = (2 * PI) / response;
    for (let left = seconds; left > 0; left -= 1 / 240) {
      const step = Math.min(left, 1 / 240);
      speed += (stiff * stiff * (goal - show.at) - 2 * stiff * speed) * step;
      show.at += speed * step;
    }
    if (abs(goal - show.at) < 0.004 && abs(speed) < 0.05) [show.at, speed] = [goal, 0];
  }
  const rests = show.at === goal;
  // Two nights in a second would be a flashing room. The faster the hours go, the slower the light goes after them.
  const slow = calm ? 0 : max(melt, between(abs(show.at - before) / seconds / 90, 0, 1) * 0.3);
  melt = max(0, melt - seconds * 0.5);
  const share = slow > 0.012 ? 1 - exp(-seconds / slow) : 1;
  const follow = (place: Place): Place => {
    const next = placeAt(place.town, show.at);
    return share === 1 ? next : { ...next, light: meltLight(place.light, next.light, share) };
  };
  show.here = follow(show.here);
  if (show.there) show.there = follow(show.there);
  show.inside = insideOf(show.here.light);
  settled = rests && share === 1;
  drawAll();
  // Figures are for reading: eleven times a second is as fast as they need to be, and each costs the page a look round.
  if (settled || now - written > 88) {
    written = now;
    writeAll();
  }
  return !settled;
};
const go = (to: number, quick: number) => {
  [goal, response, settled] = [to, quick, false];
  run(move);
};
/** Whether anything about the hour is still on its way. */
export const moving = () => !settled;

export const timeNow = () => fixed ?? hoursOf(new Date());
const home = () => show.held ?? show.now;

/** A hand takes hold of time, or moves it on. */
export function pull(at: number) {
  if (!show.pulled) {
    show.pulled = true;
    writeAll();
  }
  go(between(at, show.from, show.from + AHEAD), 0.16);
}
/** Lets the two days go by on their own, three hours a second, or stops them where they are. */
const roll: Mover = (seconds) => {
  if (!show.playing) return false;
  const next = goal + seconds * 3;
  if (next < show.from + AHEAD) return pull(next), true;
  show.playing = false;
  release();
  return false;
};
export function play(on: boolean) {
  if (on === show.playing) return;
  show.playing = on;
  // From the end there's nothing left to play.
  if (on && show.from + AHEAD - show.at < 1) pull(show.from);
  if (on) run(roll);
  else hold(show.at);
  writeAll();
}
/** It lets go, and it's now again, or whatever hour it was held at. */
export function release() {
  show.pulled = show.playing = false;
  go(home(), 0.72);
  writeAll();
}
/** Stays at an hour. */
export function hold(at: number) {
  [show.held, show.pulled, show.playing] = [between(at, show.from, show.from + AHEAD), false, false];
  go(show.held, 0.42);
  writeAll();
}
/** Goes to a day, and stays at the hour that stands for it. The rail is that day's. */
export function goToDay(start: number, at: number) {
  if (midnight(show.now) === start) return goToNow();
  [show.from, show.held, show.pulled, show.at, speed, melt] = [start, at, false, at, 0, 0.32];
  go(at, 0.4);
  writeAll();
}
/** Back to now, the short way: over the rail if now is on it, and at once if it isn't. */
export function goToNow() {
  const near = show.from <= show.now && show.now - show.from < DAY && abs(show.at - show.now) <= AHEAD;
  if (!near) [show.at, speed, melt] = [show.now, 0, 0.32];
  [show.from, show.held, show.pulled, show.playing] = [show.now, null, false, false];
  go(show.now, 0.72);
  writeAll();
}
/** Looks out of another town's window. */
export function lookFrom(town: Town, other: Town | null = null) {
  if (town !== show.here.town) {
    show.here = { ...placeAt(town, show.at), light: show.here.light };
    melt = max(melt, 0.3);
  }
  show.there = other && other !== town ? (show.there?.town === other ? show.there : placeAt(other, show.at)) : null;
  go(goal, response);
  writeAll();
}

/** Knows the time from here on, at a fixed one if the address says so, and keeps up with it. */
export function startClock(town: Town, other: Town | null, at: number | null): () => void {
  fixed = at;
  const now = timeNow();
  Object.assign(show, opening(), { at: now, now, from: now });
  [goal, speed, melt] = [now, 0, 0];
  show.here = placeAt(town, now);
  show.inside = insideOf(show.here.light);
  show.there = other ? placeAt(other, now) : null;
  go(now, 0.7);
  // A minute at a time is as fine as a sky changes. The rail begins again every five.
  const timer = fixed === null ? setInterval(() => {
    const was = show.now;
    show.now = timeNow();
    if (show.from === was || show.now - show.from > 1 / 12) if (show.held === null && !show.pulled) show.from = show.now;
    if (show.held === null && !show.pulled) go(show.now, 0.7);
    else writeAll();
  }, 60000) : undefined;
  return () => clearInterval(timer);
}
