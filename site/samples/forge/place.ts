/* Where in the app it is, from the address, so that going back does. And what lies over it. */
import { useSyncExternalStore } from "react";

export type PlaceId = "today" | "plan" | "log" | "body";
/** What opens from the ring, and from wherever else it's wanted. */
export type SheetId = "sets" | "plates" | "intervals" | "note" | "settings";

const places: readonly PlaceId[] = ["today", "plan", "log", "body"];
const listeners = new Set<() => void>();
let sheet: SheetId | null = null;
const tell = () => listeners.forEach((listener) => listener());
const subscribe = (changed: () => void) => {
  listeners.add(changed);
  addEventListener("hashchange", changed);
  addEventListener("popstate", changed);
  return () => {
    listeners.delete(changed);
    removeEventListener("hashchange", changed);
    removeEventListener("popstate", changed);
  };
};
export const usePlace = () => useSyncExternalStore<PlaceId>(subscribe, () => places.find((place) => location.hash === `#${place}`) ?? "today", () => "today");
export const useSheet = () => useSyncExternalStore(subscribe, () => sheet, () => null);
export function go(place: PlaceId) {
  if (location.hash !== `#${place}`) history.pushState(null, "", `#${place}`);
  tell();
}
export function openSheet(next: SheetId | null) {
  sheet = next;
  tell();
}
