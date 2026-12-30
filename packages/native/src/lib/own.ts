import { useCallback, useEffect, useRef, useState } from "react";

/**
 * A value that the app keeps, or that's kept here when it doesn't. Gives what it
 * is now and how to change it. The function stays the same one, so it can go to
 * a gesture without the gesture being made again.
 */
export function useOwn<Value>(value: Value | undefined, first: Value, onChange?: (value: Value) => void): [now: Value, change: (next: Value) => void] {
  const [own, setOwn] = useState(first);
  const latest = useRef(onChange);
  latest.current = onChange;
  const change = useCallback((next: Value) => {
    setOwn(next);
    latest.current?.(next);
  }, []);
  return [value === undefined ? own : value, change];
}

/** A function that's always the same one and does what the latest does. */
export function useSteady<Args extends unknown[]>(does: ((...args: Args) => void) | undefined): (...args: Args) => void {
  const latest = useRef(does);
  latest.current = does;
  return useCallback((...args: Args) => latest.current?.(...args), []);
}

/**
 * For what a hand has sent somewhere before the app has agreed to it: an app may
 * say no, or make something else of it, and then what's drawn and what is aren't
 * the same. Call what this gives back once it has arrived, with where it went.
 * If that isn't what stands by then, `back` is called.
 */
export function useAnswer<Value>(stands: Value, back: () => void): (went: Value) => void {
  const [asked, ask] = useState<{ went: Value } | null>(null);
  const latest = useRef(stands);
  latest.current = stands;
  const turn = useSteady(back);
  // Asked with a state, so that whatever the app has just been told is in it by then.
  useEffect(() => {
    if (asked && asked.went !== latest.current) turn();
  }, [asked, turn]);
  return useCallback((went: Value) => {
    if (went !== latest.current) ask({ went });
  }, []);
}
