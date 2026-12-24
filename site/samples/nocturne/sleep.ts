/*
 * The sleep timer. It gets darker, so slowly that nobody would swear to it, and
 * when it's dark the film stops where it is and waits. It belongs to the
 * projector and not to the room, so that it goes along into the corner.
 */
import { useSyncExternalStore } from "react";

import { useProjector } from "./booth.js";
import { filmOf } from "./films.js";
import { ease } from "./posters/press.js";
import type { Showing } from "./projector.js";
import { chapterAt, hasReel, reels } from "./reels.js";

export const sleeps = { chapter: "At the end of the chapter", film: "At the end of the film", one: "In a minute", three: "In three minutes" } as const;
export type Sleep = keyof typeof sleeps;
export type Sleeping = { /** When it's meant to stop. */ set: Sleep | null; /** It has. */ asleep: boolean };
/** How long it takes to get dark, in seconds. */
const DUSK = 28;

type Watched = { readonly at: number; readonly showing: Showing; pause: () => void; onTick: (tick: (at: number) => void) => () => void };
export function createSleep(projector: Watched) {
  let now: Sleeping = { set: null, asleep: false };
  let dim = 0;
  /** The second of the film it ends at, or how long is left. */
  let end = { at: 0, left: 0, by: "film" as "film" | "clock" };
  let before = 0;
  const watchers = new Set<() => void>();
  const say = (next: Sleeping) => {
    if (next.set === now.set && next.asleep === now.asleep) return;
    now = next;
    for (const watcher of watchers) watcher();
  };
  projector.onTick((at) => {
    const { speed, mode } = projector.showing;
    // Moved about in, it isn't time that has passed.
    const gone = at - before;
    if (gone > 0 && gone < 1) end.left -= gone / speed;
    before = at;
    if (!now.set || now.asleep || mode !== "film") return;
    const left = end.by === "clock" ? end.left : (end.at - at) / speed;
    dim = 1 - ease(0, DUSK, left);
    if (left > 0.05) return;
    dim = 1;
    projector.pause();
    say({ set: null, asleep: true });
  });
  return {
    get now() {
      return now;
    },
    /** How far it has got, from 0 to 1. Told with every tick, and not to React. */
    get dim() {
      return dim;
    },
    look: () => now,
    watch(watcher: () => void) {
      watchers.add(watcher);
      return () => void watchers.delete(watcher);
    },
    choose(sleep: Sleep | null) {
      const { film } = projector.showing;
      if (sleep && film && hasReel(film)) {
        const { chapters } = reels[film];
        const { long } = filmOf(film);
        end = { at: sleep === "chapter" ? (chapters[chapterAt(chapters, projector.at) + 1]?.from ?? long) - 0.2 : long, left: sleep === "one" ? 60 : 180, by: sleep === "one" || sleep === "three" ? "clock" : "film" };
        before = projector.at;
      }
      dim = 0;
      say({ set: sleep, asleep: false });
    },
    /** Somebody has touched it. */
    wake() {
      if (!now.asleep) return;
      dim = 0;
      say({ ...now, asleep: false });
    },
  };
}

const never: Sleeping = { set: null, asleep: false };
export function useSleep(): Sleeping {
  const { sleep } = useProjector();
  return useSyncExternalStore(sleep.watch, sleep.look, () => never);
}
