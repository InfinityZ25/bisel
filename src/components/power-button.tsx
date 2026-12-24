"use client";

import { useRef, type ComponentProps, type CSSProperties, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { underLamp } from "../lib/lamp.js";
import { useMergedRefs } from "../lib/refs.js";
import { prefersReducedMotion } from "../lib/spring.js";
import { lampColor, type LightTone } from "../lib/tone.js";

import { useWords } from "./provider.js";

export type PowerButtonProps = Omit<ComponentProps<"button">, "children" | "type" | "aria-label"> & {
  /** What it turns on: "Compressor". It's read aloud, and stays the same whatever the state. */
  label: string;
  /** Off, on its way, or on. On its way it can't be pressed, and keeps the focus. */
  state?: "off" | "working" | "on";
  /** The colour of its ring. */
  tone?: LightTone;
  /** Across, in pixels: from 56 to 240. */
  size?: number;
  /** What's cut in its face, when it isn't the sign for power: an icon, or a word as short as "Start". */
  children?: ReactNode;
};

const powerButtonWords = { loading: say.loading };

/**
 * The one big thing on a screen. A cap turned on a lathe, whose glint follows
 * the light in your hand, in a ring that wakes as you come near, runs round
 * while it's working and holds steady when it's on. One to a screen, for what
 * the screen is for.
 */
export function PowerButton({ label, state = "off", tone = "accent", size = 128, disabled, onClick, className, style, children, ref, ...props }: PowerButtonProps) {
  const t = useWords(powerButtonWords);
  const button = useRef<HTMLButtonElement>(null);
  const face = useRef<HTMLSpanElement>(null);
  const wake = useRef<HTMLSpanElement>(null);
  const run = useRef<HTMLSpanElement>(null);
  const angle = useRef(0);
  const working = state === "working";

  useIsomorphicLayoutEffect(() => underLamp(button.current!, ({ x, y, near, width, height }) => {
    const [across, down] = [x - width / 2, y - height / 2];
    // Right over the middle there's no way it comes from, and it stays as it was.
    if (Math.hypot(across, down) > width * 0.06) angle.current = (Math.atan2(across, -down) * 180) / Math.PI;
    face.current!.style.rotate = wake.current!.style.rotate = `${angle.current.toFixed(1)}deg`;
    wake.current!.style.opacity = near.toFixed(3);
  }, { reach: Math.max(120, size) }), [size]);

  // The light sets off from where the hand left it.
  useIsomorphicLayoutEffect(() => {
    if (!working || prefersReducedMotion()) return;
    const round = run.current!.animate({ rotate: [`${angle.current}deg`, `${angle.current + 360}deg`] }, { duration: 1300, iterations: Infinity });
    return () => {
      // And it goes on for as long as it takes to fade.
      setTimeout(() => round.cancel(), 400);
    };
  }, [working]);

  return (
    <button
      ref={useMergedRefs(button, ref)}
      type="button"
      aria-label={label}
      aria-pressed={state === "on"}
      aria-busy={working || undefined}
      aria-disabled={working || undefined}
      disabled={disabled}
      data-state={state}
      onClick={(event) => {
        if (working) event.preventDefault();
        else onClick?.(event);
      }}
      className={cn("bisel-power focus-ring", className)}
      style={{ "--power": `${Math.min(240, Math.max(56, size))}px`, "--power-tone": lampColor(tone), ...style } as CSSProperties}
      {...props}
    >
      <span aria-hidden className="bisel-power-ring">
        <span ref={wake} className="bisel-power-wake" />
        <span ref={run} className="bisel-power-run" />
        <span className="bisel-power-lit" />
      </span>
      <span aria-hidden className="bisel-power-cap">
        <span className="bisel-power-face"><span ref={face} /></span>
        <span className="bisel-power-sign">
          {children ?? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M12 3v9M18 6.9a8 8 0 1 1-12 0" /></svg>}
        </span>
      </span>
      <span role="status" className="sr-only">{working ? t.loading : ""}</span>
    </button>
  );
}
