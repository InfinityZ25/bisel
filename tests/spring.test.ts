import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { animateSpring, createSpring } from "../src/lib/spring.js";

/** Frames drawn by hand, each as long as it's told. */
let waiting: FrameRequestCallback[] = [];
let now = 0;
const draw = (took: number) => {
  now += took;
  const due = waiting;
  waiting = [];
  due.forEach((each) => each(now));
};

beforeEach(() => {
  waiting = [];
  now = 1000;
  vi.stubGlobal("requestAnimationFrame", (each: FrameRequestCallback) => waiting.push(each));
  vi.stubGlobal("cancelAnimationFrame", () => (waiting = []));
});
afterEach(() => vi.unstubAllGlobals());

/** How long it takes to get there, on a device that needs this long for each frame. */
const lasts = (took: number) => {
  let value = 0;
  createSpring(0, (next) => (value = next)).to(100, { response: 0.4 });
  const began = now;
  while (value !== 100 && now - began < 10_000) draw(took);
  return now - began;
};

describe("springs", () => {
  it("take as long on a slow device as on a fast one", () => {
    const quick = lasts(1000 / 60);
    expect(quick).toBeLessThan(800);
    expect(lasts(8)).toBeLessThan(quick + 50);
    // And no more than three frames longer: two to find out that it's slow, and the one it ends in.
    expect(lasts(120)).toBeLessThanOrEqual(quick + 3 * 120);
    expect(lasts(400)).toBeLessThanOrEqual(quick + 3 * 400);
  });

  it("carry on from where they were seen after a single long frame", () => {
    let value = 0;
    animateSpring(0, 100, (next) => (value = next), { response: 0.4 });
    for (let frame = 0; frame < 4; frame += 1) draw(1000 / 60);
    const before = value;
    draw(500);
    expect(before).toBeLessThan(40);
    expect(value).toBeLessThan(85);
  });
});
