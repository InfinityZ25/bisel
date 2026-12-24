import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { createPose } from "../src/lib/pose.js";

let waiting: FrameRequestCallback[] = [];
let now = 1000;
const draw = (times = 1) => {
  for (; times; times--) {
    now += 1000 / 60;
    const due = waiting;
    waiting = [];
    due.forEach((each) => each(now));
  }
};

const faults: unknown[] = [];
beforeEach(() => {
  waiting = [];
  faults.length = 0;
  vi.stubGlobal("requestAnimationFrame", (each: FrameRequestCallback) => waiting.push(each));
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("reportError", (fault: unknown) => faults.push(fault));
});
afterEach(() => vi.unstubAllGlobals());

it("one that can't be drawn doesn't hold up the others", () => {
  let at = 0;
  let broken = false;
  const bad = createPose({ x: 0 }, { draw: () => { if (broken) throw new Error("its parts have gone"); } });
  const good = createPose({ x: 0 }, { draw: ({ x }) => void (at = x) });
  bad.go({ x: 100 });
  good.go({ x: 100 });
  draw(2);
  const before = at;
  broken = true;
  draw(3);
  expect(at).toBeGreaterThan(before);
  // It's heard of once and not on every frame.
  expect(faults).toHaveLength(1);
  draw(120);
  expect(at).toBe(100);
  // And the clock stops, and starts again for whoever moves next.
  expect(waiting).toHaveLength(0);
  good.go({ x: 0 });
  draw(120);
  expect(at).toBe(0);
});
