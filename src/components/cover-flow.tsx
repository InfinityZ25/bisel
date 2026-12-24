"use client";

import { memo, useEffect, useRef, useState, type ComponentProps, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

import { swallowClick } from "../lib/click.js";
import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { holdCursor, still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { keyboardInitiated } from "../lib/modality.js";
import { between } from "../lib/pose.js";
import { followPress } from "../lib/press.js";
import { onSize } from "../lib/size.js";
import { createSpring, prefersReducedMotion, project, rubberband, unrubberband, velocityTracker } from "../lib/spring.js";
import { useSteady } from "../lib/steady.js";

import { Swap } from "./motion.js";
import { useWords } from "./provider.js";

export type CoverFlowProps<Item extends { id: string }> = Omit<ComponentProps<"section">, "children" | "defaultValue"> & {
  /** What's on the shelf. Read out as its name. */
  label: string;
  items: Item[];
  /** A cover. It fills its box. */
  renderItem: (item: Item) => ReactNode;
  /** What a cover is called, for screen readers and under it. */
  itemName: (item: Item) => string;
  /** What's said under the one in the middle, when its name isn't enough. */
  caption?: (item: Item) => ReactNode;
  /** The one in the middle, from 0. */
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  /** The one in the middle has been pressed, or Enter. Any other only comes to the middle. */
  onOpen?: (item: Item) => void;
  /** How wide a cover is, as any CSS length. `cqi` is a hundredth of the shelf's own width. */
  width?: string;
  /** Wide by tall, as "1 / 1". */
  ratio?: string;
};

/** How far from the middle they still turn. As in the styles. */
const REACH = 5;
/** A step of the scroll, in covers, and how far away the eye is. As in the styles. */
const STEP = 0.668;
const EYE = 3.2;
/** So many steps from the middle: how much further to the side a cover is than the scroll has put it, how far back, both in covers, and how it's turned. The keyframes. */
const PLACES = [[0, 0, 0, 0], [0.5, 0.026, 0.25, 37], [1, 0.092, 0.44, 60], [3, -0.644, 0.58, 62], [REACH, -1.44, 0.75, 64], [Infinity, -1.44, 0.75, 64]];

/** Where a point of a cover is seen, in covers from the middle of the shelf, so many steps from there. The point is counted from the middle of the cover, whose edge is at 0.5. */
export function seenAt(steps: number, point = 0): number {
  if (steps < 0) return -seenAt(-steps, -point);
  const next = PLACES.findIndex(([far]) => steps < far);
  const [from, to] = [PLACES[next - 1], PLACES[next]];
  const part = (steps - from[0]) / (to[0] - from[0]);
  const [aside, back, turn] = [1, 2, 3].map((each) => from[each] + (to[each] - from[each]) * part);
  const angle = (turn * Math.PI) / 180;
  return ((STEP * steps + aside + point * Math.cos(angle)) * EYE) / (EYE + back - point * Math.sin(angle));
}
/** Which point of a cover is seen there, so many steps from the middle. */
function pointAt(steps: number, seen: number): number {
  let [low, high] = [-0.5, 0.5];
  for (let half = 0; half < 16; half++) {
    const middle = (low + high) / 2;
    if (seenAt(steps, middle) < seen) low = middle;
    else high = middle;
  }
  return high;
}
/** The other way round: how many steps from the middle a cover is, for that point of it to be seen there. */
export function stepsTo(seen: number, point = 0): number {
  let [low, high] = [-1, 1];
  while (seenAt(high, point) < seen) high *= 2;
  while (seenAt(low, point) > seen) low *= 2;
  for (let half = 0; half < 24; half++) {
    const middle = (low + high) / 2;
    if (seenAt(middle, point) < seen) low = middle;
    else high = middle;
  }
  return high;
}

/** How far along its turn a cover is, so many covers after the middle one. */
const alongOf = (after: number) => String(between(0.5 - after / (2 * REACH), 0, 1));

type Options = { count: number; onArrive: (index: number) => void };

/**
 * The scroll is the browser's and so is the turning, where it can tie one to
 * the other. What's left is what a mouse doesn't have: taking hold of the shelf
 * and throwing it.
 */
function createShelf(scroller: () => HTMLElement | null, latest: { current: Options }) {
  let step = 1;
  let room = 0;
  let cover = 1;
  let release: (() => void) | null = null;
  const way = (element: HTMLElement) => (getComputedStyle(element).direction === "rtl" ? -1 : 1);
  const now = (element: HTMLElement) => element.scrollLeft * way(element);
  const last = () => Math.max(0, latest.current.count - 1);

  /** Where a browser can't turn them with the scroll, each is told how far along it is. Read from the right, Chrome counts them from the wrong end (seen in 2026). */
  const turn = (element: HTMLElement) => {
    if (CSS.supports("animation-timeline: --shelf") && way(element) > 0) return;
    const at = now(element) / step;
    const covers = element.firstElementChild!.children;
    for (let index = 0; index < covers.length; index++) {
      const along = alongOf(index - at);
      const { style } = covers[index].firstElementChild as HTMLElement;
      if (style.getPropertyValue("--bisel-along") !== along) style.setProperty("--bisel-along", along);
    }
  };
  const put = (at: number) => {
    const element = scroller();
    if (!element) return;
    const inside = between(at, 0, last() * step);
    element.scrollLeft = inside * way(element);
    (element.firstElementChild as HTMLElement).style.translate = at === inside ? "" : `${(inside - at) * way(element)}px 0`;
  };
  const spring = createSpring(0, (at, speed) => {
    put(at);
    if (!speed && at === spring.target && !release) scroller()?.removeAttribute("data-moving");
  }, 0.2);
  const head = (index: number, velocity?: number, atOnce = still()) => {
    const element = scroller();
    if (!element) return;
    if (!element.hasAttribute("data-moving")) spring.jump(now(element));
    element.setAttribute("data-moving", "");
    if (atOnce) {
      spring.jump(index * step);
      // The scroll is heard of a frame late, and the next key may come before.
      latest.current.onArrive(index);
      if (prefersReducedMotion() && !keyboardInitiated()) element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
    } else spring.to(index * step, { response: 0.5, velocity });
  };

  return {
    head,
    /** The one it's on its way to, while it is. */
    get heading() {
      return scroller()?.hasAttribute("data-moving") && !release ? Math.round(spring.target / step) : null;
    },
    measure(keep: number) {
      const element = scroller();
      if (!element) return;
      room = element.clientWidth;
      step = last() ? (element.scrollWidth - room) / last() : 1;
      cover = element.querySelector<HTMLElement>(".bisel-coverflow-cover")?.offsetWidth || 1;
      if (release) return;
      spring.stop();
      spring.jump(keep * step);
      turn(element);
    },
    onScroll() {
      const element = scroller();
      // Another width has moved it, and nobody has: whoever watches the size puts it right.
      if (!element || element.clientWidth !== room) return;
      turn(element);
      latest.current.onArrive(between(Math.round(now(element) / step), 0, last()));
    },
    /** A wheel or a finger takes it from the spring. The browser brings it to rest. */
    interrupt() {
      if (release) return;
      spring.stop();
      scroller()?.removeAttribute("data-moving");
    },
    take(event: PointerEvent<HTMLElement>) {
      if (event.pointerType !== "mouse") return this.interrupt();
      if (event.button !== 0 || release || !last()) return;
      const element = event.currentTarget;
      const sign = way(element);
      const speed = velocityTracker();
      const pressed = event.clientX;
      const places = [...element.firstElementChild!.children];
      const taken = places.indexOf((event.target as Element).closest(".bisel-coverflow-place")!);
      /** Which cover the hand has hold of, by which point, and where that was seen. */
      let from: { index: number; point: number; seen: number } | null = null;
      let letGoCursor = () => {};
      const hold = () => {
        const at = element.hasAttribute("data-moving") ? spring.value : now(element);
        const inside = between(at, 0, last() * step);
        const index = taken < 0 ? Math.round(inside / step) : taken;
        const steps = index - inside / step;
        const box = element.getBoundingClientRect();
        const seen = ((pressed - box.left - box.width / 2) * sign + at - inside) / cover;
        // Taken outside the covers, it's by the middle of the one that faces you.
        const point = taken < 0 ? 0 : pointAt(steps, seen);
        from = { index, point, seen: seenAt(steps, point) - unrubberband(at - inside, room, 0.3) / cover };
        spring.stop();
        element.setAttribute("data-moving", "");
        letGoCursor = holdCursor("grabbing");
      };
      const onMove = (moved: globalThis.PointerEvent) => {
        speed.add(moved.timeStamp, moved.clientX);
        if (!from) {
          if (Math.abs(moved.clientX - pressed) < 4) return;
          hold();
        }
        // The cover it was taken by stays under the hand, and the shelf is wherever that puts it.
        const { index, point, seen } = from!;
        const to = seen + ((moved.clientX - pressed) * sign) / cover;
        const inside = between((index - stepsTo(to, point)) * step, 0, last() * step);
        const beyond = (seenAt(index - inside / step, point) - to) * cover;
        spring.jump(inside + (Math.abs(beyond) < 1 ? 0 : rubberband(beyond, room, 0.3)));
      };
      const end = (up: globalThis.PointerEvent | null) => {
        unfollow();
        release = null;
        letGoCursor();
        if (!from) return;
        if (up) {
          speed.add(up.timeStamp, up.clientX);
          swallowClick();
        }
        // As fast as the cover it had hold of was going, there where it was.
        const at = from.index - between(spring.value, 0, last() * step) / step;
        const velocity = up && !prefersReducedMotion() ? (-speed.velocity() * sign * step * 0.02) / ((seenAt(at + 0.01, from.point) - seenAt(at - 0.01, from.point)) * cover) : 0;
        head(between(Math.round((spring.value + project(velocity)) / step), 0, last()), velocity, prefersReducedMotion());
      };
      release = () => end(null);
      speed.add(event.timeStamp, event.clientX);
      const unfollow = followPress(event, onMove, end, () => end(null));
      // Still on its way, it's the hand's at once. As good as there, it's a press on what it came for.
      if (element.hasAttribute("data-moving") && Math.abs(spring.target - spring.value) > step * 0.06) hold();
    },
    stop() {
      release?.();
      spring.stop();
    },
  };
}

type CoverProps<Item> = { item: Item; index: number; /** How many covers after the first one shown. Only where it starts: after that the scroll moves it. */ after: number; name: string; here: boolean; renderItem: (item: Item) => ReactNode; press: (index: number) => void };

const Cover = memo(function Cover<Item>({ item, index, after, name, here, renderItem, press }: CoverProps<Item>) {
  const [start] = useState(() => ({ "--bisel-along": alongOf(after) }) as CSSProperties);
  return (
    <li className="bisel-coverflow-place">
      <div role="button" tabIndex={-1} aria-current={here || undefined} onClick={() => press(index)} style={start} className="bisel-coverflow-cover cursor-pointer">
        <span className="sr-only">{name}</span>
        {/* What's on a cover is a picture of its name, and often of more. */}
        <div aria-hidden className="bisel-coverflow-face overflow-clip rounded-item">
          {renderItem(item)}
          <span aria-hidden className="bisel-coverflow-shade" />
        </div>
      </div>
    </li>
  );
}) as <Item>(props: CoverProps<Item>) => ReactNode;

const coverFlowWords = { carousel: say.carousel, progress: say.progress };

/**
 * Covers on a shelf: the middle one faces you, and the others stand turned
 * beside it. Scroll it, take hold of it and throw it, use the arrows, or press
 * one and it comes. It's for things people know by their cover. For anything
 * else, a Carousel shows more of each.
 */
export function CoverFlow<Item extends { id: string }>({ label, items, renderItem, itemName, caption, value, defaultValue = 0, onValueChange, onOpen, width = "clamp(8.5rem, 34cqi, 16rem)", ratio = "1 / 1", className, style, ...props }: CoverFlowProps<Item>) {
  const t = useWords(coverFlowWords);
  const scroller = useRef<HTMLDivElement>(null);
  const [own, setOwn] = useState(defaultValue);
  const at = between(value ?? own, 0, Math.max(0, items.length - 1));
  const arrived = useRef(at);
  const [first] = useState(at);
  const [said, setSaid] = useState("");
  /** Which way the last change went, for the words under it. */
  const [way, setWay] = useState<1 | -1>(1);
  const change = (next: number) => {
    if (next === arrived.current) return;
    setWay(next > arrived.current ? 1 : -1);
    arrived.current = next;
    setOwn(next);
    onValueChange?.(next);
  };
  const latest = useRef<Options>({ count: items.length, onArrive: change });
  useIsomorphicLayoutEffect(() => {
    latest.current = { count: items.length, onArrive: change };
  });
  const [shelf] = useState(() => createShelf(() => scroller.current, latest));
  useIsomorphicLayoutEffect(() => shelf.measure(arrived.current), [items.length, width, shelf]);
  useEffect(() => {
    const stop = onSize([scroller.current!], () => () => shelf.measure(arrived.current));
    return () => {
      stop();
      shelf.stop();
    };
  }, [shelf]);
  // Sent somewhere by whoever holds the value.
  useIsomorphicLayoutEffect(() => {
    if (at === arrived.current) return;
    arrived.current = at;
    shelf.head(at);
  }, [at]);

  const go = (index: number) => {
    const next = between(index, 0, items.length - 1);
    if (next === at) return;
    setSaid(`${itemName(items[next])}, ${t.progress(next + 1, items.length)}`);
    shelf.head(next);
  };
  const { press } = useSteady({
    press(index: number) {
      if (index === at) onOpen?.(items[index]);
      else go(index);
    },
  });
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const forward = getComputedStyle(event.currentTarget).direction === "rtl" ? "ArrowLeft" : "ArrowRight";
    if ((event.key === "Enter" || event.key === " ") && onOpen && items[at]) {
      event.preventDefault();
      return onOpen(items[at]);
    }
    const from = shelf.heading ?? at;
    const to = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : event.key === forward ? from + 1 : event.key === "ArrowLeft" || event.key === "ArrowRight" ? from - 1 : null;
    if (to === null) return;
    event.preventDefault();
    go(to);
  };

  return (
    <section aria-roledescription={t.carousel} aria-label={label} className={cn("bisel-coverflow @container relative w-full min-w-0", className)} style={{ ...style, "--bisel-cover": width, "--bisel-ratio": ratio } as CSSProperties} {...props}>
      <div className="bisel-coverflow-stage relative">
        <div
          ref={scroller}
          role="group"
          aria-label={label}
          tabIndex={0}
          className="bisel-coverflow-scroller peer overflow-x-auto overflow-y-hidden outline-none"
          onScroll={() => shelf.onScroll()}
          onWheel={(event) => Math.abs(event.deltaX) > Math.abs(event.deltaY) && shelf.interrupt()}
          onPointerDown={(event) => shelf.take(event)}
          onDragStart={(event) => event.preventDefault()}
          onKeyDown={onKeyDown}
        >
          <ul className="bisel-coverflow-strip flex w-max">
            {items.map((item, index) => <Cover key={item.id} item={item} index={index} after={index - first} name={itemName(item)} here={index === at} renderItem={renderItem} press={press} />)}
          </ul>
        </div>
        <span aria-hidden className="bisel-coverflow-floor pointer-events-none" />
        <span aria-hidden className="pointer-events-none absolute inset-0 hidden rounded-card outline-2 -outline-offset-2 outline-focus peer-focus-visible:block" />
      </div>
      {items[at] && <Swap id={items[at].id} direction={way} className="relative mx-auto max-w-sm text-center text-title font-semibold text-ink">{caption?.(items[at]) ?? itemName(items[at])}</Swap>}
      <span role="status" className="sr-only">{said}</span>
    </section>
  );
}
