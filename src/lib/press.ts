import { useEffect, useRef } from "react";

/**
 * Follows the pointer of a press, wherever it goes, and no other. A press ends
 * by letting go or by the browser taking it away, to scroll for one: unless
 * that matters, both are `onUp`. It stops there by itself; to stop sooner, call
 * what it gives back.
 */
export function followPress(press: { pointerId: number }, onMove: (event: PointerEvent) => void, onUp: (event: PointerEvent) => void, onCancel = onUp) {
  const following = new AbortController();
  const hear = (event: PointerEvent) => {
    if (event.pointerId !== press.pointerId) return;
    if (event.type === "pointermove") return onMove(event);
    following.abort();
    (event.type === "pointerup" ? onUp : onCancel)(event);
  };
  for (const type of ["pointermove", "pointerup", "pointercancel"] as const) addEventListener(type, hear, following);
  return () => following.abort();
}

/** Where a component keeps what ends the press it's in the middle of. Should it leave the page before the hand lets go, that's done for it. */
export function useRelease() {
  const release = useRef<(() => void) | null>(null);
  useEffect(() => () => release.current?.(), []);
  return release;
}

/** The focus follows a hand without a ring, and without moving the page. */
export const focusByHand = (element: HTMLElement | null | undefined) => element?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
