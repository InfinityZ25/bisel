import type { Song } from "../songs.js";

export const sill: Song = {
  id: "sill", name: "A Puddle on the Sill", hard: 1, pace: 76, steps: 2, ahead: 2.3, form: "i v h v q c h z",
  grooves: {
    quiet: { kick: "x.......", snare: "........", hat: "x...x...", bass: "r.....5.", strum: "x...x..." },
    main: { kick: "x..x....", snare: "....x...", hat: "x.x.x.xx", bass: "r..5..8.", strum: "x..x..x." },
    last: { kick: "x.......", snare: "........", hat: "........", bass: "r.......", strum: "x......." },
  },
  fill: { kick: "x..x....", snare: "....x.xx" },
  parts: {
    i: {
      lead: ". . . . . . . .",
      easy: ". . . . . . . .",
      medium: ". . . . . . . .",
      hard: ". . . . . . . .",
      chords: "D", groove: "quiet",
    },
    v: {
      lead: "d4+f#4 - - e4 d4 - f#4+a4 d5 | d5+f#5 - - - b4+d5 - c#5 b4 | g4+b4 - d5 g4 g4+b4 - - a4 | e4 - a4 c#5 a4+e5 - - -",
      easy: "2 - - . 1 - . . | 3 - - - 2 - . . | 2 - . . 2 - - . | 1 - . . 3 - - .",
      medium: "2 - - . 1 . 3 . | 24 - - . 3 . 2 . | 2 . 3 . 2 - - . | 1 . 2 . 4 - - .",
      hard: "13 - - 2 1 . 23 5 | 35 - - - 14 . 3 2 | 23 . 4 1 23 - . 2 | 1 . 2 3 25 - - .",
      chords: "D|Bm|G|A", groove: "quiet",
    },
    h: {
      lead: "g4+b4 - - a4 g4 - d5 b4 | f#4+a4 - - - f#4 a4 d5 - | g4+b4 - - a4 g4 e4 g4 b4 | c#5 - e5 - a4+c#5 - - -",
      easy: "2 - - . 1 - . . | 2 - - - . . 3 . | 2 - - . 1 . . . | 2 . 3 - 2 - - .",
      medium: "2 - - . 1 . 4 3 | 2 - - . 1 . 4 . | 2 - - . 1 . 2 . | 2 . 4 . 2 - - .",
      hard: "24 - - 3 1 . 5 4 | 23 - - - 1 3 5 . | 24 - - 3 2 1 2 4 | 3 . 5 . 23 - - .",
      chords: "G|D|Em|A",
    },
    q: {
      lead: "b4+d5 - - - b4 a4 f#4 - | a4 - - g#4 f#4 - c#5 - | d5 b4 g4 - b4 d5 b4+g5 - | e5 - - - . a4 b4 c#5",
      easy: "3 - - - . . 1 - | 2 - - . 1 - . . | . . . . 2 . 3 . | 2 - - - . . . .",
      medium: "4 - - . 3 . 1 . | 2 - - . 1 . 4 . | 3 . 1 . 2 . 4 . | 3 - - . . 1 . 2",
      hard: "35 - - - 4 3 1 . | 3 - - 2 1 . 5 . | 4 2 1 . 3 4 25 . | 4 - - - . 1 2 3",
      chords: "Bm|F#m|G|A", groove: "quiet",
    },
    c: {
      lead: "b4+d5 - - b4 g4 - b4 d5 | c#5+e5 - - c#5 a4 - c#5 e5 | d5+f#5 - e5 d5 b4 - d5 f#5 | b4+g5 - - - f#5 e5 d5 b4",
      easy: "2 - - . 1 - . . | 2 - - . 1 - . . | 3 - . . 1 - . . | 3 - - - . . 2 .",
      medium: "24 - - . 1 . 2 . | 24 - - . 1 . 2 . | 4 . 3 . 1 . 3 . | 4 - - . 3 . 2 .",
      hard: "35 - . 3 1 . 3 5 | 35 - . 3 1 . 3 5 | 35 . 4 3 2 . 3 5 | 25 - - - 4 3 2 1",
      chords: "G|A|Bm|G",
    },
    z: {
      lead: "f#4+d5 - - - - - . .",
      easy: "2 - - - - - . .",
      medium: "13 - - - - - . .",
      hard: "24 - - - - - . .",
      chords: "D", groove: "last",
    },
  },
};
