"use client";

import { useSyncExternalStore } from "react";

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

/** Switches light and dark in one frame and remembers it. "system" forgets the choice. */
export function setAppearance(appearance: Appearance): void {
  const root = document.documentElement;
  root.setAttribute("data-appearance-switching", "");
  if (appearance === "system") delete root.dataset.appearance;
  else root.dataset.appearance = appearance;
  try {
    if (appearance === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, appearance);
  } catch {
    // Private windows may refuse storage; the choice still holds for this page.
  }
  void root.offsetHeight;
  requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute("data-appearance-switching")));
  listeners.forEach((listener) => listener());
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
export function useAppearance(): [Appearance, (appearance: Appearance) => void] {
  return [useSyncExternalStore(subscribe, getAppearance, () => "system" as const), setAppearance];
}
