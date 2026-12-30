import { useRef, useState, type RefObject } from "react";

import { useIsomorphicLayoutEffect } from "./floating.js";

/** What a lamp or a stretch of a scale means, by its colour. */
export type LampTone = "accent" | "highlight" | "third" | "good" | "warn" | "bad";
/** A stretch of the scale with a colour of its own. Left open, it goes on to the next one or to the end. */
export type Zone = { from: number; to?: number; tone: LampTone };

/** Moves something on by so many seconds, and says whether it has further to go. */
export type Step = (seconds: number) => boolean;

/*
 * One frame loop for every instrument on the page: twenty needles are one
 * callback, not twenty. It stops when the last of them has come to rest.
 */
const running = new Set<Step>();
let frame = 0;
let last = 0;
function tick(now: number) {
  // A long frame is a hitch, and what moves carries on from where it was last seen.
  const seconds = Math.min(0.064, Math.max(0, (now - last) / 1000));
  last = now;
  for (const step of running) if (!step(seconds)) running.delete(step);
  frame = running.size ? requestAnimationFrame(tick) : 0;
}
/** Has a step called on every frame until it says it's done. Asked again meanwhile, nothing changes. */
function run(step: Step) {
  running.add(step);
  if (frame) return;
  last = performance.now();
  frame = requestAnimationFrame(tick);
}

export type Moving = { at: number; speed: number };

/** Pulls something with mass towards a place, for so many seconds. In Apple's terms, as in spring.ts, but with no loop of its own. */
export function spring(it: Moving, to: number, seconds: number, response: number, damping = 1) {
  const stiffness = ((2 * Math.PI) / response) ** 2;
  const friction = (4 * Math.PI * damping) / response;
  // In small steps, so a dropped frame can't throw it.
  for (let left = seconds; left > 0; left -= 1 / 240) {
    const step = Math.min(left, 1 / 240);
    it.speed += (-stiffness * (it.at - to) - friction * it.speed) * step;
    it.at += it.speed * step;
  }
}

const told = new WeakMap<Element, (seen: boolean) => void>();
// A callback made inside watch can keep the first instrument alive for the life of the page.
const visible: IntersectionObserverCallback = (entries) => entries.forEach((each) => told.get(each.target)?.(each.isIntersecting));
let observer: IntersectionObserver | null = null;

/**
 * Something that moves by itself for as long as it has to, and only while it's
 * in view. `step` moves it on and says whether there's more; `place` puts it
 * where it's going without being seen to. Returns what sets it going, which
 * stays the same. What nobody sees needn't move.
 */
export function useInstrument(root: RefObject<Element | null>, step: Step, place: () => void = () => {}): () => void {
  const latest = useRef({ step, place });
  useIsomorphicLayoutEffect(() => {
    latest.current = { step, place };
  });
  const [it] = useState(() => {
    let seen = false;
    // The same one always, so that the loop knows it again.
    const own: Step = (seconds) => latest.current.step(seconds) && seen;
    return {
      go: () => (seen ? run(own) : latest.current.place()),
      watch(element: Element) {
        observer ??= new IntersectionObserver(visible, { rootMargin: "64px" });
        told.set(element, (into) => {
          seen = into;
          // What the styles move by themselves stops as well.
          element.toggleAttribute("data-unseen", !into);
          if (into) run(own);
        });
        observer.observe(element);
        return () => {
          observer!.unobserve(element);
          told.delete(element);
          seen = false;
          running.delete(own);
        };
      },
    };
  });
  useIsomorphicLayoutEffect(() => it.watch(root.current!), [it]);
  return it.go;
}

/** About how wide something is when it's written, in its own ems: near enough to find it a place, on a server as well. */
export const widthOf = (text: string) => [...text].reduce((sum, char) => sum + (/[.,:;'’!\s]/.test(char) ? 0.23 : /[iljI]/.test(char) ? 0.3 : /[-ftr]/.test(char) ? 0.42 : /[mwMW]/.test(char) ? 0.9 : /[A-Z]/.test(char) ? 0.68 : /[\d…]/.test(char) ? 0.63 : 0.58), 0);

/** Which zone a value is in. Past the end of one with no end of its own, the next begins. */
export const zoneAt = (zones: readonly Zone[] | undefined, value: number) => zones?.findLast((zone) => value >= zone.from && (zone.to === undefined || value <= zone.to)) ?? null;
