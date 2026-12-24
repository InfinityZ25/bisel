/*
 * The window on Tonight, dressed by hand: for each of the six, the second of it
 * that looks best with its name standing in it, where that name stands, and
 * which part of the picture is behind it. Once for a page, and once for a phone.
 *
 * What stands in front of a name touches it, and never takes more than a fifth
 * of any letter. There's a browser test that counts.
 */
import type { ReelId } from "./reels.js";
import type { Look } from "./still.js";

type Hanging = {
  second: number;
  /** For the most part the point of it that has the corner of the name on it: whatever shape the window is, the two stay together. */
  look: Look;
  /** Where the name starts, as shares of the window, and how large it is, in hundredths of the window's width. */
  name: [across: number, down: number, size: number];
  lines: string[];
};
export type Dressing = {
  /** What it runs out into at the bottom, where the words are: red, green and blue. */
  dusk: string;
  /** The ink of the name, when it isn't the white of a screen, and what it's made of. */
  ink?: string;
  made?: "card" | "shadow";
  wide: Hanging;
  tall: Hanging;
};

export const windows: Record<ReelId, Dressing> = {
  // One line, and a pole going past in the middle of it.
  delayed: {
    dusk: "4 9 20",
    wide: { second: 66.362, look: { point: [8.4, 94.6], to: [0.031, 0.17], near: 1.5 }, name: [0.031, 0.17, 9.9], lines: ["The 23:10, Delayed"] },
    tall: { second: 66, look: { point: [102, 81], to: [0.05, 0.14], near: 1.3 }, name: [0.05, 0.14, 16], lines: ["The 23:10,", "Delayed"] },
  },
  // In the sky over the town, with the roofs coming up into it, and the moon just behind them.
  east: {
    dusk: "8 6 20",
    wide: { second: 73, look: { point: [214, 15.6], to: [0.42, 0.09], near: 1.25 }, name: [0.42, 0.09, 7.6], lines: ["Fourth Floor,", "Facing East"] },
    tall: { second: 64, look: { point: [214, 27], to: [0.06, 0.135] }, name: [0.06, 0.135, 13.2], lines: ["Fourth Floor,", "Facing East"] },
  },
  // He has the right of it, and the sea has the rest.
  keeper: {
    dusk: "3 9 14",
    wide: { second: 61.6, look: { point: [80, 26], to: [0.031, 0.09], near: 1.25 }, name: [0.031, 0.09, 10], lines: ["The Keeper’s", "Arithmetic"] },
    tall: { second: 62.7, look: { point: [174, 29], to: [0.05, 0.145] }, name: [0.05, 0.145, 12.6], lines: ["The Keeper’s", "Arithmetic"] },
  },
  // One more shadow on the wall. The other two dance round it.
  lamp: {
    dusk: "34 10 6",
    ink: "#210809",
    made: "shadow",
    wide: { second: 108.4, look: { point: [53, 40], to: [0.031, 0.1], near: 1.12 }, name: [0.031, 0.1, 8.8], lines: ["The Lamp", "Was Left On"] },
    tall: { second: 79, look: { point: [121, 29], to: [0.05, 0.145] }, name: [0.05, 0.145, 15.5], lines: ["The Lamp", "Was Left On"] },
  },
  // The eye is what's looking at you. The name is what it has just come up to.
  water: {
    dusk: "1 9 13",
    wide: { second: 151.5, look: { point: [64, 44], to: [0.031, 0.07], near: 1.18 }, name: [0.031, 0.07, 12.1], lines: ["Low", "Water"] },
    tall: { second: 151.5, look: { point: [172, 25.2], to: [0.05, 0.126] }, name: [0.05, 0.126, 18.6], lines: ["Low Water"] },
  },
  // In a clear sky, cut from the same card as the curtain, and on strings like the clouds.
  king: {
    dusk: "40 6 16",
    ink: "#4a0f1e",
    made: "card",
    wide: { second: 62.5, look: { point: [72, 39], to: [0.18, 0.16] }, name: [0.18, 0.16, 7.3], lines: ["The Cardboard", "King"] },
    tall: { second: 71.6, look: { point: [178, 34], to: [0.07, 0.17] }, name: [0.07, 0.17, 12.4], lines: ["The Cardboard", "King"] },
  },
};
