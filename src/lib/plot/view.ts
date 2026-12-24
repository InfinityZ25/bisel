import { still } from "../flip.js";
import { rubberband } from "../spring.js";
import { between } from "../steps.js";

import { askMove } from "./frame.js";

/*
 * What part of a scale is shown, as something that moves. It lives outside
 * React, so a hand can move it sixty times a second and only what's drawn is
 * drawn again; and it can be given to several charts, which then move as one.
 */

export type Range = readonly [from: number, to: number];

export type View = {
  readonly from: number;
  readonly to: number;
  /** Where it's going, which is where it is when it's at rest. */
  readonly goal: Range;
  /** All there is to see. */
  readonly whole: Range;
  /** Whether it's on its way, by itself or in a hand. */
  readonly moving: boolean;
  /** Whether everything is in view. */
  readonly isWhole: boolean;
  /**
   * How far there's something to see, said by each chart for its own data under
   * a key of its own: together they make the whole. A view that's at the end
   * stays there when the end moves, which is how live data comes in. `least` is
   * how close it's worth getting to it. Without a range it takes it back.
   */
  reach: (owner: object, range?: Range, least?: number) => void;
  /** Goes there: out until both places are in sight and in again when it's far, straight there when it's near. At once with `still`, from the keyboard, and where less motion is wanted. */
  go: (from: number, to: number, still?: boolean) => void;
  /** Back to everything. */
  home: (still?: boolean) => void;
  /** Shows this many times as much, holding a value where it is: 0.5 is twice as close. Smoothly for the steps of a wheel, at once for what's in a hand. */
  zoom: (times: number, about?: number, smoothly?: boolean) => void;
  /** Moves by this much of the scale, and stops at the end. */
  pan: (by: number, smoothly?: boolean) => void;
  /** Takes it in a hand, wherever it is. */
  grab: () => void;
  /** Where a hand has it. Past an end it gives a little, and less and less. */
  hold: (from: number, to: number) => void;
  /** Lets go of it, at so much of the scale a second. It goes on, slows down, and comes back from past an end. */
  release: (speed?: number) => void;
  /** Called whenever it has moved, and once more when it has come to rest. */
  subscribe: (listener: () => void) => () => void;
};

export type ViewOptions = {
  /** What's shown at first. Without it, everything. */
  start?: Range;
  /** How far there's something to see, when no chart is going to say so. */
  whole?: Range;
  /** The least of the scale it can show: how close one can get. Without it, what the charts say of their data. */
  least?: number;
  /** The most, when that's less than everything. Or worked out from how much there is. */
  most?: number | ((whole: number) => number);
  /** How far past the ends it may go, before and after, when so much is shown: for a chart whose next hour isn't there yet and is drawn on already. Such a view never goes back to showing everything by itself. */
  room?: (width: number) => Range;
  /** What's thrown is at rest once it goes no faster than this share of the width a second. What stands on whole pixels would only hop through the end of it: say more there. */
  creep?: number;
};

const same = (one: Range, other: Range) => one[0] === other[0] && one[1] === other[1];

/**
 * The way from one range to another. When one is all but inside the other, it's
 * a zoom about the one place both have in the same spot. Otherwise it's van Wijk
 * and Nuij's: out until both are in sight, across, and in again, as fast to the
 * eye all the way. Gives how long it is, and where it is after a share of it.
 */
export function wayTo(from: Range, to: Range): { long: number; at: (share: number) => Range } {
  // It's there. Reckoned with, no way at all comes to no figure at all.
  if (same(from, to)) return { long: 0, at: () => to };
  const [w0, w1] = [from[1] - from[0], to[1] - to[0]];
  // Where in the window the place that doesn't move is. Between two as wide there's none, and it slides.
  const spot = w0 === w1 ? Number.POSITIVE_INFINITY : (from[0] - to[0]) / (w1 - w0);
  const closer = Math.log(w1 / w0);
  if (spot > -0.6 && spot < 1.6) {
    const about = from[0] + spot * w0;
    return { long: Math.abs(closer) / Math.SQRT2, at: (share) => (share >= 1 ? to : [about - spot * w0 * Math.exp(closer * share), about + (1 - spot) * w0 * Math.exp(closer * share)]) };
  }
  const [c0, c1] = [(from[0] + from[1]) / 2, (to[0] + to[1]) / 2];
  const far = Math.abs(c1 - c0);
  const turn = (width: number, sign: number) => {
    const b = (w1 * w1 - w0 * w0 + sign * 4 * far * far) / (4 * width * far);
    return Math.log(Math.sqrt(b * b + 1) - b);
  };
  const [r0, r1] = [turn(w0, 1), turn(w1, -1)];
  const long = (r1 - r0) / Math.SQRT2;
  return {
    long,
    at(share) {
      if (share >= 1) return to;
      const on = share * long * Math.SQRT2 + r0;
      const width = (w0 * Math.cosh(r0)) / Math.cosh(on);
      const gone = (w0 / (2 * far)) * (Math.cosh(r0) * Math.tanh(on) - Math.sinh(r0));
      const middle = c0 + (c1 - c0) * gone;
      return [middle - width / 2, middle + width / 2];
    },
  };
}

