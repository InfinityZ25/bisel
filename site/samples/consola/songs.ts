/*
 * The three songs of Plectrum, all of them made up here. Each is written in
 * parts of a few bars: what the guitar plays, where that lies on the road, and
 * the chords for the band. A road says less than the guitar does where the song
 * is meant to be easy, and never asks for anything that isn't heard.
 */
import { chordOf, pitchOf, readLine, stepsOf, type Heard } from "./music.js";
import type { Lane, Note } from "./plectrum.js";

/** What the band does in every bar, a sign for each step: a dot is nothing. For the bass, r is the root, 5 the fifth and 8 the root above. */
type Groove = { kick: string; snare: string; hat: string; bass: string; strum: string };
type Part = { lead: string; road: string; chords: string; groove?: string };
export type Song = {
  id: string;
  name: string;
  /** Out of three. */
  hard: 1 | 2 | 3;
  /** Beats in a minute, and steps in a beat. */
  pace: number;
  steps: number;
  /** How many seconds before it's due a note can be seen coming. */
  ahead: number;
  parts: Record<string, Part>;
  /** The parts, in the order they come in. */
  form: string;
  grooves: Record<string, Groove>;
  /** What the drums do in the last bar of a part. */
  fill: { snare: string; kick: string };
};

/** Four to a bar, in all three. */
export const BAR = 4;

const kettle: Song = {
  id: "kettle", name: "Kettle Weather", hard: 1, pace: 96, steps: 2, ahead: 2.3, form: "i a b c d e b d",
  grooves: {
    main: { kick: "x..xx...", snare: "..x...x.", hat: "xxxxxxxx", bass: "r..r5.r.", strum: "x.xx.xx." },
    quiet: { kick: "x...x...", snare: "........", hat: "x.x.x.x.", bass: "r...5...", strum: "x...x.x." },
  },
  fill: { snare: "..x..xxx", kick: "x...x..." },
  parts: {
    i: { lead: ". . . . . . . . | . . . . . . . .", road: ". . . . . . . . | . . . . . . . .", chords: "G|D", groove: "quiet" },
    a: {
      lead: "b4 - - a4 g4 - . . | g4 - a4 - b4 - - - | c5 - - b4 a4 - g4 - | a4 - - - - - . .",
      road: "3 . . 2 1 . . . | 1 . 2 . 3 . . . | 4 . . 3 2 . 1 . | 2 - - - - - . .",
      chords: "G|Em|C|D", groove: "quiet",
    },
    b: {
      lead: "b4 - - a4 g4 - . . | g4 - a4 - b4 - d5 - | e5 - - d5 b4 - g4 - | a4 - - - g4 - - -",
      road: "3 . . 2 1 . . . | 1 . 2 . 3 . 4 . | 4 . . 3 2 . 1 . | 2 . . . 1 - - .",
      chords: "G|Em|C|G",
    },
    c: {
      lead: "e5 - e5 - d5 - c5 - | b4 - - - d5 - - - | a4 - a4 - b4 - c5 - | b4 - - - g4 - . .",
      road: "4 . 4 . 3 . 2 . | 2 - - . 3 - - . | 1 . 1 . 2 . 3 . | 2 - - . 1 . . .",
      chords: "C|G|D|Em",
    },
    d: {
      lead: "e5 - e5 - g5 - e5 - | d5 - - - b4 - - - | a4 - b4 - a4 - f#4 - | g4 - - - - - . .",
      road: "3 . 3 . 4 . 3 . | 3 - - . 2 - - . | 2 . 3 . 2 . 1 . | 1 - - - - - . .",
      chords: "C|G|D|G",
    },
    e: {
      lead: "e4 - g4 - b4 - - - | a4 - f#4 - d4 - - - | e4 - g4 - c5 - - - | b4 - a4 - - - . .",
      road: "1 . 2 . 3 . . . | 3 . 2 . 1 . . . | 1 . 2 . 4 . . . | 3 . 2 - - - . .",
      chords: "Em|D|C|D", groove: "quiet",
    },
  },
};

