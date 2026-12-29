/*
 * A year of somebody's training, up to one Monday in November. Nobody's in
 * particular: it's worked out from a seed, with what a year has in it. Weeks
 * that were missed, a fortnight away, a cold, a shoulder that had to be left
 * alone, and strength that comes slowly and goes quickly.
 */
import { addDays, type DateString } from "@bisel/react";

import { liftOf, type LiftId } from "./lifts.js";
import { days, makePlan, waves } from "./plan.js";
import { beats, hasRecords, weightFor, type Session, type SetDone } from "./strength.js";

/** The day it is when it's first opened. Days go by as sessions are finished, not by the calendar. */
export const TODAY: DateString = "2026-11-16";
/** The Monday these four weeks began. */
export const START: DateString = "2026-11-02";
const WEEKS = 52;

/** Always the same numbers in the same order. */
function dice(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** What they were good for a year ago, and are now. */
const strengths: Record<LiftId, [then: number, now: number]> = {
  squat: [112, 138.5], bench: [78, 92], deadlift: [140, 171], press: [49, 58.5], row: [74, 89], front: [88, 108], romanian: [106, 130], close: [68, 80], curl: [36, 43],
};
/** Weeks before the start of these four, and how much of them there was. Nothing at all is a week off. */
const away: Record<number, number> = { 12: 0, 11: 0, 38: 0, 39: 0.34, 27: 0.67, 20: 0.67, 5: 0.67, 33: 0.67, 46: 0.34, 45: 0 };
/** The shoulder: these weeks nothing was pressed, and it was light for a while afterwards. */
const sore = (before: number) => (before <= 31 && before >= 29 ? 0 : before < 29 && before > 24 ? 0.8 + (29 - before) * 0.04 : 1);
const pressed = (lift: LiftId) => ["bench", "press", "close"].includes(lift);

const mondayBefore = (weeks: number) => addDays(START, -7 * weeks);
/** What a lift was good for, so many weeks before the start. */
export function strengthAt(lift: LiftId, weeksBefore: number): number {
  const [then, now] = strengths[lift];
  const gone = 1 - weeksBefore / WEEKS;
  // Quick at first, a long flat stretch in the summer, and then again.
  const share = 0.42 * (1 - (1 - gone) ** 2.6) + 0.58 * gone ** 2.4;
  const back = weeksBefore <= 10 && weeksBefore > 6 ? 0.95 + (10 - weeksBefore) * 0.0125 : 1;
  return (then + (now - then) * share) * back * (pressed(lift) ? sore(weeksBefore) || 0.8 : 1);
}
export const strengthNow = (): Record<string, number> => Object.fromEntries((Object.keys(strengths) as LiftId[]).map((lift) => [lift, strengthAt(lift, 0)]));

const notes: Record<string, string[]> = {
  squat: ["Knees out on the way up. Better from the third set.", "Belt one hole looser and it helped.", "Low bar crept up. Set the shelf before unracking."],
  bench: ["Feet planted. No bounce.", "Left hand a finger further out feels right.", "Shoulder quiet all session."],
  deadlift: ["Chalk. Always chalk.", "Pull the slack out first. The bar clicks, then it moves.", "Grip went before the back did."],
  press: ["Head through at the top.", "Squeeze everything, even the toes."],
  row: ["Stopped cheating the last two."],
};

function make(): Session[] {
  const roll = dice(41);
  const all: Session[] = [];
  /** Done as asked, more or less. */
  const lift = (id: LiftId, asked: { weight: number; reps: number; effort: number }[], tired: number): SetDone[] =>
    asked.map(({ weight, reps, effort }, index) => {
      const hard = effort + index * 0.18 + tired + (roll() - 0.5) * 1.1;
      const short = hard > 9.9 ? 1 + Math.floor(roll() * 2) : 0;
      return { lift: id, weight, reps: Math.max(1, reps - short), effort: Math.min(10, Math.max(5, Math.round(hard * 2) / 2)) };
    });
  for (let before = WEEKS; before > 0; before--) {
    const wave = waves[(((WEEKS - before) % 4) + 4) % 4];
    const much = away[before] ?? 1;
    days.forEach((day, index) => {
      if (much === 0 || (much < 0.5 && index > 0) || (much < 1 && index === (before % 3)) || roll() < 0.035) return;
      const sore = before <= 31 && before >= 29;
      const tired = (roll() - 0.45) * 0.8;
      const sets = day.lifts.flatMap((id, place) => {
        if (pressed(id) && sore) return [];
        const most = strengthAt(id, before);
        const [reps, effort, times] = place ? wave.rest : wave.main;
        const { step } = liftOf(id);
        const weight = weightFor(most, reps, effort, step);
        const asked = Array.from({ length: times }, () => ({ weight, reps, effort }));
        if (!place && wave.top) asked[1] = { weight: weightFor(most, reps, wave.top, step), reps, effort: wave.top };
        return lift(id, asked, tired);
      });
      const main = notes[day.lifts[0]];
      all.push({
        day: addDays(mondayBefore(before), day.on + (roll() < 0.12 ? 1 : 0)),
        sets,
        minutes: 44 + Math.round(sets.length * 1.6 + roll() * 14),
        note: main && roll() < 0.17 ? main[Math.floor(roll() * main.length)] : undefined,
      });
    });
  }
  // These four weeks go by the plan, which goes by them.
  const first = strengthNow();
  for (const slot of ["0-0", "0-1", "0-2", "1-0", "1-1", "1-2"]) {
    const planned = makePlan({ start: START, today: TODAY, first, sessions: all, bar: 20 }).days.find((day) => day.slot === slot)!;
    const tired = (roll() - 0.55) * 0.5;
    const sets = planned.lifts.flatMap((each) => lift(each.lift, each.sets.filter((set) => !set.warm), tired));
    all.push({ day: planned.date, slot, sets, minutes: 50 + Math.round(roll() * 14), note: slot === "1-0" ? "Moved well. Go for the heavy three next Monday." : undefined });
  }
  return withRecords(all);
}

/** Until there's something to compare with, everything is the best there has been. That's no news. */
export const COUNTS_FROM = 9;
/** Marks what was the best there had been on the day it was done. */
export function withRecords(sessions: readonly Session[]): Session[] {
  const best: Partial<Record<LiftId, SetDone>> = {};
  return sessions.map((session, index) => ({
    ...session,
    sets: session.sets.map((set) => {
      if (set.warm || !set.reps) return set;
      const before = best[set.lift];
      const record = index >= COUNTS_FROM && hasRecords(set.lift) && beats(set.weight, set.reps, before);
      if (!before || beats(set.weight, set.reps, before)) best[set.lift] = set;
      return record || set.record ? { ...set, record } : set;
    }),
  }));
}

let made: Session[] | null = null;
/** The year. Worked out once, the first time it's asked for. */
export const year = (): Session[] => (made ??= make());
