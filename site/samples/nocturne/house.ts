/* The one house there is, written down as it changes, and what React needs to look at it. */
import { useSyncExternalStore } from "react";

import { fresh, revive, watcher, type House } from "./model.js";

const KEY = "bisel-nocturne";
/** What the page is built with, before anybody's own is known. */
const built = fresh();
let now: House | null = null;
const listeners = new Set<() => void>();

export function getHouse(): House {
  if (now) return now;
  try {
    now = revive(localStorage.getItem(KEY));
  } catch {
    // Not allowed to look. It starts from the beginning, and forgets.
    now = fresh();
  }
  return now;
}
/** Changes it, and gives back what puts it as it was. */
export function change(next: (house: House) => House): () => void {
  const before = getHouse();
  now = next(before);
  if (now === before) return () => {};
  try {
    localStorage.setItem(KEY, JSON.stringify(now));
  } catch {
    // Full, or not allowed. It goes on without.
  }
  for (const listener of listeners) listener();
  return () => void change(() => before);
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  // The same house in another tab.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY && event.key !== null) return;
    now = null;
    listener();
  };
  addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    removeEventListener("storage", onStorage);
  };
};
export const useHouse = () => useSyncExternalStore(subscribe, getHouse, () => built);
export const useWatcher = () => watcher(useHouse());
