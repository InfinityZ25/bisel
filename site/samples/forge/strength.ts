/* What a set says about how strong someone is, and when it's a record. */
import type { DateString } from "@bisel/react";

import { big, type LiftId } from "./lifts.js";

export type SetDone = {
  lift: LiftId;
  weight: number;
  reps: number;
  /** How hard it was, from 5, easy, to 10, nothing left. A point is a rep still in you. */
  effort: number;
  /** To get warm. It's written down and counts for nothing. */
  warm?: boolean;
  /** It was the best there had been. */
  record?: boolean;
};
export type Session = {
  day: DateString;
  /** Which day of the plan it was: "2-1" is the second day of the third week. */
  slot?: string;
  sets: SetDone[];
  minutes: number;
  note?: string;
};
export type Best = SetDone & { day: DateString };

/** The most for one, going by so many. Reps left over count as if they'd been done. */
export const estimate = (weight: number, reps: number, effort = 10) => {
  const all = reps + Math.max(0, 10 - effort);
  return all <= 1 ? weight : weight * (1 + all / 30);
};
/** The other way round: what to put on for so many, that hard. */
export const weightFor = (most: number, reps: number, effort: number, step = 2.5) => {
  const all = reps + (10 - effort);
  return Math.round((all <= 1 ? most : most / (1 + all / 30)) / step) * step;
};

/** The best of each lift, as reps that were really done. What was left over is a guess, and nobody has a record for a guess. */
export function bests(sessions: readonly Session[]): Partial<Record<LiftId, Best>> {
  const best: Partial<Record<LiftId, Best>> = {};
  for (const { day, sets } of sessions)
    for (const set of sets) {
      if (set.warm || !set.reps) continue;
      const now = best[set.lift];
      if (!now || estimate(set.weight, set.reps) > estimate(now.weight, now.reps) + 1e-6) best[set.lift] = { ...set, day };
    }
  return best;
}
export const beats = (weight: number, reps: number, best: { weight: number; reps: number } | undefined) => reps > 0 && best !== undefined && estimate(weight, reps) > estimate(best.weight, best.reps) + 1e-6;

/** Only the four large ones have records. A best curl is a good day, and there'd be one every other week. */
export const hasRecords = (lift: LiftId) => big.includes(lift);

/** How many reps at this weight it would take. null when it's more than anyone would try. */
export function repsToBeat(weight: number, best: { weight: number; reps: number } | undefined): number | null {
  if (!best) return null;
  for (let reps = 1; reps <= 15; reps++) if (beats(weight, reps, best)) return reps;
  return null;
}

/** Said the way it's felt. */
export function feltLike(effort: number): string {
  if (effort >= 10) return "Nothing left";
  if (effort >= 9.5) return "Maybe one more";
  if (effort >= 9) return "One left";
  if (effort >= 8.5) return "One or two left";
  if (effort >= 8) return "Two left";
  if (effort >= 7) return "Three left";
  if (effort >= 6) return "Four left";
  return "Easy";
}

/** Kilos moved, without the warm-up. */
export const moved = (sets: readonly SetDone[]) => sets.reduce((sum, { weight, reps, warm }) => sum + (warm ? 0 : weight * reps), 0);
/** The hardest set of a session: what a day is coloured by. */
export const hardest = (sets: readonly SetDone[]) => sets.reduce((most, { effort, warm }) => (warm ? most : Math.max(most, effort)), 0);
/** How warm an effort is, from 0 to 1: easy is hardly red, and nothing left is white. */
export const warmth = (effort: number) => Math.min(1, Math.max(0, 0.2 + ((effort - 5) / 5) * 0.72));

/**
 * What it would take with this on the bar, when that's something someone might
 * do now: what's asked for, or one more where it's asked for. Never with more on
 * than the best is good for once, nor with much more than was asked. Nobody's
 * told to try what's still on there from another lift.
 */
export function reach(set: Pick<SetDone, "lift" | "weight" | "warm">, asked: Pick<SetDone, "weight" | "reps">, best: Best | undefined): number | null {
  if (!best || set.weight > estimate(best.weight, best.reps) || set.weight > asked.weight * 1.05) return null;
  const reps = set.warm || !hasRecords(set.lift) ? null : repsToBeat(set.weight, best);
  return reps !== null && reps <= asked.reps + Number(Math.abs(set.weight - asked.weight) < 0.01) ? reps : null;
}
