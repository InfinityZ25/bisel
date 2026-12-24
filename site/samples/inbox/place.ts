/* Where you are, in the address: #inbox, or #inbox/knot with a conversation open. */
import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  if (!listeners.size) for (const event of ["hashchange", "popstate"]) addEventListener(event, tell);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) for (const event of ["hashchange", "popstate"]) removeEventListener(event, tell);
  };
};
const read = () => location.hash.slice(1);

export function usePlace() {
  const [folder, thread] = useSyncExternalStore(subscribe, read, () => "").split("/");
  return { folder: folder || "inbox", at: thread || null };
}
export const address = (folder: string, thread?: string | null) => (thread ? `${folder}/${thread}` : folder);

/** Another place. A `step` is one the back button returns from. */
export function go(to: string, step = false) {
  if (to === read()) return;
  if (step) history.pushState({ within: true }, "", `#${to}`);
  else history.replaceState(history.state, "", `#${to}`);
  tell();
}
/** Back to where this was opened from, or to `parent` when it was opened by its address. */
export function goBack(parent: string) {
  if (history.state?.within) history.back();
  else go(parent);
}

const media = (query: string) => (listener: () => void) => {
  const list = matchMedia(query);
  list.addEventListener("change", listener);
  return () => list.removeEventListener("change", listener);
};
const NARROW = "(width < 54rem)";
const FINGER = "(pointer: coarse)";
const [onNarrow, onFinger] = [media(NARROW), media(FINGER)];
/** Too narrow for three panes: they become pages. */
export const useNarrow = () => useSyncExternalStore(onNarrow, () => matchMedia(NARROW).matches, () => false);
export const useFinger = () => useSyncExternalStore(onFinger, () => matchMedia(FINGER).matches, () => false);
