/*
 * Six records that don't exist, written down as notes. The same notes are
 * played by a small synthesizer and read by the light along the glass, so the
 * light is on the beat with the sound off as well.
 */
export type Voice = "kick" | "snare" | "hat" | "bass" | "pluck" | "pad" | "lead";
/** When, in beats from the start of its bar, how long, how high as a MIDI note, and how loud from 0 to 1. */
export type Note = { at: number; long: number; voice: Voice; pitch: number; loud: number };
export type Track = {
  id: string;
  name: string;
  by: string;
  /** Beats a minute, beats in a bar, and bars from beginning to end. */
  pace: number;
  beats: number;
  bars: number;
  /** A chord for each bar, going round: its root and the kind it is. */
  chords: [root: number, kind: "major" | "minor" | "open"][];
  /** One letter for each half beat of a bar: x hits, o softly, - not. */
  kick: string;
  snare: string;
  hat: string;
  bass: string;
  /** Which note of the chord, for each half beat, or - for none. */
  pluck: string;
  lead?: string;
  /** How bright the synthesizer is, from 0 to 1. */
  bright: number;
};

export const tracks: Track[] = [
  { id: "lorry", name: "Slow Lorry", by: "The Verges", pace: 84, beats: 4, bars: 56, chords: [[45, "minor"], [41, "major"], [48, "major"], [43, "major"]], kick: "x---ox--", snare: "--x---x-", hat: "o-o-o-oo", bass: "x--x--o-", pluck: "0-2-1-3-", bright: 0.35 },
  { id: "salt", name: "Salt on the Dashboard", by: "Ottoline Frey", pace: 104, beats: 4, bars: 72, chords: [[50, "major"], [47, "minor"], [43, "major"], [45, "open"]], kick: "x---x---", snare: "--x---x-", hat: "-o-o-o-o", bass: "x-x-x-xo", pluck: "02132313", lead: "4---3-2---1-----", bright: 0.6 },
  { id: "contraflow", name: "Contraflow", by: "Night Depot", pace: 126, beats: 4, bars: 88, chords: [[38, "minor"], [38, "minor"], [41, "major"], [36, "open"]], kick: "x-x-x-x-", snare: "--x---x-", hat: "-x-x-x-x", bass: "-xx-xx-x", pluck: "0-3-0-32", bright: 0.8 },
  { id: "goats", name: "Goats, Mostly", by: "Upper Marrow Band", pace: 138, beats: 3, bars: 104, chords: [[43, "major"], [48, "major"], [40, "minor"], [50, "major"]], kick: "x-----", snare: "--o-o-", hat: "o-----", bass: "x---o-", pluck: "021232", lead: "3-42--1-3---", bright: 0.7 },
  { id: "layby", name: "Long Lay-by", by: "Pale Signal", pace: 62, beats: 4, bars: 40, chords: [[41, "major"], [45, "minor"], [48, "open"], [43, "open"]], kick: "o-------", snare: "--------", hat: "----o---", bass: "x-------", pluck: "0---2---", lead: "----4-------3---", bright: 0.2 },
  { id: "kettle", name: "Kettle Switch", by: "Juno Harrow", pace: 112, beats: 4, bars: 76, chords: [[46, "major"], [43, "minor"], [48, "minor"], [41, "major"]], kick: "x--x--x-", snare: "--x---xo", hat: "ooxoooxo", bass: "x--x--xx", pluck: "31203120", bright: 0.55 },
];

const thirds = { major: 4, minor: 3, open: 5 };
/** The notes of a chord, going up for as long as anyone asks. */
const toneOf = ([root, kind]: Track["chords"][number], step: number) => root + 24 + [0, thirds[kind], 7, 12, 12 + thirds[kind], 19][step % 6];

export const secondsOf = (track: Track) => Math.round((track.bars * track.beats * 60) / track.pace);

/** What's played in one bar. It begins with little and ends with little. */
export function barOf(track: Track, bar: number): Note[] {
  if (bar < 0 || bar >= track.bars) return [];
  const chord = track.chords[bar % track.chords.length];
  const notes: Note[] = [];
  const drums = bar >= 4 && bar < track.bars - 2 && bar % 16 !== 15;
  const put = (line: string, voice: Voice, long: number, pitch: (letter: string) => number) => {
    for (let half = 0; half < track.beats * 2; half++) {
      const letter = line[half % line.length];
      if (letter !== "-") notes.push({ at: half / 2, long, voice, pitch: pitch(letter), loud: letter === "o" ? 0.45 : 0.85 });
    }
  };
  if (drums) {
    put(track.kick, "kick", 0.3, () => 36);
    put(track.snare, "snare", 0.2, () => 60);
    put(track.hat, "hat", 0.08, () => 90);
  }
  if (bar >= 2) put(track.bass, "bass", 0.45, () => chord[0]);
  put(track.pluck, "pluck", 0.7, (letter) => toneOf(chord, Number(letter)));
  for (const step of [0, 1, 2]) notes.push({ at: 0, long: track.beats, voice: "pad", pitch: toneOf(chord, step) - 12, loud: 0.4 });
  if (track.lead && bar >= 8 && bar % 16 >= 8) {
    // A tune takes two bars to say.
    const [from, to] = [(bar % 2) * track.beats * 2, ((bar % 2) + 1) * track.beats * 2];
    [...track.lead].slice(from, to).forEach((letter, half) => letter !== "-" && notes.push({ at: half / 2, long: 1.4, voice: "lead", pitch: toneOf(chord, Number(letter)) + 12, loud: 0.6 }));
  }
  return notes;
}

export type Levels = { low: number; mid: number; high: number };
const bands: Record<Voice, [low: number, mid: number, high: number]> = { kick: [1, 0, 0], bass: [0.55, 0.1, 0], snare: [0.1, 0.5, 0.45], pluck: [0, 0.7, 0.15], pad: [0.06, 0.12, 0.04], lead: [0, 0.5, 0.6], hat: [0, 0, 0.7] };
const kept = new Map<string, Note[]>();
const barKept = (track: Track, bar: number) => {
  const key = `${track.id} ${bar}`;
  let notes = kept.get(key);
  if (!notes) {
    if (kept.size > 8) kept.clear();
    kept.set(key, (notes = barOf(track, bar)));
  }
  return notes;
};
/** How much there is of the low, the middle and the high at that second, each from 0 to 1. */
export function levelsAt(track: Track, seconds: number): Levels {
  const beat = (seconds * track.pace) / 60;
  const bar = Math.floor(beat / track.beats);
  const levels = { low: 0, mid: 0, high: 0 };
  for (const which of [bar - 1, bar]) {
    for (const { at, long, voice, loud } of barKept(track, which)) {
      const since = beat - which * track.beats - at;
      if (since < 0 || since > long + 2) continue;
      const swell = voice === "pad" ? Math.min(1, since) * (since > long ? Math.max(0, 1 - (since - long)) : 1) : Math.exp(-since * (voice === "hat" ? 9 : voice === "kick" ? 3.4 : 2.2)) * Math.min(1, since * 24 + 0.2);
      const [low, mid, high] = bands[voice];
      levels.low += low * loud * swell;
      levels.mid += mid * loud * swell;
      levels.high += high * loud * swell;
    }
  }
  return { low: Math.min(1, levels.low), mid: Math.min(1, levels.mid * 0.8), high: Math.min(1, levels.high) };
}
export const clockOf = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