const lift: Song = {
  id: "lift", name: "The Lift Is Out Again", hard: 2, pace: 120, steps: 2, ahead: 1.95, form: "i r v r k l d k l",
  grooves: {
    main: { kick: "x...x.x.", snare: "..x...x.", hat: "xxxxxxxx", bass: "rrrrrr5r", strum: "x..x..x." },
    big: { kick: "x.xx..x.", snare: "..x...x.", hat: "x.x.x.x.", bass: "rrr8rr5r", strum: "xxxxxxxx" },
    quiet: { kick: "x.......", snare: "........", hat: "x.x.x.x.", bass: "r...r...", strum: "x......." },
  },
  fill: { snare: "..x.xxxx", kick: "x.x....." },
  parts: {
    i: { lead: ". . . . . . . . | . . . . . . . .", road: ". . . . . . . . | . . . . . . . .", chords: "Am|G", groove: "quiet" },
    r: {
      lead: "a4 . a4 c5 . d5 . e5 | - . c5 . a4 . g4 . | g4 . g4 a4 . c5 . d5 | - . b4 . g4 . e4 .",
      road: "1 . 1 2 . 3 . 4 | - . 3 . 2 . 1 . | 1 . 1 2 . 3 . 4 | - . 3 . 2 . 1 .",
      chords: "Am|F|C|G",
    },
    v: {
      lead: "a4 - - c5 b4 a4 . . | c5 - - a4 g4 f4 . . | e5 - - d5 c5 g4 . . | d5 - b4 - g4 - - -",
      road: "1 - . 3 2 1 . . | 4 - . 3 2 1 . . | 4 - . 3 2 1 . . | 3 . 2 . 1 - - .",
      chords: "Am|F|C|G",
    },
    k: {
      lead: "a4+c5 - . a4+c5 . a4 c5 . | c5+e5 - . c5+e5 . c5 e5 . | b4+d5 - . b4+d5 . b4 d5 . | a4+c5 - - - b4 a4 g4 .",
      road: "13 . . 13 . 1 3 . | 24 . . 24 . 2 4 . | 13 . . 13 . 1 3 . | 23 - - . 3 2 1 .",
      chords: "F|C|G|Am", groove: "big",
    },
    l: {
      lead: "a4+c5 - . a4+c5 . a4 c5 . | c5+e5 - . c5+e5 . c5 e5 . | d5+g5 - . f5 . e5 d5 . | a4+c5 - - - - - . .",
      road: "13 . . 13 . 1 3 . | 24 . . 24 . 2 4 . | 34 . . 4 . 3 2 . | 12 - - - - - . .",
      chords: "F|C|G|Am", groove: "big",
    },
    d: {
      lead: "d5 . f5 . a5 . f5 . | e5 . c5 . a4 . c5 . | d5 . f5 . a5 . g5 f5 | e5 - - - g#4 - b4 -",
      road: "1 . 2 . 4 . 2 . | 3 . 2 . 1 . 2 . | 1 . 2 . 4 . 3 2 | 3 - - . 1 . 2 .",
      chords: "F|Am|F|E", groove: "quiet",
    },
  },
};

