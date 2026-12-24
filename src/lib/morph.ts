import { flushSync } from "react-dom";

import { keyboardInitiated } from "./modality.js";
import { pictured } from "./passing.js";
import { prefersReducedMotion } from "./spring.js";

/** The one that's on the page now. Another one ends it. */
let last: ViewTransition | null = null;

/**
 * Changes the page as one picture turning into the next. Give the same
 * view-transition-name to what is the same thing before and after, and it
 * travels; the rest cross-fades. A press ends it, and does what it was meant to.
 * From the keyboard, with reduced motion, or where the browser can't, the change
 * is simply made.
 */
export function morph(update: () => void): void {
  if (typeof document === "undefined" || !document.startViewTransition || prefersReducedMotion() || keyboardInitiated()) return update();
  const root = document.documentElement;
  root.setAttribute("data-bisel-morph", "");
  const transition = (last = pictured(() => flushSync(update)));
  const done = () => transition === last && root.removeAttribute("data-bisel-morph");
  transition.finished.then(done, done);
}
