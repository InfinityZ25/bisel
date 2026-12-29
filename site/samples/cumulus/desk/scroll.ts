/* The way up to the window, for whatever's pressed further down and changes what's in it. */
import { animateSpring, keyboardInitiated, prefersReducedMotion } from "@bisel/react";

let scroller: HTMLElement | null = null;
export const scrollsIn = (element: HTMLElement | null) => void (scroller = element);

/** Goes up to it, unless most of it can be seen from here. A hand on the page has the last word. */
export function lookUp() {
  const [desk, glass] = [scroller, scroller?.querySelector(".cumulus-window")];
  if (!desk || !glass) return;
  const box = glass.getBoundingClientRect();
  if (box.top + box.height * 0.4 > desk.getBoundingClientRect().top) return;
  if (keyboardInitiated() || prefersReducedMotion()) return desk.scrollTo({ top: 0 });
  const over = new AbortController();
  const going = animateSpring(desk.scrollTop, 0, (top) => desk.scrollTo({ top }), { response: 0.5 });
  for (const hand of ["wheel", "pointerdown", "keydown"]) desk.addEventListener(hand, going.stop, { passive: true, signal: over.signal });
  void going.finished.then(() => over.abort());
}
