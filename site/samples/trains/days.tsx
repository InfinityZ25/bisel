/* The days around the chosen one, with the lowest fare of each. The chosen day stays in the middle and the days slide under it. */
import { cn, createSpring, formatDate, holdCursor, IconButton, type LiveSpring, project, rubberband, still, useSettings, velocityTracker } from "@bisel/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";

import { daysTo, lastDay, lowest, money, now, shift, type TownId } from "./data.js";

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;
const last = daysTo(lastDay);
const AROUND = 9;

export function Days({ from, to, date, onChange }: { from: TownId; to: TownId; date: string; onChange: (date: string) => void }) {
  const { locale } = useSettings();
  const chosen = daysTo(date);
  const track = useRef<HTMLDivElement>(null);
  const spring = useRef<LiveSpring | null>(null);
  const release = useRef<(() => void) | null>(null);
  // The days that are drawn: the ones in view and a few on either side.
  const [middle, setMiddle] = useState(chosen);
  useBeforePaint(() => {
    const made = createSpring(chosen, (at) => {
      track.current?.style.setProperty("--at", at.toFixed(4));
      setMiddle((old) => (Math.abs(old - at) > 3 ? Math.round(at) : old));
    }, 0.001);
    spring.current = made;
    return () => {
      release.current?.();
      made.stop();
    };
  }, []);
  useBeforePaint(() => {
    if (!spring.current || release.current || spring.current.target === chosen) return;
    if (still()) spring.current.jump(chosen);
    else spring.current.to(chosen, { response: 0.4 });
  }, [chosen]);

  const choose = (index: number) => index >= 0 && index <= last && onChange(shift(now.date, index));
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || release.current || !spring.current) return;
    const strip = event.currentTarget;
    const cell = strip.querySelector<HTMLElement>("[role=radio]")!.offsetWidth;
    const start = event.clientX;
    const begin = spring.current.value;
    const speed = velocityTracker();
    let caught = false;
    let letGoCursor: (() => void) | null = null;
    if (spring.current.velocity !== 0) spring.current.jump(begin);
    const onMove = (moved: globalThis.PointerEvent) => {
      if (moved.pointerId !== event.pointerId) return;
      const gone = moved.clientX - start;
      if (!caught) {
        if (Math.abs(gone) < 5) return;
        caught = true;
        letGoCursor = holdCursor("grabbing");
      }
      speed.add(moved.timeStamp, moved.clientX);
      const raw = begin - gone / cell;
      const inside = Math.max(0, Math.min(last, raw));
      spring.current!.jump(inside + rubberband((raw - inside) * cell, 200) / cell);
    };
    const end = (up?: globalThis.PointerEvent) => {
      release.current = null;
      letGoCursor?.();
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onUp);
      if (!caught) return spring.current!.to(chosen);
      if (up) {
        speed.add(up.timeStamp, up.clientX);
        addEventListener("click", (click) => (click.preventDefault(), click.stopPropagation()), { capture: true, once: true, signal: AbortSignal.timeout(60) });
      }
      const thrown = speed.velocity();
      const goal = Math.max(0, Math.min(last, Math.round(spring.current!.value - project(thrown, 0.994) / cell)));
      spring.current!.to(goal, { response: 0.42, velocity: -thrown / cell });
      choose(goal);
    };
    const onUp = (up: globalThis.PointerEvent) => up.pointerId === event.pointerId && end(up.type === "pointerup" ? up : undefined);
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onUp);
    release.current = () => end();
  };

  const shown = Array.from({ length: AROUND * 2 + 1 }, (_, index) => middle - AROUND + index).filter((index) => index >= 0 && index <= last);
  const fares = new Map(shown.map((index) => [index, lowest(from, to, shift(now.date, index))]));
  const near = [...fares].filter(([index]) => Math.abs(index - chosen) < 8).flatMap(([, fare]) => fare ?? []);
  const [least, most] = [Math.min(...near), Math.max(...near)];
  return (
    <div className="flex items-center gap-1">
      <IconButton label="The day before" disabled={chosen <= 0} onClick={() => choose(chosen - 1)}><ChevronLeft aria-hidden /></IconButton>
      <div
        role="radiogroup"
        aria-label="Day, with the lowest fare"
        onPointerDown={onPointerDown}
        onKeyDown={(event) => {
          const to = { ArrowLeft: chosen - 1, ArrowUp: chosen - 1, ArrowRight: chosen + 1, ArrowDown: chosen + 1, PageUp: chosen - 7, PageDown: chosen + 7, Home: 0, End: last }[event.key];
          if (to === undefined) return;
          event.preventDefault();
          const next = Math.max(0, Math.min(last, to));
          choose(next);
          requestAnimationFrame(() => track.current?.querySelector<HTMLElement>(`[data-day="${next}"]`)?.focus({ preventScroll: true }));
        }}
        className="relative isolate h-19 min-w-0 flex-1 cursor-grab touch-pan-y overflow-hidden select-none [--cell:4.75rem] [mask-image:linear-gradient(90deg,transparent,#000_3rem,#000_calc(100%-3rem),transparent)] sm:[--cell:6rem]"
      >
        <span aria-hidden className="raised absolute start-1/2 top-1 bottom-1 -z-1 ms-[calc(var(--cell)/-2+2px)] w-[calc(var(--cell)-4px)] rounded-card" />
        <div ref={track} className="absolute inset-y-1 start-1/2 translate-x-[calc((var(--at)+0.5)*var(--cell)*-1)]" style={{ "--at": chosen } as React.CSSProperties}>
          {shown.map((index) => {
            const day = shift(now.date, index);
            const fare = fares.get(index) ?? null;
            const on = index === chosen;
            return (
              <button
                key={index}
                type="button"
                role="radio"
                data-day={index}
                aria-checked={on}
                tabIndex={on ? 0 : -1}
                aria-label={`${formatDate(day, locale, { weekday: "long", day: "numeric", month: "long" })}, ${fare === null ? "no trains left" : `from ${money(fare)}`}`}
                onClick={() => choose(index)}
                className="focus-ring-inset absolute inset-y-0 grid w-(--cell) cursor-[inherit] content-center justify-items-center gap-0.5 rounded-card pb-2"
                style={{ insetInlineStart: `calc(${index} * var(--cell))` }}
              >
                <span className={cn("text-caption whitespace-nowrap", on ? "font-medium text-ink" : "text-ink-3")}>{formatDate(day, locale, { weekday: "short" })} {formatDate(day, locale, { day: "numeric" })}</span>
                <span className={cn("text-body tabular-nums", on ? "font-semibold text-ink" : fare === least ? "font-semibold text-ink-2" : "text-ink-2")}>{fare === null ? "None left" : money(fare)}</span>
                <span aria-hidden className={cn("absolute bottom-2 h-[3px] w-8 origin-center rounded-full transition-[scale,background-color] duration-(--bisel-duration-base)", on ? "bg-accent" : "bg-line-strong")} style={{ scale: `${fare === null ? 0 : (0.2 + 0.8 * ((fare - least) / (most - least || 1))).toFixed(2)} 1` }} />
              </button>
            );
          })}
        </div>
      </div>
      <IconButton label="The day after" disabled={chosen >= last} onClick={() => choose(chosen + 1)}><ChevronRight aria-hidden /></IconButton>
    </div>
  );
}
