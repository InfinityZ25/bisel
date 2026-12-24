"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";

import { cn } from "../cn.js";
import { useIsomorphicLayoutEffect } from "../floating.js";
import { focusByHand, followPress, useRelease } from "../press.js";
import { velocityTracker } from "../spring.js";
import { between } from "../steps.js";

import { bar, hairline } from "./draw.js";
import { askDraw } from "./frame.js";
import { linear, type Scale } from "./scale.js";
import { createStage, type Layer, type Stage } from "./stage.js";
import type { View } from "./view.js";

export type StripProps = {
  view: View;
  /** Draws the whole of it, small. `x` goes from the first moment to the last. Asked again when `watch` changes, and not while the view moves. */
  draw: (layer: Layer, x: Scale) => boolean | void;
  /** Whatever the drawing depends on. */
  watch?: unknown;
  /** The words of the two handles, and what each says where it stands. */
  from: string;
  to: string;
  say: (at: number) => string;
  height?: number;
  className?: string;
};

/** Two handles are never nearer than this, however little of the whole is shown. */
const APART = 20;

/**
 * All there is, in a strip, with a window over the part that's shown. Drag the
 * window to go somewhere else, an end of it to see more or less, or press
 * anywhere to go there. It moves with the chart, and the chart with it.
 */