const ladder: Song = {
  id: "ladder", name: "Nobody Moved the Ladder", hard: 3, pace: 138, steps: 4, ahead: 1.6, form: "i r r v v c r s c z",
  grooves: {
    main: { kick: "x..x..x.x..x....", snare: "....x.......x...", hat: "x.x.x.x.x.x.x.x.", bass: "r.rrr.r.r.r.5.r.", strum: "x..x..x.x......." },
    big: { kick: "x..x..x.x.......", snare: "....x.......x.x.", hat: "x.x.x.x.x.x.x.x.", bass: "r.rrr.r.8.r.5.r.", strum: "x..x..x.x.x.x.x." },
    quiet: { kick: "x.......x.......", snare: "............x...", hat: "x...x...x...x...", bass: "r.......r...5...", strum: "x.......x......." },
    last: { kick: "x...............", snare: "................", hat: "x...............", bass: "r...............", strum: "x..............." },
  },
  fill: { snare: "....x...x.x.xxxx", kick: "x..x..x........." },
  parts: {
    i: { lead: ". . . . . . . . . . . . . . . .", road: ". . . . . . . . . . . . . . . .", chords: "Em", groove: "quiet" },
    r: {
      lead: "e4 . e4 g4 a4 . g4 . e4 . d4 . e4 . . . | e4 . e4 g4 a4 . b4 . d5 . b4 a4 g4 . a4 . | g4 . g4 a4 b4 . a4 . g4 . d4 . g4 . . . | a4 . a4 b4 c5 . b4 . a4 . g4 a4 b4 . g4 .",
      road: "2 . 2 3 4 . 3 . 2 . 1 . 2 . . . | 1 . 1 2 3 . 3 . 4 . 3 2 1 . 2 . | 2 . 2 3 4 . 3 . 2 . 1 . 2 . . . | 2 . 2 3 4 . 3 . 2 . 1 2 3 . 1 .",
      chords: "Em|Em|G|Am",
    },
    v: {
      lead: "b4 - - - . . a4 . g4 - - - . . e4 . | c5 - - - . . b4 . g4 - - - . . e4 . | d5 - - - . . c5 . b4 - - - . . g4 . | a4 . a4 . b4 . a4 . f#4 . f#4 . g4 . a4 .",
      road: "4 - - . . . 3 . 2 - - . . . 1 . | 4 - - . . . 3 . 2 - - . . . 1 . | 4 - - . . . 3 . 2 - - . . . 1 . | 2 . 2 . 3 . 2 . 1 . 1 . 2 . 3 .",
      chords: "Em|C|G|D",
    },
    c: {
      lead: "g4+e5 . . g4+e5 . . g4+e5 . d5 . c5 . b4 . c5 . | a4+f#5 . . a4+f#5 . . a4+f#5 . e5 . d5 . c5 . d5 . | b4+g5 . . b4+g5 . . b4+g5 . f#5 . e5 . d5 . b4 . | d5 - - - - - . . b4 . d5 . g5 . d5 . | g4+e5 . . g4+e5 . . g4+e5 . d5 . c5 . b4 . c5 . | a4+f#5 . . a4+f#5 . . a4+f#5 . e5 . d5 . c5 . d5 . | b4+d#5 . . b4+d#5 . . b4+f#5 . e5 . d#5 . c5 . b4 . | b4 . d#5 . f#5 . a5 . b5 - - - - - . .",
      road: "24 . . 24 . . 24 . 3 . 2 . 1 . 2 . | 24 . . 24 . . 24 . 3 . 2 . 1 . 2 . | 14 . . 14 . . 14 . 4 . 3 . 2 . 1 . | 3 - - - - - . . 1 . 2 . 4 . 2 . | 24 . . 24 . . 24 . 3 . 2 . 1 . 2 . | 24 . . 24 . . 24 . 3 . 2 . 1 . 2 . | 13 . . 13 . . 14 . 4 . 3 . 2 . 1 . | 1 . 2 . 3 . 4 . 4 - - - - - . .",
      chords: "C|D|Em|G|C|D|B|B", groove: "big",
    },
    s: {
      lead: "e5 . e5 d5 b4 . d5 . e5 . g5 . e5 d5 b4 . | a4 . b4 d5 e5 . d5 . b4 . a4 . g4 a4 b4 . | c5 . c5 d5 e5 . g5 . e5 . d5 . c5 d5 e5 . | d5 . e5 f#5 g5 . f#5 . e5 . d5 . a4 . b4 . | e5 g5 e5 g5 e5 . d5 . b4 d5 b4 d5 b4 . a4 . | c5 e5 c5 e5 c5 . b4 . g4 b4 g4 b4 g4 . e4 . | a4 b4 c5 b4 c5 . e5 . a5 . g5 . e5 . c5 . | b4 - - - d#5 - - - f#5 - - - a5 - - .",
      road: "3 . 3 2 1 . 2 . 3 . 4 . 3 2 1 . | 1 . 2 3 4 . 3 . 2 . 1 . 1 2 3 . | 1 . 1 2 3 . 4 . 3 . 2 . 1 2 3 . | 1 . 2 3 4 . 3 . 2 . 1 . 1 . 2 . | 3 4 3 4 3 . 2 . 2 3 2 3 2 . 1 . | 3 4 3 4 3 . 2 . 2 3 2 3 2 . 1 . | 1 2 3 2 3 . 3 . 4 . 4 . 3 . 2 . | 1 - - . 2 - - . 3 - - . 4 - - .",
      chords: "Em|Em|C|D|Em|C|Am|B",
    },
    z: { lead: "e4+b4 - - - - - - - - - . . . . . .", road: "14 - - - - - - - - - . . . . . .", chords: "Em", groove: "last" },
  },
};

