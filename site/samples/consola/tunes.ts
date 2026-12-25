/* What comes on a roll for the spinet. Each is written as it's played, a line for the right hand and a chord to a bar for the left. */
import { chordOf, pitchOf, readLine, stepsOf, type Heard } from "./music.js";

/** What has to go down together, and for how long. In beats. */
export type Step = { at: number; long: number; pitches: number[] };
export type Tune = {
  id: string;
  name: string;
  /** From 1 to 3. */
  hard: number;
  /** Beats in a minute, for the left hand to begin with. After that it goes by the right one. */
  pace: number;
  /** Beats in a bar. */
  bar: number;
  /** Two of these to a beat. */
  right: string;
  chords: string;
  /** What the left hand does in each bar, in the same steps: the lowest note, its fifth, or the rest of the chord. */
  left: string;
};

const HALVES = 2;

const crumbs: Tune = {
  id: "crumbs",
  name: "Crumbs on the Lid",
  hard: 1,
  pace: 104,
  bar: 4,
  right: `e4 - g4 - e4 - c4 - | d4 - - - g4 - - - | e4 - g4 - a4 - g4 - | e4 - - - - - . . |
    f4 - a4 - f4 - d4 - | e4 - - - g4 - - - | d4 - e4 - f4 - d4 - | c4 - - - - - . . |
    a4 - a4 - g4 - f4 - | g4 - - - e4 - - - | f4 - f4 - e4 - d4 - | g4 - - - - - . . |
    e4 - g4 - e4 - c4 - | d4 - - - g4 - - - | f4 - e4 - d4 - g4 - | c4 - - - - - . .`,
  chords: "C G Am C F C G C F C Dm G C G G C",
  left: "r . c . 5 . c .",
};

const snow = {
  first: "a4 - c5 - b4 - | g#4 - - - e4 - | a4 - c5 - e5 - | d5 - - - - - | c5 - e5 - c5 - | b4 - g#4 - b4 - | a4 - c5 - a4 - | g#4 - - - - -",
  second: "a4 - c5 - b4 - | g#4 - - - e4 - | a4 - b4 - c5 - | f4 - - - a4 - | e4 - a4 - c5 - | b4 - a4 - g#4 - | a4 - - - - - | - - - - . .",
  between: "g4 - c5 - e5 - | e5 - d5 - b4 - | c5 - a4 - f4 - | g4 - - - - - | f4 - a4 - d5 - | c5 - b4 - a4 - | b4 - g#4 - f#4 - | e4 - - - - -",
};
const bins: Tune = {
  id: "bins",
  name: "Snow on the Bins",
  hard: 2,
  pace: 126,
  bar: 3,
  right: `${snow.first} | ${snow.second} | ${snow.between} | ${snow.second}`,
  chords: "Am E Am Dm Am E F E Am E Am Dm Am E Am Am C G F C Dm Am E E Am E Am Dm Am E Am Am",
  left: "r . c . c .",
};

const cat: Tune = {
  id: "cat",
  name: "The Cat at Ten Past Four",
  hard: 3,
  pace: 132,
  bar: 4,
  right: `c4 d#4 e4 g4 - a4 g4 e4 | a#4 - a4 g4 - - . . | f4 g#4 a4 c5 - a4 g#4 f4 | g4 - e4 d#4 e4 c4 . . |
    b4+f4 - . b4+f4 - d4 f4 . | a4+d#4 - . a4+d#4 - c4 d#4 . | e4+g4 - c5 - a4 g4 d#4 e4 | c4+e4 - - - g4 - . . |
    a4 c5 a4 e4 - g#4 a4 - | f#4 a4 c5 a4 f#4 d4 - - | g4 b4 g4 f4 - d4 f4 - | e4 g4 e4 c4 - - . . |
    f4+a4 - c5 a4 - f4 . . | f#4+a4 - c5 a4 - f#4 . . | g4+c5 - a4 g4 e4 d#4 e4 g4 | f4+b4 - d4 - c4+e4 - - - |
    c4 d#4 e4 g4 - a4 g4 e4 | a#4 - a4 g4 - - . . | f4 g#4 a4 c5 - a4 g#4 f4 | e4+g4+c5 - - - - - . .`,
  chords: "C C7 F C G7 F7 C C Am D7 G7 C F D7 C G7 C C7 F C",
  left: "r . c . 5 . c .",
};

export const tunes: Tune[] = [crumbs, bins, cat];
export const tuneOf = (id: string | null | undefined) => tunes.find((tune) => tune.id === id) ?? null;

export type Roll = { steps: Step[]; /** What the left hand has, in beats. */ left: Heard[]; /** All of it, in beats. */ long: number };
const kept = new Map<string, Roll>();
export function rollOf(tune: Tune): Roll {
  const before = kept.get(tune.id);
  if (before) return before;
  const steps = readLine(tune.right).map(({ at, what, long }) => ({ at: at / HALVES, long: long / HALVES, pitches: what.split("+").map(pitchOf) }));
  const left: Heard[] = [];
  tune.chords.split(" ").forEach((name, bar, all) => {
    const { root, notes } = chordOf(name);
    const low = root + (root > 6 ? 36 : 48);
    const last = bar === all.length - 1;
    readLine(tune.left).forEach(({ at, what }) => {
      if (last && at) return;
      const now = bar * tune.bar + at / HALVES;
      const long = last ? tune.bar * 0.7 : 0.7;
      if (what !== "c") return void left.push({ voice: "left", at: now, pitch: low + (what === "5" ? notes[2] - (root > 1 && root < 7 ? 12 : 0) : 0), long, loud: 0.34 });
      // The rest of it lies in the octave under the right hand, whichever way it comes out.
      for (const up of notes.slice(1)) left.push({ voice: "left", at: now, pitch: 48 + ((low + up) % 12), long: 0.35, loud: 0.2 });
    });
  });
  const roll = { steps, left, long: stepsOf(tune.right) / HALVES };
  kept.set(tune.id, roll);
  return roll;
}
