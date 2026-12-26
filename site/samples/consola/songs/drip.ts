import type { Song } from "../songs.js";

export const drip: Song = {
  id: "drip", name: "The Drip Has Moved", hard: 3, pace: 168, steps: 2, ahead: 1.6, form: "i r v r h v h q s t h r z",
  grooves: {
    main: { kick: "x..xx...", snare: "..x...x.", hat: "xxxxxxxx", bass: "r.5.8.5.", strum: ".x.x.x.x" },
    big: { kick: "x.x.xx..", snare: "..x...xx", hat: "xxxxxxxx", bass: "rr5r8r5r", strum: "x.xx.xx." },
    quiet: { kick: "x.......", snare: "....x...", hat: "x.x.x.x.", bass: "r...5...", strum: "x.....x." },
    last: { kick: "x.......", snare: "x.......", hat: "x.......", bass: "r.......", strum: "x......." },
  },
  fill: { kick: "x..xx...", snare: "..x.xxxx" },
  parts: {
    i: {
      lead: ". . . . . . . .",
      easy: ". . . . . . . .",
      medium: ". . . . . . . .",
      hard: ". . . . . . . .",
      chords: "Dm", groove: "quiet",
    },
    r: {
      lead: "d5 d5 d5 a4 f4 a4 d5 e5 | f5 e5 d5 d5 d5 a4 f4 e4 | a#4 a#4 a#4 f4 d4 f4 a#4 c5 | c#5 b4 a4 a4 e4 a4 c#5 e5",
      easy: "3 . . . 1 . . . | 3 . . . . . . . | 2 . . . 1 . . . | 3 . . . 1 . . .",
      medium: "3 3 . 2 1 2 3 . | 4 . 3 3 3 . 2 . | 3 3 . 2 1 2 3 . | 4 . 2 2 1 . 3 .",
      hard: "3 3 3 2 1 2 3 4 | 5 4 3 3 3 2 1 1 | 3 3 3 2 1 2 3 4 | 4 3 2 2 1 2 3 4",
      chords: "Dm|Dm|A#|A",
    },
    v: {
      lead: "g4 a#4 d5 g5 d5 a#4 g4 f4 | f4 a4 d5 f5 d5 a4 f4 e4 | e4 a4 c#5 e5 c#5 a4 e4 c#5 | d5 - - a4 d5 f5 e5 d5",
      easy: "1 . . . 3 . . . | 1 . . . 3 . . . | 1 . . . . . . . | 2 - - . . . . .",
      medium: "1 . 3 4 . 2 1 . | 1 . 3 4 . 2 1 . | 1 . 3 4 . 2 1 . | 3 - . . 3 4 3 .",
      hard: "1 2 4 5 4 2 2 1 | 1 2 4 5 4 2 2 1 | 1 2 4 5 4 2 1 4 | 4 - - 2 4 5 4 3",
      chords: "Gm|Dm|A|Dm",
    },
    h: {
      lead: "a4+c5 - c5 c5 a4+c5 a4 f4 a4 | g4+c5 - c5 c5 g4+c5 g4 e4 g4 | a#4+d5 - d5 d5 a#4+d5 f5 g5 a#5 | a5 g5 e5 c#5 a4 c#5 e5 g5",
      easy: "3 - . . 3 . . . | 3 - . . 3 . . . | 1 - . . . . . . | 3 . . . 1 . . .",
      medium: "24 . 4 4 24 . 1 . | 24 . 4 4 24 . 1 . | 13 . 3 3 13 . 4 . | 4 . 3 2 1 . 3 .",
      hard: "24 . 4 4 24 2 1 2 | 24 . 4 4 24 2 1 2 | 12 . 2 2 12 3 4 5 | 4 4 3 2 1 2 3 4",
      chords: "F|C|Gm|A", groove: "big",
    },
    q: {
      lead: "f5 - - - d5 - a#4 - | c5 - - - a4 - f4 - | g4 g4 a#4 a#4 d5 d5 g5 f5 | e5 e5 c#5 c#5 a4 a4 c#5 e5",
      easy: "3 - - . 2 - . . | 3 - - . 2 - . . | 1 . . . 2 . . . | 3 . . . 1 . . .",
      medium: "4 - - . 3 . 1 . | 4 - - . 3 . 1 . | 1 . 2 2 3 . 4 . | 4 . 3 3 1 . 3 .",
      hard: "5 - - - 3 . 1 . | 5 - - - 3 . 1 . | 1 1 2 2 3 3 5 4 | 4 4 3 3 1 1 3 4",
      chords: "A#|F|Gm|A", groove: "quiet",
    },
    s: {
      lead: "a4 d5 f5 a5 f5 a5 d6 c6 | g4 c5 e5 g5 e5 g5 c6 a#5 | f4 a#4 d5 f5 d5 f5 a#5 a5 | e5 f5 e5 c#5 a4 a4 c#5 e5",
      easy: "1 . . . 2 . . . | 1 . . . 2 . . . | 1 . . . 2 . . . | 3 . . . 1 . . .",
      medium: "1 2 3 4 . 3 4 . | 1 2 3 4 . 3 4 . | 1 2 3 4 . 3 4 . | 3 4 3 . 1 . 2 .",
      hard: "1 2 3 4 3 4 5 4 | 1 2 3 4 3 4 5 4 | 1 2 3 4 3 4 5 4 | 4 5 4 2 1 1 2 4",
      chords: "Dm|C|A#|A", groove: "big",
    },
    t: {
      lead: "d5+f5 f5 f5 e5 d5 a4 d5 f5 | d5+g5 g5 g5 f5 d5 a#4 d5 g5 | a4+e5 f5 e5 c#5 a4 c#5 e5 g5 | a5 g5 e5 c#5 a4 g4 e4 c#5",
      easy: "3 . . . 2 . . . | 3 . . . 2 . . . | 3 . . . 1 . . . | 3 . . . 1 . . .",
      medium: "24 . 4 3 2 . 2 . | 24 . 4 3 2 . 2 . | 13 . 3 2 1 . 3 . | 4 . 3 2 1 . 1 .",
      hard: "24 4 4 3 2 1 2 4 | 24 4 4 3 2 1 2 4 | 24 5 4 3 1 2 3 4 | 5 4 3 2 2 2 1 3",
      chords: "Dm|Gm|A|A", groove: "big",
    },
    z: {
      lead: "a4+d5 - - - - - . .",
      easy: "2 - - - - - . .",
      medium: "13 - - - - - . .",
      hard: "25 - - - - - . .",
      chords: "Dm", groove: "last",
    },
  },
};
