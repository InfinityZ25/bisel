"use client";

import { useRef, type ComponentProps, type PointerEvent } from "react";

import { swallowClick } from "../lib/click.js";
import { cn } from "../lib/cn.js";
import { both, isOff } from "../lib/events.js";
import { holdCursor, still } from "../lib/flip.js";
import { useInstrument, type LampTone } from "../lib/instruments.js";
import { followPress, useRelease } from "../lib/press.js";
import { useMergedRefs } from "../lib/refs.js";
import { prefersReducedMotion, rubberband } from "../lib/spring.js";

import { useField, useFormReset } from "./field.js";

/** A cord is this many points, held together by the lengths between them. */
const POINTS = 13;
const STEP = 1 / 180;
/** How far the end is pulled out before it clicks, and how far a hand can stretch it. */
const [CLICKS, MOST] = [13, 46];
/** Above the ceiling line there's nothing; this is the room to each side of where it hangs. */
const WIDE = 44;
const KNOB = 38;

type Point = { x: number; y: number; oldX: number; oldY: number };

const straight = (length: number): Point[] => Array.from({ length: POINTS }, (_, index) => {
  const y = (length * index) / (POINTS - 1);
  return { x: 0, y, oldX: 0, oldY: y };
});
const fixed = (value: number) => value.toFixed(2);
/** Through the middles of its lengths, so that it bends without a corner. */
const curveOf = (points: Point[]) => points.reduce((path, point, index) => {
  const next = points[index + 1];
  if (!index) return `M${fixed(point.x)} ${fixed(point.y)}`;
  return next ? `${path}Q${fixed(point.x)} ${fixed(point.y)} ${fixed((point.x + next.x) / 2)} ${fixed((point.y + next.y) / 2)}` : `${path}L${fixed(point.x)} ${fixed(point.y)}`;
}, "");
const leanOf = (points: Point[]) => {
  const [above, end] = [points[POINTS - 3], points[POINTS - 1]];
  return `translate(${fixed(end.x)} ${fixed(end.y)}) rotate(${fixed((Math.atan2(above.x - end.x, end.y - above.y) * 180) / Math.PI)}) scale(1.3)`;
};

export type PullCordProps = Omit<ComponentProps<"input">, "type" | "children"> & {
  onCheckedChange?: (checked: boolean) => void;
  /** Each time it clicks, whichever way. */
  onPull?: () => void;
  /** How far it hangs, in pixels, without its knob. */
  length?: number;
  /** The colour of the band on its knob. */
  tone?: LampTone;
  /** The little cap it comes out of. Leave it out where it hangs from something of yours: a lamp, a machine. */
  rose?: boolean;
};

/**
 * A cord to pull, that switches something on or off with a click: the light, for
 * one. It hangs, it swings when it's brushed against, and it can be pulled any
 * way you like. Hang it from an edge, so that it comes from somewhere.
 */
