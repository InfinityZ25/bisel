/*
 * Typing, and how well it goes. A key that's wrong prints nothing: two hammers
 * meet, and it waits for the right one. No page and no clock in here: when a key
 * went down comes with it.
 */

export type Typing = {
  /** How many of them stand on the paper. */
  at: number;
  /** Which of them took more than one go. */
  slipped: readonly number[];
  /** Seconds that count, and when the last key went down. */
  seconds: number;
  last: number | null;
};
export type How = "right" | "return" | "done" | "wrong";

/** Between two keys no more than this counts, in seconds. Whoever looks for one, or has to answer the door, is waited for. */
export const STAYS = 2;
/** What a word is, to whoever counts them: five keys, whatever is on them. */
const WORD = 5;
/** So many before the end of a line the bell goes. */
const BELL = 6;

export const begin = (): Typing => ({ at: 0, slipped: [], seconds: 0, last: null });

const plain = (char: string) => (char === "'" || char === "‘" ? "’" : char);
/** Whether that's the key for it. A line ends with the space that would have come, or with a new line. `easy` is for whoever can't hold one key and press another. */
export const isFor = (wanted: string, char: string, easy = false) =>
  wanted === "\n" ? char === "\n" || char === " " : wanted === plain(char) || (easy && wanted.toLowerCase() === plain(char).toLowerCase());

export function strike(typing: Typing, text: string, char: string, moment: number, easy = false): { typing: Typing; how: How } {
  const { at, slipped, last } = typing;
  if (at >= text.length) return { typing, how: "done" };
  const seconds = typing.seconds + (last === null ? 0 : Math.min(STAYS, Math.max(0, moment - last) / 1000));
  if (!isFor(text[at], char, easy)) return { typing: { at, slipped: slipped.at(-1) === at ? slipped : [...slipped, at], seconds, last: moment }, how: "wrong" };
  return { typing: { at: at + 1, slipped, seconds, last: moment }, how: at + 1 === text.length ? "done" : text[at] === "\n" ? "return" : "right" };
}

/** Words a minute. The clock starts with the first key, so that one took no time. */
export const speedOf = ({ at, seconds }: Pick<Typing, "at" | "seconds">) => (at > 1 && seconds > 0 ? Math.round(((at - 1) / WORD / seconds) * 60) : 0);
/** How much was right the first time, in a hundred. All of it is only said of all of it. */
export const shareOf = ({ at, slipped }: Pick<Typing, "at" | "slipped">) => (at ? Math.floor((1 - slipped.length / at) * 100) : 100);
/** How many letters somebody has typed who does so many words a minute, after so many seconds. They had the first of them down when you had. */
const doneBy = (pace: number, seconds: number) => 1 + (pace * WORD * seconds) / 60;
/** How far they've got by then, from 0 to 1. At the end of the letter they wait. */
export const farOf = (pace: number, seconds: number, all: number) => Math.min(1, doneBy(pace, seconds) / all);
/** By how many letters whoever types is ahead of them, and below 0 how many they'd have typed on. */
export const aheadOf = ({ at, seconds }: Pick<Typing, "at" | "seconds">, pace: number) => Math.round(at - doneBy(pace, seconds)) || 0;

/** Which line it's on, and how far along. */
export function placeOf(text: string, at: number) {
  const before = text.slice(0, at);
  return { line: before.split("\n").length - 1, along: at - before.lastIndexOf("\n") - 1 };
}
/** Whether that was where the bell goes. A line that's hardly begun has no need of it. */
export function rings(text: string, at: number) {
  const next = text.indexOf("\n", at);
  return (next < 0 ? text.length : next) - at === BELL && placeOf(text, at).along >= BELL;
}

export type Rival = { id: string; pace: number };
/** Who there is to go after: whoever is next quicker than you've ever been, and past all of them yourself. */
export function rivalOf(me: string, best: number, others: Readonly<Record<string, number>>): Rival {
  const [next] = Object.entries(others).filter(([id, pace]) => id !== me && pace > best).sort(([, a], [, b]) => a - b);
  return next ? { id: next[0], pace: next[1] } : { id: me, pace: best };
}
