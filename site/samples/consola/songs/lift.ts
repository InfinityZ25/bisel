import type { Song } from "../songs.js";

export const lift: Song = {
  id: "lift", name: "The Lift Is Out Again", hard: 2, pace: 120, steps: 2, ahead: 1.95, form: "i r v r k l d k l",
  grooves: {
    main: { kick: "x...x.x.", snare: "..x...x.", hat: "xxxxxxxx", bass: "rrrrrr5r", strum: "x..x..x." },
    big: { kick: "x.xx..x.", snare: "..x...x.", hat: "x.x.x.x.", bass: "rrr8rr5r", strum: "xxxxxxxx" },
    quiet: { kick: "x.......", snare: "........", hat: "x.x.x.x.", bass: "r...r...", strum: "x......." },
  },
  fill: { snare: "..x.xxxx", kick: "x.x....." },
  parts: {
    i: { lead: ". . . . . . . . | . . . . . . . .", easy: ". . . . . . . . | . . . . . . . .", medium: ". . . . . . . . | . . . . . . . .", hard: ". . . . . . . . | . . . . . . . .", chords: "Am|G", groove: "quiet" },
    r: {
      lead: "e4+a4 e4 a4 c5 a4 d5 c5 e5 | - d5 c5 - a4 c5 g4 e4 | e4+g4 e4 g4 a4 g4 c5 a4 d5 | - c5 b4 - g4 b4 e4 g4",
      easy: "1 . . 2 . . . . | . . 3 . 2 . . . | 1 . . 2 . . . . | . . 3 . 2 . . .",
      medium: "1 . 1 2 . 3 . 4 | - . 3 . 2 . 1 . | 1 . 1 2 . 3 . 4 | - . 3 . 2 . 1 .",
      hard: "12 1 2 3 2 4 3 5 | . 4 3 . 2 3 1 1 | 12 1 2 3 2 4 3 5 | . 4 3 . 2 3 1 2",
      chords: "Am|F|C|G",
    },
    v: {
      lead: "e4+a4 - - c5 b4 a4 e4 g4 | a4+c5 - - a4 g4 f4 a4 c5 | c5+e5 - - d5 c5 g4 e4 g4 | b4+d5 - b4 d5 g4 - - g4",
      easy: "1 - - . 2 . . . | 3 - - . 2 . . . | 3 - - . 2 . . . | 3 - . . 1 - - .",
      medium: "1 - . 3 2 1 . . | 4 - . 3 2 1 . . | 4 - . 3 2 1 . . | 3 . 2 . 1 - - .",
      hard: "12 - - 4 3 2 1 2 | 25 - - 3 2 1 3 5 | 35 - - 4 3 2 1 2 | 35 . 3 5 2 - . 2",
      chords: "Am|F|C|G",
    },
    k: {
      lead: "a4+c5 - f4 a4+c5 f4 a4 c5 a4 | c5+e5 - g4 c5+e5 g4 c5 e5 c5 | b4+d5 - g4 b4+d5 g4 b4 d5 b4 | a4+c5 - - - b4 a4 g4 e4",
      easy: "2 - . . . . 2 . | 3 - . . . . 3 . | 2 - . . . . 2 . | 2 - - . . . 1 .",
      medium: "13 . . 13 . 1 3 . | 24 . . 24 . 2 4 . | 13 . . 13 . 1 3 . | 23 - - . 3 2 1 .",
      hard: "24 . 1 24 1 2 4 2 | 35 . 1 35 1 3 5 3 | 24 . 1 24 1 2 4 2 | 25 - - . 4 3 2 1",
      chords: "F|C|G|Am", groove: "big",
    },
    l: {
      lead: "a4+c5 - f4 a4+c5 f4 a4 c5 a4 | c5+e5 - g4 c5+e5 g4 c5 e5 c5 | d5+g5 - b4 f5 b4 e5 d5 b4 | a4+c5 - - - - - . .",
      easy: "2 - . . . . 2 . | 3 - . . . . 3 . | 3 - . . . . 2 . | 1 - - - - - . .",
      medium: "13 . . 13 . 1 3 . | 24 . . 24 . 2 4 . | 34 . . 4 . 3 2 . | 12 - - - - - . .",
      hard: "24 . 1 24 1 2 4 2 | 35 . 1 35 1 3 5 3 | 25 . 1 4 1 3 2 1 | 13 - - - - - . .",
      chords: "F|C|G|Am", groove: "big",
    },
    d: {
      lead: "d5 a4 f5 c5 a5 c5 f5 a4 | e5 - a4+c5 - a4 e4 c5 a4 | d5 a4 f5 c5 a5 f5 g5 f5 | b4+e5 - - - g#4 e4 b4 g#4",
      easy: "1 . . . 3 . . . | 3 - . . 1 . . . | 1 . . . 3 . . . | 3 - - . 1 . . .",
      medium: "1 . 2 . 4 . 2 . | 3 . 2 . 1 . 2 . | 1 . 2 . 4 . 3 2 | 3 - - . 1 . 2 .",
      hard: "3 1 4 2 5 2 4 1 | 5 . 24 . 2 1 4 2 | 3 1 4 2 5 3 4 3 | 35 - - . 2 1 3 2",
      chords: "F|Am|F|E", groove: "quiet",
    },
  },
};
