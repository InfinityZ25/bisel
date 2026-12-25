"use client";

import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";

import { useBottomBar } from "../lib/bottom.js";
import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { both } from "../lib/events.js";
import { still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { X } from "../lib/icons.js";
import { useMergedRefs } from "../lib/refs.js";
import { scrollerOf } from "../lib/scroll.js";

import { IconButton } from "./button.js";
import { useWords } from "./provider.js";
import { Ticker } from "./ticker.js";

export type ActionBarProps = ComponentProps<"div"> & {
  /** How many are selected. With none, the bar goes back down. */
  count: number;
  /** Lets go of them all. Its cross calls it, and so does Escape. */
  onClear: () => void;
  /** What can be done with them: small buttons, the usual one first. */
  children: ReactNode;
};

const actionBarWords = { clearSelection: say.clearSelection, selected: say.selected };

/**
 * What can be done with the rows that are selected. It rises from the bottom
 * with the first and goes back down with the last. Put it right after the list:
 * it stays at the bottom of the screen while the list goes by, and at the end
 * it has a place of its own, so the last row is never under it.
 */
export function ActionBar({ count, onClear, children, className, ref, onFocus, ...props }: ActionBarProps) {
  const t = useWords(actionBarWords);
  const root = useRef<HTMLDivElement>(null);
  const rootRef = useMergedRefs(root, ref);
  /** Where the focus was when it came into the bar. */
  const before = useRef<HTMLElement | null>(null);
  const open = count > 0;
  const [mounted, setMounted] = useState(open);
  const [played, setPlayed] = useState(false);
  // It leaves saying what it last said, not that there are none.
  const [shown, setShown] = useState(count);
  if (open && shown !== count) setShown(count);
  if (open && !mounted) {
    setMounted(true);
    setPlayed(!still());
  }
  const latest = useRef({ open, onClear });
  useIsomorphicLayoutEffect(() => {
    latest.current = { open, onClear };
  });

  useIsomorphicLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    if (!open) {
      // The focus goes back to the list with the bar.
      if (element.contains(document.activeElement)) before.current?.focus({ preventScroll: true });
      if (still()) return setMounted(false);
      Promise.allSettled(element.getAnimations({ subtree: true }).map((animation) => animation.finished)).then(() => !latest.current.open && setMounted(false));
      return;
    }
    // With the end of the list on screen, the list moves up as the bar rises, and stays clear of it.
    const list = element.previousElementSibling;
    if (!list) return;
    const scroller = scrollerOf(element);
    const bottom = Math.min(innerHeight, scroller === document.scrollingElement ? innerHeight : scroller.getBoundingClientRect().bottom);
    if (list.getBoundingClientRect().bottom > bottom + 1) return;
    let height = 0;
    let frame = 0;
    const follow = () => {
      const grown = element.offsetHeight - height;
      height += grown;
      const over = list.getBoundingClientRect().bottom - element.getBoundingClientRect().top;
      if (over > 0) scroller.scrollBy({ top: still() ? over : Math.min(over, Math.max(0, grown) * 1.5), behavior: "instant" });
      if (element.getAnimations().some((animation) => animation.playState === "running")) frame = requestAnimationFrame(follow);
    };
    follow();
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      // Escape belongs first to whatever is open, and to a field being typed in.
      if (event.key !== "Escape" || event.defaultPrevented || target.closest("dialog, [popover], textarea, select, [contenteditable=true], input:not([type=checkbox], [type=radio])") || document.querySelector("dialog:modal")) return;
      latest.current.onClear();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useBottomBar(root, "--bisel-bar-space", mounted && open);

  if (!mounted) return null;
  return (
    <div
      {...props}
      ref={rootRef}
      inert={!open}
      data-open={open || undefined}
      data-enter={played || undefined}
      onFocus={both(onFocus, (event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) before.current = event.relatedTarget as HTMLElement | null;
      })}
      className={cn("bisel-action-bar pointer-events-none sticky bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+var(--bisel-nav-space,0px))] z-10 @container grid", className)}
    >
      <div className="layered flex min-h-0 min-w-0 items-start justify-center pt-3">
        {/* In a narrow place the actions get a line of their own, shared evenly, within a thumb's reach. */}
        <div role="group" aria-label={t.selected(shown)} className="bisel-action-bar-face floating-surface pointer-events-auto flex max-w-full min-w-0 flex-wrap items-center gap-1.5 rounded-dialog p-1.5 @max-md:w-full @md:flex-nowrap @md:rounded-control">
          <p role="status" className="shrink-0 ps-3 pe-1.5 text-small font-medium whitespace-nowrap text-ink"><Ticker>{t.selected(shown)}</Ticker></p>
          <div className="fade-x -m-1.5 grid min-w-0 auto-cols-max grid-flow-col items-center gap-1.5 overflow-x-auto overscroll-x-contain p-1.5 [scrollbar-width:none] @max-md:order-last @max-md:flex-[1_0_calc(100%+0.75rem)] @max-md:auto-cols-[minmax(max-content,1fr)]">{children}</div>
          <span aria-hidden className="h-5 w-px shrink-0 bg-line @max-md:hidden" />
          <IconButton size="sm" label={t.clearSelection} onClick={onClear} className="ms-auto"><X aria-hidden /></IconButton>
        </div>
      </div>
    </div>
  );
}
