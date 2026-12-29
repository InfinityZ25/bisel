/* Where you are in the shop, as the address says it: #basket, #pay, #order, #marea, #questions. */
import { morph } from "@bisel/react";
import { useSyncExternalStore } from "react";

const heard = new Set<() => void>();
const say = () => heard.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  heard.add(listener);
  addEventListener("hashchange", listener);
  addEventListener("popstate", listener);
  return () => {
    heard.delete(listener);
    removeEventListener("hashchange", listener);
    removeEventListener("popstate", listener);
  };
};
export const usePlace = () => useSyncExternalStore(subscribe, () => location.hash.slice(1), () => "");

/** Goes there. The site's router puts the page back where it was on the way back, if it's told where that was. */
export function go(place: string, { replace = false } = {}) {
  if (location.hash.slice(1) === place) return;
  const address = place ? `#${place}` : location.pathname;
  if (replace) history.replaceState(null, "", address);
  else {
    history.replaceState({ ...history.state, y: scrollY }, "");
    history.pushState({ from: location.hash }, "", address);
  }
  say();
}
/** The same, with what's in both places travelling from one to the other. */
export const travel = (place: string, { replace, also }: { replace?: boolean; also?: () => void } = {}) => morph(() => {
  also?.();
  go(place, { replace });
  scrollTo(0, 0);
});
