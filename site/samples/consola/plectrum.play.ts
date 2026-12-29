/*
 * A song being played: the clock, the band and the road, for as long as it
 * takes. It draws while there's something to see move, and nothing in it waits
 * for a picture to know what time it is.
 */
import { getFeel } from "@bisel/react";

import { makeBand, type Band } from "./band.js";
import { makeClock } from "./clock.js";
import { begin, chordAt, LANES, pass, press, release, scoreAt, timesOf, type Lane, type Level, type Take } from "./plectrum.js";
import { drawRoad, drawSheet, SPARK, type Spark, type View } from "./plectrum.draw.js";
import { BAR, setOut, type Song } from "./songs.js";

export type Ended = { score: number; hits: number; all: number; best: number };
export type Tellings = {
  /** Whenever either is another. */
  onScore: (score: number, streak: number) => void;
  /** Beats until it begins, and 0 when it has. */
  onCount: (beats: number) => void;
  /** How much of the song is over, from 0 to 1. In every picture. */
  onGone: (share: number) => void;
  onHit: (lane: Lane, how: "right" | "near") => void;
  /** One went by, or a string was struck for nothing. */
  onSlip: () => void;
  onEnd: (ended: Ended) => void;
};
export type Playing = ReturnType<typeof makePlaying>;

/** How far ahead of time the band is told what to play, in seconds. A page can be busy for that long, and nobody hears it. */
const AHEAD = 0.32;
/** How far ahead a note is seen, against how far the song says: with fewer strings they come more slowly. */
const SEEN: Record<Level, number> = { easy: 1.2, medium: 1, hard: 0.86 };
/** How long the last note rings before it's over. */
const RINGS = 1.5;

