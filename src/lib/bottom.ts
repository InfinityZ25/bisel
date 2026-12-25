import { useRef, type RefObject } from "react";

import { useIsomorphicLayoutEffect } from "./floating.js";

type Name = "--bisel-nav-space" | "--bisel-bar-space";
/** How long a bar has kept its height before the page hears of it, in milliseconds. */
const SETTLED = 120;
/** What the page was told last, and what it's about to be told: by whichever bar spoke last. */
const said: Partial<Record<Name, string>> = {};
const due: Partial<Record<Name, ReturnType<typeof setTimeout>>> = {};
const above = () => document.querySelectorAll<HTMLElement>("[data-over-bars]");

function say(name: Name, height: string) {
  clearTimeout(due[name]);
  if (said[name] !== height) document.documentElement.style.setProperty(name, (said[name] = height));
  above().forEach((each) => each.style.removeProperty(name));
}
/**
 * Everything on the page takes this from <html>, so each time it's said the
 * browser works out every element there is again. In Safari that's longer than a
 * frame, and a bar changes its height on each of them. So it's said once, when
 * the bar has settled. Only what stands over it goes along on the way.
 */
function follow(name: Name, height: string) {
  clearTimeout(due[name]);
  above().forEach((each) => each.style.setProperty(name, height));
  due[name] = setTimeout(say, SETTLED, name, height);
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
    (now ? say : follow)(name, height());
    const observer = new ResizeObserver(() => follow(name, height()));
    observer.observe(element);
    return () => {
      observer.disconnect();
      follow(name, "0px");
    };
  }, [bar, name, shown]);
}
