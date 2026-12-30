"use client";

import { Children, useRef, useState, type ComponentProps, type HTMLAttributes, type ReactNode, type Ref } from "react";

import { cn } from "../lib/cn.js";
import { useQuiet } from "../lib/comings.js";
import { both } from "../lib/events.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { ArrowRight } from "../lib/icons.js";
import { numberFormat } from "../lib/intl.js";
import { useMergedRefs } from "../lib/refs.js";

import type { Tone } from "./badge.js";
import { useSettings } from "./provider.js";
import { Glide } from "./thumb.js";
import { Ticker } from "./ticker.js";

export type DeltaProps = {
  /** 0.12 for 12% more. */
  value: number;
  /** For things that are better when they fall, like complaints. */
  lowerIsBetter?: boolean;
  /** What it's compared with. */
  children?: ReactNode;
};

/** How much something changed. The arrow says which way, and turns when that does; the colour says whether it's good. */
export function Delta({ value, lowerIsBetter = false, children }: DeltaProps) {
  const { locale } = useSettings();
  const flat = Math.abs(value) < 0.0005;
  const good = lowerIsBetter ? value < 0 : value > 0;
  const way = flat ? 0 : value > 0 ? -45 : 45;
  const quiet = useQuiet(String(way));
  return (
    <span className="inline-flex items-center gap-1 text-small text-ink-3">
      <span className={cn("inline-flex items-center gap-0.5 font-medium tabular-nums transition-colors duration-200", flat ? "text-ink-2" : good ? "text-good" : "text-bad")}>
        <ArrowRight aria-hidden data-instant={quiet || undefined} className="bisel-way icon-strong size-3.5 shrink-0" style={{ "--turn": `${way}deg` } as React.CSSProperties} />
        <Ticker>{numberFormat(locale, { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" }).format(flat ? 0 : value)}</Ticker>
      </span>
      {children}
    </span>
  );
}

const inks: Record<Tone, string> = { neutral: "text-ink", accent: "text-accent-ink", highlight: "text-highlight-ink", good: "text-good", warn: "text-warn", bad: "text-bad" };

export type StatProps = Omit<HTMLAttributes<HTMLElement>, "children" | "onSelect"> & {
  label: ReactNode;
  /** Text or a number rolls to its new value when it changes. Anything else is shown as it is. */
  value: ReactNode;
  /** Turns the rolling off, for a value that's a word or a date. */
  ticker?: boolean;
  /** Under the figure: a Delta, a period. */
  note?: ReactNode;
  /** At the end: a Sparkline, an icon. */
  aside?: ReactNode;
  /** Only when the figure itself is news. */
  tone?: Tone;
  /** Opens what the figure is made of. */
  href?: string;
  /** Marks the one the rest of the page is showing. In a StatGrid the mark slides from one to the next. */
  active?: boolean;
  onSelect?: () => void;
  className?: string;
  /** The whole figure: a link, a button or neither. */
  ref?: Ref<HTMLElement>;
};

/* The surface and what it says sink together, with room for the grid's selection to pass between them. */
const press = "transition-[scale,background-color] duration-(--bisel-duration-press) ease-settle";
const sinks = "motion-safe:group-active/stat:scale-(--bisel-press-wide)";

/** One figure and its name. */
export function Stat({ label, value, ticker = true, note, aside, tone = "neutral", href, active, onSelect, onClick, className, ref, ...props }: StatProps) {
  const { Link } = useSettings();
  const pressed = Boolean(href || onSelect);
  const face = (
    <>
      <span aria-hidden className={cn("absolute inset-0 rounded-card lifted", press, active && "not-in-data-thumb:bg-accent-soft not-in-data-thumb:shadow-[0_0_0_2px_var(--bisel-accent)]", pressed && [sinks, !active && "group-hover/stat:bg-surface-2 group-active/stat:bg-surface-3"])} />
      <span className={cn("relative z-2 flex min-w-0 flex-1 items-start gap-3 p-4", press, pressed && sinks)}>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-small text-ink-3">{label}</span>
          {/* What doesn't fit is cut off, and that would cut the blur of a Veil as well. So the cut is further out, and the figure where it was. */}
          <span className={cn("-mx-3 -mt-1 -mb-1.5 block truncate px-3 py-1.5 text-heading font-semibold tabular-nums transition-colors duration-200", inks[tone])}>{ticker && (typeof value === "string" || typeof value === "number") ? <Ticker>{value}</Ticker> : value}</span>
          {note && <span className="mt-0.5 block text-small text-ink-3">{note}</span>}
        </span>
        {aside && <span className="shrink-0 self-center text-ink-3">{aside}</span>}
      </span>
    </>
  );
  const shape = cn("group/stat relative flex min-w-0 rounded-card text-start", pressed && "focus-ring cursor-pointer select-none", className);
  if (href) return <Link ref={ref as Ref<HTMLAnchorElement>} href={href} aria-current={active ? "true" : undefined} data-selected={active || undefined} onClick={onClick} className={shape} {...props}>{face}</Link>;
  if (onSelect) return <button ref={ref as Ref<HTMLButtonElement>} type="button" aria-pressed={active ?? false} data-selected={active || undefined} onClick={both(onClick, () => onSelect())} className={shape} {...props}>{face}</button>;
  return <div ref={ref as Ref<HTMLDivElement>} data-selected={active || undefined} onClick={onClick} className={shape} {...props}>{face}</div>;
}

/* Four that don't fit side by side go two and two, as two do on a phone: three with one under them looks like a mistake. */
const sides = "grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))]";
const pairs = "grid-cols-[repeat(auto-fit,minmax(max(min(100%,11rem,max(10rem,50%_-_0.3125rem)),min(50%_-_0.3125rem,(45.875rem_-_100%)*999)),1fr))]";

/** Figures side by side while each keeps a usable width. */
export function StatGrid({ children, className, ref, ...props }: ComponentProps<"div">) {
  const root = useRef<HTMLDivElement>(null);
  const [chosen, setChosen] = useState<Element | null>(null);
  useIsomorphicLayoutEffect(() => setChosen(root.current?.querySelector("[data-selected]") ?? null));
  return (
    <div ref={useMergedRefs(root, ref)} className={cn("relative isolate grid gap-2.5", [2, 4].includes(Children.count(children)) ? pairs : sides, className)} {...props}>
      {/* It passes over the cards and under what they say. Most grids choose nothing, and have none. */}
      {chosen && <Glide watch={chosen} className="z-1 rounded-card bg-accent-soft shadow-[0_0_0_2px_var(--bisel-accent)]" />}
      {children}
    </div>
  );
}
