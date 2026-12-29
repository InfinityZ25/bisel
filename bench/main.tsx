/* One case at a time, step by step, driven by run.mjs and moves.mjs. */
import "#styles";
import "#loud";
import "#charts";

import { BiselProvider, Toaster } from "@bisel/react";
import { useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

import { cases, type Case } from "./cases.js";
import { moves } from "./moves.js";

const host = document.getElementById("root")!;
const root = createRoot(host);
/** Style and layout, which the browser would otherwise put off to the frame. */
const settle = () => void document.body.offsetHeight;
let show: (next: { what: Case | null; tick: number }) => void = () => {};

function Bench(): ReactNode {
  const [{ what, tick }, setNow] = useState<{ what: Case | null; tick: number }>({ what: null, tick: 0 });
  show = setNow;
  return what && Array.from({ length: what.count }, (_, index) => <div key={index}>{what.make(index, tick)}</div>);
}
flushSync(() => root.render(<BiselProvider><Bench /><Toaster /></BiselProvider>));

const timed = (work: () => void) => {
  const from = performance.now();
  work();
  settle();
  return performance.now() - from;
};
const find = (name: string) => [...cases, ...moves].find((each) => each.name === name)!;
let hue = 0;
let seen = { longest: 0, frames: 0, on: false };
const steps = {
  mount: (name: string) => timed(() => flushSync(() => show({ what: find(name), tick: 0 }))),
  /** The parent draws again, and nothing about the components is new. */
  again: (name: string, tick: number) => timed(() => flushSync(() => show({ what: find(name), tick }))),
  /** Another main colour. */
  theme: () => timed(() => document.documentElement.style.setProperty("--bisel-hue", String((hue += 7) % 360))),
  unmount: () => timed(() => flushSync(() => show({ what: null, tick: 0 }))),
  /** Counts the frames from now on, and the longest wait between two. */
  watch: () => {
    seen = { longest: 0, frames: 0, on: true };
    let last = performance.now();
    const next = (now: number) => {
      if (!seen.on) return;
      seen = { longest: Math.max(seen.longest, now - last), frames: seen.frames + 1, on: true };
      last = now;
      requestAnimationFrame(next);
    };
    requestAnimationFrame(next);
  },
  watched: () => {
    seen.on = false;
    return seen;
  },
  nodes: () => host.querySelectorAll("*").length,
};
Object.assign(window, { steps, names: cases.map((each) => each.name), moves: moves.map((each) => each.name) });
