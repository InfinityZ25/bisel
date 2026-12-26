import type { Song } from "../songs.js";

export const kettle: Song = {
  id: "kettle", name: "Kettle Weather", hard: 1, pace: 96, steps: 2, ahead: 2.3, form: "i a b c d e b d",
  grooves: {
    main: { kick: "x..xx...", snare: "..x...x.", hat: "xxxxxxxx", bass: "r..r5.r.", strum: "x.xx.xx." },
    quiet: { kick: "x...x...", snare: "........", hat: "x.x.x.x.", bass: "r...5...", strum: "x...x.x." },
  },
  fill: { snare: "..x..xxx", kick: "x...x..." },
  parts: {
    i: { lead: ". . . . . . . . | . . . . . . . .", easy: ". . . . . . . . | . . . . . . . .", medium: ". . . . . . . . | . . . . . . . .", hard: ". . . . . . . . | . . . . . . . .", chords: "G|D", groove: "quiet" },
    a: {
      lead: "g4+b4 - - a4 g4 - d4 f#4 | g4 - a4 - b4 - - g4 | g4+c5 - - b4 a4 - e4+g4 - | f#4+a4 - - - - - . a4",
      easy: "2 - - . 1 - . . | 1 - . . 2 - - . | 3 - - . 2 - . . | 2 - - - - - . .",
      medium: "3 . . 2 1 . . . | 1 . 2 . 3 . . . | 4 . . 3 2 . 1 . | 2 - - - - - . .",
      hard: "24 - - 3 2 . 1 2 | 2 . 3 . 4 - - 2 | 25 - - 4 3 . 12 . | 23 - - - - - . 3",
      chords: "G|Em|C|D", groove: "quiet",
    },
    b: {
      lead: "g4+b4 - - a4 g4 - d4 f#4 | g4 - a4 g4 b4 - b4+d5 - | c5+e5 - - d5 b4 - g4 e4 | d4+a4 - b4 a4 d4+g4 - - -",
      easy: "2 - - . 1 - . . | 1 - . . . . 3 . | 3 - - . 2 - . . | 2 - . . 1 - - .",
      medium: "3 . . 2 1 . . . | 1 . 2 . 3 . 4 . | 4 . . 3 2 . 1 . | 2 . . . 1 - - .",
      hard: "24 - - 3 2 . 1 2 | 2 . 3 2 4 . 34 . | 35 - - 4 3 . 2 1 | 23 . 4 3 12 - - .",
      chords: "G|Em|C|G",
    },
    c: {
      lead: "c5+e5 - e5 g5 d5 - c5 - | g4+b4 - - - b4+d5 - - b4 | a4 - f#4+a4 - f#4+b4 - a4+c5 - | g4+b4 - - - g4 - e4 f#4",
      easy: "3 . . . 2 . . . | 1 - - . 3 - - . | 1 - . . 2 . . . | 2 - - . 1 - . .",
      medium: "4 . 4 . 3 . 2 . | 2 - - . 3 - - . | 1 . 1 . 2 . 3 . | 2 - - . 1 . . .",
      hard: "34 . 4 5 3 . 2 . | 13 - - . 24 - - 3 | 2 . 12 . 13 . 24 . | 24 - - . 2 . 1 2",
      chords: "C|G|D|Em",
    },
    d: {
      lead: "c5+e5 - e5 c5 e5+g5 - e5 c5 | b4+d5 - - - g4+b4 - - g4 | f#4+a4 - b4 d5 a4 - f#4 d4 | d4+g4 - - - - - . .",
      easy: "2 . . . 3 - . . | 3 - - . 2 - - . | 2 - . . 2 - . . | 1 - - - - - . .",
      medium: "3 . 3 . 4 . 3 . | 3 - - . 2 - - . | 2 . 3 . 2 . 1 . | 1 - - - - - . .",
      hard: "24 . 4 2 35 . 4 3 | 35 - - . 24 - . 2 | 13 . 4 5 3 . 2 1 | 13 - - - - - . .",
      chords: "C|G|D|G",
    },
    e: {
      lead: "e4 - g4 e4 g4+b4 - - g4 | a4 - f#4 a4 d4 - - f#4 | e4 - g4 e4 g4+c5 - - g4 | b4 d5 f#4+a4 - - - . a4",
      easy: "1 - . . 3 - - . | 3 - . . 1 - - . | 1 - . . 3 - - . | 3 . 2 - - - . .",
      medium: "1 . 2 . 3 . . . | 3 . 2 . 1 . . . | 1 . 2 . 4 . . . | 3 . 2 - - - . .",
      hard: "1 . 3 1 25 - - 3 | 4 . 2 4 1 - - 2 | 1 . 3 1 25 - - 3 | 4 5 13 - - - . 3",
      chords: "Em|D|C|D", groove: "quiet",
    },
  },
};
