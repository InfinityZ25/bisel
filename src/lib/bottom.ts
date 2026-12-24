import type { RefObject } from "react";

import { useIsomorphicLayoutEffect } from "./floating.js";

/**
 * Tells the page how much of its bottom edge a bar takes, so that what comes up
 * after it rises above it: a FloatingBar over a MobileNav, a toast over both.
 */
export function useBottomBar(bar: RefObject<HTMLElement | null>, name: "--bisel-nav-space" | "--bisel-bar-space", shown = true) {
  useIsomorphicLayoutEffect(() => {
    const element = bar.current;
    if (!element || !shown) return;
    const { style } = document.documentElement;
    // Hidden at this width it takes nothing.
    const measure = () => style.setProperty(name, element.offsetHeight ? `${element.offsetHeight + 8}px` : "0px");
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
      style.removeProperty(name);
    };
  }, [bar, name, shown]);
}
