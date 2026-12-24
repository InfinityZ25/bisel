"use client";

import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

import { keyboardInitiated } from "./modality.js";
import { prefersReducedMotion } from "./spring.js";

export type Appearance = "system" | "light" | "dark";

const KEY = "bisel-appearance";
const listeners = new Set<() => void>();

/**
 * Applies a saved choice before the first paint. Put it in the head:
 * <script dangerouslySetInnerHTML={{ __html: appearanceScript }} />
 */
export const appearanceScript = `try{var a=localStorage.getItem("${KEY}");if(a==="light"||a==="dark")document.documentElement.dataset.appearance=a}catch(e){}`;

export function getAppearance(): Appearance {
  const chosen = typeof document === "undefined" ? undefined : document.documentElement.dataset.appearance;
  return chosen === "light" || chosen === "dark" ? chosen : "system";
}

const looksDark = (appearance: Appearance) => appearance === "dark" || (appearance === "system" && matchMedia("(prefers-color-scheme: dark)").matches);

/**
 * Switches light and dark and remembers it. "system" forgets the choice. Given
 * where it was pressed, the new one spreads over the page from there. From the
 * keyboard, or where the browser can't, it switches in one frame.
 */
export function setAppearance(appearance: Appearance, from?: Element | null): void {
  const root = document.documentElement;
  const before = getAppearance();
  const apply = () => {
    root.setAttribute("data-appearance-switching", "");
    if (appearance === "system") delete root.dataset.appearance;
    else root.dataset.appearance = appearance;
    void root.offsetHeight;
    requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute("data-appearance-switching")));
    listeners.forEach((listener) => listener());
  };
  try {
    if (appearance === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, appearance);
  } catch {
    // Private windows may refuse storage; the choice still holds for this page.
  }
  if (!from || !document.startViewTransition || keyboardInitiated() || looksDark(before) === looksDark(appearance)) return apply();

  const box = from.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  // While it lasts nothing else on the page is a picture of its own, or it would be left out of the circle.
  root.setAttribute("data-bisel-spreading", "");
  const transition = document.startViewTransition(() => flushSync(apply));
  if (!prefersReducedMotion())
    transition.ready.then(
      () => root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] }, { duration: 520, easing: "cubic-bezier(0.4, 0, 0.1, 1)", pseudoElement: "::view-transition-new(root)" }),
      () => {},
    );
  const done = () => root.removeAttribute("data-bisel-spreading");
  transition.finished.then(done, done);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab changed it.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY) return;
    const value = event.newValue;
    if (value === "light" || value === "dark") document.documentElement.dataset.appearance = value;
    else delete document.documentElement.dataset.appearance;
    listeners.forEach((each) => each());
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The current choice and how to change it. On the server it is always "system". */
export function useAppearance(): [Appearance, typeof setAppearance] {
  return [useSyncExternalStore(subscribe, getAppearance, () => "system" as const), setAppearance];
}
