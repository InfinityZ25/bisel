"use client";

import { useRef, useState, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { Check } from "../lib/icons.js";
import { numberFormat } from "../lib/intl.js";
import { createSpring, type LiveSpring } from "../lib/spring.js";

import { Swap } from "./motion.js";
import { useSettings, useWords } from "./provider.js";
import { Ticker } from "./ticker.js";

export type ProgressProps = {
  label: ReactNode;
  /** Left out, it only says that something is moving. Given later, the moving piece becomes the bar. */
  value?: number;
  max?: number;
  /** Shows the label and the figure over the bar. */
  detailed?: boolean;
  /** Left as the accent, a full bar turns to good: it's done. The others say how things stand and stay as they are. */
  tone?: "accent" | "good" | "warn" | "bad";
  className?: string;
};

const fills = { accent: "bg-accent", good: "bg-good", warn: "bg-warn", bad: "bg-bad" };

const progressWords = { loading: say.loading, stepDone: say.stepDone };

/** How far along something is. For how much of something is used, a Meter says it better. */
export function Progress({ label, value, max = 100, detailed = false, tone = "accent", className }: ProgressProps) {
  const { locale } = useSettings();
  const t = useWords(progressWords);
  const share = value === undefined ? undefined : Math.min(1, Math.max(0, value / max));
  const done = share === 1 && tone === "accent";
  const figure = share === undefined ? t.loading : numberFormat(locale, { style: "percent" }).format(share);
  const says = done ? t.stepDone : figure;

  const root = useRef<HTMLDivElement>(null);
  const runner = useRef<HTMLDivElement>(null);
  const springs = useRef<{ from: LiveSpring; to: LiveSpring } | null>(null);
  const before = useRef(share);
  // Only the first render says where the bar is. After that its springs do.
  const [first] = useState(share);
  useIsomorphicLayoutEffect(() => {
    const element = root.current!;
    const spring = (name: string, at: number) => createSpring(at, (now) => element.style.setProperty(name, now.toFixed(4)), 0.0005);
    springs.current = { from: spring("--from", 0), to: spring("--to", first ?? 0) };
    const { from, to } = springs.current;
    return () => [from, to].forEach((each) => each.stop());
  }, []);
  useIsomorphicLayoutEffect(() => {
    const element = root.current;
    const was = before.current;
    before.current = share;
    if (!element || !springs.current || was === share) return;
    const { from, to } = springs.current;
    const move = still() ? (spring: LiveSpring, at: number) => spring.jump(at) : (spring: LiveSpring, at: number) => spring.to(at, { response: 0.42 });
    if (share === undefined) {
      // Off it goes at the end, and another sets out from the start.
      move(from, 1);
      move(to, 1);
      runner.current?.getAnimations().forEach((animation) => (animation.currentTime = 0));
      element.toggleAttribute("data-unknown", true);
      return;
    }
    if (was === undefined) {
      // The bar is made of the piece that was moving, from wherever it had got to.
      const [track, piece] = [element.getBoundingClientRect(), runner.current!.getBoundingClientRect()];
      const place = (x: number) => Math.min(1, Math.max(0, (getComputedStyle(element).direction === "rtl" ? track.right - x : x - track.left) / track.width));
      const ends = [place(piece.left), place(piece.right)].sort((a, b) => a - b);
      from.jump(ends[0]);
      to.jump(ends[1]);
      element.toggleAttribute("data-unknown", false);
    }
    move(from, 0);
    move(to, share);
  }, [share]);

  return (
    <div className={cn("min-w-0", className)}>
      {detailed && (
        <div className="mb-1.5 flex items-center justify-between gap-3 text-small">
          <span className="min-w-0 truncate text-ink-2">{label}</span>
          <span className="shrink-0 font-medium text-ink tabular-nums">
            {/* Held at the end, so the longer of the two spills over the label's side and not the page's. */}
            <Swap id={done ? "done" : share === undefined ? "unknown" : "figure"}>
              <span className={cn("flex items-center justify-end gap-1 whitespace-nowrap", done && "text-good")}>
                {done && <Check aria-hidden className="icon-strong size-3.5" />}
                {done || share === undefined ? says : <Ticker>{figure}</Ticker>}
              </span>
            </Swap>
          </span>
        </div>
      )}
      <div
        ref={root}
        role="progressbar"
        aria-label={typeof label === "string" ? label : undefined}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={share === undefined ? undefined : Math.round(share * 100)}
        aria-valuetext={says}
        data-unknown={first === undefined ? "" : undefined}
        className="bisel-progress relative h-1.5 overflow-clip rounded-full bg-surface-3 shadow-[inset_0_1px_1.5px_rgb(0_0_0/0.08)] forced-colors:border"
        style={{ "--from": 0, "--to": first ?? 0 } as React.CSSProperties}
      >
        <div className={cn("bisel-progress-bar absolute inset-0 transition-[background-color,opacity] duration-300 forced-colors:bg-[Highlight]", done ? "bg-good delay-200" : fills[tone])} />
        <div ref={runner} className={cn("bisel-progress-unknown absolute inset-y-0 start-0 rounded-full forced-colors:bg-[Highlight]", fills[tone])} />
      </div>
    </div>
  );
}
