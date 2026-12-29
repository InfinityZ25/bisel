/* What's still in the legs from Monday. */
import { addDays, type DateString } from "@bisel/react";

import { allMuscles, liftOf, muscles, type Muscle } from "./lifts.js";
import type { Session, SetDone } from "./strength.js";

const daysBetween = (from: DateString, to: DateString) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5);

/** A set that was nearly the last one possible counts whole. An easy one hardly counts. */
const felt = ({ effort, warm, reps }: SetDone) => (warm || !reps ? 0 : Math.min(1, Math.max(0.15, (effort - 4.5) / 4.5)));

export type Worn = {
  /** 0 is fresh, 1 is as much as it gets. */
  warm: number;
  /** Hard sets in the seven days before. */
  sets: number;
  last: DateString | null;
  /** The first day it's good for heavy work again. null when that's now. */
  ready: DateString | null;
};
/** So many hard sets in one day, and there's little left to tire. */
const DEEP = 2.8;
/** Less than this is as good as nothing. */
export const FRESH = 0.3;

/** How each muscle is on a day, after everything until then. It cools by itself, the small ones faster. */
export function wornOn(sessions: readonly Session[], day: DateString): Record<Muscle, Worn> {
  const lately = sessions.map((session) => ({ session, ago: daysBetween(session.day, day) })).filter(({ ago }) => ago >= 0 && ago < 21);
  return Object.fromEntries(allMuscles.map((muscle) => {
    const { half } = muscles[muscle];
    let [sum, sets, last] = [0, 0, null as DateString | null];
    for (const { session, ago } of lately) {
      const work = session.sets.reduce((all, set) => all + (liftOf(set.lift).works[muscle] ?? 0) * felt(set), 0);
      if (!work) continue;
      sum += work * 0.5 ** (ago / half);
      if (ago < 7) sets += work;
      if (work > 0.8 && (!last || session.day > last)) last = session.day;
    }
    // Twice the work doesn't make it twice as sore.
    const warm = 1 - Math.exp(-sum / DEEP);
    const wait = warm > FRESH ? Math.ceil(half * Math.log2(sum / (-DEEP * Math.log(1 - FRESH)))) : 0;
    return [muscle, { warm, sets: Math.round(sets), last, ready: wait > 0 ? addDays(day, wait) : null }];
  })) as Record<Muscle, Worn>;
}

export type Week = {
  monday: DateString;
  done: number;
  /** Kept, let off with one that was saved up, broken, or not over yet. */
  state: "kept" | "let-off" | "broken" | "now";
};
/** Two sessions keep a week. */
export const KEEPS = 2;
/** So many weeks kept, one to spare. Never more than two in hand. */
export const EARNS = 4;
export const mondayOf = (day: DateString) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

/**
 * A streak that forgives. Four weeks kept put one by, and a week that's missed
 * takes it instead of breaking the chain. People have holidays, and colds.
 */
export function chainOf(sessions: readonly Session[], today: DateString): { weeks: Week[]; long: number; spare: number; best: number } {
  if (!sessions.length) return { weeks: [{ monday: mondayOf(today), done: 0, state: "now" }], long: 0, spare: 0, best: 0 };
  const counts = new Map<DateString, number>();
  for (const { day } of sessions) counts.set(mondayOf(day), (counts.get(mondayOf(day)) ?? 0) + 1);
  const weeks: Week[] = [];
  let [long, spare, since, best] = [0, 0, 0, 0];
  const last = mondayOf(today);
  for (let monday = mondayOf(sessions[0].day); monday <= last; monday = addDays(monday, 7)) {
    const done = counts.get(monday) ?? 0;
    const kept = done >= KEEPS;
    if (monday === last && !kept) {
      weeks.push({ monday, done, state: "now" });
      break;
    }
    if (kept) {
      long++;
      if (++since === EARNS) [since, spare] = [0, Math.min(2, spare + 1)];
    } else if (spare) {
      spare--;
      since = 0;
    } else [long, since] = [0, 0];
    best = Math.max(best, long);
    weeks.push({ monday, done, state: kept ? "kept" : spare || long ? "let-off" : "broken" });
  }
  return { weeks, long, spare, best };
}

/** One square for each day, by weeks from Monday, up to the end of this one. */
export function calendar(sessions: readonly Session[], today: DateString, weeks = 53): { day: DateString; session: Session | null }[][] {
  const by = new Map(sessions.map((session) => [session.day, session]));
  const first = addDays(mondayOf(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, week) => Array.from({ length: 7 }, (_, index) => {
    const day = addDays(first, week * 7 + index);
    return { day, session: by.get(day) ?? null };
  }));
}
