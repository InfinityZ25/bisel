"use client";

import { Check } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "../lib/cn.js";

import { useBisel } from "./provider.js";

export type Step = { label: ReactNode; description?: ReactNode };
export type StepsProps = {
  /** What the steps lead to. */
  label: string;
  steps: Step[];
  /** The one being done, from 0. Past the last, everything is done. */
  current: number;
  /** Down the side, with room for a description each. */
  vertical?: boolean;
  /** Lets someone go back to a step already done. */
  onSelect?: (index: number) => void;
  className?: string;
};

/** Where someone is in something with an order. */
export function Steps({ label, steps, current, vertical = false, onSelect, className }: StepsProps) {
  const { t } = useBisel();
  return (
    <ol aria-label={label} className={cn("flex min-w-0", vertical ? "flex-col" : "items-start gap-2", className)}>
      {steps.map((step, index) => {
        const done = index < current;
        const now = index === current;
        const mark = (
          <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-caption font-semibold tabular-nums transition-colors duration-(--bisel-duration-base)", done ? "raised-fill text-on-accent" : now ? "bg-accent-soft text-accent-ink shadow-[inset_0_0_0_1.5px_var(--bisel-accent)]" : "bg-surface-3 text-ink-3")}>
            {done ? <Check aria-hidden className="icon-strong size-3.5" /> : index + 1}
          </span>
        );
        const words = (
          <span className={cn("min-w-0", !vertical && !now && "max-sm:sr-only")}>
            <span className={cn("block text-small font-medium", now ? "text-ink" : done ? "text-ink-2" : "text-ink-3")}>{step.label}</span>
            {step.description && <span className="block text-caption text-ink-3">{step.description}</span>}
            {done && <span className="sr-only"> ({t.stepDone})</span>}
          </span>
        );
        const face = "flex min-w-0 items-start gap-2.5 text-start [&>span:last-child]:pt-0.5";
        return (
          <li key={index} aria-current={now ? "step" : undefined} className={cn("min-w-0", vertical ? "relative pb-5 last:pb-0" : "flex items-start gap-2 not-last:flex-1")}>
            {vertical && index < steps.length - 1 && <span aria-hidden className={cn("absolute start-3 top-7 bottom-1 w-px -translate-x-1/2", done ? "bg-accent" : "bg-line-strong")} />}
            {onSelect && done ? <button type="button" onClick={() => onSelect(index)} className={cn(face, "focus-ring cursor-pointer rounded-item hover:[&_span]:text-accent-ink [&>span:first-child]:text-on-accent!")}>{mark}{words}</button> : <span className={face}>{mark}{words}</span>}
            {!vertical && index < steps.length - 1 && <span aria-hidden className={cn("mt-3 h-px min-w-3 flex-1", done ? "bg-accent" : "bg-line-strong")} />}
          </li>
        );
      })}
    </ol>
  );
}
