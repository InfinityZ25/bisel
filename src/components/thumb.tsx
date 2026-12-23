"use client";

import { useRef } from "react";

import { cn } from "../lib/cn.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { keyboardInitiated } from "../lib/modality.js";

const SELECTED = ":scope > :is([aria-selected=true], [aria-checked=true], [aria-current=page])";

/**
 * The selection of a group, sliding to the chosen child instead of jumping.
 * Until it has measured (and on the server), the chosen child draws its own
 * face; once this is in place the group carries data-thumb.
 */
export function Thumb({ className, watch }: { className?: string; watch: unknown }) {
  const thumb = useRef<HTMLSpanElement>(null);
  const place = useRef<() => void>(() => {});

  useIsomorphicLayoutEffect(() => {
    const element = thumb.current;
    const group = element?.parentElement;
    if (!element || !group) return;
    place.current = () => {
      const selected = group.querySelector<HTMLElement>(SELECTED);
      const appearing = element.hidden;
      element.hidden = !selected;
      group.toggleAttribute("data-thumb", Boolean(selected));
      if (!selected) return delete element.dataset.ready;
      element.toggleAttribute("data-instant", keyboardInitiated());
      element.style.width = `${selected.offsetWidth}px`;
      element.style.height = `${selected.offsetHeight}px`;
      element.style.translate = `${selected.offsetLeft}px ${selected.offsetTop}px`;
      // Appearing is in place; only moves slide.
      if (appearing) requestAnimationFrame(() => (element.dataset.ready = ""));
    };
    place.current();
    const observer = new ResizeObserver(() => place.current());
    for (const child of [group, ...group.children]) if (child !== element) observer.observe(child);
    return () => observer.disconnect();
  }, []);
  useIsomorphicLayoutEffect(() => place.current(), [watch]);

  return <span ref={thumb} aria-hidden hidden className={cn("bisel-thumb", className)} />;
}

/** Arrow keys, Home and End along a group of buttons. Returns the index to go to, or null. */
export function rove(key: string, at: number, count: number): number | null {
  if (key === "ArrowRight" || key === "ArrowDown") return (at + 1) % count;
  if (key === "ArrowLeft" || key === "ArrowUp") return (at - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}
