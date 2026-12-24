import { useRef, type RefObject } from "react";

import { still } from "./flip.js";
import { useIsomorphicLayoutEffect } from "./floating.js";
import { onSize } from "./size.js";

/**
 * Scrolls a row sideways until one of the things in it is in the middle, or as
 * near as the row's ends allow. Only the row moves, never the page around it.
 */
export function centre(row: HTMLElement, child: HTMLElement, instant = still()) {
  if (row.scrollWidth <= row.clientWidth) return;
  const [around, box] = [row.getBoundingClientRect(), child.getBoundingClientRect()];
  row.scrollBy({ left: box.left + box.width / 2 - around.left - around.width / 2, behavior: instant ? "instant" : "smooth" });
}

/** Keeps the chosen one of a row in view: there from the start, and brought in when the choice changes. */
export function useCentred(row: RefObject<HTMLElement | null>, watch: unknown) {
  const placed = useRef(false);
  useIsomorphicLayoutEffect(() => {
    const element = row.current;
    const chosen = element?.querySelector<HTMLElement>(":is([aria-selected=true], [aria-checked=true], [aria-current=page])");
    if (!element || !chosen) return;
    if (placed.current) return centre(element, chosen);
    const stop = onSize([element], () => {
      stop();
      placed.current = true;
      if (element.scrollWidth > element.clientWidth) return () => centre(element, chosen, true);
    });
    return stop;
  }, [watch]);
}
