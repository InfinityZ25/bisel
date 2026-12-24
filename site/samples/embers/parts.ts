/*
 * The rest of the game, and when it comes. Not by React's lazy: going from one
 * place to the next would then wait with nothing on the table, and whatever was
 * there would come back in pieces. Once a part is here it's simply drawn.
 */
import { useSyncExternalStore } from "react";

const from = {
  Fight: () => import("./fight-view.js"),
  Way: () => import("./way-view.js"),
  Places: () => import("./places-view.js"),
  Ending: () => import("./ending-view.js"),
  Bar: () => import("./bar.js"),
  Book: () => import("./book.js"),
};
type Name = keyof typeof from;
type Parts = { [Each in Name]?: Awaited<ReturnType<(typeof from)[Each]>>["default"] };

let parts: Parts = {};
const asked = new Set<Name>();
const listeners = new Set<() => void>();

function ask(name: Name) {
  if (asked.has(name)) return;
  asked.add(name);
  from[name]().then(
    (part) => {
      parts = { ...parts, [name]: part.default };
      listeners.forEach((listener) => listener());
    },
    () => {
      // Out of reach just now. It's asked for again as long as the page is open.
      asked.delete(name);
      setTimeout(ask, 2000, name);
    },
  );
}
/** All of it: whoever has set out needs the lot before long. */
export const askForParts = () => (Object.keys(from) as Name[]).forEach(ask);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useParts = () => useSyncExternalStore(subscribe, () => parts, () => parts);
