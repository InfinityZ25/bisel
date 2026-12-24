import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { seenAt, stepsTo } from "../src/components/cover-flow.js";
import { fan } from "../src/components/hand.js";

describe("covers on a shelf", () => {
  const css = readFileSync("src/styles/components/deck.css", "utf8");
  const step = Number(/--step: calc\(var\(--bisel-cover\) \* ([\d.]+)\)/.exec(css)![1]);

  it("are where the styles draw them", () => {
    const turn = css.slice(css.indexOf("@keyframes bisel-coverflow-turn"), css.indexOf("@keyframes bisel-coverflow-shade"));
    const eye = Number(/perspective: calc\(var\(--bisel-cover\) \* ([\d.]+)\)/.exec(css)![1]);
    const frames = [...turn.matchAll(/(\d+)% \{\s*transform: (.*);/g)].map(([, part, transform]) => [Number(part), ...[...transform.matchAll(/-?[\d.]+(?=%|\)\)? |px|deg)/g)].map(Number)]);
    expect(frames).toHaveLength(9);
    for (const [part, aside, near, turned] of frames) for (const point of [-0.5, 0, 0.3]) {
      const steps = (50 - part) / 10;
      const angle = (turned * Math.PI) / 180;
      const seen = ((step * steps + aside / 100 + point * Math.cos(angle)) * eye) / (eye - near + point * Math.sin(angle));
      expect(seenAt(steps, point), `${part}% at ${point}`).toBeCloseTo(seen, 6);
    }
  });

  it("the one in the middle goes with the scroll until the next has its place", () => {
    for (let steps = 0; steps <= 1; steps += 0.1) expect(Math.abs(seenAt(steps) - steps * step)).toBeLessThan(0.01);
  });

  it("stay in order, and by any point of them it's known how far along they are", () => {
    for (const point of [-0.5, -0.2, 0, 0.35, 0.5]) for (let steps = -7; steps <= 7; steps += 0.13) {
      expect(seenAt(steps + 0.13, point)).toBeGreaterThan(seenAt(steps, point));
      expect(stepsTo(seenAt(steps, point), point)).toBeCloseTo(steps, 3);
    }
  });
});

describe("a fan of cards", () => {
  const widths = [288, 360, 720, 1200];
  const card = (width: number) => Math.max(92, Math.min(width * 0.27, 144));

  it("stays inside its width, from one card to twelve, whichever is up", () => {
    for (const width of widths) for (let count = 1; count <= 12; count++) for (const raised of [null, 0, count >> 1, count - 1]) {
      const spots = fan(count, width, card(width), raised);
      expect(spots).toHaveLength(count);
      for (const { x } of spots) expect(Math.abs(x) + (card(width) * 0.84) / 2).toBeLessThanOrEqual(width / 2 + 0.01);
    }
  });

  it("keeps their order, and something of each shows", () => {
    for (const width of widths) for (let count = 2; count <= 12; count++) for (const raised of [null, 0, count >> 1, count - 1]) {
      const spots = fan(count, width, card(width), raised);
      for (let at = 1; at < count; at++) expect(spots[at].x - spots[at - 1].x).toBeGreaterThan(4);
    }
  });

  it("is the same on both sides, and lies on an arc", () => {
    const spots = fan(7, 720, 140);
    expect(spots[3]).toEqual({ x: 0, y: 0, turn: 0 });
    for (const at of [0, 1, 2]) {
      expect(spots[at].x).toBeCloseTo(-spots[6 - at].x);
      expect(spots[at].turn).toBeCloseTo(-spots[6 - at].turn);
      expect(spots[at].y).toBeGreaterThan(spots[at + 1].y);
    }
  });

  it("makes room for the one that's up", () => {
    const [flat, open] = [fan(12, 360, 100), fan(12, 360, 100, 5)];
    expect(open[6].x - open[5].x).toBeGreaterThan((flat[6].x - flat[5].x) * 2);
    expect(open[5].x).toBeCloseTo(flat[5].x);
  });
});