/** How quickly what's thrown slows down, a second. As a list does on a phone, a little firmer. */
const DRAG = 2.6;
const PULL = (2 * Math.PI) / 0.36;

/** A range of a scale that can be moved. For a log scale, keep it in powers. */
export function createView({ start, whole: given, least, most = Number.POSITIVE_INFINITY, room, creep = 0.004 }: ViewOptions = {}): View {
  let whole: Range = given ?? start ?? [0, 1];
  let now: Range = start ?? whole;
  /** Until someone moves it, a view shows everything, however much that comes to be. */
  let everything = !start && !room;
  /** A hand has it, and only the hand moves it. */
  let held = false;
  let goal = now;
  let speed = 0;
  let work: ((elapsed: number) => boolean) | null = null;
  let stop: (() => void) | null = null;
  /** Whether it's known what there is, or only what to show first. */
  let sure = given !== undefined;
  const reaches = new Map<object, Range>();
  const closest = new Map<object, number>();
  const listeners = new Set<() => void>();

  const widest = () => (typeof most === "function" ? most(whole[1] - whole[0]) : Math.min(most, whole[1] - whole[0]));
  // When nobody says how close, far enough in for any data, and short of where numbers run out of figures.
  const narrowest = () => Math.min(least ?? (closest.size ? Math.min(...closest.values()) : widest() / 1e6), widest());
  const covers = ([from, to]: Range) => !room && from <= whole[0] && to >= whole[1];
  /** The first and the last place a range as wide as this may begin. */
  const ends = (width: number): Range => {
    const [before, after] = room?.(width) ?? [0, 0];
    return [whole[0] - before, Math.max(whole[0] - before, whole[1] + after - width)];
  };
  /** The nearest range that's allowed. */
  const allowed = ([from, to]: Range): Range => {
    const width = between(to - from, narrowest(), widest());
    const about = to - from > 0 ? (from + to) / 2 : from;
    const first = between(width === to - from ? from : about - width / 2, ...ends(width));
    return [first, first + width];
  };
  const tell = () => listeners.forEach((listener) => listener());
  const show = (range: Range) => {
    if (same(range, now)) return;
    now = range;
    tell();
  };
  const rest = () => {
    stop?.();
    stop = work = null;
    speed = 0;
  };
  const run = (step: (elapsed: number) => boolean) => {
    work = step;
    stop ??= askMove((elapsed) => {
      if (work?.(elapsed)) return true;
      stop = work = null;
      goal = now;
      speed = 0;
      tell();
      return false;
    });
  };
  const jump = (range: Range) => {
    const moved = work !== null;
    rest();
    goal = range;
    if (same(range, now)) moved && tell();
    else show(range);
  };
  /** Nearer by a share of what's left, each moment: the steps of a wheel run into one another. */
  const chase = (pace = 0.055) => {
    if (still() || same(goal, now)) return jump(goal);
    run((elapsed) => {
      const { long, at } = wayTo(now, goal);
      const width = goal[1] - goal[0];
      if (long < 0.002 && Math.abs(goal[0] - now[0]) < width * 0.0005) {
        show(goal);
        return false;
      }
      show(at(1 - Math.exp(-elapsed / pace)));
      return true;
    });
  };

  const view: View = {
    get from() { return now[0]; },
    get to() { return now[1]; },
    get goal() { return goal; },
    get whole() { return whole; },
    get moving() { return work !== null; },
    get isWhole() { return goal[0] <= whole[0] && goal[1] >= whole[1]; },
    reach(owner, range, near) {
      if (range) reaches.set(owner, range);
      else reaches.delete(owner);
      if (range && near) closest.set(owner, near);
      else closest.delete(owner);
      const all = [...reaches.values()].filter(([from, to]) => to > from);
      if (!all.length) return;
      const next: Range = [Math.min(...all.map(([from]) => from)), Math.max(...all.map(([, to]) => to))];
      if (same(next, whole)) return;
      const first = whole;
      const known = sure;
      const atEnd = known && goal[1] >= first[1] - (goal[1] - goal[0]) * 0.002;
      sure = true;
      whole = next;
      if (everything) {
        // The first time there's nothing on the screen to come from.
        const grew = known && next[0] === first[0] && next[1] > first[1];
        goal = allowed(next);
        if (grew && !still()) chase(0.09);
        else jump(goal);
      } else if (atEnd && !held && next[1] > first[1] && next[0] < goal[1]) {
        const by = next[1] - Math.min(goal[1], first[1]);
        goal = allowed([goal[0] + by, goal[1] + by]);
        chase(0.09);
      } else if (work === null || !same(allowed(goal), goal)) jump(allowed(goal));
    },
    go(from, to, instant = still()) {
      const target = allowed([from, to]);
      everything = covers(target);
      if (instant || same(target, now)) return jump(target);
      goal = target;
      const { long, at } = wayTo(now, target);
      // The further it is the longer it takes, though never as much as it's further.
      const response = between(0.34 + 0.055 * long, 0.34, 0.95);
      const pull = (2 * Math.PI) / response;
      let done = 0;
      let pace = 0;
      run((elapsed) => {
        for (let left = elapsed; left > 0; left -= 1 / 240) {
          const step = Math.min(left, 1 / 240);
          pace += (pull * pull * (1 - done) - 2 * pull * pace) * step;
          done += pace * step;
        }
        const there = (1 - done) * Math.max(1, long) < 0.0015;
        show(there ? target : at(done));
        return !there;
      });
    },
    home(instant) {
      view.go(whole[0], whole[1], instant);
      everything = !room;
    },
    zoom(times, about = (goal[0] + goal[1]) / 2, smoothly = false) {
      // Steps add up to where they're all going, not to where it has got to.
      const [from, to] = smoothly ? goal : now;
      const by = between((to - from) * times, narrowest(), widest()) / (to - from);
      const target = allowed([about - (about - from) * by, about + (to - about) * by]);
      everything = covers(target);
      if (!smoothly) return jump(target);
      goal = target;
      chase();
    },
    pan(by, smoothly = false) {
      const [from, to] = smoothly ? goal : now;
      const target = allowed([from + by, to + by]);
      if (!smoothly) return jump(target);
      goal = target;
      chase();
    },
    grab: rest,
    hold(from, to) {
      rest();
      held = true;
      everything = false;
      const [low, high] = [narrowest(), widest()];
      const wanted = to - from;
      // Too close or too far gives a little too, as an end does.
      const width = wanted < low ? low * Math.exp(-rubberband(Math.log(low / wanted), 1.2)) : wanted > high ? high * Math.exp(rubberband(Math.log(wanted / high), 0.6)) : wanted;
      let first = width === wanted ? from : from + (wanted - width) / 2;
      const [start, last] = ends(width);
      if (first < start) first = start - rubberband(start - first, width);
      else if (first > last) first = last + rubberband(first - last, width);
      goal = [first, first + width];
      show(goal);
    },
    release(thrown = 0) {
      held = false;
      const width = now[1] - now[0];
      if (width > widest() * 1.0001 || width < narrowest() * 0.9999) {
        goal = allowed(now);
        everything = covers(goal);
        return chase(0.08);
      }
      speed = still() ? 0 : between(thrown, -width * 12, width * 12);
      goal = allowed([now[0] + speed / DRAG, now[1] + speed / DRAG]);
      everything = covers(goal);
      if (same(goal, now) && !speed) return tell();
      if (still()) return jump(goal);
      run((elapsed) => {
        let first = now[0];
        // More may have come in since it was let go.
        const [start, last] = ends(width);
        for (let left = elapsed; left > 0; left -= 1 / 240) {
          const step = Math.min(left, 1 / 240);
          const over = first < start ? first - start : first > last ? first - last : 0;
          speed += (over ? -PULL * PULL * over - 2 * PULL * speed : -DRAG * speed) * step;
          first += speed * step;
        }
        const end = first < start ? start : first > last ? last : null;
        if (Math.abs(speed) < width * creep && (end === null || Math.abs(first - end) < width * 0.0005)) {
          show(end === null ? [first, first + width] : [end, end + width]);
          return false;
        }
        show([first, first + width]);
        return true;
      });
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
  return view;
}
