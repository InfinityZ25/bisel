"use client";

import { useImperativeHandle, useRef, useState, type ComponentProps, type Ref } from "react";

import { cn } from "../lib/cn.js";
import { still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { useInstrument, zoneAt, type LampTone, type Zone } from "../lib/instruments.js";
import { numberFormat } from "../lib/intl.js";
import { prefersReducedMotion } from "../lib/spring.js";
import { between } from "../lib/steps.js";

import { useSettings } from "./provider.js";

export type LevelHandle = {
  /** Goes there without drawing the page again, as often as you like. */
  set: (value: number) => void;
};

export type LevelProps = Omit<ComponentProps<"div">, "ref" | "children" | "role"> & {
  ref?: Ref<LevelHandle>;
  /** What it's the level of. */
  label: string;
  value?: number;
  min?: number;
  max?: number;
  /** "lamps" lights whole ones, "bar" is smooth, and "steps" are lamps that get taller, as for a signal. */
  look?: "lamps" | "bar" | "steps";
  /** A column stands 11 rem high and a row is as wide as its place, unless you say otherwise. */
  orientation?: "vertical" | "horizontal";
  /** How many lamps there are. */
  lamps?: number;
  /** Stretches with a colour of their own: the last few in red. */
  zones?: readonly Zone[];
  tone?: LampTone;
  /** Leaves the highest lamp lit for a moment, or for so many milliseconds, before it falls. */
  peak?: boolean | number;
  /** How many seconds it takes to go from full to empty. Up it goes at once, whatever this is. */
  fall?: number;
  /** Writes the value, for screen readers. */
  format?: (value: number) => string;
};

const percent = (share: number) => `${Math.round(share * 10000) / 100}%`;

/**
 * How loud, how strong, how full: a column of lamps, or a bar. It rises at once
 * and falls slowly, so the eye can follow. For sound, give it a ref and call
 * `set` on every frame: nothing is drawn again, a window slides over lamps that
 * were lit all along. For how much of something is used, Meter says it better.
 */
export function Level({ ref, label, value, min = 0, max = 100, look = "lamps", orientation = look === "steps" ? "horizontal" : "vertical", lamps = look === "steps" ? 5 : 16, zones, tone = "accent", peak = false, fall = 1.1, format, className, ...props }: LevelProps) {
  const { locale } = useSettings();
  const say = format ?? ((each: number) => numberFormat(locale, { maximumFractionDigits: 1 }).format(each));
  const span = max - min || 1;
  const shareOf = (each: number) => between((each - min) / span, 0, 1);
  const toneAt = (share: number) => zoneAt(zones, min + share * span)?.tone ?? tone;
  const bar = look === "bar";
  /** A lamp is on or off, and comes on when the level is a good third of the way up it. */
  const lit = (share: number) => (bar ? share : Math.floor(share * lamps + 0.65) / lamps);
  /** Where the window stands for so much of it to be seen, and what's in it stands still. */
  const slide = (share: number, way = 1) => {
    const by = percent((1 - share) * way);
    return orientation === "vertical" ? `translateY(${by})` : `translateX(calc(${by} * var(--bisel-dir, 1) * -1))`;
  };

  const root = useRef<HTMLDivElement>(null);
  const [first] = useState(() => shareOf(value ?? min));
  const now = useRef(value ?? min);
  const at = useRef(first);
  const top = useRef({ at: first, left: 0, speed: 0 });
  const drawn = useRef([lit(first), lit(first)]);
  const spoken = useRef(0);
  const draw = () => {
    const [, light, spill, held] = [...(root.current?.firstElementChild?.children ?? [])] as HTMLElement[];
    const [share, highest] = [lit(at.current), lit(top.current.at)];
    if (light && share !== drawn.current[0]) {
      drawn.current[0] = share;
      light.style.transform = spill.style.transform = slide(share);
      (light.firstElementChild as HTMLElement).style.transform = slide(share, -1);
      spill.dataset.lamp = toneAt(share - 0.5 / lamps);
      spill.toggleAttribute("data-empty", share <= 0);
    }
    if (held && highest !== drawn.current[1]) {
      drawn.current[1] = highest;
      held.style.transform = slide(highest);
      held.dataset.lamp = toneAt(highest - 0.5 / lamps);
      held.toggleAttribute("data-empty", highest <= 0);
    }
  };
  const go = useInstrument(root, (seconds) => {
    const goal = shareOf(now.current);
    at.current = goal >= at.current || !fall || prefersReducedMotion() ? goal : Math.max(goal, at.current - seconds / fall);
    const high = top.current;
    if (at.current >= high.at || !peak) Object.assign(high, { at: at.current, left: peak === true ? 1.1 : Number(peak) / 1000, speed: 0 });
    else if ((high.left -= seconds) < 0) {
      // Let go of, it falls as a thing would.
      high.speed += seconds * 1.6;
      high.at = Math.max(at.current, high.at - high.speed * seconds);
    }
    draw();
    const more = at.current > goal || high.at > at.current;
    if (!more || (spoken.current += seconds) > 1) {
      spoken.current = 0;
      root.current?.setAttribute("aria-valuenow", String(between(now.current, min, max)));
      root.current?.setAttribute("aria-valuetext", say(now.current));
    }
    return more;
  }, () => {
    at.current = top.current.at = shareOf(now.current);
    draw();
  });
  useIsomorphicLayoutEffect(() => {
    if (value === undefined) return;
    now.current = value;
    if (still()) at.current = shareOf(value);
    go();
  }, [value, min, max]);
  useImperativeHandle(ref, () => ({
    set: (next) => {
      now.current = next;
      go();
    },
  }), [go]);

  const start = lit(first);
  const row = Array.from({ length: bar ? 0 : lamps }, (_, index) => <span key={index} data-lamp={toneAt((index + 0.5) / lamps)} style={look === "steps" ? { "--tall": percent((index + 2) / (lamps + 1)) } as React.CSSProperties : undefined} />);
  // A smooth bar goes from colour to colour through a sliver of both.
  const cuts = bar ? [...new Set([0, 1, ...(zones ?? []).flatMap((zone) => [shareOf(zone.from), shareOf(zone.to ?? max)])])].sort((one, other) => one - other) : [];
  const stretches = cuts.slice(1).map((to, index) => <span key={to} data-lamp={toneAt((cuts[index] + to) / 2)} style={{ flexGrow: to - cuts[index] }} />);
  return (
    <div
      ref={root}
      role="meter"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={between(value ?? min, min, max)}
      aria-valuetext={say(value ?? min)}
      {...props}
      data-look={look}
      data-orientation={orientation}
      className={cn("bisel-level", className)}
    >
      <span aria-hidden className="bisel-level-track" style={{ "--lamps": lamps } as React.CSSProperties}>
        <span className="bisel-level-row">{bar ? stretches : row}</span>
        <span className="bisel-level-light" style={{ transform: slide(start) }}><span className="bisel-level-row" style={{ transform: slide(start, -1) }}>{bar ? stretches : row}</span></span>
        <span className="bisel-level-spill" data-empty={start <= 0 || undefined} data-lamp={toneAt(start - 0.5 / lamps)} style={{ transform: slide(start) }} />
        {peak !== false && <span className="bisel-level-peak" data-empty={start <= 0 || undefined} data-lamp={toneAt(start - 0.5 / lamps)} style={{ transform: slide(start) }} />}
      </span>
    </div>
  );
}
