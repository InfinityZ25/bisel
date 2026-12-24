"use client";

import { useEffect, useRef, useState, type ComponentProps, type MouseEvent, type PointerEvent, type ReactNode } from "react";

import { swallowClick } from "../lib/click.js";
import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { both } from "../lib/events.js";
import { holdCursor, still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { keyboardInitiated } from "../lib/modality.js";
import { between, createPose, knobs } from "../lib/pose.js";
import { followPress, useRelease } from "../lib/press.js";
import { useMergedRefs } from "../lib/refs.js";
import { prefersReducedMotion, project, rubberband, velocityTracker } from "../lib/spring.js";

import { useWords } from "./provider.js";

export type FlipProps = Omit<ComponentProps<"div">, "children"> & {
  /** Its front. */
  children: ReactNode;
  /** What's behind it. Nothing there can be reached until it's turned over. */
  back: ReactNode;
  /** Whether the back is showing. */
  flipped?: boolean;
  defaultFlipped?: boolean;
  /** Once, as soon as it's plain which side it will come down on. */
  onFlippedChange?: (flipped: boolean) => void;
  /** What its button is called, for whoever uses the keyboard. "Turn over" unless you say. */
  label?: string;
  /** "across" turns it like a page, "over" like a calendar on a wall. */
  axis?: "across" | "over";
  /** On both of its sides: a corner of its own, a colour. */
  sideClassName?: string;
};

const PRESSED = "a, button, input, select, textarea, label, summary, [contenteditable=true], [data-no-drag]";
const flipWords = { turnOver: say.turnOver };

/**
 * A card with a back. Press it and it turns over; take it and it turns under
 * your hand, as far as you like and back again, and thrown it spins. It has a
 * thickness, its shadow narrows as it stands on its edge, and the light runs
 * across it on the way.
 */
export function Flip({ children, back, flipped, defaultFlipped = false, onFlippedChange, label, axis = "across", sideClassName, className, onClick, onPointerDown, ref, ...props }: FlipProps) {
  const t = useWords(flipWords);
  const root = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const release = useRelease();
  const [own, setOwn] = useState(defaultFlipped);
  const on = flipped ?? own;
  const over = axis === "over";
  // Only the first picture is React's; after that the turning says which side shows.
  const [first] = useState(on);
  const [mover] = useState(() => {
    let held = false;
    let light = { sun: 0, glow: 0, lively: 0 };
    const pose = createPose({ turn: on ? 180 : 0, pitch: 0 }, {
      precision: { turn: 0.1, pitch: 0.1 },
      draw({ turn, pitch }, resting) {
        const outer = root.current;
        if (!outer) return;
        const rest = resting && !held;
        const over = outer.dataset.axis === "over";
        const angle = (turn * Math.PI) / 180;
        const flat = Math.abs(Math.cos(angle));
        const behind = Math.cos(angle) < 0;
        outer.toggleAttribute("data-back", behind);
        outer.toggleAttribute("data-turning", !rest);
        // Which way the side that shows is leaning, and what that does to the light on it.
        const leaning = Math.sin(angle) * (behind ? -1 : 1);
        const [ground, cast] = outer.firstElementChild!.children as unknown as HTMLElement[];
        const sides = [...card.current!.children] as HTMLElement[];
        // At rest nothing is turned at all: words on a surface in 3D are never quite sharp.
        if (rest) {
          for (const each of [ground, cast, ...sides]) each.removeAttribute("style");
          return;
        }
        ground.style.scale = over ? `1 ${flat}` : `${flat} 1`;
        // Its line goes at once, or there'd be the outline of another card on the page. What falls further takes over.
        const lies = Math.max(0, 1 - (1 - flat) * 90);
        ground.style.opacity = String(lies);
        cast.style.scale = over ? `0.92 ${0.1 + 0.82 * flat}` : `${0.1 + 0.82 * flat} 0.92`;
        cast.style.opacity = String(0.2 * (1 - lies) + 0.5 * Math.sqrt(1 - flat));
        // Four sheets, one behind the other: a side, what it's made of, and the other side. Each is put in its place by itself, so nothing round it can flatten them.
        sides.forEach((sheet, at) => {
          if (at === (behind ? 0 : 3)) return;
          const deep = 1.5 - at;
          sheet.style.transform = `perspective(84rem) ${over ? `rotateY(${pitch}deg) rotateX(${turn}deg)` : `rotateX(${pitch}deg) rotateY(${turn}deg)`} translateZ(${deep}px)${at === 3 ? (over ? " rotateX(180deg)" : " rotateY(180deg)") : ""}`;
        });
        const [shade, shine] = sides[behind ? 3 : 0].lastElementChild!.children as unknown as HTMLElement[];
        const lit = leaning * (over ? 0.6 : light.sun * 0.8);
        shade.style.opacity = String(between((1 - flat) * 0.5 - lit * 0.3, 0, 0.48));
        shine.style.opacity = String(between(2 * flat * Math.abs(leaning) * (0.85 + 0.35 * light.glow) + lit * 0.3, 0, 1));
        shine.style.translate = over ? `0 ${-leaning * 130}%` : `${-leaning * 130}%`;
      },
    });
    const flippedAt = (turn: number) => Math.abs(Math.round(turn / 180)) % 2 === 1;
    return {
      pose,
      flippedAt,
      get held() { return held; },
      hold(yes: boolean) {
        held = yes;
        if (yes && root.current) light = knobs(root.current);
      },
      /** Turns to a side: the way it was pressed, or the way it was going. */
      settle(turn: number, thrown?: number) {
        if (root.current) light = knobs(root.current);
        const loose = thrown === undefined ? 1 - 0.18 * Math.min(2, light.lively) : 0.78;
        pose.go({ turn, pitch: 0 }, { response: thrown === undefined ? 0.52 : 0.46, damping: loose, speed: thrown === undefined ? undefined : { turn: thrown } });
      },
      there(turn: number) {
        pose.put({ turn, pitch: 0 });
      },
    };
  });
  /** Which way the next press turns it: away from where it was pressed. */
  const way = useRef(1);

  const change = (next: boolean) => {
    if (next === on) return;
    setOwn(next);
    onFlippedChange?.(next);
  };
  useEffect(() => mover.pose.stop, [mover]);
  // Wherever the news comes from, a press, a throw or whoever holds the value, it goes to the side it's told.
  useIsomorphicLayoutEffect(() => {
    const { pose } = mover;
    if (mover.held || mover.flippedAt(pose.goal("turn")) === on) return;
    const to = Math.round(pose.goal("turn") / 180) * 180 + 180 * way.current;
    way.current = 1;
    if (!still()) return mover.settle(to);
    mover.there(to);
    if (prefersReducedMotion() && !keyboardInitiated()) card.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
  });

  const press = (event: MouseEvent<HTMLDivElement>) => {
    if ((event.target as Element).closest(PRESSED) || getSelection()?.toString()) return;
    const box = event.currentTarget.getBoundingClientRect();
    way.current = over ? (event.clientY < box.top + box.height / 2 ? 1 : -1) : event.clientX < box.left + box.width / 2 ? -1 : 1;
    change(!on);
  };
  const take = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !event.isPrimary || mover.held || (event.target as Element).closest(PRESSED)) return;
    const { pose } = mover;
    const element = event.currentTarget;
    const size = over ? element.offsetHeight : element.offsetWidth;
    const along = (at: { clientX: number; clientY: number }) => (over ? -at.clientY : at.clientX);
    const aside = (at: { clientX: number; clientY: number }) => (over ? at.clientX : -at.clientY);
    const speed = velocityTracker();
    let from = { along: along(event), aside: aside(event), turn: 0 };
    let first = 0;
    /** Caught as it turned, and not moved since: that's a press. */
    let tapped = false;
    let letGoCursor = () => {};
    const hold = (at: number) => {
      mover.hold(true);
      pose.put({ turn: pose.now.turn, pitch: pose.now.pitch });
      from = { ...from, along: at, turn: pose.now.turn };
      first = Math.round(pose.now.turn / 180);
      letGoCursor = holdCursor("grabbing");
    };
    const onMove = (moved: globalThis.PointerEvent) => {
      if (!mover.held) {
        const [by, off] = [along(moved) - from.along, aside(moved) - from.aside];
        if (moved.pointerType === "touch" && Math.abs(off) > 8 && Math.abs(off) > Math.abs(by)) return stop();
        if (Math.abs(by) < 5) return;
        hold(moved.pointerType === "touch" ? along(moved) : from.along + Math.sign(by) * 5);
      }
      if (tapped && Math.hypot(along(moved) - from.along, aside(moved) - from.aside) < 5) return;
      tapped = false;
      speed.add(moved.timeStamp, along(moved));
      pose.put({ turn: from.turn + ((along(moved) - from.along) / size) * 180, pitch: rubberband(((aside(moved) - from.aside) / size) * 40, 22) });
    };
    const stop = () => {
      unfollow();
      release.current = null;
      letGoCursor();
    };
    const end = (up: globalThis.PointerEvent | null) => {
      const caught = mover.held;
      stop();
      if (!caught) return;
      mover.hold(false);
      if (up && tapped && up.timeStamp - event.timeStamp < 300) {
        // It changes its mind: from where it is to the side it was leaving.
        const side = Number(!on);
        mover.settle((Math.round((pose.now.turn / 180 - side) / 2) * 2 + side) * 180);
        swallowClick();
        return change(!on);
      }
      if (up) speed.add(up.timeStamp, along(up));
      const spin = up ? (speed.velocity() / size) * 180 : 0;
      const to = between(Math.round((pose.now.turn + project(spin, 0.99)) / 180), first - 3, first + 3);
      if (prefersReducedMotion()) mover.there(to * 180);
      else mover.settle(to * 180, spin);
      if (up) swallowClick();
      change(to % 2 !== 0);
    };
    release.current = () => end(null);
    const unfollow = followPress(event, onMove, end, () => end(null));
    speed.add(event.timeStamp, along(event));
    // Still turning, it stops where it's touched.
    if (!pose.resting) {
      hold(along(event));
      tapped = true;
    }
  };

  const side = (content: ReactNode, away: boolean) => (
    <div inert={away} className={cn("bisel-flip-side edge min-w-0 overflow-clip bg-surface text-ink", sideClassName)}>
      {content}
      <span aria-hidden className="bisel-flip-light"><span /><span /></span>
    </div>
  );
  return (
    <div ref={useMergedRefs(root, ref)} data-axis={axis} data-back={first || undefined} onClick={both(onClick, press)} onPointerDown={both(onPointerDown, take)} onDragStart={(event) => event.preventDefault()} className={cn("bisel-flip relative cursor-grab rounded-card select-none", over ? "touch-pan-x" : "touch-pan-y", className)} {...props}>
      <span aria-hidden className="bisel-flip-floor"><span className="shadow-card" /><span /></span>
      <div ref={card} className="bisel-flip-card grid size-full grid-rows-[minmax(0,1fr)]">
        {side(children, on)}
        <span aria-hidden className="bisel-flip-core" />
        <span aria-hidden className="bisel-flip-core" />
        {side(back, !on)}
      </div>
      <button type="button" aria-pressed={on} onClick={() => change(!on)} className="bisel-flip-button absolute inset-0 -z-1 opacity-0">{label ?? t.turnOver}</button>
    </div>
  );
}
