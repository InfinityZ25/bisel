"use client";

import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "../lib/cn.js";

import type { Tone } from "./badge.js";
import { useBisel } from "./provider.js";

export type DeltaProps = {
  /** 0.12 for 12% more. */
  value: number;
  /** For things that are better when they fall, like complaints. */
  lowerIsBetter?: boolean;
  /** What it's compared with. */
  children?: ReactNode;
};

/** How much something changed. The arrow says which way and the colour whether that's good. */
export function Delta({ value, lowerIsBetter = false, children }: DeltaProps) {
  const { locale } = useBisel();
  const flat = Math.abs(value) < 0.0005;
  const good = lowerIsBetter ? value < 0 : value > 0;
  const Icon = flat ? ArrowRight : value > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex items-center gap-1 text-small text-ink-3">
      <span className={cn("inline-flex items-center gap-0.5 font-medium tabular-nums", flat ? "text-ink-2" : good ? "text-good" : "text-bad")}>
        <Icon aria-hidden className="icon-strong size-3.5" />
        {new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" }).format(flat ? 0 : value)}
      </span>
      {children}
    </span>
  );
}

const inks: Record<Tone, string> = { neutral: "text-ink", accent: "text-accent-ink", good: "text-good", warn: "text-warn", bad: "text-bad" };

export type StatProps = {
  label: ReactNode;
  value: ReactNode;
  /** Under the figure: a Delta, a period. */
  note?: ReactNode;
  /** At the end: a Sparkline, an icon. */
  aside?: ReactNode;
  /** Only when the figure itself is news. */
  tone?: Tone;
  /** Opens what the figure is made of. */
  href?: string;
  /** Marks the one the rest of the page is showing. */
  active?: boolean;
  onSelect?: () => void;
};

/** One figure and its name. */
export function Stat({ label, value, note, aside, tone = "neutral", href, active, onSelect }: StatProps) {
  const { Link } = useBisel();
  const face = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-small text-ink-3">{label}</span>
        <span className={cn("mt-0.5 block truncate text-heading font-semibold tabular-nums", inks[tone])}>{value}</span>
        {note && <span className="mt-0.5 block text-small text-ink-3">{note}</span>}
      </span>
      {aside && <span className="shrink-0 self-center text-ink-3">{aside}</span>}
    </>
  );
  const shape = cn("flex min-w-0 items-start gap-3 rounded-card p-4 text-start lifted", (href || onSelect) && "press-wide focus-ring cursor-pointer hover:bg-surface-2 active:bg-surface-3", active && "bg-accent-soft shadow-[0_0_0_1.5px_var(--bisel-accent)] hover:bg-accent-soft");
  if (href) return <Link href={href} aria-current={active ? "true" : undefined} className={shape}>{face}</Link>;
  if (onSelect) return <button type="button" aria-pressed={active ?? false} onClick={onSelect} className={shape}>{face}</button>;
  return <div className={shape}>{face}</div>;
}

/** Figures side by side while each keeps a usable width. */
export function StatGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-2.5", className)}>{children}</div>;
}
