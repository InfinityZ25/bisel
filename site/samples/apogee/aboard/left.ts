import { useSyncExternalStore } from "react";

/* Whether there's anything to go on with, for whoever has to know before any of it is there. What it is is for `saved.ts` to say. */

/** There's something under way in the one that was played last. Looked at as it's written, and nothing's made of it. */
export function isLeft(): boolean {
  try {
    const place = localStorage.getItem("bisel-apogee-place");
    return /"chapter":"(?!sea)\w/.test(localStorage.getItem(place === "2" || place === "3" ? `bisel-apogee-trip-${place}` : "bisel-apogee-trip") ?? "");
  } catch {
    return false;
  }
}
const never = () => () => {};
/** Looked at again with every picture of the room. Nobody else writes in it while that's there. The page as it's sent out knows nothing of it yet. */
export const useLeft = () => useSyncExternalStore(never, isLeft, () => false);
