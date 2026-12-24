"use client";

import { useEffect, useRef, type ComponentProps, type CSSProperties, type RefObject } from "react";

import { cn } from "../lib/cn.js";
import { cornersOf } from "../lib/corners.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { useMergedRefs } from "../lib/refs.js";
import { onSize } from "../lib/size.js";
import { prefersReducedMotion } from "../lib/spring.js";
import { lampColor, type LightTone } from "../lib/tone.js";

export type BeamProps = Omit<ComponentProps<"span">, "children"> & {
  /** Runs once round each time this changes: something was sent, saved, or has begun here. */
  watch?: unknown;
  /** Goes round slowly for as long as something works. Say so in words as well: nobody has to see it. */
  working?: boolean;
  /** What set it off. The light starts from the point of the edge nearest to it. Without one, from the top. */
  from?: RefObject<Element | null>;
  tone?: LightTone;
};

type Point = { x: number; y: number };

/** The way round an edge, corners and all: points along it, and how far along each one is, from 0 to 1. */
export function wayRound(width: number, height: number, corners: number[]): (Point & { at: number })[] {
  const most = Math.min(width, height) / 2;
  const [a, b, c, d] = corners.map((each) => Math.min(each, most));
  const middles: [x: number, y: number, radius: number][] = [[width - b, b, b], [width - c, height - c, c], [d, height - d, d], [a, a, a]];
  const points: Point[] = [{ x: a, y: 0 }];
  middles.forEach(([x, y, radius], corner) => {
    const parts = radius ? 8 : 0;
    for (let part = 0; part <= parts; part++) {
      const turn = ((corner - 1 + (parts && part / parts)) * Math.PI) / 2;
      points.push({ x: x + radius * Math.cos(turn), y: y + radius * Math.sin(turn) });
    }
  });
  let gone = 0;
  const far = points.map((point, index) => (gone += index ? Math.hypot(point.x - points[index - 1].x, point.y - points[index - 1].y) : 0));
  return points.map((point, index) => ({ ...point, at: far[index] / gone }));
}

/** Where on the way round is nearest to a point, from 0 to 1. */
export function nearestOn(way: ReturnType<typeof wayRound>, { x, y }: Point): number {
  let best = { away: Number.POSITIVE_INFINITY, at: 0 };
  for (let index = 1; index < way.length; index++) {
    const [from, to] = [way[index - 1], way[index]];
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const share = Math.max(0, Math.min(1, ((x - from.x) * dx + (y - from.y) * dy) / (dx * dx + dy * dy || 1)));
    const away = Math.hypot(from.x + dx * share - x, from.y + dy * share - y);
    if (away < best.away) best = { away, at: from.at + (to.at - from.at) * share };
  }
  return best.at;
}

