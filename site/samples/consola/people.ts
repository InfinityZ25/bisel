/* Who sits down at it, who's at the other end, and what they say to each other. All of them invented; some have been seen in the samples next door. */
import type { SoundKit, Theme } from "@bisel/react";

import type { RoomId } from "./things.js";

export type PlayerId = "vera" | "teo" | "nan" | "guest";
export type Shape = "round" | "square" | "egg" | "drop" | "bun";
export type Look = { shape: Shape; hue: number; /** What they wear. */ wears?: "glasses" | "cap" | "fringe" | "band" | "beard" | "bow" | "hat"; /** What their eyes do. */ eyes?: "open" | "shut" | "wide" | "side" };
export type Someone = { id: PlayerId; name: string; about: string; face: Look; theme: Partial<Theme>; room: RoomId; kit: SoundKit };

/** Everything a room of theirs has in common: large corners, a deep cut, and one light over it. */
export const HOUSE: Partial<Theme> = { shape: "pill", round: 1.4, shine: 1.5, shadow: 1.25, cast: "deep", glow: 0.75, motion: "fluid", highlight: 60, third: 180 };

export const players: Someone[] = [
  { id: "vera", name: "Vera", about: "Bought it for the clock", face: { shape: "round", hue: 205, wears: "fringe" }, theme: { ...HOUSE, hue: 212, chroma: 0.09, sun: -0.25 }, room: "silk", kit: "glass" },
  { id: "teo", name: "Teo", about: "Nine and three quarters", face: { shape: "square", hue: 135, wears: "cap", eyes: "wide" }, theme: { ...HOUSE, hue: 140, chroma: 0.12, sun: 0.25, motion: "lively" }, room: "field", kit: "arcade" },
  { id: "nan", name: "Nan", about: "Holds every record", face: { shape: "bun", hue: 25, wears: "glasses" }, theme: { ...HOUSE, hue: 28, chroma: 0.11, sun: 0.5, cast: "long", motion: "settled" }, room: "paper", kit: "wood" },
  { id: "guest", name: "Guest", about: "Just looking", face: { shape: "egg", hue: 260, eyes: "side" }, theme: { ...HOUSE, hue: 250, chroma: 0.025, sun: 0 }, room: "none", kit: "felt" },
];
export const playerOf = (id: PlayerId) => players.find((each) => each.id === id) ?? players[0];

export type Friend = { id: string; name: string; face: Look; /** What they're at: a cartridge by its slug, or something else in words. */ plays?: string; doing: string; here: "on" | "away" | "off"; /** What they say when they're asked, and after how many seconds. */ joins: boolean; answer: string; after: number };

export const friends: Friend[] = [
  { id: "ines", name: "Ines Falk", face: { shape: "egg", hue: 70, wears: "band" }, plays: "shop", doing: "Building a lamp she already owns", here: "on", joins: true, answer: "Two minutes. I’m holding a lampshade.", after: 2.2 },
  { id: "olu", name: "Olu Adeyemi", face: { shape: "round", hue: 300, wears: "beard" }, plays: "studio", doing: "The same four bars, for an hour", here: "on", joins: true, answer: "Yes. Bring a melody.", after: 3.4 },
  { id: "pilar", name: "Pilar Soto", face: { shape: "drop", hue: 350, wears: "bow" }, plays: "home", doing: "Turning lights off in a flat that isn’t hers", here: "on", joins: false, answer: "After dinner. It’s always after dinner.", after: 2.8 },
  { id: "bea", name: "Bea Lindqvist", face: { shape: "bun", hue: 180, wears: "hat" }, plays: "trains", doing: "On a train, booking a train", here: "on", joins: true, answer: "I’ll drop out in the tunnel.", after: 4.2 },
  { id: "tomas", name: "Tomás Vidal", face: { shape: "square", hue: 45, eyes: "shut" }, doing: "Asleep, controller in hand", here: "away", joins: false, answer: "He doesn’t answer. He snores.", after: 3 },
  { id: "wilhelmina", name: "Wilhelmina Featherstonehaugh-Abernathy", face: { shape: "drop", hue: 230, wears: "glasses" }, doing: "Reading the manual, second volume", here: "off", joins: false, answer: "She’ll reply by post.", after: 2 },
];

/** Who's playing it at this moment, of those who are at the other end. */
export const whoIsAt = (slug: string) => friends.find(({ plays, here }) => plays === slug && here === "on");

/** What's said in a party, by whoever is in it. Each line lasts as long as it takes to say. */
const lines: [who: string, line: string][] = [
  ["ines", "Is that your microphone or a kettle?"],
  ["olu", "It’s a kettle. I’m sampling it."],
  ["bea", "Tunnel in one minute."],
  ["olu", "Say something with a rhythm."],
  ["ines", "Lampshade. Lampshade. Lampshade."],
  ["bea", "That’s the best thing you’ve ever done."],
  ["ines", "Who keeps turning my light off?"],
  ["olu", "Pilar isn’t even in this party."],
  ["bea", "And we’re back. What did I miss?"],
  ["olu", "Nothing. A solo."],
];

const lasts = (line: string) => 1.1 + line.length * 0.052;
/** Between two of them. Nobody talks all the time, not even Olu. */
const PAUSE = 1.7;

export type Said = { who: string; line: string; /** How long it has been going on, and how long it takes. */ at: number; lasts: number } | null;
/** What's being said so many seconds into it, among these. */
export function saidAt(seconds: number, among: readonly string[]): Said {
  const said = lines.filter(([who]) => among.includes(who));
  if (!said.length) return null;
  let at = seconds % said.reduce((all, [, line]) => all + lasts(line) + PAUSE, 0);
  for (const [who, line] of said) {
    // Between two of them.
    if (at < 0) return null;
    if (at < lasts(line)) return { who, line, at, lasts: lasts(line) };
    at -= lasts(line) + PAUSE;
  }
  return null;
}

/** How loud somebody is, from 0 to 1: syllables while they talk, and the room they're in when they don't. */
export function voiceAt(seconds: number, who: string, among: readonly string[]): number {
  const own = who.length * 1.7 + who.charCodeAt(0);
  const room = 0.05 + 0.04 * Math.sin(seconds * 1.3 + own);
  const said = saidAt(seconds, among);
  if (said?.who !== who) return room;
  const syllable = Math.abs(Math.sin(seconds * 7.1 + own)) * 0.55 + Math.abs(Math.sin(seconds * 11.7 + own * 2)) * 0.45;
  const edge = Math.min(1, said.at / 0.12, (said.lasts - said.at) / 0.25);
  return room + (0.28 + 0.62 * syllable) * edge;
}
