/* The visitor's own theme, kept between pages and visits. */
import { useSyncExternalStore } from "react";

export type Theme = { hue: number; chroma: number; radius: "999px" | "10px" | "5px"; locale: string };
export const defaults: Theme = { hue: 241, chroma: 0.11, radius: "999px", locale: "en-US" };
const KEY = "bisel-site-theme";

/** Runs before the first paint, so a saved theme never flashes. */
export const earlyScript = `try{var t=JSON.parse(localStorage.getItem("${KEY}")||"{}"),s=document.documentElement.style;if(t.hue!=null)s.setProperty("--bisel-hue",t.hue);if(t.chroma!=null)s.setProperty("--bisel-chroma",t.chroma);if(t.radius)s.setProperty("--bisel-radius-control",t.radius)}catch(e){}`;

let current = defaults;
let read = false;
const listeners = new Set<() => void>();
const get = () => {
  if (!read) {
    read = true;
    try {
      current = { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
    } catch {
      // Nothing saved, or nowhere to save it.
    }
  }
  return current;
};

export function setTheme(change: Partial<Theme>) {
  current = { ...get(), ...change };
  const style = document.documentElement.style;
  style.setProperty("--bisel-hue", String(current.hue));
  style.setProperty("--bisel-chroma", String(current.chroma));
  style.setProperty("--bisel-radius-control", current.radius);
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // It still holds for this visit.
  }
  listeners.forEach((listener) => listener());
}

export const useTheme = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    get,
    () => defaults,
  );