export const songs: Song[] = [kettle, lift, ladder];
export const songOf = (id: string | null | undefined) => songs.find((song) => song.id === id) ?? null;

/** A song as it goes: what's on the road and what the band plays, in seconds from its first bar. */
export type Score = { notes: Note[]; band: Heard[]; /** Seconds. */ beat: number; long: number };
const kept = new Map<string, Score>();
/** From one part to the next everything is set out once, and kept. */
export function setOut(song: Song): Score {
  const before = kept.get(song.id);
  if (before) return before;
  const beat = 60 / song.pace;
  const step = beat / song.steps;
  const wide = BAR * song.steps;
  const notes: Note[] = [];
  const band: Heard[] = [];
  const say = (voice: Heard["voice"], at: number, pitch: number, long: number, loud: number) => void band.push({ voice, at: at * step, pitch, long: long * step, loud });
  let from = 0;
  const form = song.form.split(" ");
  form.forEach((name, place) => {
    const { lead, road, chords, groove = "main" } = song.parts[name];
    for (const { at, what, long } of readLine(lead)) for (const each of what.split("+")) say("lead", from + at, pitchOf(each), long, 0.8);
    for (const { at, what, long } of readLine(road)) for (const each of what) notes.push({ at: (from + at) * step, lane: (Number(each) - 1) as Lane, long: long > 1 ? long * step : 0 });
    const { kick, snare, hat, bass, strum } = song.grooves[groove];
    const bars = chords.split("|");
    bars.forEach((chord, bar) => {
      const { root, notes: tones } = chordOf(chord);
      // The last bar of a part leads on to the next, and the last part to nothing.
      const leads = bar === bars.length - 1 && place < form.length - 1 && groove !== "quiet";
      const [low, high] = [root + (root < 4 ? 36 : 24), root + (root < 4 ? 48 : 36)];
      for (let at = 0; at < wide; at++) {
        const now = from + bar * wide + at;
        const heavy = at % song.steps === 0;
        if ((leads ? song.fill.kick : kick)[at] === "x") say("kick", now, 0, 1, 0.9);
        if ((leads ? song.fill.snare : snare)[at] === "x") say("snare", now, 0, 1, leads && !heavy ? 0.55 : 0.8);
        if (hat[at] === "x") say("hat", now, 0, 1, heavy ? 0.7 : 0.42);
        const under = { r: 0, "5": 7, "8": 12 }[bass[at]];
        if (under !== undefined) say("bass", now, low + under, 1.6, heavy ? 0.85 : 0.7);
        if (strum[at] === "x") for (const [index, up] of [0, 7, 12, tones[1] + 12].entries()) say("strum", now + index * 0.05, high + up, 1.8, heavy ? 0.6 : 0.42);
      }
    });
    from += stepsOf(lead);
  });
  notes.sort((a, b) => a.at - b.at || a.lane - b.lane);
  band.sort((a, b) => a.at - b.at);
  const score = { notes, band, beat, long: from * step };
  kept.set(song.id, score);
  return score;
}
