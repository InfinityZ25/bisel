/*
 * What each film sounds like, written down: which noises lie under it and how
 * much of each at any second, and what's played, beat by beat. No audio in
 * here. It's a score, and soundtrack.ts is the band.
 */
import type { FilmId } from "./films.js";
import { ease, seeded } from "./posters/press.js";

export type Bed = "rain" | "wind" | "sea" | "deep" | "crackle" | "street";
export type Voice = "pluck" | "box" | "pad" | "bass" | "keys" | "brush";
/** A note: which, by its number on a piano, how long, in seconds, and how loud. */
export type Note = { voice: Voice; note: number; long: number; much: number };
export type Happening = "thunder" | "whistle" | "horn" | "call" | "clack" | "applause" | "sneeze" | "splash";
export type Score = {
  beds: Partial<Record<Bed, (at: number) => number>>;
  /** In seconds. */
  beat: number;
  play: (beat: number, at: number) => Note[];
  happens: [at: number, what: Happening][];
};

const always = (much: number) => () => much;
const between = (from: number, to: number, soft = 4) => (at: number) => ease(from - soft, from + soft, at) * (1 - ease(to - soft, to + soft, at));
const pads = (chord: number[], long: number, much: number): Note[] => chord.map((note) => ({ voice: "pad", note, long, much: much / chord.length }));
/** The same throw of the dice for the same beat, so that it can be played again. */
const chance = (beat: number, salt = 0) => seeded(beat * 7.13 + salt * 3.7 + 1)();
/** Every so many seconds, for as long as it lasts. */
const each = (from: number, to: number, every: number, what: Happening) => Array.from({ length: Math.floor((to - from) / every) }, (_, index): [number, Happening] => [from + index * every, what]);

/** One chord every `bar` beats, and a few of its notes picked out above it. */
const drift = (chords: number[][], { bar = 8, voice = "pluck" as Voice, often = 0.34, up = 12, much = 0.5, under = 0.5 } = {}) => (beat: number, at: number): Note[] => {
  const chord = chords[Math.floor(beat / bar) % chords.length];
  const notes = beat % bar === 0 ? pads(chord, bar * 0.9, under) : [];
  if (at > 3 && chance(beat) < often) notes.push({ voice, note: chord[Math.floor(chance(beat, 1) * chord.length)] + up + (chance(beat, 2) < 0.3 ? 12 : 0), long: 1.8, much: much * (0.6 + chance(beat, 3) * 0.4) });
  return notes;
};

/** A waltz in C minor, for two shadows and a wireless. Each row is four bars of three. 0 is a rest. */
const WALTZ = [
  67, 0, 72, 75, 74, 72, 74, 0, 0, 67, 0, 0, 67, 0, 71, 74, 72, 71, 72, 0, 0, 0, 0, 0,
  67, 0, 72, 75, 74, 72, 77, 0, 0, 75, 0, 74, 72, 0, 74, 71, 0, 67, 72, 0, 0, 0, 0, 0,
  79, 0, 77, 75, 0, 74, 75, 0, 72, 68, 0, 0, 77, 0, 75, 74, 0, 72, 74, 0, 71, 67, 0, 0,
  67, 0, 72, 75, 74, 72, 80, 0, 79, 77, 0, 75, 74, 0, 72, 71, 0, 74, 72, 0, 0, 0, 0, 0,
];
const WALTZ_UNDER = [[48, 60, 63, 67], [48, 60, 63, 67], [43, 59, 62, 65], [43, 59, 62, 65], [43, 59, 62, 65], [43, 59, 62, 65], [48, 60, 63, 67], [48, 60, 63, 67]];
const waltz = (beat: number, at: number): Note[] => {
  if (at < 26) return [];
  const [bar, third] = [Math.floor(beat / 3), beat % 3];
  const [bass, ...chord] = WALTZ_UNDER[bar % 8];
  const notes: Note[] = third === 0 ? [{ voice: "bass", note: bass, long: 0.8, much: 0.55 }] : chord.map((note) => ({ voice: "keys", note, long: 0.32, much: 0.13 }));
  notes.push({ voice: "brush", note: third === 0 ? 40 : 60, long: 0.12, much: third === 0 ? 0.05 : 0.09 });
  const tune = WALTZ[beat % WALTZ.length];
  if (tune && at > 34) notes.push({ voice: "keys", note: tune, long: 0.9, much: 0.42 });
  return notes;
};

