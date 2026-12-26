/*
 * How a song of Plectrum is written down, and how it's set out to be played.
 * It's in parts of a few bars: what the guitar plays, where that lies on the
 * road for three strings, four and five, and the chords for the band. A road
 * says less than the guitar does where it's meant to be easy, and never asks
 * for anything that isn't heard.
 */
import { chordOf, pitchOf, readLine, stepsOf, type Heard } from "./music.js";
import type { Lane, Level, Note } from "./plectrum.js";
import { songs } from "./songs/all.js";

/** What the band does in every bar, a sign for each step: a dot is nothing. For the bass, r is the root, 5 the fifth and 8 the root above. */
type Groove = { kick: string; snare: string; hat: string; bass: string; strum: string };
type Part = { lead: string; chords: string; groove?: string } & Record<Level, string>;
export type Song = {
  id: string;
  name: string;
  /** How much goes on in it, out of three, whoever plays it. */
  hard: 1 | 2 | 3;
  /** Beats in a minute, and steps in a beat. */
  pace: number;
  steps: number;
  /** How many seconds before it's due a note can be seen coming, on four strings. */
  ahead: number;
  parts: Record<string, Part>;
  /** The parts, in the order they come in. */
  form: string;
  grooves: Record<string, Groove>;
  /** What the drums do in the last bar of a part. */
  fill: { snare: string; kick: string };
};

/** Four to a bar, in all of them. */
export const BAR = 4;

export const songOf = (id: string | null | undefined) => songs.find((song) => song.id === id) ?? null;

/** A song as it goes: what's on the road and what the band plays, in seconds from its first bar. */
export type Score = { notes: Note[]; band: Heard[]; /** Seconds. */ beat: number; long: number };
const kept = new Map<string, Score>();
/** From one part to the next everything is set out once, and kept. The band is the same however many strings there are. */
export function setOut(song: Song, level: Level): Score {
  const name = `${song.id}/${level}`;
  const before = kept.get(name);
  if (before) return before;
  const beat = 60 / song.pace;
  const step = beat / song.steps;
  const wide = BAR * song.steps;
  const notes: Note[] = [];
  const band: Heard[] = [];
  const say = (voice: Heard["voice"], at: number, pitch: number, long: number, loud: number) => void band.push({ voice, at: at * step, pitch, long: long * step, loud });
  let from = 0;
  const form = song.form.split(" ");
  form.forEach((part, place) => {
    const { lead, [level]: road, chords, groove = "main" } = song.parts[part];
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
  kept.set(name, score);
  return score;
}
