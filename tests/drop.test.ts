import { expect, test } from "vitest";

import { neckBetween, outline, type Body } from "../src/lib/drop.js";

const pill: Body = { x: 100, y: 8, w: 120, h: 36, r: 18 };
const drop = (apart: number): Body => ({ x: 220 + apart, y: 8, w: 36, h: 36, r: 18 });
const numbers = (path: string) => path.match(/-?\d+(\.\d+)?/g)!.map(Number);
const lines = (path: string) => path.split("M").length - 1;

test("two that are held together are one line, and apart they're two", () => {
  expect(lines(outline({ a: pill, b: drop(4), neck: 11, tail: 0 }))).toBe(1);
  expect(lines(outline({ a: pill, b: drop(8), neck: 0, tail: 0 }))).toBe(2);
  expect(lines(outline({ a: pill, b: null, neck: 0, tail: 0 }))).toBe(1);
});

test("the neck gets thinner as they're drawn apart", () => {
  const thick = [0, 2, 4, 6].map((apart) => neckBetween(pill, drop(apart), 11));
  for (let index = 1; index < thick.length; index++) expect(thick[index]).toBeLessThan(thick[index - 1]);
});

test("however far along it is, there's a number everywhere", () => {
  for (let apart = -36; apart <= 12; apart += 0.7)
    for (const neck of [0, 0.4, 3, 11]) {
      const path = outline({ a: pill, b: drop(apart), neck, tail: neck / 2 }, 1);
      expect(path).not.toContain("NaN");
      expect(path).not.toContain("Infinity");
    }
});

test("from right to left it's the same thing in a mirror", () => {
  const [straight, mirrored] = [outline({ a: pill, b: null, neck: 0, tail: 0 }), outline({ a: pill, b: null, neck: 0, tail: 0, mirror: 400 })];
  const [left, right] = [Math.min, Math.max].map((pick) => pick(...numbers(straight).filter((value) => value >= 100)));
  const xs = numbers(mirrored).filter((value) => value >= 100);
  expect(Math.min(...xs)).toBeCloseTo(400 - right, 1);
  expect(Math.max(...xs)).toBeCloseTo(400 - left, 1);
});