export function Strip({ view, draw, watch, from, to, say, height = 40, className }: StripProps) {
  const root = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const latest = useRef({ draw, say });
  useIsomorphicLayoutEffect(() => {
    latest.current = { draw, say };
  });
  const release = useRelease();
  const scale = (width: number) => {
    const [first, last] = view.whole;
    return getComputedStyle(root.current!).direction === "rtl" ? linear(first, last, width, 0) : linear(first, last, 0, width);
  };
  const turned = useRef(false);

  useEffect(() => {
    const grips = [...root.current!.querySelectorAll<HTMLElement>("[role=slider]")];
    let x: Scale | null = null;
    const over = (layer: Layer) => {
      const { context, width, height, ink } = layer;
      if (!x) return;
      const [a, b] = [x(view.from), x(view.to)].sort((one, other) => one - other);
      const [left, right] = [Math.max(0, Math.min(a, width - 1)), Math.min(width, Math.max(b, 1))];
      if (view.isWhole && !view.moving && a <= 0.5 && b >= width - 0.5) return;
      context.globalAlpha = 0.66;
      context.fillStyle = ink("surface");
      context.fillRect(0, 0, left, height);
      context.fillRect(right, 0, width - right, height);
      context.globalAlpha = 1;
      context.fillStyle = ink("accent");
      context.globalAlpha = 0.09;
      bar(layer, left, 0, Math.max(right, left + 2), height);
      context.globalAlpha = 1;
      const edge = ink("ink-3");
      hairline(layer, "across", 0.5, left, right, edge);
      hairline(layer, "across", height - 0.5, left, right, edge);
    };
    let said = 0;
    const follow = () => {
      if (!x) return;
      // Where it stands is said at rest, and once a second when it never rests, as with live data.
      const now = performance.now();
      const say = !view.moving || now - said > 1000;
      if (say) said = now;
      const [a, b] = [x(view.from), x(view.to)];
      const middle = (a + b) / 2;
      const way = turned.current ? -1 : 1;
      const spots = Math.abs(b - a) < APART ? [middle - (APART / 2) * way, middle + (APART / 2) * way] : [a, b];
      grips.forEach((grip, index) => {
        grip.style.transform = `translate(${spots[index].toFixed(1)}px, -50%)`;
        if (!say) return;
        const at = index ? view.to : view.from;
        grip.setAttribute("aria-valuenow", String(Math.round(at)));
        grip.setAttribute("aria-valuetext", latest.current.say(at));
      });
    };
    const measure = (width: number) => {
      // Told once more as the page is left.
      if (!root.current) return;
      turned.current = getComputedStyle(root.current).direction === "rtl";
      x = scale(width);
      root.current.dataset.ready = "";
      follow();
    };
    stage.current = createStage(picture.current!, [(layer) => (x ? latest.current.draw(layer, x) : undefined), over], { onSize: measure });
    let whole = view.whole;
    const stop = view.subscribe(() => {
      if (view.whole !== whole && stage.current) {
        whole = view.whole;
        x = scale(stage.current.width);
        stage.current.redraw(0);
      }
      stage.current?.redraw(1);
      askDraw(follow);
    });
    return () => {
      stop();
      stage.current?.stop();
      stage.current = null;
    };
  }, [view]);
  useIsomorphicLayoutEffect(() => stage.current?.redraw(0), [watch]);

  const press = (event: React.PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || !stage.current) return;
    const box = root.current!.getBoundingClientRect();
    const x = scale(box.width);
    const grip = (event.target as Element).closest<HTMLElement>("[role=slider]");
    const kind = grip ? (grip.dataset.end as "from" | "to") : "both";
    const spot = (clientX: number) => x.back(clientX - box.left);
    event.preventDefault();
    if (grip) focusByHand(grip);
    const width = view.to - view.from;
    let start = spot(event.clientX);
    // Pressed outside the window, it comes to the hand first.
    if (kind === "both" && (start < view.from || start > view.to)) view.go(start - width / 2, start + width / 2);
    let base: readonly [number, number] | null = null;
    const speed = velocityTracker();
    root.current!.dataset.held = kind;
    release.current?.();
    const following = followPress(event, (move) => {
      const at = spot(move.clientX);
      if (!base) {
        if (Math.abs(move.clientX - event.clientX) < 2) return;
        // Taken on its way, it's held where it was going to be.
        base = kind === "both" ? view.goal : [view.from, view.to];
        view.grab();
        start = spot(event.clientX);
      }
      const by = at - start;
      const [first, last] = view.whole;
      if (kind === "both") view.hold(base[0] + by, base[1] + by);
      else if (kind === "from") view.hold(between(base[0] + by, first, base[1] - 1), base[1]);
      else view.hold(base[0], between(base[1] + by, base[0] + 1, last));
      speed.add(move.timeStamp, view.from);
    }, (up) => {
      release.current?.();
      release.current = null;
      if (!base) return;
      speed.add(up.timeStamp, view.from);
      view.release(kind === "both" && up.type === "pointerup" ? speed.velocity() : 0);
    });
    release.current = () => {
      following();
      if (root.current) delete root.current.dataset.held;
    };
  };
  const key = (event: KeyboardEvent<HTMLElement>, end: "from" | "to") => {
    const forward = turned.current ? -1 : 1;
    const [first, last] = view.whole;
    const width = view.goal[1] - view.goal[0];
    const by = { ArrowRight: forward, ArrowUp: 1, ArrowLeft: -forward, ArrowDown: -1, PageUp: 5, PageDown: -5 }[event.key];
    const [a, b] = view.goal;
    const at = event.key === "Home" ? first : event.key === "End" ? last : by === undefined ? null : (end === "from" ? a : b) + (by * width) / 20;
    if (at === null) return;
    event.preventDefault();
    event.stopPropagation();
    if (end === "from") view.go(between(at, first, b - width / 40), b, true);
    else view.go(a, between(at, a + width / 40, last), true);
  };
  const [first, last] = view.whole;
  return (
    <div ref={root} data-own-hands className={cn("bisel-strip relative touch-pan-y select-none", className)} style={{ height }} onPointerDown={press} onDoubleClick={() => view.home()}>
      <div ref={picture} aria-hidden className="absolute inset-0 overflow-clip rounded-[4px] bg-surface-2" />
      {(["from", "to"] as const).map((end) => (
        <span
          key={end}
          role="slider"
          tabIndex={0}
          data-end={end}
          aria-label={end === "from" ? from : to}
          aria-valuemin={first}
          aria-valuemax={last}
          aria-valuenow={end === "from" ? view.from : view.to}
          aria-valuetext={say(end === "from" ? view.from : view.to)}
          suppressHydrationWarning
          onKeyDown={(event) => key(event, end)}
          className="bisel-strip-grip raised focus-ring absolute top-1/2 left-0 cursor-ew-resize rounded-control before:absolute before:-inset-2 touch:before:-inset-x-3 touch:before:-inset-y-3"
        />
      ))}
    </div>
  );
}
