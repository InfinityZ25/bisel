"use client";

import { useState, type CSSProperties, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { keyboardInitiated } from "../lib/modality.js";

import { useWords } from "./provider.js";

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

const stepsWords = { stepDone: say.stepDone };

/**
 * Where someone is in something with an order. Going on fills the line to the
 * next step and draws a tick on this one; going back takes them away again.
 */
export function Steps({ label, steps, current, vertical = false, onSelect, className }: StepsProps) {
  const t = useWords(stepsWords);
  // Several at once go one after another, from where it was.
  const [{ now: at, before }, setWent] = useState({ now: current, before: current });
  if (at !== current) setWent({ now: current, before: at });
  const wait = (index: number) => ({ "--turn": before < current ? Math.max(0, index - before) : Math.max(0, before - 1 - index) }) as CSSProperties;
  return (
    <ol aria-label={label} data-back={current < before || undefined} data-instant={keyboardInitiated() || undefined} className={cn("bisel-steps flex min-w-0", vertical ? "flex-col" : "items-start gap-2", className)}>
      {steps.map((step, index) => {
        const done = index < current;
        const now = index === current;
        const mark = (
          <span className="relative isolate grid size-6 shrink-0 place-items-center rounded-full bg-surface-3 text-caption font-semibold tabular-nums">
            <span aria-hidden className="bisel-step-now absolute inset-0 -z-1 rounded-full bg-accent-soft shadow-[inset_0_0_0_1.5px_var(--bisel-accent)]" />
            <span aria-hidden className="bisel-step-done raised-fill absolute inset-0 -z-1 rounded-full" />
            <span className={cn("bisel-step-number", now ? "text-accent-ink" : "text-ink-3")}>{index + 1}</span>
            <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className="bisel-step-tick icon-strong absolute inset-0 m-auto size-3.5 text-on-accent"><path pathLength="100" d="m4 12 5 5L20 6" /></svg>
          </span>
        );
        const words = (
          <span className={cn("min-w-0 pt-0.5", !vertical && !now && "max-sm:sr-only")}>
            <span className={cn("block text-small font-medium transition-colors duration-(--bisel-duration-base)", now ? "text-ink" : done ? "text-ink-2 group-hover/step:text-accent-ink" : "text-ink-3")}>{step.label}</span>
            {step.description && <span className="block text-caption text-ink-3">{step.description}</span>}
            {done && <span className="sr-only"> ({t.stepDone})</span>}
          </span>
        );
        const face = "flex min-w-0 items-start gap-2.5 text-start";
        const line = index < steps.length - 1 && <span aria-hidden data-down={vertical || undefined} className={cn("bisel-step-line overflow-clip rounded-full bg-line-strong after:block after:size-full after:rounded-full after:bg-accent", vertical ? "absolute start-[0.6875rem] top-7 bottom-1 w-0.5" : "mt-[0.6875rem] h-0.5 min-w-3 flex-1")} />;
        return (
          <li key={index} aria-current={now ? "step" : undefined} data-done={done || undefined} data-now={now || undefined} style={wait(index)} className={cn("min-w-0", vertical ? "relative pb-5 last:pb-0" : "flex items-start gap-2 not-last:flex-1")}>
            {vertical && line}
            {/* The same element whether it can be pressed or not, so its mark can change in front of you. */}
            {onSelect ? <button type="button" aria-disabled={!done || undefined} tabIndex={done ? 0 : -1} onClick={() => done && onSelect(index)} className={cn(face, "group/step focus-ring relative rounded-item", done ? "cursor-pointer before:absolute before:-inset-1.5 touch:before:-inset-2.5" : "cursor-default")}>{mark}{words}</button> : <span className={face}>{mark}{words}</span>}
            {!vertical && line}
          </li>
        );
      })}
    </ol>
  );
}
