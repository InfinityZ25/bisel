/*
 * The projection box. There are two projectors in it, so that one film can go
 * on in the corner while you look at another. React asks here what's on.
 */
import { createContext, useContext, useEffectEvent, useLayoutEffect, useSyncExternalStore } from "react";

import { createProjector, type Projector, type Showing } from "./projector.js";

export type Booth = { /** For a film's page and the room. */ front: Projector; /** What's in the corner, if anything is. */ corner: Projector | null };
let booth: Booth | null = null;
let spare: Projector | null = null;
const listeners = new Set<() => void>();
const set = (next: Booth) => {
  booth = next;
  for (const listener of listeners) listener();
};
/** Never while the page is being built: there's no room to hang anything in. */
export const getBooth = () => (booth ??= { front: createProjector(), corner: null });

/** What's on goes on in the corner. */
export function toCorner() {
  const { front } = getBooth();
  set({ front: (spare ??= createProjector()), corner: front });
  spare = null;
}
/** And back up on the wall. */
export function fromCorner() {
  const { front, corner } = getBooth();
  if (!corner) return;
  front.unload();
  spare = front;
  set({ front: corner, corner: null });
}
export function clearCorner() {
  const { front, corner } = getBooth();
  if (!corner) return;
  corner.unload();
  spare = corner;
  set({ front, corner: null });
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useBooth = () => useSyncExternalStore(subscribe, getBooth, () => null);

/** Which of the two the things in here are about. */
export const At = createContext<Projector | null>(null);
export const useProjector = () => useContext(At)!;
const dark: Showing = { film: null, mode: "poster", playing: false, ready: false, over: false, speed: 1 };
export function useShowing(): Showing {
  const { watch, look } = useProjector();
  return useSyncExternalStore(watch, look, () => dark);
}
/** Each time the picture is at another second, without asking React. And once at the start. What's told is on the page, or isn't told. */
export function useTick(tick: (at: number) => void) {
  const projector = useProjector();
  const told = useEffectEvent(tick);
  useLayoutEffect(() => {
    told(projector.at);
    return projector.onTick((at) => told(at));
  }, [projector]);
}
