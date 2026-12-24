import { afterEach, expect, test, vi } from "vitest";

import { createFlow } from "../src/lib/flow.js";
import { swell } from "../src/lib/swell.js";

const band = { length: 1000, reach: 140, most: 1.8, room: [-200, 1200] as [number, number] };

test("what's under the hand stays under it, all along the band", () => {
  for (let hand = 0; hand <= 1000; hand += 7) {
    const swollen = swell({ ...band, hand });
    expect(swollen.under).toBe(hand);
    expect(swollen.place(hand)).toBeCloseTo(hand, 6);
    expect(swollen.size(hand)).toBeCloseTo(1.8, 6);
  }
});

test("the ends stand still while the hand is far from both, and stay put when it's on them", () => {
  const ends = (hand: number) => {
    const { place } = swell({ ...band, hand });
    return [place(0), place(1000)];
  };
  // Half of what it grows to either side: .8 of a bump that's half as long as its reach.
  for (let hand = 140; hand <= 860; hand += 9) {
    expect(ends(hand)[0]).toBeCloseTo(-56, 6);
    expect(ends(hand)[1]).toBeCloseTo(1056, 6);
  }
  expect(ends(0)[0]).toBeCloseTo(0, 6);
  expect(ends(1000)[1]).toBeCloseTo(1000, 6);
  // On the way there they only ever go one way.
  let last = -56;
  for (let hand = 140; hand >= 0; hand -= 2) {
    expect(ends(hand)[0]).toBeGreaterThanOrEqual(last - 1e-9);
    last = ends(hand)[0];
  }
});

test("neighbours never overlap, and nothing beyond its reach changes size", () => {
  const { place, size } = swell({ ...band, hand: 430 });
  for (let at = 0; at < 1000; at += 5) expect(place(at + 5)).toBeGreaterThan(place(at));
  expect(size(430 - 141)).toBe(1);
  expect(place(300) - place(250)).toBeGreaterThan(50 - 1e-9);
  expect(place(100) - place(50)).toBeCloseTo(50, 6);
});

test("without room to grow, the rest makes way and the ends stay inside", () => {
  for (let hand = 0; hand <= 340; hand += 4) {
    const { place, under, size } = swell({ length: 340, hand, reach: 70, most: 2.6, least: 0.3, room: [0, 340] });
    expect(place(0)).toBeGreaterThanOrEqual(-1e-6);
    expect(place(340)).toBeLessThanOrEqual(340 + 1e-6);
    expect(place(under)).toBeCloseTo(hand, 1);
    expect(size(under)).toBeCloseTo(2.6, 6);
  }
});

test("what doesn't fit passes by, and nothing gets smaller than it may", () => {
  // Eighteen things of 28 in a room of 300, and where the hand is in the room says which part of them is seen.
  const [length, room] = [504, [0, 300] as [number, number]];
  let last = -1;
  for (let hand = 0; hand <= 300; hand += 3) {
    const { place, under, size } = swell({ length, hand, reach: 70, most: 2.5, least: 0.8, room, pan: [hand / 300, 1] });
    expect(place(under)).toBeCloseTo(hand, 1);
    expect(under).toBeGreaterThan(last);
    last = under;
    expect(size(under)).toBeCloseTo(2.5, 6);
    for (const at of [0, 100, 250, 400, length]) expect(size(at)).toBeGreaterThanOrEqual(0.8 - 1e-6);
  }
  // From one end of the room to the other it has all been under the hand.
  const ends = [0, 300].map((hand) => swell({ length, hand, reach: 70, most: 2.5, least: 0.8, room, pan: [hand / 300, 1] }));
  expect(ends[0].place(0)).toBeCloseTo(0, 1);
  expect(ends[1].place(length)).toBeCloseTo(300, 1);
});

test("at rest it's where it was", () => {
  const { place, size } = swell({ ...band, most: 1, hand: 300 });
  for (const at of [0, 12, 500, 1000]) {
    expect(place(at)).toBeCloseTo(at, 9);
    expect(size(at)).toBe(1);
  }
});

afterEach(() => vi.unstubAllGlobals());

test("a drop is drawn once a frame, and both its ends as they are in that frame", () => {
  let [asked, id] = [new Map<number, (now: number) => void>(), 0];
  const timeline = { currentTime: 0 };
  vi.stubGlobal("document", { timeline });
  vi.stubGlobal("requestAnimationFrame", (ask: (now: number) => void) => (asked.set(++id, ask), id));
  vi.stubGlobal("cancelAnimationFrame", (which: number) => asked.delete(which));
  const drawn: [number, number][] = [];
  const flow = createFlow(() => drawn.push([flow.low, flow.high]));
  flow.put(0, 40);
  drawn.length = 0;
  flow.to(200, 240);
  for (let frame = 1; flow.moving || frame < 3; frame++) {
    const now = [...asked];
    asked = new Map();
    timeline.currentTime = frame * 16;
    const before = drawn.length;
    for (const [, ask] of now) ask(frame * 16);
    // Its last picture is of now, and only as it sets off or comes to rest are there more than one.
    expect(drawn.at(-1)).toEqual([flow.low, flow.high]);
    if (frame > 1 && flow.moving) expect(drawn.length - before).toBeLessThanOrEqual(2);
    if (frame === 5) expect(drawn.length - before).toBe(1);
    // Forwards, what's ahead is always further on than what's behind.
    expect(flow.high - flow.low).toBeGreaterThan(39);
    expect(frame).toBeLessThan(200);
  }
  expect([flow.low, flow.high]).toEqual([200, 240]);
});
