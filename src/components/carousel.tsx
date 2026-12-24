"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Children, useEffect, useRef, useState, type ComponentProps, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

import { swallowClick } from "../lib/click.js";
import { cn } from "../lib/cn.js";
import { holdCursor, still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { keyboardInitiated } from "../lib/modality.js";
import { createSpring, prefersReducedMotion, project, rubberband, unrubberband, velocityTracker } from "../lib/spring.js";

import { IconButton } from "./button.js";
import { useBisel } from "./provider.js";

export type CarouselProps = Omit<ComponentProps<"section">, "onChange" | "defaultValue"> & {
  /** What is in it. Read out as its name. */
  label: string;
  /** The place it's at, from 0. There are fewer places than things when several are in view at once. */
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  /** How wide each thing is, as any CSS length. Less than all of it lets the edge of the next one be seen. */
  width?: string;
  /** Whether the dots and the two buttons are shown under it. */
  controls?: boolean;
  children: ReactNode;
};

const FIELD = "input, select, textarea, [contenteditable=true], [data-no-drag]";
/** How much it gives past an end. */
const GIVE = 0.4;
const PITCH = 16;
const DOT = 6;
/** More places than this and the dots become a line. */
const MOST = 10;
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));
const nearestTo = (places: number[], at: number) => places.reduce((best, place, index) => (Math.abs(place - at) < Math.abs(places[best] - at) ? index : best), 0);
const smooth = (at: number) => at * at * (3 - 2 * at);

type Options = { places: number; onPlaces: (count: number) => void; onArrive: (index: number) => void };

/**
 * The scroll is the browser's: a finger and a wheel use it as they always do.
 * What a finger has for free, a mouse gets here: it can take hold, throw, and
 * catch it again on the way. Everything drawn from the position reads the
 * scroll itself.
 */
