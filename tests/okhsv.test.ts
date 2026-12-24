import { expect, test } from "vitest";

import { hexToRgba, okhsvToRgb, readColor, rgbToOkhsv, toHex } from "../src/lib/okhsv.js";

test("a colour comes back from the picker as it went in", () => {
  let worst = 0;
  for (let r = 0; r <= 255; r += 51)
    for (let g = 0; g <= 255; g += 51)
      for (let b = 0; b <= 255; b += 51) {
        const back = okhsvToRgb(rgbToOkhsv([r / 255, g / 255, b / 255]));
        worst = Math.max(worst, Math.abs(back[0] * 255 - r), Math.abs(back[1] * 255 - g), Math.abs(back[2] * 255 - b));
      }
  expect(worst).toBeLessThan(1);
});

test("the corners of the square are white, black and the hue at its most vivid", () => {
  expect(toHex(okhsvToRgb({ h: 200, s: 0, v: 1 }))).toBe("#ffffff");
  expect(toHex(okhsvToRgb({ h: 200, s: 1, v: 0 }))).toBe("#000000");
  const vivid = rgbToOkhsv([1, 0, 0]);
  expect(vivid.s).toBeCloseTo(1, 2);
  expect(vivid.v).toBeCloseTo(1, 2);
});

test("hex, oklch and rgb are read, and nothing else", () => {
  expect(readColor("1F6")).toBe("#11ff66");
  expect(readColor(" #1f6fa3 ")).toBe("#1f6fa3");
  expect(readColor("#1f6fa3ff")).toBe("#1f6fa3");
  expect(readColor("#1f6fa380")).toBe("#1f6fa380");
  expect(readColor("rgb(31, 111, 163)")).toBe("#1f6fa3");
  expect(readColor("oklch(100% 0 0)")).toBe("#ffffff");
  expect(readColor("oklch(0.628 0.2577 29.23)")).toBe("#ff0000");
  // Out of any screen's reach: the lightness and the hue stay.
  const far = rgbToOkhsv(hexToRgba(readColor("oklch(0.7 0.4 150)")!).rgb);
  expect(Math.abs(far.h - 150)).toBeLessThan(2);
  for (const wrong of ["", "#12", "#12345", "blue", "oklch(1 2)", "oklch(a b c)"]) expect(readColor(wrong)).toBeNull();
});
