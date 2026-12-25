/* The spinet by its rules: where its keys are, and what somebody has played of a roll. No page and no sound in here. */
import type { Sizes } from "./shelf.js";
import type { Step } from "./tunes.js";

/* ---- The keys ---- */
const WHITES = [0, 2, 4, 5, 7, 9, 11];
const names = ["C", "C sharp", "D", "D sharp", "E", "F", "F sharp", "G", "G sharp", "A", "A sharp", "B"];
export const isBlack = (pitch: number) => !WHITES.includes(((pitch % 12) + 12) % 12);
/** What it's called aloud: the middle one is C 4. */
export const nameOf = (pitch: number) => `${names[pitch % 12]} ${Math.floor(pitch / 12) - 1}`;
/** The lowest and the highest there are. */
export const [LOWEST, HIGHEST] = [36, 96];

/** One key: where it begins and how wide it is, in white keys from the left. */
export type Key = { pitch: number; black: boolean; from: number; wide: number };
const BLACK = 0.6;
/** So many white keys in a row, from this one up, with the black ones between them. */
export function keysFrom(lowest: number, whites: number): Key[] {
  const all: Key[] = [];
  for (let pitch = lowest, white = 0; white < whites; pitch++) {
    if (isBlack(pitch)) {
      if (all.length) all.push({ pitch, black: true, from: white - BLACK / 2 + { 1: -0.09, 3: 0.09, 6: -0.12, 8: 0, 10: 0.12 }[pitch % 12]!, wide: BLACK });
    } else all.push({ pitch, black: false, from: white++, wide: 1 });
  }
  return all;
}
/** As many white keys as there's room for, each as wide as a finger wants it. */
export function keysIn(kind: Sizes["kind"], unit: number, width: number): { whites: number; wide: number } {
  const room = { wide: width - 48 - 40 * unit, tall: width - 14, low: width - 292 }[kind];
  const [fewest, most, least] = { wide: [10, 15, 46], tall: [8, 14, 44], low: [10, 12, 44] }[kind];
  const whites = Math.max(fewest, Math.min(most, Math.floor(room / least)));
  return { whites, wide: Math.min(kind === "tall" ? 60 : 64 * unit, Math.max(room, kind === "low" ? Math.min(width - 150, 440) : 0) / whites) };
}
/** Where a row of so many begins for these to be in the middle of it. */
export function startFor(low: number, high: number, whites: number): number {
  const count = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, step) => from + step).filter((pitch) => !isBlack(pitch)).length;
  let start = isBlack(low) ? low - 1 : low;
  const spare = whites - count(start, high + 1);
  for (let left = Math.max(0, Math.floor(spare / 2)); left && start > LOWEST; left--) do start--; while (isBlack(start));
  while (count(start, HIGHEST + 1) < whites) do start--; while (isBlack(start));
  return start;
}

/** Two rows of any keyboard, laid out as a piano is: the lower one is white. How far each is above the C it begins with. */
export const typed: Record<string, number> = { KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16, Quote: 17 };
export const letters = ["A", "W", "S", "E", "D", "F", "T", "G", "Y", "H", "U", "J", "K", "O", "L", "P", ";", "’"];

/** From this key, one further on. Along the row it's the next of its own colour, and up and down it's from white to black and back. null where there's nothing. */
export function beside(keys: readonly Key[], pitch: number, way: "left" | "right" | "up" | "down"): number | null {
  const now = keys.find((key) => key.pitch === pitch);
  if (!now) return keys[0]?.pitch ?? null;
  if (way === "up" || way === "down") {
    if (now.black === (way === "up")) return null;
    const middle = now.from + now.wide / 2;
    const others = keys.filter(({ black }) => black !== now.black);
    return others.length ? others.reduce((best, key) => (Math.abs(key.from + key.wide / 2 - middle) < Math.abs(best.from + best.wide / 2 - middle) ? key : best)).pitch : null;
  }
  const row = keys.filter(({ black }) => black === now.black);
  return row[row.indexOf(now) + (way === "right" ? 1 : -1)]?.pitch ?? null;
}

/* ---- The roll, which waits ---- */
export type Reading = {
  /** Which step is next. */
  step: number;
  /** What's down of it already, when it's more than one. */
  got: readonly number[];
  /** Something else was struck since the last one. */
  slipped: boolean;
  /** How many were right the first time. */
  clean: number;
};
export const beginReading = (): Reading => ({ step: 0, got: [], slipped: false, clean: 0 });
/** `part` is one of several, `again` one that has been struck already, and `done` was the last of all. */
export type How = "right" | "part" | "again" | "wrong" | "done";
export function read(reading: Reading, steps: readonly Step[], pitch: number): { reading: Reading; how: How } {
  const { pitches } = steps[reading.step] ?? { pitches: [] };
  if (!pitches.includes(pitch)) return { reading: { ...reading, slipped: true }, how: "wrong" };
  if (reading.got.includes(pitch)) return { reading, how: "again" };
  const got = [...reading.got, pitch];
  if (got.length < pitches.length) return { reading: { ...reading, got }, how: "part" };
  const step = reading.step + 1;
  return { reading: { step, got: [], slipped: false, clean: reading.clean + (reading.slipped ? 0 : 1) }, how: step === steps.length ? "done" : "right" };
}
/** Out of a hundred. All of it is only said of all of it. */
export const shareOf = ({ clean }: Reading, all: number) => Math.floor((clean / all) * 100);

/** Seconds to a beat: how fast somebody is going, by the last two they struck. A stop to look for a key isn't a tempo. */
export function paceBy(pace: number, first: number, beats: number, seconds: number): number {
  const now = seconds / beats;
  if (!(now > first * 0.45 && now < first * 2.4)) return pace;
  return Math.min(first * 1.9, Math.max(first * 0.6, pace + (now - pace) * 0.4));
}

/* ---- And without it ---- */
/** The first line has this many. */
export const FIRST = 3;
/** So many slips and it's over. */
export const SLIPS = 3;
export type Heart = { /** How many the line has now. */ long: number; reading: Reading; slips: number; /** The longest that was played to its end. */ best: number };
export const beginHeart = (): Heart => ({ long: FIRST, reading: beginReading(), slips: 0, best: 0 });
/** `round` is the end of a line, and the next has one more. `over` was one slip too many, `done` all there is. */
export function recall(heart: Heart, steps: readonly Step[], pitch: number): { heart: Heart; how: How | "round" | "over" } {
  const { reading, how } = read(heart.reading, steps.slice(0, heart.long), pitch);
  if (how === "wrong") {
    const slips = heart.slips + 1;
    return { heart: { ...heart, slips, reading: beginReading() }, how: slips === SLIPS ? "over" : "wrong" };
  }
  if (how !== "done") return { heart: { ...heart, reading }, how };
  const last = heart.long === steps.length;
  return { heart: { ...heart, best: heart.long, long: Math.min(steps.length, heart.long + 1), reading: beginReading() }, how: last ? "done" : "round" };
}