function createScroller(scroller: () => HTMLElement | null, latest: { current: Options }) {
  let places = [0];
  let most = 0;
  /** Things that fill it are turned like pages, one at a time, and rest in the middle. */
  let pages = false;
  let going: number | null = null;
  let idle = 0;
  let touching = false;
  let release: (() => void) | null = null;

  const way = (element: HTMLElement) => (getComputedStyle(element).direction === "rtl" ? -1 : 1);
  const now = (element: HTMLElement) => element.scrollLeft * way(element);

  const paint = (at: number) => {
    const root = scroller()?.closest<HTMLElement>(".bisel-carousel");
    if (!root) return;
    const index = Math.max(0, places.findLastIndex((place) => place <= at + 0.5));
    const next = places[index + 1];
    const between = next === undefined ? 0 : clamp((at - places[index]) / (next - places[index]), 0, 1);
    // The front of it goes ahead, and the back catches up.
    root.style.setProperty("--back", String(index + smooth(clamp(between * 2 - 1, 0, 1))));
    root.style.setProperty("--front", String(index + smooth(clamp(between * 2, 0, 1))));
    root.style.setProperty("--before", String(clamp(at / 40, 0, 1)));
    root.style.setProperty("--after", String(clamp((most - at) / 40, 0, 1)));
  };
  const put = (at: number) => {
    const element = scroller();
    if (!element) return;
    const inside = clamp(at, 0, most);
    element.scrollLeft = inside * way(element);
    (element.firstElementChild as HTMLElement).style.translate = at === inside ? "" : `${(inside - at) * way(element)}px 0`;
    paint(at);
  };
  const spring = createSpring(0, (at, speed) => {
    put(at);
    if (speed || at !== spring.target || release) return;
    going = null;
    scroller()?.removeAttribute("data-moving");
  }, 0.2);

  /** Without a velocity it keeps the one it has. */
  const head = (index: number, velocity?: number, atOnce = still()) => {
    const element = scroller();
    if (!element) return;
    const to = clamp(index, 0, places.length - 1);
    if (going === null) spring.jump(now(element));
    going = to;
    element.setAttribute("data-moving", "");
    if (atOnce) {
      spring.jump(places[to]);
      if (prefersReducedMotion() && !keyboardInitiated()) element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
    } else spring.to(places[to], { response: 0.4, velocity });
  };

  /** Stopped on its way by a finger or a wheel, it goes to the nearest place once they're done. */
  const settle = () => {
    clearTimeout(idle);
    idle = window.setTimeout(() => {
      const element = scroller();
      if (!element || touching || release || going !== null) return;
      const index = nearestTo(places, now(element));
      latest.current.onArrive(index);
      head(index);
    }, 140);
  };

  return {
    head,
    measure(keep: number) {
      const element = scroller();
      if (!element) return;
      const from = element.getBoundingClientRect();
      const rtl = way(element) < 0;
      const at = now(element);
      const drawn = element.firstElementChild!;
      // As they're laid out, wherever they're being drawn just now.
      const shift = parseFloat(getComputedStyle(drawn).translate) || 0;
      most = Math.max(0, element.scrollWidth - element.clientWidth);
      const boxes = [...drawn.children].map((slide) => slide.getBoundingClientRect());
      pages = boxes.length > 0 && boxes[0].width > element.clientWidth / 2;
      // Otherwise a slice of the one before stays in view, under the fade. Said as padding, because Safari snaps to a centre of its own.
      const pad = pages ? (element.clientWidth - boxes[0].width) / 2 : 36;
      element.style.scrollPaddingInline = `${pad}px`;
      const found = boxes.map((box) => clamp((rtl ? from.right - box.right + shift : box.left - from.left - shift) + at - pad, 0, most));
      places = found.filter((place, index) => index === 0 || place - found[index - 1] > 1);
      if (!places.length) places = [0];
      latest.current.onPlaces(places.length);
      if (release) return;
      spring.stop();
      going = null;
      element.removeAttribute("data-moving");
      put(places[clamp(keep, 0, places.length - 1)]);
    },
    onScroll() {
      const element = scroller();
      if (!element || going !== null || release) return;
      const at = now(element);
      paint(at);
      latest.current.onArrive(nearestTo(places, at));
      if (element.hasAttribute("data-moving")) settle();
    },
    /** A wheel or a finger takes over from the spring. */
    interrupt(byTouch = false) {
      if (going === null || release) return;
      spring.stop();
      going = null;
      if (byTouch) {
        touching = true;
        const lifted = () => {
          touching = false;
          removeEventListener("touchend", lifted);
          removeEventListener("touchcancel", lifted);
          settle();
        };
        addEventListener("touchend", lifted);
        addEventListener("touchcancel", lifted);
      }
      settle();
    },
    onPointerDown(event: PointerEvent<HTMLElement>) {
      const element = event.currentTarget;
      if (event.pointerType !== "mouse") return this.interrupt(event.pointerType === "touch");
      if (event.button !== 0 || release || most === 0 || (event.target as Element).closest(FIELD)) return;
      const sign = way(element);
      const speed = velocityTracker();
      const pressed = event.clientX;
      let held = false;
      let grabbed = pressed;
      let base = now(element);
      let first = nearestTo(places, base);
      let letGoCursor: (() => void) | null = null;
      const take = (x: number) => {
        held = true;
        grabbed = x;
        const drawn = going === null ? now(element) : spring.value;
        const inside = clamp(drawn, 0, most);
        // Caught on its way back from past an end, it's as far past it as the hand would have pulled it.
        base = inside + unrubberband(drawn - inside, element.clientWidth, GIVE);
        first = nearestTo(places, inside);
        spring.stop();
        going = null;
        clearTimeout(idle);
        element.setAttribute("data-moving", "");
        letGoCursor = holdCursor("grabbing");
      };
      const onMove = (moved: globalThis.PointerEvent) => {
        if (moved.pointerId !== event.pointerId) return;
        speed.add(moved.timeStamp, moved.clientX);
        if (!held) {
          const by = moved.clientX - pressed;
          if (Math.abs(by) < 4) return;
          // From where it began to move, however far the first step took the hand.
          take(pressed + Math.sign(by) * 4);
        }
        const raw = base - (moved.clientX - grabbed) * sign;
        const inside = clamp(raw, 0, most);
        spring.jump(inside + rubberband(raw - inside, element.clientWidth, GIVE));
      };
      const end = (cancelled: boolean, at?: globalThis.PointerEvent) => {
        removeEventListener("pointermove", onMove);
        removeEventListener("pointerup", onUp);
        removeEventListener("pointercancel", onCancel);
        release = null;
        letGoCursor?.();
        if (!held) return;
        swallowClick();
        // Held still before letting go is not a throw.
        if (at) speed.add(at.timeStamp, at.clientX);
        const velocity = cancelled || prefersReducedMotion() ? 0 : -speed.velocity() * sign;
        const landing = nearestTo(places, spring.value + project(velocity));
        const to = pages ? clamp(landing, first - 1, first + 1) : landing;
        going = to;
        latest.current.onArrive(clamp(to, 0, places.length - 1));
        head(to, velocity, prefersReducedMotion());
      };
      const onUp = (up: globalThis.PointerEvent) => up.pointerId === event.pointerId && end(false, up);
      const onCancel = (gone: globalThis.PointerEvent) => gone.pointerId === event.pointerId && end(true);
      release = () => end(true);
      speed.add(event.timeStamp, event.clientX);
      addEventListener("pointermove", onMove);
      addEventListener("pointerup", onUp);
      addEventListener("pointercancel", onCancel);
      // Caught on its way, it's the hand's at once.
      if (going !== null) take(pressed);
    },
    stop() {
      release?.();
      spring.stop();
      clearTimeout(idle);
    },
  };
}

/**
 * Things side by side with room for only some of them. A finger scrolls it, a
 * mouse takes hold of it and throws it, and there's always a button too. What
 * matters most shouldn't be anywhere but in the first place: many never look
 * further.
 */
