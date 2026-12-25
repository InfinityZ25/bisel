import { useRef, type RefObject } from "react";

import { settled } from "./clock.js";
import { useIsomorphicLayoutEffect } from "./floating.js";

type Name = "--bisel-nav-space" | "--bisel-bar-space";
/** What the page was told last, and how to take back what it's about to be told: by whichever bar spoke last. */
const said: Partial<Record<Name, string>> = {};
const unsay: Partial<Record<Name, () => void>> = {};
/**
 * Everything on the page takes this from <html>, so each time it's said the
 * browser works out every element there is again. In Safari that's longer than a
 * frame, and a bar changes its height on each of them. So it's said once, when
 * the bar has settled. Only what stands over it goes along on the way, with a
 * height of its own, and then takes the page's again.
 */
function tell(name: Name, height: string, now?: boolean) {
  unsay[name]?.();
  document.querySelectorAll<HTMLElement>("[data-over-bars]").forEach((each) => each.style.setProperty(name, now ? "" : height));
  if (!now) unsay[name] = settled(() => tell(name, height, true));
  else if (said[name] !== height) document.documentElement.style.setProperty(name, (said[name] = height));
}

/**
 * Tells the page how much of its bottom edge a bar takes, so that what comes up
 * after it rises above it: a FloatingBar over a Dock, a toast over both.
 */
export function useBottomBar(bar: RefObject<HTMLElement | null>, name: Name, shown = true) {
  /** It comes with its page, when everything is still to be worked out anyway. */
  const first = useRef(true);
  useIsomorphicLayoutEffect(() => {
    const element = bar.current;
    const now = first.current;
    first.current = false;
    if (!element || !shown) return;
    // Hidden at this width it takes nothing.
    const height = () => (element.offsetHeight ? `${element.offsetHeight + 8}px` : "0px");
    tell(name, height(), now);
    const observer = new ResizeObserver(() => tell(name, height()));
    observer.observe(element);
    return () => {
      observer.disconnect();
      tell(name, "0px");
    };
  }, [bar, name, shown]);
}