export function makePlaying(canvas: HTMLCanvasElement, calm: () => boolean, { onScore, onCount, onGone, onHit, onSlip, onEnd }: Tellings) {
  const context = canvas.getContext("2d")!;
  const clock = makeClock();
  /** The room, with as many strings as each level has. */
  let views: Record<Level, View> | null = null;
  /** The sheet lies between these two, for whoever has less movement. */
  let sheet: [number, number] = [0, 0];
  let song: Song | null = null;
  let level: Level = "medium";
  let take: Take = begin([]);
  let band: Band | null = null;
  let frame = 0;
  /** At the picture before this one. */
  let before = 0;
  /** From this second on it's played: before that it's counted in. */
  let from = 0;
  /** The next the band hasn't been told of, and the next stroke of the sticks. */
  let [next, stick] = [0, 0];
  let [told, counted] = ["", -1];
  let sparks: Spark[] = [];
  const down = LANES.hard.map(() => false);
  /** How warm the road is, from 0 to 1, and how warm it's getting. */
  let [warm, warmer] = [0, 0];

  const score = () => setOut(song!, level);
  const ahead = () => song!.ahead * SEEN[level];
  const say = (at: number) => {
    const { notes, beat } = score();
    const now = scoreAt(notes, take, at, beat);
    const next = `${now} ${take.streak}`;
    if (next === told) return;
    told = next;
    onScore(now, take.streak);
    warmer = (timesOf(take.streak) - 1) / 3;
  };
  const draw = (now: number) => {
    if (!views || !song) return;
    const view = views[level];
    const { notes, beat } = score();
    const scene = { notes, take, at: clock.at(now), beat, ahead: ahead(), down, sparks, warm, now };
    if (calm()) drawSheet(context, scene, view, ...sheet);
    else drawRoad(context, scene, view);
  };
  const tick = (now: number) => {
    const { notes, band: parts, beat, long } = score();
    sparks = sparks.filter(({ since }) => now - since < SPARK);
    // Slowly, whichever way: a light that jumps is a flash.
    warm = Math.abs(warmer - warm) < 0.004 ? warmer : warm + (warmer - warm) * (1 - Math.exp((before - now) / 600));
    if (clock.going) {
      clock.hear(now, band?.heard() ?? null);
      const at = clock.at(now);
      if (band) {
        band.keep();
        for (; stick < 0 && from + stick * beat < at + AHEAD; stick++) {
          const when = clock.when(from + stick * beat);
          if (when === null) break;
          band.play({ voice: "stick", pitch: 0, long: 0, loud: 0.8 }, when);
        }
        for (; next < parts.length && parts[next].at < at + AHEAD; next++) {
          const when = clock.when(parts[next].at);
          if (when === null) break;
          // One that should have been heard by now isn't heard any more.
          if (parts[next].at > at - 0.04) band.play(parts[next], when);
        }
      }
      const was = take;
      take = pass(notes, take, Math.min(clock.at(before), at), beat);
      if (take !== was && take.fates.some((fate, index) => fate === "missed" && was.fates[index] === "coming")) {
        band?.lead(false);
        onSlip();
      }
      say(at);
      const beats = Math.max(0, Math.ceil((from - at) / beat - 0.02));
      if (beats !== counted) onCount((counted = beats));
      onGone(Math.min(1, Math.max(0, at / long)));
      if (at > long + RINGS) {
        clock.stop(now);
        const ended = { score: scoreAt(notes, take, at, beat), hits: take.hits, all: notes.length, best: take.best };
        band?.hush();
        onEnd(ended);
      }
    }
    before = now;
    draw(now);
    frame = clock.going || sparks.length || warm !== warmer ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => {
    frame ||= requestAnimationFrame(tick);
  };
  /** Off it goes, so many beats before that second of it. */
  const go = (at: number, beats: number) => {
    const { band: parts, beat } = score();
    const now = performance.now();
    if (getFeel().sound) band ??= makeBand();
    else band = (band?.close(), null);
    band?.tune(parts);
    band?.lead(true);
    [from, stick, counted, before] = [at, -beats, -1, now];
    next = parts.findIndex((part) => part.at >= at - 0.001);
    if (next < 0) next = parts.length;
    clock.go(at - beats * beat - 0.35, now);
    wake();
  };

  return {
    /** A room of another size. */
    fit(sizes: Record<Level, View>, sheetIn: [number, number]) {
      [views, sheet] = [sizes, sheetIn];
      draw(performance.now());
    },
    /** How a song begins, for whoever is thinking about it. */
    show(next: Song, on: Level) {
      if (clock.going) return;
      [song, level] = [next, on];
      take = begin(score().notes);
      told = "";
      sparks = [];
      warm = warmer = 0;
      const first = score().notes[0].at;
      clock.go(first - ahead() * 0.42, 0);
      clock.stop(0);
      draw(performance.now());
    },
    start(next: Song, on: Level) {
      this.show(next, on);
      say(0);
      go(0, BAR);
    },
    /** It stops where it is. Whatever was being held has been let go. */
    hold() {
      if (!clock.going) return;
      const at = clock.stop(performance.now());
      // In the middle of being counted in it begins there again.
      from = Math.max(from, at);
      for (const lane of LANES[level]) this.release(lane, performance.now());
      band?.hush();
      wake();
    },
    goOn: () => go(from, 3),
    press(lane: Lane, moment: number, /** A mouse is one finger, and takes all there is at that moment. */ all = false) {
      if (!clock.going || down[lane]) return;
      const { notes } = score();
      const at = clock.at(moment);
      const strike = (each: Lane) => {
        const { take: then, how, note, off } = press(notes, take, each, at);
        down[each] = true;
        const slipped = then.streak < take.streak;
        take = then;
        if (how === "right" || how === "near") {
          sparks.push({ lane: each, how, off, since: performance.now() });
          band?.lead(true);
          onHit(each, how);
        } else if (how === "empty") {
          sparks.push({ lane: each, how, off, since: performance.now() });
          band?.clunk();
          if (slipped) onSlip();
        }
        return note;
      };
      const note = strike(lane);
      if (all && note >= 0) for (const other of chordAt(notes, note)) if (other !== note && take.fates[other] === "coming") strike(notes[other].lane);
      say(at);
      wake();
    },
    release(lane: Lane, moment: number) {
      if (!down[lane]) return;
      down[lane] = false;
      const { notes, beat } = score();
      const index = take.held[lane];
      const at = clock.at(moment);
      take = release(notes, take, lane, at, beat);
      if (index !== null && at < notes[index].at + notes[index].long - 0.12) band?.lead(false);
      say(at);
      wake();
    },
    isDown: (lane: Lane) => down[lane],
    stop() {
      cancelAnimationFrame(frame);
      band?.hush();
      band?.close();
      band = null;
    },
  };
}