export function PullCord({ onCheckedChange, onPull, onChange, length = 140, tone = "accent", rose = true, className, style, ref, ...props }: PullCordProps) {
  const field = useField(props);
  const root = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const cord = useRef<Point[]>(null);
  const points = () => (cord.current ??= straight(length));
  /** Where the end is being held, from where it hangs. */
  const held = useRef<{ x: number; y: number } | null>(null);
  /** A tug that nobody's hand gives it: how much of it is left, in seconds. */
  const tug = useRef(0);
  const left = useRef(0);
  const long = useRef(length);
  const byHand = useRef(false);
  const release = useRelease();

  const draw = () => {
    const path = curveOf(points());
    const lean = leanOf(points());
    for (const element of root.current?.querySelectorAll("path[data-cord]") ?? []) element.setAttribute("d", path);
    for (const element of root.current?.querySelectorAll("g[data-knob]") ?? []) element.setAttribute("transform", lean);
  };
  const rest = () => {
    long.current = length;
    cord.current = straight(length);
    draw();
  };
  /** One small step of the world: it falls, it drags in the air, and then its lengths are put right. */
  const step = () => {
    const all = points();
    const end = all[POINTS - 1];
    // The less it swings the more its links hold it back, so that it hangs still in the end.
    const swing = Math.abs(end.x) + 43 * Math.abs(end.x - end.oldX);
    const drag = 0.992 - 0.02 / (1 + swing);
    for (const point of all) {
      const [x, y] = [point.x, point.y];
      point.x += (x - point.oldX) * drag;
      point.y += (y - point.oldY) * drag + 2600 * STEP * STEP;
      point.oldX = x;
      point.oldY = y;
    }
    const to = held.current ?? (tug.current > 0 ? { x: end.oldX, y: length + 18 * Math.sin((Math.PI * tug.current) / 0.16) } : null);
    tug.current -= STEP;
    // Pulled tight, it gives along the whole of its length. It takes that back in its own time, or it would be fired at the ceiling.
    long.current = Math.max(length, to ? Math.hypot(to.x, to.y) : 0, long.current - 300 * STEP);
    const each = long.current / (POINTS - 1);
    for (let round = 0; round < 14; round++) {
      if (to) [end.x, end.y] = [to.x, to.y];
      for (let i = 1; i < POINTS; i++) {
        const [a, b] = [all[i - 1], all[i]];
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        const far = Math.hypot(dx, dy) || 1;
        // The knob is the heavy end, and moves least.
        const [mine, theirs] = i === 1 ? [0, 1] : i === POINTS - 1 ? [0.8, 0.2] : [0.5, 0.5];
        const off = (far - each) / far;
        a.x += dx * off * mine;
        a.y += dy * off * mine;
        b.x -= dx * off * theirs;
        b.y -= dy * off * theirs;
      }
      [all[0].x, all[0].y] = [0, 0];
    }
  };
  const go = useInstrument(root, (seconds) => {
    for (left.current = Math.min(left.current + seconds, 0.05); left.current >= STEP; left.current -= STEP) step();
    draw();
    // Its links give a little under its own weight, so it's still about half a pixel lower than it was made, and it's left there.
    return Boolean(held.current) || tug.current > 0 || points().some((point, index) => Math.abs(point.x) > 0.2 || Math.hypot(point.x - point.oldX, point.y - point.oldY) > 0.03 || Math.abs(point.y - (length * index) / (POINTS - 1)) > 0.8);
  }, rest);

  useFormReset(input, () => {
    if (input.current) input.current.checked = props.checked ?? input.current.checked;
  });
  const click = () => {
    byHand.current = true;
    input.current?.click();
    byHand.current = false;
  };

  const onPointerDown = (event: PointerEvent<HTMLSpanElement>) => {
    if (event.button !== 0 || release.current || isOff(input.current) || !(event.target as Element).closest("input, [data-knob]")) return;
    const end = points()[POINTS - 1];
    const from = { x: end.x - event.clientX, y: end.y - event.clientY };
    const letGoCursor = holdCursor("grabbing");
    let moved = false;
    /** It clicks once, and not again until it's been let up. */
    let clicked = false;
    const onMove = (at: globalThis.PointerEvent) => {
      if (!moved && Math.hypot(at.clientX - event.clientX, at.clientY - event.clientY) < 4) return;
      moved = true;
      const [x, y] = [from.x + at.clientX, Math.max(from.y + at.clientY, -length * 0.4)];
      const far = Math.hypot(x, y) || 1;
      const over = Math.max(0, far - length);
      const drawn = over ? length + rubberband(over, MOST, 0.9) : far;
      held.current = { x: (x / far) * drawn, y: (y / far) * drawn };
      if (!clicked && drawn - length > CLICKS) {
        clicked = true;
        click();
      } else if (clicked && drawn - length < 3) clicked = false;
      if (prefersReducedMotion()) {
        // It's simply where it's held, and hangs straight again when it's let go.
        cord.current = straight(length).map((point) => ({ ...point, x: (held.current!.x * point.y) / length, y: (held.current!.y * point.y) / length }));
        draw();
      } else go();
    };
    const done = (cancelled: boolean) => {
      release.current = null;
      held.current = null;
      letGoCursor();
      unfollow();
      if (!moved && !cancelled) {
        click();
        if (!still()) tug.current = 0.16;
      }
      swallowClick();
      if (prefersReducedMotion()) rest();
      else go();
    };
    const unfollow = followPress(event, onMove, () => done(false), () => done(true));
    release.current = () => done(true);
  };

  const start = straight(length);
  const line = curveOf(start);
  const knob = (
    <>
      <path d="M-1.6 0h3.2v4h-3.2z" className="bisel-cord-neck" />
      <path d="M-3 4h6c.6 5 4.6 9 4.6 15a7.6 7.6 0 0 1-15.2 0c0-6 4-10 4.6-15z" className="bisel-cord-knob" />
    </>
  );
  return (
    <span
      ref={root}
      data-lamp={tone}
      data-disabled={field.disabled || undefined}
      className={cn("bisel-cord", className)}
      style={{ width: WIDE, height: length + KNOB, ...style }}
      onPointerDown={onPointerDown}
      onPointerMove={(event) => {
        // Brushed against, it goes along with the hand a little.
        if (event.pointerType !== "mouse" || held.current || prefersReducedMotion()) return;
        const box = root.current!.getBoundingClientRect();
        const [x, y] = [event.clientX - box.left - WIDE / 2, event.clientY - box.top];
        const nearest = points().reduce((best, each) => (Math.abs(each.y - y) < Math.abs(best.y - y) ? each : best));
        if (nearest === points()[0] || Math.abs(nearest.x - x) > 14) return;
        nearest.x += Math.max(-9, Math.min(event.movementX * 0.5, 9));
        go();
      }}
    >
      <input
        {...field}
        ref={useMergedRefs(input, ref)}
        type="checkbox"
        role="switch"
        onChange={both(onChange, (event) => {
          onPull?.();
          onCheckedChange?.(event.target.checked);
          if (byHand.current || still()) return;
          tug.current = 0.16;
          go();
        })}
        className="bisel-cord-input"
      />
      <svg aria-hidden viewBox={`${-WIDE / 2} 0 ${WIDE} ${length + KNOB}`}>
        <g className="bisel-cord-cast">
          <path data-cord d={line} />
          <g data-knob transform={leanOf(start)}>{knob}</g>
        </g>
        <path data-cord d={line} className="bisel-cord-thread" />
        <path data-cord d={line} className="bisel-cord-beads" />
        <path data-cord d={line} className="bisel-cord-shine" />
        <g data-knob transform={leanOf(start)}>
          {knob}
          <path d="M-6.9 16.4c-.4 1.7-.4 3.2.1 4.6h13.6c.5-1.4.5-2.9.1-4.6z" className="bisel-cord-band" />
          <path d="M-3.3 9.5c-1 2.5-2 5-2 8.5" className="bisel-cord-glint" />
        </g>
      </svg>
      {rose && <span aria-hidden className="bisel-cord-rose" />}
    </span>
  );
}
