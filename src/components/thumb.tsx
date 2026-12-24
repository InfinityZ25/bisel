"use client";

import { useRef } from "react";

import { cn } from "../lib/cn.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { keyboardInitiated } from "../lib/modality.js";

const SELECTED = ":is([aria-selected=true], [aria-checked=true], [aria-current=page], [data-selected])";

/** A slide is on its way for this long after a choice. The same as in motion.css and choice.css. */
const SLIDE = 300;

/** Where an element is inside its group, however deep, leaving out any motion of its own. */
function placeWithin(element: HTMLElement, group: HTMLElement) {
  let x = 0;
  let y = 0;
  for (let at: HTMLElement | null = element; at && at !== group; at = at.offsetParent as HTMLElement | null) {
    x += at.offsetLeft;
    y += at.offsetTop;
  }
  return { x, y };
}

export type GlideProps = {
  /** What is selected. A new value sends it there. */
  watch: unknown;
  /** Its face: a fill, a radius, a shadow. */
  className?: string;
};

/**
 * The selection of a group, sliding to whichever element inside is selected
 * instead of jumping there. Put it first in a positioned, isolated group; it
 * finds the element with aria-selected, aria-checked, aria-current="page" or
 * data-selected. Until it has measured, the group has no data-thumb, and the
 * chosen element should draw its own face.
 */
export function Glide({ className, watch }: GlideProps) {
  const thumb = useRef<HTMLSpanElement>(null);
  const place = useRef<(resized?: boolean) => void>(() => {});

  useIsomorphicLayoutEffect(() => {
    const element = thumb.current;
    const group = element?.parentElement;
    if (!element || !group) return;
    const observer = new ResizeObserver(() => place.current(true));
    let seen: HTMLElement | null = null;
    let sent = 0;
    let last = "";
    place.current = (resized = false) => {
      const selected = group.querySelector<HTMLElement>(SELECTED);
      const appearing = element.hidden;
      if (selected !== seen) {
        if (seen) observer.unobserve(seen);
        if (selected) observer.observe(selected);
        seen = selected;
      }
      element.hidden = !selected;
      group.toggleAttribute("data-thumb", Boolean(selected));
      if (!selected) {
        delete element.dataset.ready;
        return;
      }
      const { x, y } = placeWithin(selected, group);
      const [width, height] = [selected.offsetWidth, selected.offsetHeight];
      const next = [x, y, width, height].join(" ");
      // What it stands on hasn't changed. A hand may have it, so it's left where it is.
      if (resized && !appearing && next === last) return;
      const now = performance.now();
      if (!resized && !appearing && next !== last) sent = now;
      last = next;
      // It slides to a new choice. When only the room changes it stays with the one it's on, unless it's still on its way there.
      element.toggleAttribute("data-instant", keyboardInitiated() || (resized && now - sent > SLIDE));
      element.style.width = `${width}px`;
      element.style.height = `${height}px`;
      element.style.translate = `${x}px ${y}px`;
      // Appearing is in place; only moves slide.
      if (appearing) requestAnimationFrame(() => (element.dataset.ready = ""));
    };
    place.current();
    observer.observe(group);
    for (const child of group.children) if (child !== element) observer.observe(child);
    return () => observer.disconnect();
  }, []);
  useIsomorphicLayoutEffect(() => place.current(), [watch]);

  return <span ref={thumb} aria-hidden hidden className={cn("bisel-thumb", className)} />;
}

/** Arrow keys, Home and End along a group of buttons, whichever way it reads. Returns the index to go to, or null. */
export function rove(key: string, at: number, count: number, group: Element): number | null {
  const mirrored = getComputedStyle(group).direction === "rtl";
  if (key === (mirrored ? "ArrowLeft" : "ArrowRight") || key === "ArrowDown") return (at + 1) % count;
  if (key === (mirrored ? "ArrowRight" : "ArrowLeft") || key === "ArrowUp") return (at - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}
