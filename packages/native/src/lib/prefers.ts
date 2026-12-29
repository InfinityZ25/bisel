import { useSyncExternalStore } from "react";
import { AccessibilityInfo, Platform } from "react-native";

import { browser } from "./browser";

/** What someone has asked their phone for. */
export type Prefers = {
  /** Nothing moves that needn't: a change fades. */
  reducedMotion: boolean;
  /** Stronger lines, and no faint ink. */
  moreContrast: boolean;
  /** Every letter a weight heavier. Only an iPhone says so: Android thickens them by itself. */
  boldText: boolean;
};

let now: Prefers = { reducedMotion: false, moreContrast: false, boldText: false };
const listeners = new Set<() => void>();
const learn = (part: Partial<Prefers>) => {
  if ((Object.keys(part) as (keyof Prefers)[]).every((name) => now[name] === part[name])) return;
  now = { ...now, ...part };
  listeners.forEach((listener) => listener());
};

type Asked = { name: keyof Prefers; ask: "isReduceMotionEnabled" | "isDarkerSystemColorsEnabled" | "isHighTextContrastEnabled" | "isBoldTextEnabled"; heard: "reduceMotionChanged" | "darkerSystemColorsChanged" | "highTextContrastChanged" | "boldTextChanged" };
/** Each system has its own, and asking one for another's throws. */
const asked: Asked[] = [
  { name: "reducedMotion", ask: "isReduceMotionEnabled", heard: "reduceMotionChanged" },
  Platform.OS === "ios" ? { name: "moreContrast", ask: "isDarkerSystemColorsEnabled", heard: "darkerSystemColorsChanged" } : { name: "moreContrast", ask: "isHighTextContrastEnabled", heard: "highTextContrastChanged" },
  ...(Platform.OS === "ios" ? [{ name: "boldText", ask: "isBoldTextEnabled", heard: "boldTextChanged" } as const] : []),
];

let listening = false;
/** Once, for the whole app, and from then on it's told. Reanimated's own useReducedMotion only knows how it was when the app started. */
function listen() {
  if (listening) return;
  listening = true;
  if (Platform.OS === "web") {
    for (const [name, query] of [["reducedMotion", "(prefers-reduced-motion: reduce)"], ["moreContrast", "(prefers-contrast: more)"]] as const) {
      const media = browser.matchMedia?.(query);
      if (!media) return;
      now = { ...now, [name]: media.matches };
      media.addEventListener("change", () => learn({ [name]: media.matches }));
    }
    return;
  }
  for (const { name, ask, heard } of asked) {
    // What this version hasn't got is a no.
    AccessibilityInfo[ask]?.().then((is) => learn({ [name]: is }), () => {});
    AccessibilityInfo.addEventListener(heard, (is: boolean) => learn({ [name]: is }));
  }
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const get = () => {
  listen();
  return now;
};
const plain = now;

/** What the phone says, before the app has its say. In a component, use usePrefers. */
export const useDevicePrefers = () => useSyncExternalStore(subscribe, get, () => plain);
