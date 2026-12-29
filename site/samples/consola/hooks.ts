import { useAppearance } from "@bisel/react";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type WheelEvent } from "react";

export const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

const media = (query: string) => (listener: () => void) => {
  const list = matchMedia(query);
  list.addEventListener("change", listener);
  return () => list.removeEventListener("change", listener);
};
const [onFinger, onCalm, onDusk] = [media("(pointer: coarse)"), media("(prefers-reduced-motion: reduce)"), media("(prefers-color-scheme: dark)")];
export const useFinger = () => useSyncExternalStore(onFinger, () => matchMedia("(pointer: coarse)").matches, () => false);
export const useCalm = () => useSyncExternalStore(onCalm, () => matchMedia("(prefers-reduced-motion: reduce)").matches, () => false);

/** Whether it's dark, for what's painted by hand and not by the styles. */
export function useNight() {
  const [appearance] = useAppearance();
  const dusk = useSyncExternalStore(onDusk, () => matchMedia("(prefers-color-scheme: dark)").matches, () => false);
  return appearance === "system" ? dusk : appearance === "dark";
}

/** What something was a moment ago, once it has stopped changing: running along a row doesn't drag the whole room behind it. */
export function useSettled<T>(value: T, milliseconds: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    if (settled === value) return;
    const timer = setTimeout(() => setSettled(value), milliseconds);
    return () => clearTimeout(timer);
  }, [value, settled, milliseconds]);
  return settled;
}

/** A wheel, or two fingers on a pad: so far is one place, and no more than one at a time. */
export function useWheel(step: (by: -1 | 1) => void) {
  const far = useRef({ by: 0, at: 0 });
  return (event: WheelEvent) => {
    const { current } = far;
    const by = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (event.timeStamp - current.at > 200 || Math.sign(by) !== Math.sign(current.by)) current.by = 0;
    current.by += by;
    current.at = event.timeStamp;
    if (Math.abs(current.by) < 60) return;
    current.by = 0;
    step(by > 0 ? 1 : -1);
  };
}
