import { describe, expect, it } from "vitest";

import { keepApart, linePath, mixLines, sampleLine, samplePath, ticks } from "../src/lib/curve.js";
import { arcPath, pack } from "../src/lib/ring.js";

describe("a chart's line", () => {
  it("never goes past its own points", () => {
    const values = [3, 3, 9, 9, 1, 2, 8];
    const line = sampleLine(values, 601);
    expect(Math.max(...line)).toBeLessThan(9.001);
    expect(Math.min(...line)).toBeGreaterThan(0.999);
    values.forEach((value, index) => expect(line[index * 100]).toBeCloseTo(value));
    // Flat between two equal points, so it doesn't invent a change.
    line.slice(0, 101).forEach((value) => expect(value).toBeCloseTo(3));
  });
  it("breaks at a gap", () => {
    expect(linePath([1, 2, null, 4, null, 3, 3]).match(/M/g)).toHaveLength(2);
    const line = sampleLine([1, 2, null, 4, 5], 5);
    expect(line.map((value) => (Number.isNaN(value) ? null : value))).toEqual([1, 2, null, 4, 5]);
    expect(samplePath(line, 4)).toBe("M0 1L1 2M3 4L4 5");
    expect(samplePath(line, 4, 9)).toBe("M0 1L1 2V9H0ZM3 4L4 5V9H3Z");
  });
  it("goes from one line to another through what's between", () => expect(mixLines([0, 10, Number.NaN], [10, 0, 5], 0.5)).toEqual([5, 5, 5]));
  it("can be looked at closely", () => {
    expect(ticks(96, 104, 4, false)).toEqual([96, 98, 100, 102, 104]);
    expect(ticks(5, 5, 4, false).length).toBeGreaterThan(1);
  });
  it("keeps names apart without moving more than it must", () => {
    expect(keepApart([10, 50, 90], 15, 100)).toEqual([10, 50, 90]);
    expect(keepApart([50, 52], 16, 100)).toEqual([43, 59]);
    expect(keepApart([99, 98], 16, 100)).toEqual([100, 84]);
  });
});

describe("the parts of a meter", () => {
  it("are all seen, in order, and never past the end", () => {
    const places = pack([0.6, 0.396, 0.004], 200);
    expect(places[2].to - places[2].from).toBeGreaterThan(4);
    expect(places[2].to).toBeLessThanOrEqual(200.001);
    places.slice(1).forEach((place, index) => expect(place.from - places[index].to).toBeCloseTo(2));
  });
  it("leaves nothing drawn for nothing", () => {
    expect(pack([0, 0.5], 100)).toEqual([{ from: 0, to: 0 }, { from: 0, to: 50 }]);
    expect(pack([], 100)).toEqual([]);
    expect(arcPath(4, 4, 50, 10, 5, 5)).toBe("");
  });
  it("closes the ring when it's full", () => {
    const around = 2 * Math.PI * 50;
    expect(arcPath(0, around, 50, 10, 5, 5).match(/Z/g)).toHaveLength(2);
    expect(arcPath(0, around * 0.99, 50, 10, 5, 5).match(/Z/g)).toHaveLength(1);
  });
});
