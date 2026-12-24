"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { isOff } from "../lib/events.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { keyboardInitiated } from "../lib/modality.js";
import { createSpring, prefersReducedMotion, project, rubberband, unrubberband, velocityTracker, type LiveSpring } from "../lib/spring.js";

import { IconButton } from "./button.js";

/** A page and its place on the strip. Places only ever count on, so a far jump is still one step along. */
type Page = { slot: number; index: number };

export type PagerProps = {
  /** The first one in view: a month, a year. The next is one more. */
  index: number;
  /** Swiped to another. */
  onIndexChange: (index: number) => void;
  min?: number;
  max?: number;
  /** How many are side by side. */
  show?: number;
  /** Pixels between two. */
  gap?: number;
  /** Pixels round the edge where a focus ring still shows. */
  room?: number;
  className?: string;
  children: (index: number) => ReactNode;
};

const run = (slot: number, index: number, count: number): Page[] => Array.from({ length: count }, (_, at) => ({ slot: slot + at, index: index + at }));

/**
 * Months, or anything counted, on a strip that slides the way you go. A finger
 * takes it along; the height goes with it from one to the next. It holds only
 * what can be seen.
 */
export function Pager({ index, onIndexChange, min = -Infinity, max = Infinity, show = 1, gap = 0, room = 0, className, children }: PagerProps) {
  const [state, setState] = useState(() => ({ index, slot: 0, show, pages: run(0, index, show) }));
  if (state.index !== index || state.show !== show) {
    const step = index - state.index;
    // A year away, it doesn't run past every month on the way.
    const slot = state.slot + (Math.abs(step) <= show + 1 ? step : Math.sign(step) * show);
    const next = run(slot, index, show);
    const taken = new Set(next.map((page) => page.slot));
    const between = Math.abs(step) <= show + 1 ? run(Math.min(slot, state.slot), Math.min(index, state.index), Math.abs(step) + show) : [];
    const kept = [...state.pages, ...between].filter((page) => !taken.has(page.slot) && taken.add(page.slot));
    setState({ index, slot, show, pages: [...kept, ...next].sort((a, b) => a.slot - b.slot) });
  }
  const { slot, pages } = state;

  const viewport = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const spring = useRef<LiveSpring | null>(null);
  const heights = useRef(new Map<number, number>());
  const home = useRef(slot);
  const showing = useRef(show);
  const held = useRef(false);

  /** As tall as what is in view, and between two of them, in between. */
  const fit = (at: number) => {
    const tallest = (from: number) => {
      const seen = Array.from({ length: showing.current }, (_, each) => heights.current.get(from + each) ?? 0);
      return Math.max(...seen) || null;
    };
    const low = Math.floor(at);
    const [here, there] = [tallest(low), tallest(low + 1)];
    const height = here === null ? there : there === null ? here : here + (there - here) * (at - low);
    if (height !== null) viewport.current?.style.setProperty("height", `${height + room * 2}px`);
  };

  useIsomorphicLayoutEffect(() => {
    const made = createSpring(home.current, (at) => {
      strip.current?.style.setProperty("--pos", String(at));
      if (at !== home.current || held.current) return fit(at);
      setState((now) => (now.pages.length === now.show ? now : { ...now, pages: now.pages.filter((page) => page.slot >= now.slot && page.slot < now.slot + now.show) }));
    }, 0.0008);
    spring.current = made;
    return () => made.stop();
  }, []);

  useIsomorphicLayoutEffect(() => {
    const live = spring.current!;
    const elements = [...strip.current!.children] as HTMLElement[];
    heights.current = new Map(elements.map((element) => [Number(element.dataset.slot), element.offsetHeight]));
    showing.current = show;
    if (home.current !== slot) {
      home.current = slot;
      if (keyboardInitiated()) live.jump(slot);
      else live.to(slot, { response: 0.36 });
      if (prefersReducedMotion() && !keyboardInitiated()) for (const element of elements) if (!element.inert) element.animate([{ opacity: 0 }, { opacity: 1 }], 200);
    }
    // At rest its height is its own again.
    if (pages.length === show) viewport.current!.style.height = "";
    else fit(live.value);
  }, [pages, slot, show]);

  const release = useRef<(() => void) | null>(null);
  useEffect(() => () => release.current?.(), []);
  const latest = useRef({ index, onIndexChange });
  useIsomorphicLayoutEffect(() => {
    latest.current = { index, onIndexChange };
  });

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const live = spring.current;
    if (event.pointerType !== "touch" || release.current || !live || isOff(event.currentTarget)) return;
    const step = (strip.current!.offsetWidth + gap) / show;
    const forward = getComputedStyle(event.currentTarget).direction === "rtl" ? 1 : -1;
    const start = { x: event.clientX, y: event.clientY };
    const speed = velocityTracker();
    const moving = live.value !== home.current;
    let caught = false;
    let from = live.value;
    const lowest = Math.max(home.current - 1, home.current + min - latest.current.index);
    const highest = Math.min(home.current + 1, home.current + max - show + 1 - latest.current.index);
    const within = (at: number) => Math.max(lowest, Math.min(at, highest));
    const take = () => {
      caught = held.current = true;
      live.stop();
      const inside = within(live.value);
      from = inside + unrubberband((live.value - inside) * step, step, 0.4) / step;
      setState((now) => {
        const have = new Set(now.pages.map((page) => page.slot));
        const beside = [{ slot: now.slot - 1, index: now.index - 1 }, { slot: now.slot + now.show, index: now.index + now.show }].filter((page) => page.index >= min && page.index <= max && !have.has(page.slot));
        return beside.length ? { ...now, pages: [...now.pages, ...beside].sort((a, b) => a.slot - b.slot) } : now;
      });
    };
    // Already on its way, it is caught where it is.
    if (moving) take();
    const onMove = (moved: globalThis.PointerEvent) => {
      if (moved.pointerId !== event.pointerId) return;
      const x = moved.clientX - start.x;
      if (!caught) {
        if (Math.abs(x) < 6 || Math.abs(x) < Math.abs(moved.clientY - start.y)) return;
        start.x = moved.clientX;
        return take();
      }
      speed.add(moved.timeStamp, moved.clientX);
      const at = from + (x / step) * forward;
      const inside = within(at);
      live.jump(inside + rubberband((at - inside) * step, step, 0.4) / step);
    };
    const end = (cancelled: boolean) => {
      release.current = null;
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onCancel);
      if (!caught) return;
      held.current = false;
      const velocity = cancelled ? 0 : speed.velocity() * forward;
      const to = within(Math.round(live.value + project(velocity) / step));
      live.to(to, { response: 0.34, velocity: velocity / step });
      if (to !== home.current) {
        latest.current.onIndexChange(latest.current.index + to - home.current);
        // Not wanted there, it comes back.
        setTimeout(() => home.current !== live.target && live.to(home.current), 50);
      }
      if (cancelled) return;
      // The tap that ends a swipe isn't one.
      const swallow = (click: MouseEvent) => { click.preventDefault(); click.stopPropagation(); };
      addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => removeEventListener("click", swallow, true), 50);
    };
    const onUp = (up: globalThis.PointerEvent) => {
      if (up.pointerId !== event.pointerId) return;
      // Held still until now, it has no speed left.
      speed.add(up.timeStamp, up.clientX);
      end(false);
    };
    const onCancel = (cancel: globalThis.PointerEvent) => cancel.pointerId === event.pointerId && end(true);
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onCancel);
    release.current = () => end(true);
  };

  return (
    <div ref={viewport} data-moving={pages.length > show || undefined} data-fades={room > 0 || undefined} onPointerDown={onPointerDown} className={cn("bisel-pager", className)} style={{ "--show": show, "--gap": `${gap}px`, "--room": `${room}px` } as React.CSSProperties}>
      <div ref={strip} className="bisel-pager-strip">
        {pages.map((page) => (
          <div key={`${page.slot} ${page.index}`} data-slot={page.slot} inert={page.slot < slot || page.slot >= slot + show} className="bisel-pager-page" style={{ "--slot": page.slot } as React.CSSProperties}>
            {children(page.index)}
          </div>
        ))}
      </div>
    </div>
  );
}

/** The arrow to the page before or after. At the end it stays a button, so whoever pressed it to get there keeps the focus. */
export function Turn({ way, label, end, onTurn }: { way: -1 | 1; label: string; end: boolean; onTurn: () => void }) {
  const Chevron = way < 0 ? ChevronLeft : ChevronRight;
  return (
    <IconButton size="sm" label={label} aria-disabled={end || undefined} onClick={() => end || onTurn()} className="pointer-events-auto aria-disabled:bg-transparent aria-disabled:opacity-50">
      <Chevron aria-hidden className="rtl:-scale-x-100" />
    </IconButton>
  );
}
