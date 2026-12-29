/*
 * What's going on in the glass: the sky behind it, the water and the mist on
 * it, and the hand that wipes them off. It paints thirty times a second while
 * it's in sight, and only when something's different for whoever asked for less
 * motion, or where the browser can't keep up.
 */
import { prefersReducedMotion } from "@bisel/react";

import { between, exp, max, min, ramp } from "../model/maths.js";
import { moving, onShow, show, type Place } from "../show/clock.js";
import { halt, run, type Mover } from "../show/loop.js";
import type { Sight } from "../show/sight.js";
import { createDrops, type Box } from "../sky/drops.js";
import { rainSeen, slope } from "../sky/light.js";
import { painter, type Outside } from "../sky/paint.js";
import { hostStills, paintStill } from "./stills.js";
import { storm } from "./thunder.js";

const beats = new Map<(seconds: number) => void, Sight | undefined>();
/** Thirty times a second while the window is in sight: for whatever hangs in the wind. Never for someone who asked for less motion. */
export function onBeat(each: (seconds: number) => void, sight?: Sight): () => void {
  beats.set(each, sight);
  return () => void beats.delete(each);
}

/** How finely it's drawn, from what a good screen shows down to what an old one can pay for. */
const fineness = [1.5, 1.1, 0.8, 0.55, 0.4];
export type Pane = {
  /** Where the bar between two towns is, from 0 to 1. */
  split: number;
  /** How much of the window the card on the left takes, from 0 to 1. What's worth seeing stands beside it, and not behind it. */
  clear: number;
  /** The cards on the glass, for the water to go round. */
  cards: readonly Box[];
  /** Where the room's lamp hangs before it, in shares of the glass from its left and its bottom, or null where there's none. */
  lamp: readonly [x: number, y: number] | null;
  /** The hand's here, in pixels of the glass. */
  wipe: (x: number, y: number) => void;
  lift: () => void;
  changed: () => void;
  close: () => void;
};

/** A place as it's seen in a part of the window: from one side to the other, in shares of it. `wide` is how many heights it's across. */
const outside = ({ air, light, lying, town }: Place, from: number, to: number, wide: number): Outside => {
  const beside = <Spot extends { x: number }>(spot: Spot): Spot => ({ ...spot, x: from + spot.x * (to - from) });
  return { at: show.at, air, light: { ...light, sun: beside(light.sun), moon: beside(light.moon) }, view: town.view, lying, look: (0.5 - (from + to) / 2) * wide };
};
/** As far behind the glass as it hangs before it, so it's seen a little nearer to the middle. */
const mirrored = ([x, y]: readonly [number, number]): [number, number] => [x + (0.5 - x) * 0.3, y + (0.46 - y) * 0.3];
/** Panes mist up when it's cold out there, and more when it's wet. */
const mistOn = ({ air }: Place) => 0.72 * ramp(air.temp, 9, -3) * (0.35 + 0.65 * ramp(air.dew - air.temp, -7, -1)) + 0.2 * ramp(air.rain, 0.4, 3) * ramp(air.temp, 16, 6);

/** How wide a finger wipes, and how much mist there has to be before it's worth it. */
const [REACH, WORTH] = [30, 0.16];
/** Once for as long as the page is open: somebody has been at the glass already, so one sees that it can be done. */
let shownHow = false;

