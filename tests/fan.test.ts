import { expect, test } from "vitest";

import { along, angleAt, angleOf, facing, moveIn, overHand, reachOf, roomOn, sliceAt, slicePath, turn, type Fan } from "../src/lib/fan.js";

const five: Fan = { mid: 0, step: 44, count: 5 };

test("a hand that goes towards a slice means it, wherever the fan faces and whichever way it runs", () => {
  for (const mid of [0, -45, 45, -90, 90, 180])
    for (const step of [44, -44]) {
      const fan = { ...five, mid, step };
      for (let index = 0; index < fan.count; index++) for (const off of [-20, 0, 20]) expect(sliceAt(fan, angleOf(along(angleAt(fan, index) + off, 80)))).toBe(index);
    }
});

test("past an end it still means the one there, and away from them all none", () => {
  expect(sliceAt(five, 118)).toBe(null);
  expect(sliceAt(five, 118, 16)).toBe(4);
  expect(sliceAt(five, -118, 16)).toBe(0);
  expect(sliceAt(five, 180, 16)).toBe(null);
});

test("it turns the short way", () => {
  expect(turn(170, -170)).toBe(20);
  expect(turn(-170, 170)).toBe(-20);
  expect(turn(10, 370)).toBe(0);
});

test("in the middle of the window it opens upwards, where it was pressed", () => {
  const { mid, move } = facing({ x: 195, y: 420 }, { width: 390, height: 840 }, 220, 134, 46);
  expect(mid).toBe(0);
  expect(Math.hypot(move.x, move.y)).toBe(0);
});

test("a button's own turns away from an edge, and all of it is in the window", () => {
  const room = { width: 390, height: 840 };
  for (const [x, y, side] of [[6, 420, 1], [384, 420, -1], [6, 830, 1], [384, 10, -1]]) {
    const { mid, move } = facing({ x, y }, room, 220, 134, 46);
    expect(Math.sign(mid)).toBe(side);
    // And it isn't under the finger.
    if (Math.hypot(move.x, move.y) > 34) expect(sliceAt({ mid, step: 220, count: 1 }, angleOf({ x: -move.x, y: -move.y }))).toBe(null);
    const reach = reachOf([{ fan: { mid, step: 220, count: 1 }, far: 134 }], 46);
    expect(x + move.x + reach.left).toBeGreaterThanOrEqual(-0.01);
    expect(x + move.x + reach.right).toBeLessThanOrEqual(room.width + 0.01);
    expect(y + move.y + reach.top).toBeGreaterThanOrEqual(-0.01);
    expect(y + move.y + reach.bottom).toBeLessThanOrEqual(room.height + 0.01);
  }
});

test("round any other point its actions are always the same way, in the window and clear of the finger", () => {
  const room = { width: 374, height: 744 };
  for (const [spread, far, least] of [[224, 134, 46], [234, 141, 53], [244, 148, 60], [150, 134, 46]])
    for (let x = 0; x <= room.width; x += 11)
      for (let y = 0; y <= room.height; y += 12) {
        const { mid, move } = overHand({ x, y }, room, spread, far, least);
        const reach = reachOf([{ fan: { mid, step: spread, count: 1 }, far }], least);
        expect(x + move.x + reach.left).toBeGreaterThanOrEqual(-0.01);
        expect(x + move.x + reach.right).toBeLessThanOrEqual(room.width + 0.01);
        expect(y + move.y + reach.top).toBeGreaterThanOrEqual(-0.01);
        expect(y + move.y + reach.bottom).toBeLessThanOrEqual(room.height + 0.01);
        // Upside down is only for the top of the window.
        expect([0, 180]).toContain(mid);
        if (y > 300) expect(mid).toBe(0);
        // The finger is in the hole in the middle, or in the gap between the ends.
        if (Math.hypot(move.x, move.y) > least - 4) expect(sliceAt({ mid, step: spread, count: 1 }, angleOf({ x: -move.x, y: -move.y }))).toBe(null);
      }
});

test("what doesn't fit at all is centred", () => {
  expect(moveIn({ x: 10, y: 50 }, { left: -100, right: 100, top: -10, bottom: 10 }, { width: 120, height: 100 })).toEqual({ x: 50, y: 0 });
});

test("a slice's line closes, and has no holes in it", () => {
  for (const [near, far, width, corner] of [[46, 134, 224, 22], [51, 129, 41, 17], [141, 215, 114, 22], [10, 200, 4, 30]]) {
    const path = slicePath(near, far, -width / 2, width / 2, corner);
    expect(path).not.toContain("NaN");
    expect(path.endsWith("Z")).toBe(true);
  }
});

test("a name has the room there is: it touches nobody else's name or icon, and stays on the fan", () => {
  const far = 90;
  for (const mid of [0, 45, -90, 135])
    for (const [count, step] of [[3, 50], [4, 50], [5, 44.8], [-5, -44.8], [6, 39], [7, 35]]) {
      const fan = { mid, step, count: Math.abs(count) };
      const boxes = Array.from({ length: fan.count }, (_, index) => {
        const { x, y } = along(angleAt(fan, index), far);
        const wide = roomOn(fan, index, far, 14, 76);
        return { name: [x - wide / 2, x + wide / 2, y + 6, y + 20], icon: [x - 11, x + 11, y - 20, y + 2] };
      });
      const touch = (one: number[], other: number[]) => one[0] < other[1] && other[0] < one[1] && one[2] < other[3] && other[2] < one[3];
      boxes.slice(1).forEach(({ name, icon }, before) => {
        expect(touch(name, boxes[before].name)).toBe(false);
        expect(touch(name, boxes[before].icon) || touch(icon, boxes[before].name)).toBe(false);
      });
      for (const { name } of boxes) expect(name[1] - name[0]).toBeGreaterThanOrEqual(28);
    }
  // At the end of a fan that comes down past the level, the line it ends on is what's near.
  expect(roomOn({ mid: 0, step: 35, count: 7 }, 6, far, 14, 76)).toBeLessThan(roomOn({ mid: 0, step: 35, count: 7 }, 5, far, 14, 76));
});
