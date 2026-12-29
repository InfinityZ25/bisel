/*
 * What plays them. Time goes by here whether or not there's any sound: with the
 * sound off the record still turns, the light still dances, and turning the
 * sound on comes in at the right bar. What makes the noise is only fetched, and
 * the sound card only asked for, once somebody wants to hear it.
 */
import { getFeel } from "@bisel/react";
import { useSyncExternalStore } from "react";

import { getCar, setCar } from "../garage.js";
import { world } from "../world.js";
import { levelsAt, secondsOf, tracks, type Levels } from "./score.js";

type Playing = { playing: boolean; track: number; /** Whole seconds in. */ at: number };
let shown: Playing = { playing: false, track: 0, at: 0 };
/** The exact place, for the light and the synthesizer. */
let time = 0;
let synth: import("./synth.js").Synth | null = null;
let fetching = false;
let off: (() => void) | null = null;
const listeners = new Set<() => void>();
const tell = (next: Partial<Playing>) => {
  shown = { ...shown, ...next };
  listeners.forEach((listener) => listener());
};

/** Quieter while someone's on the phone. */
let hushed = false;

function hear() {
  const loud = getFeel().sound * (hushed ? 0.12 : 1);
  if (!synth) {
    if (loud && !fetching) {
      fetching = true;
      void import("./synth.js").then(({ makeSynth }) => {
        synth = makeSynth();
        // Where there's no sound card there never will be: it isn't asked again.
        fetching = synth === null;
      });
    }
    return;
  }
  synth.follow(tracks[shown.track], time, loud);
}
const onFrame = (seconds: number) => {
  if (!shown.playing) return false;
  time += seconds;
  if (time >= secondsOf(tracks[shown.track])) player.skip(1);
  hear();
  if (Math.floor(time) !== shown.at) tell({ at: Math.floor(time) });
  return true;
};

export const player = {
  /** Takes the record it had on. */
  open() {
    time = 0;
    tell({ track: getCar().track, at: 0, playing: false });
  },
  play(on = !shown.playing) {
    if (on === shown.playing) return;
    tell({ playing: on });
    off?.();
    off = on ? world.onFrame(onFrame) : null;
    if (on) hear();
    else synth?.quiet();
    world.wake();
  },
  choose(track: number) {
    if (track === shown.track) return;
    time = 0;
    synth?.quiet();
    setCar({ track });
    tell({ track, at: 0 });
  },
  skip(way: 1 | -1) {
    // Back goes to the beginning first, as it does everywhere.
    if (way < 0 && time > 4) return player.seek(0);
    player.choose((shown.track + way + tracks.length) % tracks.length);
  },
  seek(seconds: number) {
    time = seconds;
    synth?.quiet();
    tell({ at: Math.floor(seconds) });
  },
  hush(on: boolean) {
    hushed = on;
    if (shown.playing) hear();
  },
  close() {
    player.play(false);
    synth?.close();
    synth = null;
  },
  get playing() { return shown.playing; },
  /** What the light goes by: nothing while nothing plays. */
  levels: (): Levels | null => (shown.playing ? levelsAt(tracks[shown.track], time) : null),
};
const first = shown;
export const usePlayer = () => useSyncExternalStore((listener) => (listeners.add(listener), () => void listeners.delete(listener)), () => shown, () => first);
