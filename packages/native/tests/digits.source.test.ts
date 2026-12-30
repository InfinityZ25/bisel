import { digitAt, restTicker, turnTicker } from "../src/lib/digits";

test("digits turn the way the number went, the short way round", () => {
  const up = turnTicker(restTicker("9"), "10", 1000, false).parts!;
  expect(up.find((part) => part.key === "0w0")).toMatchObject({ roll: 10, was: 9 });
  expect(digitAt(10)).toBe(0);
  expect(up.find((part) => part.key === "0w1")).toMatchObject({ entering: true });
  const down = turnTicker(restTicker("1,000"), "999", 1000, false).parts!;
  expect(down.find((part) => part.key === "0w3")).toMatchObject({ leaving: true });
  // Many times a second it's following a hand, and keeps up.
  expect(turnTicker(turnTicker(restTicker("1"), "2", 1000, false), "3", 1050, false).parts).toBeNull();
});
