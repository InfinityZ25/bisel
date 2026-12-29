/* What a year says once it's put in rows. */
import type { DateString } from "@bisel/react";

import type { LiftId } from "./lifts.js";
import { days, waves } from "./plan.js";
import { bests, estimate, type Session, type SetDone } from "./strength.js";

/** A session is called what its first lift makes of it. */
export function nameOf(session: Session): string {
  const slot = session.slot?.split("-").map(Number);
  if (slot) return days[slot[1]].name;
  return days.find((day) => day.lifts[0] === session.sets[0]?.lift)?.name ?? "Session";
}
export const waveOf = (session: Session) => (session.slot ? waves[Number(session.slot[0])].name : null);

export type Reading = { day: DateString; /** Good for so much, once. */ one: number; set: SetDone };
/** How a lift has gone: from each day the set that says most. */
export function readings(sessions: readonly Session[], lift: LiftId): Reading[] {
  return sessions.flatMap(({ day, sets }) => {
    const mine = sets.filter((set) => set.lift === lift && !set.warm && set.reps > 0);
    if (!mine.length) return [];
    const set = mine.reduce((most, set) => (estimate(set.weight, set.reps, set.effort) > estimate(most.weight, most.reps, most.effort) ? set : most));
    return [{ day, one: Math.round(estimate(set.weight, set.reps, set.effort) * 2) / 2, set }];
  });
}
/** Every record there has been, the last one first. */
export const records = (sessions: readonly Session[]): { day: DateString; set: SetDone }[] => sessions.flatMap(({ day, sets }) => sets.filter((set) => set.record).map((set) => ({ day, set }))).reverse();
export const standing = (sessions: readonly Session[]) => bests(sessions);
/** What the light lifts are worth, going by the four that anyone knows. */
export function fromFour({ squat, bench, deadlift, press }: Record<"squat" | "bench" | "deadlift" | "press", number>): Record<LiftId, number> {
  return { squat, bench, deadlift, press, row: bench * 0.95, front: squat * 0.78, romanian: deadlift * 0.76, close: bench * 0.87, curl: bench * 0.47 };
}