export function Carousel({ label, value, defaultValue = 0, onValueChange, width = "86%", controls = true, className, style, children, ...props }: CarouselProps) {
  const { t } = useBisel();
  const slides = Children.toArray(children);
  const scroller = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(slides.length);
  const [own, setOwn] = useState(defaultValue);
  const [said, setSaid] = useState("");
  const at = clamp(value ?? own, 0, Math.max(0, count - 1));
  // Only the first render says where it is; after that the scroll does.
  const [first] = useState(() => ({ "--back": at, "--front": at, "--before": 0, "--after": count > 1 ? 1 : 0 }) as CSSProperties);
  const arrived = useRef(at);
  const change = (next: number) => {
    if (next === arrived.current) return;
    arrived.current = next;
    setOwn(next);
    onValueChange?.(next);
  };
  const latest = useRef<Options>({ places: count, onPlaces: setCount, onArrive: change });
  useIsomorphicLayoutEffect(() => {
    latest.current = { places: count, onPlaces: setCount, onArrive: change };
  });
  const [move] = useState(() => createScroller(() => scroller.current, latest));

  useIsomorphicLayoutEffect(() => move.measure(arrived.current), [slides.length, width]);
  useEffect(() => {
    const observer = new ResizeObserver(() => move.measure(arrived.current));
    observer.observe(scroller.current!);
    return () => {
      observer.disconnect();
      move.stop();
    };
  }, [move]);
  // Sent somewhere by whoever holds the value.
  useIsomorphicLayoutEffect(() => {
    if (at === arrived.current) return;
    arrived.current = at;
    move.head(at);
  }, [at]);

  const go = (index: number) => {
    const next = clamp(index, 0, count - 1);
    if (next === at) return;
    change(next);
    move.head(next);
    setSaid(t.progress(next + 1, count));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) return;
    const forward = getComputedStyle(event.currentTarget).direction === "rtl" ? "ArrowLeft" : "ArrowRight";
    const to = event.key === "Home" ? 0 : event.key === "End" ? count - 1 : event.key === forward ? at + 1 : event.key === "ArrowLeft" || event.key === "ArrowRight" ? at - 1 : null;
    if (to === null) return;
    event.preventDefault();
    go(to);
  };
  const button = (to: number, name: string, icon: ReactNode) => (
    <IconButton variant="secondary" size="sm" tip={false} label={name} aria-disabled={to < 0 || to >= count || undefined} onClick={() => go(to)} className="aria-disabled:opacity-45">{icon}</IconButton>
  );
  const line = count > MOST;

  return (
    <section aria-roledescription={t.carousel} aria-label={label} className={cn("bisel-carousel grid min-w-0 gap-3", className)} style={{ ...style, ...first }} {...props}>
      <div className="relative -m-1.5 min-w-0">
        <div
          ref={scroller}
          tabIndex={count > 1 ? 0 : undefined}
          role="group"
          aria-label={label}
          className="bisel-carousel-scroller peer overflow-x-auto overflow-y-hidden p-1.5 outline-none"
          onScroll={() => move.onScroll()}
          onWheel={(event) => Math.abs(event.deltaX) > Math.abs(event.deltaY) && move.interrupt()}
          onPointerDown={(event) => move.onPointerDown(event)}
          onDragStart={(event) => event.preventDefault()}
          onKeyDown={onKeyDown}
        >
          <div className="bisel-carousel-strip flex gap-3">
            {slides.map((slide, index) => (
              <div key={(slide as { key?: string }).key ?? index} role="group" aria-roledescription={t.slide} aria-label={t.progress(index + 1, slides.length)} className="bisel-slide min-w-0 shrink-0" style={{ width }}>{slide}</div>
            ))}
          </div>
        </div>
        <span aria-hidden className="pointer-events-none absolute inset-0 hidden rounded-card outline-2 -outline-offset-2 outline-focus peer-focus-visible:block" />
      </div>
      {controls && count > 1 && (
        <div className="flex items-center justify-between gap-4">
          <div className="bisel-dots relative flex h-control-sm min-w-0 items-center" data-line={line || undefined} style={{ width: line ? "8rem" : count * PITCH, "--count": count, "--pitch": `${PITCH}px`, "--dot": `${DOT}px`, marginInlineStart: line ? undefined : (DOT - PITCH) / 2 } as CSSProperties}>
            {line ? <span aria-hidden className="h-1 w-full rounded-full bg-line" /> : Array.from({ length: count }, (_, index) => <span key={index} aria-hidden className="grid shrink-0 place-items-center" style={{ width: PITCH }}><span className="rounded-full bg-line-strong" style={{ width: DOT, height: DOT }} /></span>)}
            <span aria-hidden className="bisel-dot-here absolute inset-x-0 inset-y-0 my-auto bg-ink-2 rtl:-scale-x-100" />
            <input type="range" tabIndex={-1} aria-label={label} aria-valuetext={t.progress(at + 1, count)} min={0} max={count - 1} value={at} onChange={(event) => go(Number(event.target.value))} className="absolute inset-0 m-0 size-full cursor-pointer opacity-0" />
          </div>
          <div className="flex gap-1.5">
            {button(at - 1, t.previous, <ChevronLeft aria-hidden className="rtl:-scale-x-100" />)}
            {button(at + 1, t.next, <ChevronRight aria-hidden className="rtl:-scale-x-100" />)}
          </div>
        </div>
      )}
      <span role="status" className="sr-only">{said}</span>
    </section>
  );
}
