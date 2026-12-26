/*
 * The one with a road: notes come down four strings, and each has a moment.
 * Everything in here goes by the second it happened in and by nothing else, so
 * it's the same game however many pictures there were in between.
 */
export type Lane = 0 | 1 | 2 | 3 | 4;
/** Three strings, four or five. One that's there at an easier level is the same string at a harder one: the same colour, and under the same finger. */
export const levels = ["easy", "medium", "hard"] as const;
export type Level = (typeof levels)[number];
const all: Lane[] = [0, 1, 2, 3, 4];
export const LANES: Record<Level, Lane[]> = { easy: all.slice(0, 3), medium: all.slice(0, 4), hard: all };
/** When it's due, on which string, and for how long it's held. All in seconds. Most aren't held at all. */
export type Note = { at: number; lane: Lane; long: number };
export type Fate = "coming" | "right" | "near" | "missed";
export type Take = {
  /** What has become of each note. */
  fates: readonly Fate[];
  /** All before this one have been settled. */
  next: number;
  /** On each string, the note that's being held, and since when it counts. */
  held: readonly (number | null)[];
  score: number;
  streak: number;
  /** The longest there has been. */
  best: number;
  hits: number;
};

/** So near is dead on, and so near still counts: about as good as a hand is, and about as good as it is on a bad day. */
export const [RIGHT, NEAR] = [0.05, 0.12];
/** With nothing due within so many seconds, whoever plays about on a string spoils nothing. */
const FREE = 0.6;
/** What each is worth, and a beat of one that's held. */
const [FULL, PART, HELD] = [100, 60, 60];
/** Let go this much before its end is held to the end. */
const SLACK = 0.12;

/** One more for every ten in a row, and four times as much is all there is. */
export const timesOf = (streak: number) => Math.min(4, 1 + Math.floor(streak / 10));

export const begin = (notes: readonly Note[]): Take => ({ fates: notes.map(() => "coming"), next: 0, held: all.map(() => null), score: 0, streak: 0, best: 0, hits: 0 });

const settle = (take: Take, index: number, fate: Fate, more: Partial<Take>): Take => {
  const fates = take.fates.with(index, fate);
  let { next } = take;
  while (next < fates.length && fates[next] !== "coming") next++;
  return { ...take, ...more, fates, next };
};
/** What a held one has earned up to a moment. */
const earned = ({ at, long }: Note, upTo: number, beat: number, streak: number) => (Math.max(0, Math.min(at + long, upTo) - at) / beat) * HELD * timesOf(streak);

export type Pressed = { take: Take; how: "right" | "near" | "empty" | "free"; /** Which one it was, or -1. */ note: number; /** Seconds after its moment, or before it. */ off: number };

/** A string is struck. The first on it that's near enough is the one that was meant. */
export function press(notes: readonly Note[], take: Take, lane: Lane, at: number): Pressed {
  let near = false;
  for (let index = take.next; index < notes.length && notes[index].at <= at + FREE; index++) {
    near = true;
    const off = at - notes[index].at;
    if (notes[index].lane !== lane || take.fates[index] !== "coming" || Math.abs(off) > NEAR) continue;
    const how = Math.abs(off) <= RIGHT ? "right" : "near";
    const streak = take.streak + 1;
    return {
      take: settle(take, index, how, {
        streak,
        best: Math.max(take.best, streak),
        hits: take.hits + 1,
        score: take.score + (how === "right" ? FULL : PART) * timesOf(streak),
        held: notes[index].long ? take.held.with(lane, index) : take.held,
      }),
      how, note: index, off,
    };
  }
  // Struck for nothing. In the middle of it that's a wrong note, or hitting everything would be the way to play.
  return near && take.streak ? { take: { ...take, streak: 0 }, how: "empty", note: -1, off: 0 } : { take, how: near ? "empty" : "free", note: -1, off: 0 };
}

/** A string is let go. What was held has earned what it has, and nobody loses anything by it. */
export function release(notes: readonly Note[], take: Take, lane: Lane, at: number, beat: number): Take {
  const index = take.held[lane];
  if (index === null) return take;
  const note = notes[index];
  const upTo = at > note.at + note.long - SLACK ? note.at + note.long : at;
  return { ...take, held: take.held.with(lane, null), score: take.score + earned(note, upTo, beat, take.streak) };
}

/**
 * Time has gone on to here. What nobody struck is missed, and what's held to
 * its end is over. Say how late it was at the picture before this one: by now
 * whatever was pressed until then has been heard, however slow the page is.
 */
export function pass(notes: readonly Note[], take: Take, at: number, beat: number): Take {
  let now = take;
  for (let index = now.next; index < notes.length && notes[index].at < at - NEAR; index++) if (now.fates[index] === "coming") now = settle(now, index, "missed", { streak: 0 });
  for (const index of now.held) if (index !== null && notes[index].at + notes[index].long <= at) now = release(notes, now, notes[index].lane, at, beat);
  return now;
}

/** As it stands at this moment, with what's being held just now. */
export const scoreAt = (notes: readonly Note[], take: Take, at: number, beat: number) => Math.round(take.held.reduce((all: number, index) => (index === null ? all : all + earned(notes[index], at, beat, take.streak)), take.score));
/** All that are due at the same moment as this one, itself among them. */
export function chordAt(notes: readonly Note[], index: number): number[] {
  const { at } = notes[index];
  const all = [index];
  for (let before = index - 1; notes[before]?.at === at; before--) all.unshift(before);
  for (let after = index + 1; notes[after]?.at === at; after++) all.push(after);
  return all;
}
/** The most there is to be had: every one dead on, and every held one to its end. */
export function mostOf(notes: readonly Note[], beat: number) {
  let take = begin(notes);
  for (const { at, lane } of notes) take = press(notes, pass(notes, take, at, beat), lane, at).take;
  return Math.round(pass(notes, take, Infinity, beat).score);
}
