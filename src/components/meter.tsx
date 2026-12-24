"use client";

import { useId, useRef, useState, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { useComings, useQuiet } from "../lib/comings.js";
import { still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { numberFormat } from "../lib/intl.js";
import { arcPath, pack } from "../lib/ring.js";
import { onSize } from "../lib/size.js";
import { createSpring, type LiveSpring } from "../lib/spring.js";

import { useSettings } from "./provider.js";
import { Ticker } from "./ticker.js";

export type MeterTone = "accent" | "muted" | "estimate" | "highlight" | "third" | "good" | "warn" | "bad";
export type MeterPart = {
  label: string;
  value: number;
  /** Left out, the parts take the two colours for data in order, then the same two hatched. The last three are for states. */
  tone?: MeterTone;
};

export type MeterProps = {
  /** What is being measured. */
  label: string;
  /** How much, when it's one thing. */
  value?: number;
  /** How much of each, when it's several that share the same room. */
  parts?: MeterPart[];
  /** All there is room for. */
  max?: number;
  /** A mark on the way that shouldn't be passed. Past it, a single value turns to bad. */
  limit?: number;
  tone?: MeterTone;
  format?: (value: number) => string;
  /** Shows the name and the figure, and with several parts a list of them. */
  detailed?: boolean;
  shape?: "bar" | "ring";
  /** How wide a ring is, in pixels. */
  size?: number;
  /** In the middle of a ring. A function is given the part being pointed at, or null. */
  children?: ReactNode | ((part: MeterPart | null) => ReactNode);
  className?: string;
};

type Ink = MeterTone | "echo";
const order: Ink[] = ["accent", "muted", "estimate", "echo"];

const hatched: Partial<Record<Ink, string>> = { estimate: "accent", echo: "muted" };

const RAIL = 2;

/**
 * How much of something there is, or is used, out of what there's room for: a
 * shelf, a budget, a battery. For work that will finish, use Progress.
 */
export function Meter({ label, value, parts, max = 100, limit, tone, format, detailed = false, shape = "bar", size = 128, children, className }: MeterProps) {
  const { locale } = useSettings();
  const id = useId();
  const say = format ?? ((amount: number) => numberFormat(locale, { style: "percent", maximumFractionDigits: 1 }).format(max > 0 ? amount / max : 0));
  const single = !parts;
  const given: MeterPart[] = parts ?? [{ label, value: value ?? 0, tone }];
  const total = given.reduce((sum, part) => sum + part.value, 0);
  const passed = limit !== undefined && total > limit;
  const [at, setAt] = useState<string | null>(null);
  const quiet = useQuiet(given.map((part) => `${part.label}:${part.value}`).join("\n"));
  const items = given.map((part, index) => ({ key: single ? "" : part.label, ...part, ink: (single && passed ? "bad" : (part.tone ?? order[index] ?? "echo")) as Ink, share: max > 0 ? Math.min(1, Math.max(0, part.value / max)) : 0 }));
  const shown = useComings(items, quiet, 700);

  const ring = shape === "ring";
  const thick = Math.round(Math.max(8, size * 0.085));
  const middle = size / 2 - thick / 2 - RAIL - 0.5;
  const root = useRef<HTMLDivElement>(null);
  const springs = useRef(new Map<string, LiveSpring>());

  /** Everything that depends on how full each part is right now. */
  const face = (shares: number[], length: number) => {
    const places = pack(shares, length, { least: ring ? thick : 8, closed: ring && shares.reduce((sum, share) => sum + share, 0) > 0.9995 });
    const filled = places.filter((place) => place.to > place.from);
    const [first, last] = [filled[0], filled[filled.length - 1]];
    return places.map((place) => {
      // The two outer ends are as round as the rail. In a ring they square up as they come to meet.
      const round = ring ? Math.min(thick / 2, Math.max(filled.length > 1 ? 2 : 0, (length - (last?.to ?? 0)) * 0.7)) : 4;
      return { ...place, start: place === first ? round : 2, end: place === last ? round : 2 };
    });
  };
  const around = 2 * Math.PI * middle;
  const drawRing = (place: ReturnType<typeof face>[number]) => arcPath(place.from, place.to, middle, thick * Math.min(1, (place.to - place.from) / Math.min(6, thick)), place.start, place.end);
  const atFirst = ring ? face(shown.map((part) => (part.leaving ? 0 : part.share)), around) : [];

  /** How long the rail is. Asked when it changes and not as it moves: with a page full of them that would lay it out again for each. */
  const long = useRef(0);
  /** Works out where everything is, and gives back what draws it. */
  const draw = useRef((): void | (() => void) => {});
  useIsomorphicLayoutEffect(() => {
    draw.current = () => {
      const element = root.current;
      if (!element) return;
      const drawn = [...element.querySelectorAll<HTMLElement | SVGElement>("[data-part]")];
      const shares = drawn.map((part) => springs.current.get(part.dataset.part!)?.value ?? 0);
      const places = face(shares, ring ? around : long.current);
      return () => drawn.forEach((part, index) => {
        const place = places[index];
        if (ring) return part.setAttribute("d", drawRing(place));
        part.style.setProperty("--from", `${place.from.toFixed(2)}px`);
        part.style.setProperty("--to", `${place.to.toFixed(2)}px`);
        part.style.setProperty("--start", `${place.start}px`);
        part.style.setProperty("--end", `${place.end}px`);
      });
    };
  });
  const goals = shown.map((part) => `${part.key}:${part.leaving ? 0 : part.share}`).join("\n");
  useIsomorphicLayoutEffect(() => {
    const live = springs.current;
    const begun = live.size > 0;
    const names = new Set(shown.map((part) => part.key));
    for (const [key, spring] of live) if (!names.has(key)) { spring.stop(); live.delete(key); }
    for (const part of shown) {
      const goal = part.leaving ? 0 : part.share;
      // Drawn together, once a frame, by whichever of them moved.
      if (!live.has(part.key)) live.set(part.key, createSpring(begun && !quiet ? 0 : goal, () => draw.current()?.(), 0.0004));
      const spring = live.get(part.key)!;
      if (spring.target === goal) continue;
      if (still()) spring.jump(goal);
      else spring.to(goal, { response: 0.42 });
    }
    // At first it's drawn once its size has come in.
    if (begun) draw.current()?.();
  }, [goals, size, shape]);
  useIsomorphicLayoutEffect(() => {
    const element = root.current!;
    const stop = onSize([element], () => {
      long.current = element.clientWidth - RAIL * 2;
      return draw.current();
    });
    const live = springs.current;
    return () => {
      stop();
      live.forEach((spring) => spring.stop());
      live.clear();
    };
  }, []);

  const point = (key: string | null) => (single ? {} : { onPointerEnter: () => setAt(key), onPointerLeave: () => setAt(null) });
  const part = items.find((each) => each.key === at) ?? null;
  const words = single ? say(total) : `${say(total)}: ${given.map((each) => `${each.label} ${say(each.value)}`).join(", ")}`;
  const measure = <meter aria-label={label} aria-valuetext={words} min={0} max={max} high={limit} value={Math.min(max, total)} className="absolute inset-0 size-full opacity-0">{words}</meter>;
  const before = shown.map((_, index) => shown.slice(0, index).reduce((sum, each) => sum + (each.leaving ? 0 : each.share), 0) * 100);

  return (
    <div className={cn("bisel-meter min-w-0", ring ? "inline-grid justify-items-center gap-4" : "grid grid-cols-1 gap-2", className)} data-at={part ? "" : undefined}>
      {detailed && !ring && (
        <div aria-hidden className="flex items-center justify-between gap-3 text-small">
          <span className="min-w-0 truncate text-ink-2">{label}</span>
          <span className={cn("shrink-0 font-medium tabular-nums transition-colors duration-200", passed ? "text-bad" : "text-ink")}><Ticker>{say(total)}</Ticker></span>
        </div>
      )}
      {ring ? (
        <div ref={root} className="relative grid place-items-center" style={{ width: size, height: size }}>
          {measure}
          <svg aria-hidden viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`} className="pointer-events-none absolute inset-0 size-full">
            <defs>
              {["accent", "muted"].map((ink) => (
                <pattern key={ink} id={`${id}${ink}`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect width="5" height="5" className={ink === "accent" ? "fill-chart-3" : "fill-surface-3"} />
                  <rect width="1.75" height="5" className={ink === "accent" ? "fill-chart-1" : "fill-chart-2"} />
                </pattern>
              ))}
            </defs>
            <circle r={middle} fill="none" className="stroke-surface-3" style={{ strokeWidth: thick + RAIL * 2 }} />
            {[1, -1].map((side) => <circle key={side} r={middle + side * (thick / 2 + RAIL)} fill="none" className="bisel-meter-edge" />)}
            {shown.map((each, index) => (
              <path key={each.key} data-part={each.key} data-ink={each.ink} data-on={each.key === at || undefined} d={drawRing(atFirst[index])} style={hatched[each.ink] ? { fill: `url("#${id}${hatched[each.ink]}")` } : undefined} className="bisel-meter-part pointer-events-auto" {...point(each.key)} />
            ))}
            {limit !== undefined && <line y1={-middle - thick / 2 - RAIL - 0.5} y2={-middle + thick / 2 + RAIL + 0.5} transform={`rotate(${(limit / max) * 360})`} className="bisel-meter-limit" />}
          </svg>
          <div aria-hidden className="relative max-w-[62%] min-w-0 text-center text-small text-ink-2">
            {typeof children === "function" ? children(part) : (children ?? <span className={cn("font-semibold text-ink", size < 104 ? "text-body" : "text-heading")}><Ticker>{say(part?.value ?? total)}</Ticker></span>)}
          </div>
        </div>
      ) : (
        <div className="relative">
          <div ref={root} className="bisel-meter-rail relative h-3 rounded-full bg-surface-3">
            {measure}
            <div aria-hidden className="absolute rtl:-scale-x-100" style={{ inset: RAIL }}>
              {shown.map((each, index) => (
                <span key={each.key} data-part={each.key} data-ink={each.ink} data-on={each.key === at || undefined} className="bisel-meter-part absolute inset-0" style={{ "--from": `${before[index]}%`, "--to": `${before[index] + (each.leaving ? 0 : each.share * 100)}%` } as React.CSSProperties} {...point(each.key)} />
              ))}
            </div>
          </div>
          {limit !== undefined && <span aria-hidden className="absolute -inset-y-0.75 w-0.5 -translate-x-1/2 rounded-full bg-ink outline-2 outline-surface rtl:translate-x-1/2" style={{ insetInlineStart: `${(limit / max) * 100}%` }} />}
        </div>
      )}
      {detailed && !single && (
        <ul aria-hidden className={cn("flex flex-wrap gap-x-4 gap-y-1 text-small text-ink-2", ring && "justify-center")}>
          {items.map((each) => (
            <li key={each.key} className={cn("inline-flex min-w-0 items-center gap-1.5 transition-opacity duration-150", part && each.key !== at && "opacity-50")} {...point(each.key)}>
              <span className="bisel-meter-key size-2.5 shrink-0 rounded-[3px]" data-ink={each.ink} />
              <span className="min-w-0 truncate">{each.label}</span>
              <span className="font-medium text-ink tabular-nums"><Ticker>{say(each.value)}</Ticker></span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
