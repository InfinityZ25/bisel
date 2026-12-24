import { useRef, type RefObject } from "react";

import { still } from "./flip.js";
import { useIsomorphicLayoutEffect } from "./floating.js";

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
    const chosen = row.current?.querySelector<HTMLElement>(":is([aria-selected=true], [aria-checked=true], [aria-current=page])");
    if (row.current && chosen) centre(row.current, chosen, !placed.current || still());
    placed.current = true;
  }, [watch]);
}
