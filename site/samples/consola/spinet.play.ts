/*
 * The spinet while it's being played: what's down, where the paper is and whose
 * turn it is. It draws while something moves, and is asleep the rest of the
 * time, however long somebody looks for a key.
 */
import { getFeel } from "@bisel/react";

import { makeBand, type Band } from "./band.js";
import { makeClock } from "./clock.js";
import type { Heard } from "./music.js";
import { beginHeart, beginReading, paceBy, read, recall, type Heart, type How, type Reading } from "./spinet.js";
import { drawRoll, FLARE, type Flare, type Hole, type View } from "./spinet.draw.js";
import { rollOf, type Roll, type Step, type Tune } from "./tunes.js";

export type Tellings = {
  /** A key goes down or comes up: under a finger, by itself, or where it shouldn't have. */
  onKey: (pitch: number, how: "up" | "mine" | "its" | "wrong") => void;
  /** Which are waited for. */
  onNext: (pitches: readonly number[]) => void;
  onRead: (reading: Reading, all: number) => void;
  /** Whose turn it is with a line. */
  onHeart: (heart: Heart, turn: "its" | "yours") => void;
  /** What a key was for, whenever it was for anything. */
  onHow: (how: How | "round" | "over") => void;
  /** How many have been punched since the paper was blank. */
  onPunched: (count: number) => void;
  /** A roll is over, or a line that can't go on, or what it played back. */
  onEnd: (what: "read" | "heart" | "back") => void;
};
export type Spinet = ReturnType<typeof makeSpinet>;

/** Seconds: how far ahead the sound card is told, and how long the paper goes on after the last key. */
const [AHEAD, STAYS] = [0.12, 0.9];
/** The paper that's kept. */
const MOST = 400;
/** What's under a finger, or gone down by itself. */
type Down = { its: boolean; let?: (() => void) | undefined; hole?: Hole | undefined };

