import { useEffect, useRef, useState, type RefObject } from "react";

import { askMove } from "./canvas.js";

/*
 * Who draws when. The market moves hundreds of times a second and nobody can
 * read that, so each part of the desk says how often it wants to be drawn, and
 * the dear ones take turns: never more than two of them in a frame. That's
 * what keeps sixty frames a second with everything open.
 */

type Beat = { draw: () => void; every: number; heavy: boolean; due: number; seen: boolean };
const beats = new Set<Beat>();
/** Has everything drawn once more as soon as there's room, though the market stands still. */
let asked = false;
/**
 * How many times slower than they'd like, from 1 to 4. A machine that's late
 * with its frames gets fewer figures a second and not fewer frames: what's
 * under a hand has to follow it, and nobody reads the figures that are left out.
 */
let strain = 1;
let before = 0;

export function drawBeats(now: number) {
  const gap = now - before;
  before = now;
  if (gap < 400) strain = gap > 24 ? Math.min(4, strain * 1.15) : Math.max(1, strain * 0.994);
  let heavies = 0;
  // Whoever has waited longest is first.
  for (const beat of [...beats].sort((one, other) => one.due - other.due)) {
    if (!beat.seen || beat.due > now || (beat.heavy && heavies === 2)) continue;
    if (beat.heavy) heavies += 1;
    // Not quite as often each time, or those of a kind would all fall in the same frame.
    beat.due = now + beat.every * strain * (0.9 + Math.random() * 0.2);
    try {
      beat.draw();
    } catch (error) {
      reportError(error);
    }
  }
}
/** Draws whoever is due, though the market may be standing still. */
function drawNow() {
  if (asked) return;
  asked = true;
  askMove((_, now) => {
    asked = false;
    drawBeats(now);
    // Those that had to let two others go first.
    if ([...beats].some((beat) => beat.seen && beat.due === 0)) queueMicrotask(drawNow);
  });
}
/** Something's different by somebody's hand: everyone is due now. */
export function nudge() {
  for (const beat of beats) beat.due = 0;
  drawNow();
}

/** Draws so often while the market runs, and once whenever something's changed. Not while it's out of view. */
export function useBeat(draw: () => void, { every = 120, heavy = false, within }: { every?: number; heavy?: boolean; within?: RefObject<Element | null> } = {}) {
  const latest = useRef(draw);
  useEffect(() => {
    latest.current = draw;
  });
  useEffect(() => {
    // It may have come after the market stood still, with nobody left to tell it the time.
    const beat: Beat = { draw: () => latest.current(), every, heavy, due: 0, seen: true };
    beats.add(beat);
    drawNow();
    const element = within?.current;
    const seer = element && new IntersectionObserver(([entry]) => {
      beat.seen = entry.isIntersecting;
      if (beat.seen) {
        beat.due = 0;
        drawNow();
      }
    });
    if (element && seer) seer.observe(element);
    return () => {
      beats.delete(beat);
      seer?.disconnect();
    };
  }, [every, heavy]);
}

/** Something about the market, for words that React draws: looked at so often, and drawn again only when it's another. */
export function useSeen<T>(read: () => T, every = 250, depends: readonly unknown[] = []): T {
  const [seen, setSeen] = useState(read);
  const known = useRef(JSON.stringify(seen));
  const look = () => {
    const now = read();
    const text = JSON.stringify(now);
    if (text === known.current) return;
    known.current = text;
    setSeen(() => now);
  };
  useBeat(look, { every });
  useEffect(look, depends);
  return seen;
}
