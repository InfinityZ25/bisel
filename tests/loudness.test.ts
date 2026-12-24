import { defaultTheme, tidyTheme } from "../src/lib/theme.js";
import { describe, expect, it } from "vitest";

import { lookAt, loudnessOf, steps } from "../site/loudness.js";

describe("the dial on the front page", () => {
  it("starts at how Bisel comes", () => {
    expect({ ...defaultTheme, ...lookAt(0) }).toEqual(defaultTheme);
    expect(loudnessOf(defaultTheme)).toBe(0);
  });
  it("knows every one of its steps again, whatever the rest of the theme is", () => {
    for (const [level] of steps.entries()) expect(loudnessOf(tidyTheme({ ...lookAt(level), hue: 20, shape: "sharp" }))).toBe(level);
  });
  it("finds a place for what was made by hand", () => {
    expect(loudnessOf({ ...defaultTheme, glow: 1.75 })).toBeGreaterThan(0);
    expect(loudnessOf({ ...defaultTheme, material: "glass", glow: 0.75, cast: "crisp" })).toBe(7);
  });
});
