/* Where you are in the car: what the second half of the glass shows is the address, and which of its three arrangements you get is the window's shape. */
import { useSyncExternalStore } from "react";

export const places = ["route", "air", "music", "car", "people", "light"] as const;
export type PlaceId = (typeof places)[number];
const isPlace = (id: string): id is PlaceId => (places as readonly string[]).includes(id);

const listeners = new Set<() => void>();
const onPlace = (listener: () => void) => {
  listeners.add(listener);
  addEventListener("hashchange", listener);
  return () => {
    listeners.delete(listener);
    removeEventListener("hashchange", listener);
  };
};
const read = (): PlaceId => {
  const id = location.hash.slice(1);
  return isPlace(id) ? id : "route";
};
export function go(id: PlaceId) {
  history.replaceState(history.state, "", id === "route" ? location.pathname + location.search : `#${id}`);
  listeners.forEach((listener) => listener());
}
export const usePlace = () => useSyncExternalStore(onPlace, read, () => "route" as PlaceId);

/**
 * A desk or the car's own glass, a tablet stood on end, a phone lying in its
 * holder, and a phone in a pocket. Nothing until the browser has said which.
 */
export type Shape = "wide" | "tall" | "lying" | "pocket";
const shapes: [Shape, string][] = [
  ["lying", "(max-height: 30rem) and (min-aspect-ratio: 3/2) and (max-width: 63.99rem)"],
  ["pocket", "(max-width: 47.99rem)"],
  ["tall", "(max-width: 63.99rem)"],
];
const onShape = (listener: () => void) => {
  const queries = shapes.map(([, query]) => matchMedia(query));
  queries.forEach((query) => query.addEventListener("change", listener));
  return () => queries.forEach((query) => query.removeEventListener("change", listener));
};
export const useShape = () => useSyncExternalStore<Shape | null>(onShape, () => shapes.find(([, query]) => matchMedia(query).matches)?.[0] ?? "wide", () => null);

/**
 * What the address asks for besides a place: #road is a picture of it on its
 * way, ?at=7300&speed=90 puts it there, and ?fast makes everything go twelve
 * times as quick, for a test. With any of them the car is borrowed: nothing of
 * it is written down.
 */
export function asked(): { borrowed: boolean; picture?: boolean; fast: boolean; at?: number; speed?: number; auto?: boolean } {
  const query = new URLSearchParams(location.search);
  const number = (name: string) => (query.has(name) && Number.isFinite(Number(query.get(name))) ? Number(query.get(name)) : undefined);
  if (location.hash === "#road") return { borrowed: true, picture: true, fast: false, at: 6980, speed: 96, auto: true };
  return { borrowed: query.has("at"), fast: query.has("fast"), at: number("at"), speed: number("speed"), auto: query.has("speed") && !query.has("foot") };
}