export function openPane(box: HTMLElement): Pane {
  const paint = painter();
  const drops = createDrops();
  let [width, height, level, seen, since, clock, mist, owed, late, painted, asked, rest] = [0, 0, 1, true, 1, 0, 0, 0, 0, 0, 0, 0];
  let slow = Boolean(paint?.soft);
  if (slow) level = fineness.length - 1;
  let before: [x: number, y: number] | null = null;
  let wiped: number[] = [];
  /** Where the finger's been since it touched the glass. */
  let trail: [x: number, y: number][] = [];
  const thunder = storm();

  const pane: Pane = {
    split: 0.7, clear: 0, cards: [], lamp: null,
    wipe(x, y) {
      const [fromX, fromY] = before ?? [x, y];
      const far = Math.hypot(x - fromX, y - fromY);
      for (let step = 0; step <= far && wiped.length < 480; step += 9) wiped.push(fromX + ((x - fromX) * step) / (far || 1), fromY + ((y - fromY) * step) / (far || 1), REACH, 1);
      if (far > 2 || !before) drops.wipe(x, y, REACH * 0.9);
      if (far > 2 && trail.length < 400) trail.push([x, y]);
      before = [x, y];
      pane.changed();
    },
    lift() {
      before = null;
      // What it has pushed together hangs along the lower edge of where it went, and two or three of those run.
      if (mist > WORTH && trail.length > 7 && !prefersReducedMotion())
        for (const share of [0.16, 0.55, 0.9]) {
          const [x, y] = trail[Math.floor(trail.length * share)];
          drops.start(x, y + REACH * 0.92);
        }
      trail = [];
    },
    changed() {
      owed = slow ? 6 : 14;
      if (paint && seen) run(mover);
    },
    close() {
      halt(mover);
      shown();
      hosted();
      sized.disconnect();
      sight.disconnect();
      paint?.canvas.remove();
    },
  };

  const fit = () => {
    [width, height] = [box.clientWidth, box.clientHeight];
    if (!width || !paint) return;
    paint.size(width, height, min(devicePixelRatio || 1, fineness[level]));
    paint.cut();
    pane.changed();
  };
  const mover: Mover = (seconds, now) => {
    if (!seen || !paint || !width) return false;
    const calm = prefersReducedMotion() || slow;
    since += seconds;
    // In a hand it answers with every picture there is. Otherwise a sky has time.
    if (!show.pulled && since < 1 / 31) return true;
    if (!paint.done()) {
      // Three pictures in a row that weren't ready in time: it's asking too much.
      if (++late > 24) [late, level] = [0, level + 1];
      if (level >= fineness.length) [slow, level] = [true, fineness.length - 1];
      else if (!late) fit();
      return true;
    }
    if (asked) {
      // However long a picture took, the page gets longer than that to itself before the next.
      rest = now - asked > 45 ? now + (now - asked) * 1.6 : 0;
      asked = 0;
    }
    if (now < rest) return true;
    late = max(0, late - 0.34);
    if (calm && owed <= 0 && !moving()) return false;
    owed--;
    const step = min(since, 0.1);
    since = 0;
    const { here, there } = show;
    const wet = (place: Place) => rainSeen(place.air.rain) * (1 - 0.75 * place.air.white);
    const rain = (x: number) => wet(there && x > pane.split * width ? there : here);
    if (!calm) {
      clock += step;
      drops.step(step, { width, height }, rain, between(-here.air.u / 60, -1, 1), pane.cards);
      thunder.step(step);
      beats.forEach((sight, beat) => (!sight || sight.seen) && beat(step));
    } else if (owed === (slow ? 4 : 12)) {
      // Nothing runs, but it still rains: a good minute of it at once.
      for (let turn = 0; turn < 160; turn++) drops.step(0.1, { width, height }, rain, 0, pane.cards);
    }
    const wanted = max(mistOn(here), there ? mistOn(there) : 0);
    mist += (wanted - mist) * (calm || !painted ? 1 : 1 - exp(-step / 0.9));
    if (!shownHow && painted === 2 && mist > WORTH * 1.6) {
      shownHow = true;
      const [left, across] = [there ? 0 : pane.clear * width, there ? pane.split * width : (1 - pane.clear) * width];
      // As long as an arm's idle sweep, however large the window is.
      const long = min(250, across * 0.6);
      for (let step = 0; step <= 16; step++) pane.wipe(left + across * 0.2 + (long * step) / 16, height * 0.56 - (step / 16) * 34 - 20 * Math.sin((step / 16) * Math.PI));
      pane.lift();
    }
    const wide = width / height;
    // A small one first, if any's waiting: this one goes over it.
    if (paintStill()) owed = max(owed, 1);
    paint.paint(
      there ? [outside(here, min(pane.clear, pane.split), pane.split, wide), outside(there, pane.split, 1, wide)] : [outside(here, pane.clear, 1, wide)],
      there ? pane.split : 1,
      { mist, wet: ramp(max(here.air.rain, there?.air.rain ?? 0), 0, 3), lamp: pane.lamp ? show.lamp * (0.12 + 0.88 * show.inside.dark) : 0, bulb: mirrored(pane.lamp ?? [0, 0]), eyes: show.eyes, drops: drops.list, count: drops.count(), running: drops.running(), wiped },
      show.strike, clock, moving() ? (slow ? 0.8 : 0.5) : calm ? (slow ? 0.5 : 0.3) : 0.12,
    );
    asked = now;
    wiped = [];
    if (++painted === 3) box.dataset.painted = "";
    return true;
  };

  const sized = new ResizeObserver(fit);
  const sight = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    if (seen) pane.changed();
  });
  if (paint) {
    paint.canvas.setAttribute("aria-hidden", "true");
    box.prepend(paint.canvas);
    paint.cut();
  }
  sized.observe(box);
  sight.observe(box);
  const hosted = paint ? hostStills(() => pane.changed()) : () => {};
  // Behind the canvas until it has painted something, and instead of it where it can't.
  const shown = onShow(({ here }) => {
    if (!paint || !painted) box.style.backgroundImage = slope(here.light);
    pane.changed();
  });
  return pane;
}
