/* Which of the books is open, over whatever is on. */
import { useSyncExternalStore } from "react";

export type Page = "deck" | "map" | "almanac" | "keepers" | "settings" | "keys";
let open: Page | null = null;
const listeners = new Set<() => void>();
export function openBook(page: Page | null) {
  open = page;
  listeners.forEach((listener) => listener());
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useBook = () => useSyncExternalStore(subscribe, () => open, () => null);