/** The same way as keyframes, set off from another point. Its time is its length, so the light goes at one speed along the sides and through the corners. */
function framesOf(way: ReturnType<typeof wayRound>, start: number): Keyframe[] {
  const on = way.findIndex((point) => point.at >= start);
  const [from, to] = [way[Math.max(0, on - 1)], way[on]];
  const share = to.at > from.at ? (start - from.at) / (to.at - from.at) : 0;
  const first = { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
  const frame = ({ x, y }: Point, offset: number) => ({ transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`, offset: Math.max(0, Math.min(1, offset)) });
  // The last point is the first again.
  const rest = [...way.slice(on), ...way.slice(1, on)].filter((point) => Math.abs(point.at - start) > 1e-6);
  return [frame(first, 0), ...rest.map((point) => frame(point, (point.at - start + 1) % 1 || 1)), frame(first, 1)];
}

/** One light and the ones that trail it: how far behind each is, in pixels. */
const TRAIL = [0, 12, 26, 42, 60, 80, 102];

/**
 * A point of light on an edge. Put it in whatever has the edge, which has to be
 * positioned: it takes its corners from there. It runs round once to show where
 * something started, or goes round while something works. It's an answer and
 * never a decoration: an edge with a light that always goes round is a page that
 * never lets go of whoever reads it.
 */
export function Beam({ watch, working = false, from, tone = "accent", className, style, ref, ...props }: BeamProps) {
  const root = useRef<HTMLSpanElement>(null);
  const run = useRef<((laps: number) => () => void) | null>(null);

  useIsomorphicLayoutEffect(() => {
    run.current = (laps) => {
      const element = root.current!;
      const lights = [...element.querySelectorAll<HTMLElement>("i")];
      const once = laps === 1;
      if (prefersReducedMotion()) {
        // All of the edge at once, and it goes nowhere.
        element.toggleAttribute("data-whole", true);
        const glow = element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: once ? 400 : 1600, iterations: once ? 2 : laps, direction: "alternate", easing: "ease-in-out" });
        void glow.finished.then(() => element.removeAttribute("data-whole"), () => {});
        return () => {
          glow.cancel();
          element.removeAttribute("data-whole");
        };
      }
      let running: Animation[] = [];
      let start: number | null = null;
      const stopAll = () => running.forEach((each) => each.cancel());
      const go = () => {
        const { width, height } = element.getBoundingClientRect();
        if (!width || !height) return;
        const box = getComputedStyle(element);
        // Drawn larger or smaller by whatever it's in, it still runs in its own pixels.
        const size = element.offsetWidth / width;
        const way = wayRound(width * size, height * size, cornersOf(box, width * size, height * size));
        const long = 2 * (width + height) * size;
        const cause = from?.current?.getBoundingClientRect();
        const { left, top } = element.getBoundingClientRect();
        start ??= cause ? nearestOn(way, { x: (cause.left + cause.width / 2 - left) * size, y: (cause.top + cause.height / 2 - top) * size }) : 0;
        const duration = once ? Math.min(1300, Math.max(700, long / 1.1)) : Math.min(7000, Math.max(2200, long / 0.3));
        const frames = framesOf(way, start);
        const been = running[0]?.currentTime as number | undefined;
        stopAll();
        running = lights.map((light) => {
          const behind = (Number(light.dataset.behind) / long) * duration;
          const moving = light.animate(frames, { duration, iterations: laps, delay: once ? behind : behind - duration, easing: "linear", fill: "backwards" });
          if (been && !once) moving.currentTime = been;
          return moving;
        });
        if (been !== undefined) return;
        const all = element.animate(once ? [{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.72 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], { duration: once ? duration + 90 : 400, fill: "forwards" });
        if (once) void all.finished.then(() => { stopAll(); all.cancel(); running = []; }, () => {});
        fade = all;
      };
      let fade: Animation | undefined;
      const unsize = onSize([element], () => () => {
        if (!once || !running.length) go();
      });
      return () => {
        unsize();
        if (!running.length) return;
        // Put out where it is.
        const last = element.animate([{ opacity: getComputedStyle(element).opacity }, { opacity: 0 }], { duration: 260 });
        fade?.cancel();
        const over = () => stopAll();
        last.finished.then(over, over);
      };
    };
    return () => void (run.current = null);
  }, [from]);

  useEffect(() => (working ? run.current?.(Number.POSITIVE_INFINITY) : undefined), [working]);
  const seen = useRef(watch);
  useEffect(() => {
    if (Object.is(seen.current, watch)) return;
    seen.current = watch;
    return run.current?.(1);
  }, [watch]);

  const lights = TRAIL.map((behind, index) => <i key={behind} data-behind={behind} style={{ "--k": 1 - index / TRAIL.length } as CSSProperties} />);
  return (
    <span ref={useMergedRefs(root, ref)} aria-hidden className={cn("bisel-beam", className)} style={{ "--lamp": lampColor(tone), ...style } as CSSProperties} {...props}>
      <span className="bisel-beam-line">{lights}</span>
      <span className="bisel-beam-bloom">{lights.slice(0, 3)}</span>
    </span>
  );
}
