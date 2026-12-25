/* Music as it's written down here: a line of small steps, each a note, a rest, or more of the note before. No page and no sound in here. */

export type Voice = "kick" | "snare" | "hat" | "stick" | "bass" | "strum" | "lead" | "piano" | "left";
/** Something to be heard, in beats or in seconds: whoever makes it says which. */
export type Heard = { voice: Voice; at: number; pitch: number; long: number; loud: number };

const letters: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
/** A note by its name, "f#4", as the number of its key. The middle C is 60. */
export function pitchOf(name: string): number {
  const [, letter, sharp, octave] = /^([a-g])(#?)(\d)$/.exec(name) ?? [];
  if (!letter) throw new Error(`There’s no such note: ${name}`);
  return 12 * (Number(octave) + 1) + letters[letter] + (sharp ? 1 : 0);
}

const kinds: Record<string, number[]> = { "": [0, 4, 7], m: [0, 3, 7], "7": [0, 4, 10], dim: [0, 3, 6] };
/** A chord by its name, "F#m": its lowest note from 0 to 11, and how far above that the others are. */
export function chordOf(name: string): { root: number; notes: number[] } {
  const [, letter, sharp, kind] = /^([A-G])(#?)(m|7|dim)?$/.exec(name) ?? [];
  if (!letter) throw new Error(`There’s no such chord: ${name}`);
  return { root: letters[letter.toLowerCase()] + (sharp ? 1 : 0), notes: kinds[kind ?? ""] };
}

/** One thing on a line: when it begins and how long it lasts, in steps. */
export type Written = { at: number; what: string; long: number };
/** A dot is nothing, a dash is more of what was there, and a stroke is where a bar ends, for whoever reads it. */
export function readLine(line: string): Written[] {
  const all: Written[] = [];
  line.split(/[\s|]+/).filter(Boolean).forEach((what, at) => {
    if (what === "-") {
      if (all.length) all[all.length - 1].long++;
    } else if (what !== ".") all.push({ at, what, long: 1 });
  });
  return all;
}
/** How many steps a line has. */
export const stepsOf = (line: string) => line.split(/[\s|]+/).filter(Boolean).length;
