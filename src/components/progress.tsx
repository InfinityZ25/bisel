"use client";

import type { ReactNode } from "react";

import { cn } from "../lib/cn.js";

import { useBisel } from "./provider.js";

export type ProgressProps = {
  label: ReactNode;
  /** Left out, it only says that something is moving. */
  value?: number;
  max?: number;
  /** Shows the label and the figure over the bar. */
  detailed?: boolean;
  tone?: "accent" | "good" | "warn" | "bad";
  className?: string;
};

const fills = { accent: "bg-accent", good: "bg-good", warn: "bg-warn", bad: "bg-bad" };

/** How far along something is. */
export function Progress({ label, value, max = 100, detailed = false, tone = "accent", className }: ProgressProps) {
  const { locale, t } = useBisel();
  const share = value === undefined ? undefined : Math.min(1, Math.max(0, value / max));
  const says = share === undefined ? t.loading : new Intl.NumberFormat(locale, { style: "percent" }).format(share);
  return (
    <div className={cn("min-w-0", className)}>
      {detailed && (
        <div className="mb-1.5 flex items-baseline justify-between gap-3 text-small">
          <span className="min-w-0 truncate text-ink-2">{label}</span>
          <span className="shrink-0 font-medium text-ink tabular-nums">{says}</span>
        </div>
      )}
      <div role="progressbar" aria-label={typeof label === "string" ? label : undefined} aria-valuemin={0} aria-valuemax={100} aria-valuenow={share === undefined ? undefined : Math.round(share * 100)} aria-valuetext={says} className="h-1.5 overflow-hidden rounded-full bg-surface-3 shadow-[inset_0_1px_1.5px_rgb(0_0_0/0.08)] forced-colors:border">
        <div className={cn("h-full rounded-full transition-[width] duration-(--bisel-duration-spring) ease-settle forced-colors:bg-[Highlight]", fills[tone], share === undefined && "bisel-progress-unknown w-2/5")} style={share === undefined ? undefined : { width: `${share * 100}%` }} />
      </div>
    </div>
  );
}
