/* What only the page knows: whether there's room for it, and whether it's day there. */
import { useSyncExternalStore } from "react";

/** `before` is what it's taken for while nobody can say: on the server, and until the page is awake. */
export const useMedia = (query: string, before: boolean) => useSyncExternalStore((changed) => {
  const media = matchMedia(query);
  media.addEventListener("change", changed);
  return () => media.removeEventListener("change", changed);
}, () => matchMedia(query).matches, () => before);

/** By day it's bare steel, by night it's black: whichever it is where this stands, and which side its light is on. */
export function lampOn(element: Element): { day: boolean; sun: number } {
  const style = getComputedStyle(element);
  return { day: style.colorScheme === "light" || style.getPropertyValue("--bisel-night").trim() === "0", sun: Number(style.getPropertyValue("--bisel-sun")) || 0 };
}
