/*
 * What a hand does with a paddle, worked out apart from the page. Down is an arm
 * going up; up again is a bid, and never for more than it said. Held, it climbs.
 * Thrown, it jumps. Pulled away, it was nothing.
 */
import { up } from "./money.js";

export type Swing = { /** What it's worth if it's let go now. Null: nothing. */ amount: number | null; steps: number; way: "bid" | "more" | "jump" | "off" };

/** Held this long it starts to climb, a step at a time, a little quicker each time. */
export const CLIMB = 520;
const climbs = (held: number) => {
  let steps = 0;
  for (let at = CLIMB, every = 430; held >= at; at += every, every = Math.max(190, every * 0.86)) steps++;
  return steps;
};
/** The next moment something changes, while it's held. */
export const nextClimb = (held: number) => {
  let at = CLIMB;
  for (let every = 430; at <= held; at += every, every = Math.max(190, every * 0.86));
  return at;
};
export const JUMP = 3;
/** How far away is away: further than a thumb slips by itself. */
export const OFF = 64;
const THROW = 72;
const QUICK = 620;

/** `most` is the last figure this arm may reach. Moves are in pixels from where it went down, up is negative; speed in pixels a second. */
export function swing({ ask, most, held, x, y, speed }: { ask: number; most: number; held: number; x: number; y: number; speed: number }): Swing {
  if (y > OFF || Math.abs(x) > OFF * 1.9) return { amount: null, steps: 0, way: "off" };
  const reach = (steps: number) => {
    let to = ask;
    let taken = 0;
    while (taken < steps && up(to) <= most) (to = up(to), taken++);
    return { amount: to, steps: taken };
  };
  if (y < -THROW || (speed < -QUICK && y < -16)) return { ...reach(JUMP), way: "jump" };
  const steps = climbs(held);
  return steps ? { ...reach(steps), way: "more" } : { amount: ask, steps: 0, way: "bid" };
}
