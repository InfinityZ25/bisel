/* What each thing sounds, shakes and shines like. All of it is an answer to something somebody did. */
import { burst, glowScreen, jolt, ripple, shakeScreen, sound, thump, touch } from "@bisel/react";

import type { Spot } from "./pose.js";

const METAL = "metal" as const;

/** Iron on iron. A small one clicks. A twenty-five shakes the room. */
export function plateLands(kg: number, hard: number, bench: Element | null, figure: Element | null) {
  const heavy = kg / 25;
  const loud = 0.35 + 0.65 * heavy * (0.6 + 0.4 * hard);
  sound("thud", { kit: METAL, pitch: 9 - heavy * 13, volume: loud, from: bench });
  sound("drop", { kit: METAL, pitch: 7 - heavy * 12, volume: 0.22 + 0.3 * heavy, delay: 12, from: bench });
  touch(heavy > 0.35 ? "thud" : "tap");
  thump(figure, { strength: 0.2 + heavy * 0.5 });
  if (heavy > 0.7) shakeScreen({ strength: 0.16 + 0.16 * heavy * hard, angle: 180 });
  else if (heavy > 0.3) jolt(bench, 180, { strength: heavy * 0.5 });
}
/** It scrapes along the sleeve and it's gone. */
export function plateGoes(kg: number, bench: Element | null) {
  sound("slide", { kit: METAL, pitch: 6 - (kg / 25) * 10, volume: 0.7, from: bench });
  sound("drop", { kit: METAL, pitch: 2 - (kg / 25) * 10, volume: 0.3, delay: 190, from: bench });
  touch("tick");
}
export function oneRep(count: number, bench: Element | null) {
  sound("detent", { kit: METAL, pitch: Math.min(12, count) - 6, volume: 0.8, from: bench });
  touch("tap");
}
/** The bar goes back in its hooks. */
export function setDone(weight: number, button: Element | null) {
  const heavy = Math.min(1, weight / 160);
  sound("thud", { kit: METAL, pitch: 3 - heavy * 9, volume: 0.5 + heavy * 0.4 });
  sound("on", { kit: METAL, pitch: -5, volume: 0.5, delay: 70 });
  touch("press");
  shakeScreen({ strength: 0.14 + heavy * 0.12, angle: -90 });
  thump(button, { strength: 0.3 });
}
/** Once in a few weeks, if it goes well. The whole room is in it, and then it's quiet and hot. */
export function recordFalls(at: Spot) {
  sound("boom", { kit: METAL, volume: 1 });
  sound("thud", { kit: METAL, pitch: -12, volume: 0.9, delay: 60 });
  sound("level", { kit: METAL, pitch: -7, volume: 0.75, delay: 420 });
  touch([70, 40, 120]);
  shakeScreen({ strength: 0.55, angle: -90, duration: 900 });
  glowScreen({ tone: "highlight", from: "bottom", strength: 0.6, duration: 2800 });
  ripple(at, { tone: "highlight", reach: 900, strength: 0.7 });
  // What's knocked off hot iron as it comes out, and what goes on rising from it.
  burst(at, { kind: "sparks", count: 46, power: 0.8, tones: ["highlight", "warn"] });
  [240, 900, 1900].forEach((wait, index) => setTimeout(() => !document.hidden && burst({ x: at.x, y: at.y + 30 }, { kind: "embers", count: 26 - index * 7, power: 0.5, angle: -90, spread: 100, tones: ["highlight", "warn"] }), wait));
}
/** One blow, and it's shut: low, near, and over. The room hardly notices. */
export function linkShuts(at: Spot) {
  sound("thud", { kit: METAL, pitch: -9, volume: 0.95 });
  sound("on", { kit: METAL, pitch: -12, volume: 0.6, delay: 8 });
  touch("thud");
  shakeScreen({ strength: 0.22, angle: 180, duration: 320 });
  burst(at, { kind: "sparks", count: 13, power: 0.42, angle: -90, spread: 150, tones: ["highlight", "warn"] });
}
/** Iron ticks as it cools: often at first, and then now and then. Gives back what stops it. */
export function cools(since: number, bench: Element | null): () => void {
  let timer: ReturnType<typeof setTimeout>;
  const next = () => {
    const gone = (Date.now() - since) / 1000;
    if (gone > 56) return;
    timer = setTimeout(() => {
      sound("tick", { kit: METAL, pitch: 4 + Math.random() * 9, volume: 0.1 + Math.random() * 0.14, from: bench });
      next();
    }, 900 + gone * 70 + Math.random() * 1600);
  };
  timer = setTimeout(next, 5000);
  return () => clearTimeout(timer);
}
export function lastSeconds(left: number) {
  sound("count", { kit: METAL, pitch: left === 1 ? 2 : 0, volume: 0.75 });
  touch("tick");
}
export function goNow() {
  sound("go", { kit: METAL, pitch: -3 });
  touch([40, 40, 80]);
  glowScreen({ tone: "accent", from: "top", strength: 0.7, duration: 1100 });
}
export function restNow() {
  sound("off", { kit: METAL, pitch: -5 });
  touch("tap");
}
export function wontGo(at: Element | null) {
  sound("bad", { kit: METAL, from: at });
  touch("bad");
  jolt(at, 90, { strength: 0.4 });
}