export function makeSpinet(canvas: HTMLCanvasElement, calm: () => boolean, { onKey, onNext, onRead, onHeart, onHow, onPunched, onEnd }: Tellings) {
  const context = canvas.getContext("2d")!;
  const clock = makeClock();
  const down = new Map<number, Down>();
  let view: View | null = null;
  let band: Band | null = null;
  let mode: "free" | "read" | "heart" | "back" = "free";
  let [frame, before] = [0, 0];
  let flares: Flare[] = [];
  /** The page's time at which it's over, once that's settled. */
  let ending = 0;

  // What's been played. The paper only goes on while there's something to put on it.
  let punched: Hole[] = [];
  let [wound, stood, last, winding] = [0, 0, -Infinity, 0];
  // A roll that waits.
  let roll: Roll | null = null;
  let tune: Tune | null = null;
  let reading = beginReading();
  let [head, aim, pace] = [0, 0, 0.5];
  let struck: { at: number; moment: number } | null = null;
  /** What the left hand has until the next key, and when. */
  let pending: { part: Heard; due: number }[] = [];
  // And one that's known by heart.
  let heart = beginHeart();
  let turn: "its" | "yours" = "its";
  /** What it plays by itself, in seconds, and how far it has been told and shown. */
  let line: { at: number; to: number; pitch: number }[] = [];
  let told = 0;

  /** The piano, for whoever has the sound on. */
  const ear = () => {
    if (getFeel().sound) band ??= makeBand();
    else if (band) band = (band.close(), null);
    band?.keep();
    return band;
  };
  const isRunning = (now: number) => (mode === "free" || (mode === "heart" && turn === "yours")) && (now - last < STAYS * 1000 || [...down.values()].some(({ hole }) => hole));
  const paperAt = (moment: number) => wound + (isRunning(moment) ? Math.max(0, moment - before) / 1000 : 0);
  const next = () => (mode === "read" && roll && reading.step < roll.steps.length ? roll.steps[reading.step] : null);
  const sayNext = () => onNext(next()?.pitches.filter((pitch) => !reading.got.includes(pitch)) ?? []);

  const draw = (now: number) => {
    if (!view) return;
    const common = { flares, now };
    if (mode === "read" && roll && tune) {
      const holes = holesOf(roll);
      drawRoll(context, { ...common, holes, head, up: false, next: next()?.at ?? null, bar: tune.bar, end: roll.long }, view);
    } else if (mode === "back") drawRoll(context, { ...common, holes: line.map(({ at, to, pitch }) => ({ from: at, to, pitch })), head: calm() ? stood : clock.at(now), up: false, next: null, bar: null, end: null }, view);
    else drawRoll(context, { ...common, holes: punched, head: calm() ? stood : wound, up: true, next: null, bar: null, end: null }, view);
  };

  const itsDown = (pitch: number, now: number) => {
    if (down.has(pitch)) return;
    down.set(pitch, { its: true });
    flares.push({ pitch, since: now });
    onKey(pitch, "its");
  };
  const itsUp = () => {
    for (const [pitch, { its }] of down) if (its) down.delete(pitch), onKey(pitch, "up");
  };
  /** A line by itself: what's to be heard is told a little early, and what's to be seen is shown when it's heard. */
  const playLine = (now: number) => {
    clock.hear(now, band?.heard() ?? null);
    const at = clock.at(now);
    if (band)
      for (; told < line.length && line[told].at < at + AHEAD; told++) {
        const { at: from, to, pitch } = line[told];
        const when = clock.when(from);
        if (when === null) break;
        if (from > at - 0.05) band.play({ voice: "piano", pitch, long: to - from, loud: 0.62 }, when);
      }
    for (const [pitch, { its }] of [...down]) if (its && !line.some((each) => each.pitch === pitch && each.at <= at && each.to > at)) down.delete(pitch), onKey(pitch, "up");
    for (const { at: from, to, pitch } of line) if (from <= at && to > at && !down.has(pitch)) itsDown(pitch, now), (stood = from);
    if (at < Math.max(...line.map(({ to }) => to)) + 0.12) return;
    clock.stop(now);
    itsUp();
    if (mode === "back") {
      mode = "free";
      onEnd("back");
    } else {
      turn = "yours";
      onHeart(heart, turn);
    }
  };
  const tick = (now: number) => {
    const past = Math.max(0, now - before) / 1000;
    flares = flares.filter(({ since }) => now - since < FLARE);
    if (band || clock.going || down.size || pending.length) ear();
    if (clock.going) playLine(now);
    if (winding) {
      const by = Math.min(winding, past * 14);
      [wound, winding] = [wound + by, winding - by];
      if (!winding) punched = [];
    } else if (isRunning(now)) wound += past;
    head = calm() || Math.abs(aim - head) < 0.002 ? aim : head + (aim - head) * (1 - Math.exp(-past / 0.075));
    for (const { part, due } of pending) {
      const heard = band?.heard();
      if (due < now + 60 && heard !== null && heard !== undefined) band!.play({ ...part, long: part.long * pace }, heard + Math.max(0, due - now) / 1000);
    }
    pending = pending.filter(({ due }) => due >= now + 60);
    if (ending && now > ending) {
      ending = 0;
      onEnd(mode === "read" ? "read" : "heart");
    }
    before = now;
    draw(now);
    frame = clock.going || flares.length || winding || pending.length || ending || down.size || head !== aim || isRunning(now) ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => {
    if (frame) return;
    before = performance.now();
    frame = requestAnimationFrame(tick);
  };

  /** The line of a round, by itself. The longer it gets the sooner it's over. */
  const showLine = (wait: number) => {
    const quick = Math.max(0.74, 1.12 - (heart.long - 3) * 0.03);
    const beat = (60 / tune!.pace) * quick;
    line = roll!.steps.slice(0, heart.long).flatMap(({ at, long, pitches }) => pitches.map((pitch) => ({ at: at * beat, to: (at + Math.min(long, 2)) * beat - 0.07, pitch })));
    [turn, told] = ["its", 0];
    clock.go(-wait, performance.now());
    onHeart(heart, turn);
    wake();
  };
  /** Blank paper, one way or the other. */
  const windOn = () => {
    if (calm() || !view) punched = [];
    else winding = 9;
  };
  const quiet = () => {
    clock.stop(performance.now());
    for (const [pitch, { its }] of [...down]) its ? (down.delete(pitch), onKey(pitch, "up")) : letGo(pitch, performance.now());
    [pending, flares, line, ending, winding, last] = [[], [], [], 0, 0, -Infinity];
    band?.hush();
  };
  const letGo = (pitch: number, moment: number) => {
    const held = down.get(pitch);
    if (!held || held.its) return;
    held.let?.();
    if (held.hole) {
      held.hole.to = Math.max(held.hole.from + 0.09, paperAt(moment));
      last = moment;
      stood = held.hole.to;
    }
    down.delete(pitch);
    onKey(pitch, "up");
    wake();
  };

  return {
    fit(size: View) {
      view = size;
      draw(performance.now());
    },
    /** Blank paper, and whatever comes to mind. */
    free() {
      quiet();
      [mode, punched, wound, stood] = ["free", [], 0, 0];
      sayNext();
      onPunched(0);
      draw(performance.now());
    },
    /** A roll. It comes to the first hole and waits there. */
    read(next: Tune) {
      quiet();
      [mode, tune, roll, reading, struck] = ["read", next, rollOf(next), beginReading(), null];
      [head, aim, pace] = [calm() ? 0 : -2.4, 0, 60 / next.pace];
      sayNext();
      onRead(reading, roll.steps.length);
      wake();
    },
    /** A line, and one more each time. */
    byHeart(next: Tune) {
      quiet();
      [mode, tune, roll, heart, punched, wound, stood] = ["heart", next, rollOf(next), beginHeart(), [], 0, 0];
      sayNext();
      ear();
      showLine(0.9);
    },
    /** What has just been punched goes back down, and is heard again. */
    back() {
      if (mode !== "free" || !punched.length) return;
      const [from] = punched;
      const all = punched.map(({ from: at, to, pitch }) => ({ at: at - from.from, to: Math.max(at + 0.12, to ?? wound) - from.from, pitch }));
      quiet();
      [mode, line, told, stood] = ["back", all, 0, 0];
      ear();
      clock.go(-0.6, performance.now());
      wake();
    },
    press(pitch: number, loud: number, moment: number) {
      if (down.has(pitch) || ending) return;
      const now = performance.now();
      const mine: Down = { its: false, let: ear()?.key(pitch, loud) };
      down.set(pitch, mine);
      let how: How | "round" | "over" | null = null;
      if (mode === "read" && roll) {
        const step: Step | undefined = roll.steps[reading.step];
        ({ reading, how } = read(reading, roll.steps, pitch));
        if (step && (how === "right" || how === "done")) {
          const first = 60 / tune!.pace;
          if (struck) pace = paceBy(pace, first, step.at - struck.at, (moment - struck.moment) / 1000);
          struck = { at: step.at, moment };
          aim = roll.steps[reading.step]?.at ?? roll.long;
          // Whatever the left hand hadn't come to is left out: nobody waits for it either.
          pending = roll.left.filter(({ at }) => at >= step.at - 0.001 && at < aim - 0.001).map((part) => ({ part, due: moment + (part.at - step.at) * pace * 1000 }));
          if (how === "done") ending = now + 1500;
        }
        if (how === "part" || how === "right" || how === "done") sayNext();
        onRead(reading, roll.steps.length);
      } else if (mode === "heart" && turn === "yours" && !winding) {
        ({ heart, how } = recall(heart, roll!.steps, pitch));
        if (how === "over" || how === "done") {
          ending = now + 1100;
          onHeart(heart, turn);
        } else if (how === "wrong" || how === "round") {
          windOn();
          showLine(how === "round" ? 1 : 1.3);
        }
      }
      if (mode === "free" || (mode === "heart" && turn === "yours" && how !== "wrong" && how !== "over")) {
        // Paper that had stopped goes on from where it is.
        const at = paperAt(moment);
        mine.hole = { from: at, to: null, pitch };
        punched = [...punched.slice(-MOST), mine.hole];
        [last, stood] = [moment, at];
        if (mode === "free") onPunched(punched.length);
      }
      if (how !== "wrong") flares.push({ pitch, since: now });
      onKey(pitch, how === "wrong" || how === "over" ? "wrong" : "mine");
      if (how) onHow(how);
      wake();
    },
    release: letGo,
    /** Whatever a hand was on, it isn't now. */
    letGoAll() {
      for (const pitch of [...down.keys()]) letGo(pitch, performance.now());
    },
    /** The page is out of sight. What it was in the middle of saying it says again. */
    away() {
      this.letGoAll();
      if (mode === "back") return quiet(), (mode = "free"), onEnd("back");
      if (mode === "heart" && turn === "its") clock.stop(performance.now()), itsUp(), band?.hush();
    },
    here() {
      if (mode === "heart" && turn === "its" && !clock.going) showLine(0.9);
    },
    stop() {
      cancelAnimationFrame(frame);
      quiet();
      cancelAnimationFrame(frame);
      band?.close();
      band = null;
    },
  };
}

const kept = new WeakMap<Roll, Hole[]>();
/** Every hole of a roll, once. */
function holesOf(roll: Roll): Hole[] {
  let holes = kept.get(roll);
  if (!holes) kept.set(roll, (holes = roll.steps.flatMap(({ at, long, pitches }) => pitches.map((pitch) => ({ from: at, to: at + long, pitch })))));
  return holes;
}
