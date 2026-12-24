"use client";

import { useEffect, useRef, useState, type ComponentProps, type CSSProperties } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { useSteady } from "../lib/steady.js";
import type { LightTone } from "../lib/tone.js";

import { LitText } from "./lit-text.js";
import { useWords } from "./provider.js";
import { Ticker } from "./ticker.js";

export type CountdownProps = Omit<ComponentProps<"div">, "children"> & {
  /** How many seconds there are. A new number starts again. */
  from?: number;
  /** Or when it ends, as a date or in milliseconds. */
  until?: Date | number;
  /** Stops it where it is, and lets it go on. */
  running?: boolean;
  /** How many of the last seconds land one by one, each heavier than the one before. Until then it's a quiet figure. */
  urgent?: number;
  /** What it ends on: a word, or nothing. Left out, "Go". */
  go?: string | null;
  /** The colour of the figures. Left out, the accent, or from warm to red at the end of a long wait. */
  tone?: LightTone;
  /** Writes the seconds: 90 → "1:30". */
  format?: (seconds: number) => string;
  /** As each second lands, with how many are left: the moment for a sound, or to shake something. Those that went by in a tab nobody saw are left out. */
  onSecond?: (left: number) => void;
  /** As the last word lands. */
  onDone?: () => void;
};

/** How long a figure falls before it lands, in milliseconds. It sets off that much early, so it lands on the second. */
const FALL = 150;
const clock = (seconds: number) => (seconds < 60 ? String(seconds) : seconds < 3600 ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` : `${Math.floor(seconds / 3600)}:${String(Math.floor((seconds % 3600) / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`);
/** When someone who can't see it wants to know. */
const worth = new Set([3600, 1800, 600, 300, 60, 30, 10]);

const countdownWords = { go: say.go, timeLeft: say.timeLeft };

/**
 * Three, two, one, go, as large as the place it's in. Each figure lands on its
 * second with its weight, and drives the one before into the page. A longer wait
 * is a quiet figure until its last seconds. Give it a height. A screen reader
 * hears how long there is, a few of the marks on the way, and the end.
 */
export function Countdown({ from = 3, until, running = true, urgent = 5, go, tone, format = clock, onSecond, onDone, className, style, ...props }: CountdownProps) {
  const t = useWords(countdownWords);
  const last = go === undefined ? t.go : go;
  const end = until === undefined ? null : Number(until);
  /** The figure that's there, and the one it has just pushed out. null until the first. */
  const [shown, setShown] = useState<{ left: number; before: number | null; whole: number } | null>(null);
  /** What was left when it was stopped, and the last second there was a call for: letting it go on isn't another. */
  const kept = useRef<number | null>(null);
  const called = useRef<number | null>(null);
  const acts = useSteady({
    second: (left: number) => {
      if (called.current === left) return;
      called.current = left;
      if (left) onSecond?.(left);
      else onDone?.();
    },
  });

  useEffect(() => {
    kept.current = called.current = null;
    setShown(null);
  }, [from, end]);
  useEffect(() => {
    if (!running) return;
    const start = performance.now();
    const length = kept.current ?? (end === null ? from * 1000 : Math.max(0, end - Date.now()));
    // From a number, the first figure lands with the first moment. Until a time, on the seconds of that time.
    const over = start + length + (end === null && kept.current === null ? FALL : 0);
    let timers: number[] = [];
    const next = () => {
      const now = performance.now();
      const left = Math.max(0, Math.round((over - now - FALL) / 1000 + 0.499));
      const lands = Math.max(0, over - left * 1000 - now);
      setShown((before) => (before?.left === left ? before : { left, before: before?.left ?? null, whole: before?.whole ?? left }));
      timers = [window.setTimeout(() => acts.second(left), Math.min(FALL, lands))];
      if (left) timers.push(window.setTimeout(next, Math.max(16, over - (left - 1) * 1000 - FALL - now)));
    };
    next();
    return () => {
      timers.forEach(clearTimeout);
      kept.current = Math.max(0, over - performance.now());
    };
  }, [running, from, end, acts]);

  // What's left of a time isn't known until there's a clock to look at.
  const { left, before, whole } = shown ?? { left: from, before: null, whole: from };
  const known = shown || end === null;
  // Stopped before it began, even three is a quiet figure.
  const lands = left <= urgent && (running || shown !== null);
  const short = whole <= urgent;
  const says = (seconds: number) => (seconds ? format(seconds) : (last ?? ""));
  const colour = (seconds: number): LightTone => tone ?? (!seconds ? (short ? "good" : "accent") : short ? "accent" : seconds > urgent / 2 ? "warn" : "bad");
  const text = says(left);
  const figure = (seconds: number, leaving: boolean) => (
    <span key={seconds} data-leaving={leaving || undefined} className="bisel-count-figure" style={{ "--chars": Math.max(1.6, says(seconds).length), "--near": short || !seconds ? 1 : 1 - (seconds - 1) / urgent } as CSSProperties}>
      <LitText look="embossed" tone={colour(seconds)}>{says(seconds)}</LitText>
    </span>
  );
  return (
    <div role="timer" className={cn("bisel-count", className)} style={style} {...props}>
      <span className="sr-only">{known && text}</span>
      <div aria-hidden className="bisel-count-place">
        {lands ? shown && (
          <>
            {before !== null && before <= urgent && figure(before, true)}
            {(left > 0 || last) && <span key={`ring${left}`} className="bisel-count-ring" style={{ "--near": short ? 0.6 : 1 - (left - 1) / urgent } as CSSProperties} />}
            {(left > 0 || last) && figure(left, false)}
          </>
        ) : known && <span className="bisel-count-calm" style={{ "--chars": text.length } as CSSProperties}><Ticker>{text}</Ticker></span>}
      </div>
      <span role="status" className="sr-only">{!shown ? "" : !left ? (last ?? "") : left === whole || worth.has(left) ? t.timeLeft(left) : ""}</span>
    </div>
  );
}
