/*
 * Lightning, and then thunder after as many seconds as it's far. The light is
 * one soft swell and never two close together, so it's a long way within what's
 * safe to look at; the shake and the sound ask the visitor's settings.
 */
import { shakeScreen, sound, touch } from "@bisel/react";

import { exp, max, ramp } from "../model/maths.js";
import { random } from "../sky/chance.js";
import { show } from "../show/clock.js";

/** Kilometres sound goes in a second. */
const QUICK = 0.34;
/** What a pair of ears by the window knows: that it flashed, since when, and how far it turned out to be. */
export type Heard = { since: number; far: number; rolled: boolean };
let heard: Heard | null = null;
const listeners = new Set<() => void>();
const tell = (next: Heard | null) => {
  heard = next;
  listeners.forEach((listen) => listen());
};
export const onThunder = (listen: () => void) => {
  listeners.add(listen);
  return () => void listeners.delete(listen);
};
export const lastThunder = () => heard;

export function storm() {
  /** Seconds until the next, and since the last. */
  let [next, since] = [2.6, 99];
  let waiting: number | null = null;
  return {
    step(seconds: number) {
      const { air } = show.here;
      since += seconds;
      if (air.strikes < 0.3 || show.pulled) next = max(next, 2.6);
      else if ((next -= seconds) <= 0) {
        // Four seconds apart at the least, however angry it is.
        next = 4 + (-Math.log(1 - random() * 0.95) * 46) / air.strikes;
        since = 0;
        const far = max(0.7, air.far * (0.6 + random() * 0.7));
        show.strike.x = 0.42 + random() * 0.5;
        waiting = far / QUICK;
        tell({ since: performance.now(), far, rolled: false });
      }
      // Up in a tenth of a second, away in one.
      show.strike.much = since > 3 ? 0 : ramp(since, 0, 0.1) * exp(-max(0, since - 0.1) / 0.42);
      if (waiting !== null && (waiting -= seconds) <= 0) {
        waiting = null;
        const near = ramp(heard?.far ?? 12, 14, 1);
        shakeScreen({ strength: 0.08 + 0.34 * near, duration: 900 });
        sound("boom", { volume: 0.35 + 0.65 * near, pitch: -14 + 9 * near });
        touch("thud");
        if (heard) tell({ ...heard, rolled: true });
      }
    },
  };
}
