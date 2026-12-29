/* The house's books, outside the page: read once, written down after every change, and taken back when you say so. */
import { morph } from "@bisel/react";
import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

import { KEY, fresh, recall, type House } from "./house.js";

const start = fresh();
let house = start;
let read = false;
/** What it really is, while something else is shown for a picture. Nothing of that is kept. */
let posing: House | null = null;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());

function open() {
  if (read) return;
  read = true;
  let text: string | null = null;
  try {
    text = localStorage.getItem(KEY);
  } catch {
    // Nowhere to keep it. It holds for this visit.
  }
  house = recall(text) ?? fresh(1 + Math.floor(Math.random() * 900));
  // Another tab is the same house.
  addEventListener("storage", (event) => {
    if (event.key !== KEY || posing) return;
    house = recall(event.newValue) ?? fresh();
    tell();
  });
}
export const getHouse = () => (open(), house);
export function change(to: Partial<House> | ((house: House) => House)) {
  open();
  house = typeof to === "function" ? to(house) : { ...house, ...to };
  if (!posing) {
    try {
      localStorage.setItem(KEY, JSON.stringify(house));
    } catch {
      // The same.
    }
  }
  tell();
}
/** Puts it as it should be for a picture, and gives back what puts it right again. Nobody is told: it's for whoever is about to look. */
export function pose(to: House) {
  open();
  posing ??= house;
  house = to;
  return () => {
    if (!posing) return;
    house = posing;
    posing = null;
    tell();
  };
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useHouse = (): House => useSyncExternalStore(subscribe, getHouse, () => start);

/* Where you are is in the address, so that Back is back. */
export const places = ["desk", "catalogue", "shelf", "ledger", "room", "bill"] as const;
export type PlaceId = (typeof places)[number];
export type At = { place: PlaceId; detail: string };
const nowhere = "desk/";
let last = nowhere;
const readAt = () => {
  const [place, detail = ""] = location.hash.slice(1).split("/");
  // "Skip to content" is an address too, and it's in here somewhere, not somewhere else.
  if (place === "bisel-main") return last;
  last = place === "sold" ? "room/sold" : `${places.includes(place as PlaceId) ? place : "desk"}/${detail}`;
  return last;
};
const onHash = (changed: () => void) => (addEventListener("hashchange", changed), () => removeEventListener("hashchange", changed));
const atOf = (text: string): At => { const [place, detail] = text.split("/"); return { place: place as PlaceId, detail }; };
export const getAt = () => atOf(readAt());
export const useAt = (): At => atOf(useSyncExternalStore(onHash, readAt, () => nowhere));
export const hrefOf = (place: PlaceId, detail?: string) => `#${place}${detail ? `/${detail}` : ""}`;
/** On its way from one place to the other at this moment. */
let carrying: string[] = [];
/** Whether it has just been brought along, and needn't make an entrance of its own. */
export const carried = (what: string) => carrying.includes(what);
const goers = () => [...document.querySelectorAll<HTMLElement | SVGElement>(".gavel [data-goes]")];
/** What's in both places and marked with one of these names travels from one to the other, and the rest cross-fades. */
const name = (carry: string[]) => goers().forEach((each) => each.style.setProperty("--goes", carry.includes(each.dataset.goes!) ? `gavel-${each.dataset.goes}` : "none"));
/** Only what can be seen has somewhere to come from. */
const seen = (each: Element) => { const { top, bottom, left, right } = each.getBoundingClientRect(); return bottom > 0 && top < innerHeight && right > 0 && left < innerWidth; };
/** Goes there. With `quietly` it takes the place of where you were: leafing through a book isn't a journey. With `carry` it is one. */
export function go(place: PlaceId, detail?: string, { quietly = false, carry }: { quietly?: boolean; carry?: string[] } = {}) {
  const href = hrefOf(place, detail);
  if (href === location.hash) return;
  const move = () => {
    if (quietly) history.replaceState(history.state, "", href);
    else history.pushState(null, "", href);
    dispatchEvent(new HashChangeEvent("hashchange"));
  };
  if (!carry) return move();
  const along = goers().filter((each) => carry.includes(each.dataset.goes!) && seen(each)).map((each) => each.dataset.goes!);
  name(along);
  morph(() => {
    // From the keyboard, or without movement, it's simply there.
    carrying = document.documentElement.hasAttribute("data-bisel-morph") ? along : [];
    flushSync(move);
    carrying = [];
    name(along);
  });
}
