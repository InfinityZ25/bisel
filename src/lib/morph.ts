import { flushSync } from "react-dom";

import { keyboardInitiated } from "./modality.js";
import { prefersReducedMotion } from "./spring.js";

/**
 * Changes the page as one picture turning into the next. Give the same
 * view-transition-name to what is the same thing before and after, and it
 * travels; the rest cross-fades. From the keyboard, with reduced motion, or
 * where the browser can't, the change is simply made.
 */
export function morph(update: () => void): void {
  if (typeof document === "undefined" || !document.startViewTransition || prefersReducedMotion() || keyboardInitiated()) return update();
  const root = document.documentElement;
  root.setAttribute("data-bisel-morph", "");
  const transition = document.startViewTransition(() => flushSync(update));
  const done = () => root.removeAttribute("data-bisel-morph");
  transition.finished.then(done, done);
}
