/**
 * What a hand can be told. `tick` is a notch going by, `tap` something small
 * that has arrived, `press` a press worth feeling, `thud` something heavy at its
 * end, and the last three say how it went.
 */
export type TouchName = "tick" | "tap" | "press" | "thud" | "good" | "bad" | "warn";
/** What makes it felt: a few lines of the app's own round expo-haptics, or round anything else. */
export type Haptics = (name: TouchName) => void;

let engine: Haptics | null = null;
let latest = 0;

/** A motor that's asked every frame never stops, and says nothing. */
const REST = 24;

/**
 * Tells the hand. A plain function, for any handler of yours. Nothing happens
 * where it can't, or where it's been turned off, so it's never the only answer:
 * at a notch, at an end or when something is decided, and nowhere else.
 */
export function touch(name: TouchName) {
  const now = Date.now();
  // How it went is said even right after a tick.
  if (!engine || (now - latest < REST && (name === "tick" || name === "tap"))) return;
  latest = now;
  engine(name);
}

/** What the provider calls. null turns it off. */
export function setHaptics(next: Haptics | null) {
  engine = next;
}
