/* The last thing a hand did, for the window in the machine's face. It changes with every pixel, so only the window hears of it. */
import { useSyncExternalStore } from "react";

export type Note = { what: string; value: string };
let note: Note | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const set = (to: Note | null) => {
  note = to;
  listeners.forEach((listener) => listener());
};

/** Says it, and takes it away a moment after the last one. */
export function say(what: string, value: string) {
  clearTimeout(timer);
  timer = setTimeout(set, 1400, null);
  if (note?.what !== what || note.value !== value) set({ what, value });
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useNote = () => useSyncExternalStore(subscribe, () => note, () => null);

/** Another pattern has come in: what was done to the last one is old news. */
export function hush() {
  clearTimeout(timer);
  if (note) set(null);
}
