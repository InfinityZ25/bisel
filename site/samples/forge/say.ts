/* What's read out to whoever isn't looking, one thing at a time: what's on the bar once it hangs still, a set that's written down, a record. */
import { useSyncExternalStore } from "react";

let words = "";
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

/** `wait` is for what may be changed again at once: only the last of it is said. */
export function say(what: string, wait = 60) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    // The same words twice are only heard twice when they aren't quite the same.
    words = what === words ? `${what}\u00a0` : what;
    listeners.forEach((listener) => listener());
  }, wait);
}
export const useSaid = () => useSyncExternalStore((listener) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}, () => words, () => "");
