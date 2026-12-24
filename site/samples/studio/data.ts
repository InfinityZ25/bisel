/* The eight sounds, how the desk stands when the machine is switched on, and the four patterns in it. */
import type { VoiceName } from "./kit.js";

export type Track = { id: VoiceName; name: string; /** Where there's only room for one word. */ short: string };
export type Channel = {
  /** Of the fader, from 0 to 100. 75 is 0 dB. */
  level: number;
  /** From -50, left, to 50. */
  pan: number;
  /** In semitones. */
  tune: number;
  decay: number;
  tone: number;
  mute: boolean;
  solo: boolean;
};
/** One hit: how hard, from 0.1 to 1. 0 is nothing. */
export type Step = number;
export type Slot = "a" | "b" | "c" | "d";
export type Pattern = { slot: Slot; name: string; tempo: number; /** Where the second of each two steps falls, in percent. 50 is straight, 66 is a triplet. */ swing: number; tracks: Step[][] };

export const STEPS = 16;
export const PAINTED = 0.8;

export const tracks: Track[] = [
  { id: "kick", name: "Kick", short: "Kick" },
  { id: "snare", name: "Snare", short: "Snare" },
  { id: "clap", name: "Clap", short: "Clap" },
  { id: "closed", name: "Closed hat", short: "Hat" },
  { id: "open", name: "Open hat", short: "Open" },
  { id: "tom", name: "Low tom", short: "Tom" },
  { id: "rim", name: "Rim", short: "Rim" },
  { id: "bell", name: "Cowbell", short: "Bell" },
];

const channel = (level: number, pan: number, tune: number, decay: number, tone: number): Channel => ({ level, pan, tune, decay, tone, mute: false, solo: false });
export const desk: Channel[] = [
  channel(80, 0, 0, 40, 44),
  channel(74, 0, 1, 42, 58),
  channel(68, -8, 0, 50, 46),
  channel(62, 14, 0, 30, 60),
  channel(58, 14, 0, 55, 52),
  channel(70, -16, -2, 48, 35),
  channel(64, -24, 2, 40, 66),
  channel(54, 26, -3, 44, 50),
];
export const MASTER = 75;

/** A bar as it's easiest to write: a dot for nothing, and from 1 to 9 how hard. */
const bar = (text: string): Step[] => [...text.padEnd(STEPS, ".")].map((each) => (each === "." ? 0 : (Number(each) + 1) / 10));
const pattern = (slot: Slot, name: string, tempo: number, swing: number, ...rows: string[]): Pattern => ({ slot, name, tempo, swing, tracks: rows.map(bar) });

export const patterns: Pattern[] = [
  pattern("a", "Straight", 122, 52,
    "9...9...9...9...",
    "................",
    "....8.......8...",
    "63.563.563.563.5",
    "..7...7...7...7.",
    ".......6.......5",
    "...6..5...6..5..",
    "................"),
  pattern("b", "Broken", 108, 54,
    "9.8...6...8..7..",
    "....9..3.3.39..3",
    "................",
    "7474747.74747.74",
    ".......6.....5..",
    "................",
    "..............5.",
    "................"),
  pattern("c", "Heavy", 74, 57,
    "9......69.......",
    "....9.......9..2",
    "....7.......8...",
    "7.5.7.5.7.5.75.4",
    "..............5.",
    "..........7..5..",
    "................",
    "...5..4......4.."),
  pattern("d", "Swung", 130, 62,
    "9......5..8.....",
    "....8.......8...",
    "....7.......7..3",
    ".374.3.4.374.3.6",
    "......6.......6.",
    "................",
    "...5..5..4...5..",
    "..........5....."),
];

/** The fader's scale: 0 dB at 75, and more to be had above it. */
export const gainOf = (level: number) => (level / 75) ** 2.2;
export const decibels = (level: number) => {
  if (level <= 0) return "−∞";
  const value = Math.round(20 * Math.log10(gainOf(level)) * 10) / 10;
  return `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(1)}`;
};
export const panned = (pan: number) => (pan === 0 ? "C" : `${pan < 0 ? "L" : "R"}${Math.abs(pan)}`);
export const semitones = (tune: number) => (tune === 0 ? "0" : `${tune > 0 ? "+" : "−"}${Math.abs(tune)}`);
