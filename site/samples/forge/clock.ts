/*
 * Rests and intervals, kept as the moments they began and end and never as a
 * count: a tab that was asleep, a phone in a pocket and a page loaded again all
 * find the right time by asking what time it is.
 */
export type Rest = { from: number; until: number };
export const restLeft = (rest: Rest, now: number) => Math.ceil((rest.until - now) / 1000);
/** How long past its end it's still worth saying so. After that nobody's resting, they've gone home. */
export const LINGERS = 10 * 60_000;

export type Rounds = { work: number; rest: number; rounds: number };
export type Interval = Rounds & {
  /** When its first second was, were it never stopped. */
  from: number;
  /** When it was stopped, if it is. */
  paused?: number;
};
export type Phase = { kind: "ready" | "work" | "rest" | "over"; round: number; /** Seconds. */ left: number; of: number };
/** Seconds to put the phone down in. */
export const READY = 5;

export const lengthOf = ({ work, rest, rounds }: Rounds) => READY + rounds * work + (rounds - 1) * rest;
export function phaseAt(interval: Interval, now: number): Phase {
  const { work, rest, rounds, from, paused } = interval;
  const gone = Math.max(0, ((paused ?? now) - from) / 1000);
  if (gone < READY) return { kind: "ready", round: 1, left: Math.ceil(READY - gone), of: READY };
  const into = gone - READY;
  const round = Math.min(rounds - 1, Math.floor(into / (work + rest)));
  const inside = into - round * (work + rest);
  if (inside < work) return { kind: "work", round: round + 1, left: Math.ceil(work - inside), of: work };
  if (round === rounds - 1) return { kind: "over", round: rounds, left: 0, of: 1 };
  return { kind: "rest", round: round + 1, left: Math.ceil(work + rest - inside), of: rest };
}
export const stop = (interval: Interval, now: number): Interval => (interval.paused === undefined ? { ...interval, paused: now } : interval);
/** Goes on from where it was. */
export const goOn = (interval: Interval, now: number): Interval => {
  const { paused, ...rest } = interval;
  return paused === undefined ? interval : { ...rest, from: interval.from + now - paused };
};
/** 90 is 1:30. */
export const clock = (seconds: number) => `${Math.floor(Math.max(0, seconds) / 60)}:${String(Math.max(0, seconds) % 60).padStart(2, "0")}`;
