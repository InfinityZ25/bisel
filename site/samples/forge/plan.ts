/*
 * Four weeks of three days. Nothing of it is kept but where it starts: what comes
 * next is worked out from what was done, so putting a set right puts the plan
 * right too.
 */
import { addDays, type DateString } from "@bisel/react";

import { liftOf, type LiftId } from "./lifts.js";
import { estimate, weightFor, type Session, type SetDone } from "./strength.js";

type Wave = { name: string; about: string; main: [reps: number, effort: number, times: number]; rest: [reps: number, effort: number, times: number]; /** The heavy one in the middle: a little more than the others. */ top?: number };
export const waves: readonly Wave[] = [
  { name: "Sixes", about: "Plenty of reps, plenty left.", main: [6, 7, 4], rest: [8, 7, 3] },
  { name: "Fives", about: "A little more on, a rep less.", main: [5, 8, 4], rest: [8, 8, 3] },
  { name: "Threes", about: "One heavy set, and quick ones round it. If something’s going to fall, it’s now.", main: [3, 6, 4], rest: [6, 8, 3], top: 9 },
  { name: "Light", about: "Half the work, so the other three count.", main: [5, 5.5, 3], rest: [8, 5.5, 2] },
];
export const days: readonly { name: string; on: number; lifts: readonly LiftId[] }[] = [
  { name: "Squat day", on: 0, lifts: ["squat", "bench", "row"] },
  { name: "Pull day", on: 2, lifts: ["deadlift", "press", "curl"] },
  { name: "Bench day", on: 4, lifts: ["bench", "front", "romanian"] },
];

export type SetPlanned = { weight: number; reps: number; effort: number; warm?: boolean };
export type LiftPlanned = {
  lift: LiftId;
  sets: SetPlanned[];
  /** Kilos more or less than this day had when the four weeks were written. */
  change: number;
};
export type DayPlanned = {
  slot: string;
  week: number;
  day: number;
  name: string;
  date: DateString;
  state: "done" | "missed" | "today" | "next";
  lifts: LiftPlanned[];
  /** What was done, if it was. */
  session?: Session;
};
/** Why the weights of a lift have changed, in a line. */
export type Lesson = { slot: string; lift: LiftId; by: number; why: string };
export type Plan = { days: DayPlanned[]; lessons: Lesson[]; most: Record<string, number> };

/** Up to what's asked, in three steps, so nothing's cold when it matters. */
function warmUps(weight: number, bar: number): SetPlanned[] {
  const steps = weight < 60 ? [0.6] : weight < 90 ? [0.5, 0.75] : [0.45, 0.65, 0.85];
  return steps.map((share, index) => ({ weight: Math.max(bar, Math.round((weight * share) / 10) * 10), reps: [5, 3, 2][index], effort: 5, warm: true }));
}

function setsFor(most: number, id: LiftId, week: number, main: boolean, bar: number): SetPlanned[] {
  const wave = waves[week];
  const { step } = liftOf(id);
  const [reps, effort, times] = main ? wave.main : wave.rest;
  const weight = Math.max(bar, weightFor(most, reps, effort, step));
  const sets: SetPlanned[] = Array.from({ length: times }, () => ({ weight, reps, effort }));
  // The heavy one comes second, with one behind it to know how the day is.
  if (main && wave.top) sets[1] = { weight: Math.max(weight + step, weightFor(most, reps, wave.top, step)), reps, effort: wave.top };
  return main ? [...warmUps(weight, bar), ...sets] : sets;
}

/** What a day's sets say, against what they were meant to be. */
export function learn(most: number, sets: readonly SetDone[], asked: readonly SetPlanned[]): { most: number; why: string } {
  const real = sets.filter((set) => !set.warm);
  const wanted = asked.filter((set) => !set.warm);
  if (!real.length) return { most, why: "" };
  const short = real.filter((set, index) => set.reps < (wanted[Math.min(index, wanted.length - 1)]?.reps ?? 0));
  const best = Math.max(...real.map((set) => estimate(set.weight, set.reps, set.effort)));
  if (short.length > 1) return { most: Math.max(most * 0.95, Math.min(most * 0.975, best)), why: `${short.length} sets came up short` };
  // One good day is a good day. Half of it is believed.
  const by = Math.max(-0.05, Math.min(0.045, (best - most) / most)) / 2;
  if (Math.abs(by) < 0.004) return { most, why: "As planned" };
  return { most: most * (1 + by), why: by > 0 ? "There was more in you" : "It was harder than it should be" };
}

export function makePlan({ start, today, first, sessions, bar, moved = {} }: {
  /** The Monday it began. */
  start: DateString;
  today: DateString;
  /** What each lift was good for that day. */
  first: Record<string, number>;
  sessions: readonly Session[];
  bar: number;
  /** Days that were put off, and to when. */
  moved?: Readonly<Record<string, DateString>>;
}): Plan {
  const most = { ...first };
  const lessons: Lesson[] = [];
  const all: DayPlanned[] = [];
  for (let week = 0; week < waves.length; week++)
    days.forEach((day, index) => {
      const slot = `${week}-${index}`;
      const date = moved[slot] ?? addDays(start, week * 7 + day.on);
      // The four weeks before had the same days.
      const session = sessions.find((each) => each.slot === slot && each.day >= start);
      const planned = day.lifts.map((lift, place): LiftPlanned => {
        const sets = setsFor(most[lift], lift, week, place === 0, bar);
        const before = setsFor(first[lift], lift, week, place === 0, bar);
        return { lift, sets, change: sets[sets.length - 1].weight - before[before.length - 1].weight };
      });
      if (session)
        for (const { lift, sets } of planned) {
          const { most: now, why } = learn(most[lift], session.sets.filter((set) => set.lift === lift), sets);
          if (now === most[lift]) continue;
          // Said in what will be on the bar, or not at all.
          const heavy = (from: number) => weightFor(from, 3, 8, liftOf(lift).step);
          const by = heavy(now) - heavy(most[lift]);
          if (by) lessons.push({ slot, lift, by, why });
          most[lift] = now;
        }
      all.push({ slot, week, day: index, name: day.name, date, lifts: planned, session, state: session ? "done" : date < today ? "missed" : date === today ? "today" : "next" });
    });
  return { days: all, lessons, most };
}
