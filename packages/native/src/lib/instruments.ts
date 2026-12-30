import { useCallback, useEffect, useMemo, useRef } from "react";
import { useAnimatedReaction, useSharedValue, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";

import type { LampTone } from "./metal";
import { needsOnWeb } from "./needs";
import { between } from "./physics";

export { numberFormat } from "./numbers";

/*
 * What a gauge, a level and a vessel share: how they're moved, and how a value
 * finds its place on a scale. The web's own from src/lib/instruments.ts, and here
 * it's all on the thread that draws. The app hands over a value and hears no more
 * of it.
 */

/** A stretch of the scale with a colour of its own. Left open, it goes on to the next one or to the end. */
export type Zone = { from: number; to?: number; tone: LampTone };
/** A value the app draws with, or one of Reanimated's that moves by itself: that draws nothing again. */
export type Reading = number | SharedValue<number>;
export const isShared = (value: Reading | undefined): value is SharedValue<number> => typeof value === "object";

export type Moving = { at: number; speed: number };

/** Pulls something with mass towards a place, for so many seconds. The same spring as springTo, for what has more to it than one number. */
export const pull = (it: Moving, to: number, seconds: number, response: number, damping = 1) => {
  "worklet";
  const stiffness = ((2 * Math.PI) / response) ** 2;
  const friction = (4 * Math.PI * damping) / response;
  // In small steps, so a dropped frame can't throw it.
  for (let left = seconds; left > 0; left -= 1 / 240) {
    const step = Math.min(left, 1 / 240);
    it.speed += (-stiffness * (it.at - to) - friction * it.speed) * step;
    it.at += it.speed * step;
  }
};

/**
 * Something that moves by itself for as long as it has to. `step` moves it on by
 * so many seconds and says whether there's more, and what this gives back sets it
 * going. Both are on the thread that draws, where everything that moves is asked
 * once a frame, and at rest nothing is. `step` has to stay the same one, so
 * whatever changes is a shared value it reads.
 */
export function useInstrument(step: (seconds: number) => boolean): () => void {
  /** Which time this is that it's going. Below nothing, it isn't. */
  const run = useSharedValue(0);
  const go = useMemo(
    () => () => {
      "worklet";
      if (run.value > 0) return;
      const own = 1 - run.value;
      run.value = own;
      let last = 0;
      const tick = (now: number) => {
        if (run.value !== own) return;
        // A long frame is a hitch, and what moves carries on from where it was last seen.
        const seconds = last ? between((now - last) / 1000, 0, 0.064) : 1 / 120;
        last = now;
        if (step(seconds)) requestAnimationFrame(tick);
        else run.value = -own;
      };
      requestAnimationFrame(tick);
    },
    [run, step],
  );
  const stop = useMemo(
    () => () => {
      "worklet";
      if (run.value > 0) run.value = -run.value;
    },
    [run],
  );
  useEffect(() => () => scheduleOnUI(stop), [stop]);
  return go;
}

/**
 * An instrument can receive a new reading on every frame. Ask for the latest
 * one once a second while it changes, even if it stopped between two readings.
 * The timer runs on the app thread so the instrument can come to rest at once.
 */
export function useReading(now: SharedValue<number>, read: (value: number) => void) {
  const pending = useSharedValue(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const tell = useCallback(() => {
    "worklet";
    pending.value = false;
    scheduleOnRN(read, now.value);
  }, [pending, read, now]);
  const later = useCallback(() => {
    timer.current = setTimeout(() => scheduleOnUI(tell), 1000);
  }, [tell]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return useCallback(() => {
    "worklet";
    if (pending.value) return;
    pending.value = true;
    scheduleOnRN(later);
  }, [pending, later]);
}

/** Hears a shared value, on the thread it changes on. It draws nothing, and it's only there when there's one to hear. */
export function Follow({ from, onMove }: { from: SharedValue<number>; onMove: (value: number) => void }) {
  useAnimatedReaction(() => from.value, (now) => onMove(now), needsOnWeb([from, onMove]));
  return null;
}

/** Which of the zones a value is in, or -1. Past the end of one with no end of its own, the next begins. */
export const zoneAt = (zones: readonly Zone[], value: number): number => {
  "worklet";
  for (let index = zones.length - 1; index >= 0; index--) {
    const { from, to } = zones[index]!;
    if (value >= from && (to === undefined || value <= to)) return index;
  }
  return -1;
};

const STEPS = 128;
/** A scale that isn't an even one, as places at so many values. The app's own function stays on its own thread. */
export const placesOf = (place: (value: number) => number, min: number, max: number) => Array.from({ length: STEPS + 1 }, (_, index) => place(min + ((max - min) * index) / STEPS));
/** Where a value stands, from 0 to 1 and past both. */
export const shareIn = (places: readonly number[] | null, value: number, min: number, max: number): number => {
  "worklet";
  const even = (value - min) / (max - min || 1);
  if (!places) return even;
  const at = even * (places.length - 1);
  const low = Math.min(places.length - 2, Math.max(0, Math.floor(at)));
  return places[low]! + (places[low + 1]! - places[low]!) * (at - low);
};

/** About how wide something is when it's written, in its own ems: near enough to find it a place. */
export const widthOf = (text: string) => [...text].reduce((sum, char) => sum + (/[.,:;'’!\s]/.test(char) ? 0.23 : /[iljI]/.test(char) ? 0.3 : /[-ftr]/.test(char) ? 0.42 : /[mwMW%]/.test(char) ? 0.9 : /[A-Z]/.test(char) ? 0.68 : /[\d…]/.test(char) ? 0.63 : 0.58), 0);