/** A march for something with a paper crown on. */
const MARCH = [72, 72, 76, 79, 84, 0, 79, 0, 81, 81, 77, 74, 79, 0, 0, 0, 72, 72, 76, 79, 84, 0, 79, 0, 77, 74, 71, 74, 72, 0, 0, 0];
const MARCH_UNDER = [48, 52, 53, 55, 48, 52, 55, 48];
const march = (beat: number, at: number): Note[] => {
  const grim = ease(80, 90, at) * (1 - ease(118, 128, at));
  const note = MARCH[beat % 32];
  const notes: Note[] = [];
  // In the storm it's the same tune, in the wrong key, and somebody's turning the handle too slowly.
  if (note && (grim < 0.5 || beat % 2 === 0)) notes.push({ voice: "box", note: note - (grim > 0.5 ? 13 : 0), long: 1.2, much: 0.4 });
  if (beat % 4 === 0) notes.push({ voice: "bass", note: MARCH_UNDER[Math.floor(beat / 4) % 8] - (grim > 0.5 ? 1 : 0), long: 0.7, much: 0.4 });
  return notes;
};

const scores: Partial<Record<FilmId, Score>> = {
  delayed: { beds: { rain: (at) => 0.75 * (1 - ease(150, 200, at)), wind: between(50, 150, 12), street: between(39, 208, 5) }, beat: 0.62, play: drift([[50, 57, 62, 65], [46, 53, 58, 62], [53, 57, 60, 65], [48, 55, 60, 64]]), happens: [[30, "whistle"], [78.4, "thunder"], [84.9, "thunder"], [98.6, "thunder"], [113.2, "thunder"], [130.4, "thunder"], [143.6, "thunder"], [157, "thunder"], ...each(44, 206, 1.24, "clack")] },
  east: { beds: { street: always(0.6) }, beat: 0.78, play: drift([[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]], { voice: "keys", often: 0.42, much: 0.42 }), happens: [] },
  keeper: { beds: { sea: always(0.8), wind: (at) => 0.3 + 0.4 * between(70, 170, 16)(at) }, beat: 1.1, play: drift([[38, 45, 50], [38, 46, 50], [36, 43, 48], [38, 45, 50]], { often: 0.2, up: 24, much: 0.4 }), happens: each(9, 212, 17, "horn") },
  lamp: { beds: { crackle: always(0.7) }, beat: 0.36, play: waltz, happens: [] },
  water: { beds: { sea: (at) => 0.7 * (1 - between(92, 186, 5)(at)), deep: between(92, 186, 5) }, beat: 1.2, play: drift([[45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59], [40, 47, 52, 55]], { often: 0.26, up: 12, much: 0.4, under: 0.7 }), happens: [[81, "splash"], [112, "call"], [131, "call"], [148, "call"], [161, "call"], [174, "call"], [203, "splash"]] },
  king: { beds: { crackle: always(0.35) }, beat: 0.42, play: march, happens: [[89, "thunder"], [98, "thunder"], [109, "thunder"], [166, "sneeze"], [190, "applause"], [196, "applause"]] },
};
/** The ones that aren't here have only a poster, and a few notes that go with it. */
export function scoreOf(film: FilmId): Score {
  const own = scores[film];
  if (own) return own;
  const root = 45 + Math.floor(seeded(film.length * 31 + film.charCodeAt(0))() * 8);
  return { beds: { crackle: always(0.5) }, beat: 0.56, play: drift([[root, root + 7, root + 12, root + 16], [root - 4, root + 3, root + 8, root + 12]], { voice: "box", often: 0.6, up: 24, much: 0.34 }), happens: [] };
}
