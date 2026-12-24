import { useSyncExternalStore } from "react";

import { prefersReducedMotion } from "./spring.js";

/**
 * How much of everything that isn't looks: what an app does when something
 * happens in it. The app says when, and whoever uses it says how much. Each
 * goes from 0, which is none of it, to 1.
 */
export type Feel = {
  /** Off until someone turns it on: nobody likes a page that starts making noise. */
  sound: number;
  /** Things that shake, the whole screen among them. */
  shake: number;
  /** Light that comes up for a moment, on something or round the edge of the screen. */
  glow: number;
  /** Sparks, confetti and dust. */
  sparks: number;
  /** The phone's motor, where there is one and the browser lets us. */
  touch: number;
};

/** How much of each there is until someone says: all of it, and no sound. */
export const defaultFeel: Feel = { sound: 0, shake: 1, glow: 1, sparks: 1, touch: 1 };

const KEY = "bisel-feel";
let feel = defaultFeel;
let read = false;
const listeners = new Set<() => void>();

const within = (value: number) => Math.min(1, Math.max(0, value));
const kinds = Object.keys(defaultFeel) as (keyof Feel)[];

/** Takes what makes sense of it, wherever it comes from. */
const take = (part: Partial<Record<keyof Feel, unknown>>) => (feel = Object.fromEntries(kinds.map((kind) => [kind, Number.isFinite(part[kind]) ? within(part[kind] as number) : feel[kind]])) as Feel);
function recall(text: string | null) {
  try {
    take(JSON.parse(text ?? "{}"));
  } catch {
    // Not ours, or not whole.
  }
}

/** What it's set to. Kept in this browser between visits. */
export function getFeel(): Feel {
  if (!read && typeof window !== "undefined") {
    read = true;
    try {
      recall(localStorage.getItem(KEY));
    } catch {
      // Nowhere to keep it.
    }
    // Turned off in one tab, it's off in all of them.
    addEventListener("storage", (event) => {
      if (event.key !== KEY) return;
      recall(event.newValue);
      listeners.forEach((listener) => listener());
    });
  }
  return feel;
}

/** Changes some of it, for every visit. `keep: false` is for this page alone, as when an app comes with settings of its own. */
export function setFeel(part: Partial<Feel>, { keep = true }: { keep?: boolean } = {}) {
  getFeel();
  take(part);
  if (keep) {
    try {
      localStorage.setItem(KEY, JSON.stringify(feel));
    } catch {
      // It holds for this visit.
    }
  }
  listeners.forEach((listener) => listener());
}

export function onFeel(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** What it's set to, and what changes it. */
export function useFeel(): [Feel, typeof setFeel] {
  return [useSyncExternalStore(onFeel, getFeel, () => defaultFeel), setFeel];
}

/**
 * How much of one of them to do right now, from 0 to 1. Every effect asks this
 * first and does nothing at 0. Someone who asked for less motion gets no
 * shaking and no sparks, and still gets the light and the sound.
 */
export function feelOf(kind: keyof Feel): number {
  if (typeof document === "undefined" || document.hidden) return 0;
  if ((kind === "shake" || kind === "sparks") && prefersReducedMotion()) return 0;
  return getFeel()[kind];
}
