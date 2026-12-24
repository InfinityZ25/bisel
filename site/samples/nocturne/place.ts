/*
 * Where you are, in the address after the "#": a place in the house, and over
 * it a film's own page or the room it's playing in.
 */
import { useSyncExternalStore } from "react";

import { isFilm, type FilmId } from "./films.js";

export const shelvesOf = ["tonight", "browse", "list", "surprise"] as const;
export type Shelf = (typeof shelvesOf)[number];
export type Spot = { shelf: Shelf; /** The film whose page it is. */ film: FilmId | null; /** In the room, with the lights down. */ watching: boolean; /** The second it was sent to. */ at: number | null };

let last: Shelf = "tonight";
const kept = new Map<string, Spot>();

function read(hash: string): Spot {
  const [path, asked] = hash.replace(/^#/, "").split("?");
  const [first, second] = path.split("/");
  if ((first === "film" || first === "watch") && second && isFilm(second)) {
    const at = Number(new URLSearchParams(asked).get("at") ?? NaN);
    return { shelf: last, film: second, watching: first === "watch", at: Number.isFinite(at) ? at : null };
  }
  // An address inside the page, such as "skip to content", is wherever you were.
  last = shelvesOf.find((each) => each === first) ?? (first ? last : "tonight");
  return { shelf: last, film: null, watching: false, at: null };
}
/** The same address is the same answer, or React would never be done. */
const now = () => {
  const { hash } = location;
  const spot = read(hash);
  const key = `${spot.shelf} ${hash}`;
  return kept.get(key) ?? kept.set(key, spot).get(key)!;
};
const built = read("");
const CHANGED = "nocturne:place";
const subscribe = (listener: () => void) => {
  const heard = new AbortController();
  addEventListener("hashchange", listener, heard);
  addEventListener("popstate", listener, heard);
  addEventListener(CHANGED, listener, heard);
  return () => heard.abort();
};
export const useSpot = () => useSyncExternalStore(subscribe, now, () => built);
export const spotNow = now;

/** How many steps in we came by ourselves: that many can be gone back. */
const deep = () => Number((history.state as { deep?: number } | null)?.deep ?? 0);
export function go(to: string, { replace = false } = {}) {
  const address = `${location.pathname}${location.search}${to ? `#${to}` : ""}`;
  if (`${location.pathname}${location.search}${location.hash}` === address) return;
  history[replace ? "replaceState" : "pushState"]({ deep: deep() + (replace ? 0 : 1) }, "", address);
  dispatchEvent(new Event(CHANGED));
}
/** Out of a film, to the shelf it was taken from. The browser's own button does the same. */
export function back(to: string) {
  if (deep() > 0) history.back();
  else go(to, { replace: true });
}
