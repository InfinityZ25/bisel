/* The language of the components, kept between pages and visits. */
import { useSyncExternalStore } from "react";

const KEY = "bisel-site-locale";
export const FIRST = "en-US";
const listeners = new Set<() => void>();
let locale: string | null = null;

export function getLocale(): string {
  if (locale === null) {
    try {
      locale = localStorage.getItem(KEY) ?? FIRST;
    } catch {
      locale = FIRST;
    }
  }
  return locale;
}
export function setLocale(next: string) {
  locale = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // It still holds for this visit.
  }
  listeners.forEach((listener) => listener());
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useLocale = () => useSyncExternalStore(subscribe, getLocale, () => FIRST);
