/* Something with a little weight that turns to where it should be: a hand of a barometer, a vane, a boat on the tide. */
import { prefersReducedMotion } from "@bisel/react";

import { abs, around } from "../model/maths.js";
import { run, type Mover } from "./loop.js";

export type Needle = {
  to: (value: number) => void;
  /** Pushes it, in its own units a second. */
  knock: (speed: number) => void;
  at: () => number;
};
/** `quick` is how many times a second it would swing, and `rest` how soon it stops doing it: 1 doesn't swing at all. A `circle` is gone round the short way. */
export function createNeedle(apply: (value: number) => void, { quick = 1.6, rest = 0.42, circle = 0, fine = 0.01 }: { quick?: number; rest?: number; circle?: number; fine?: number } = {}): Needle {
  let [at, goal, speed, placed] = [0, 0, 0, false];
  const stiff = 2 * Math.PI * quick;
  const move: Mover = (seconds) => {
    for (let left = seconds; left > 0; left -= 1 / 240) {
      const step = Math.min(left, 1 / 240);
      speed += (stiff * stiff * (goal - at) - 2 * stiff * rest * speed) * step;
      at += speed * step;
    }
    const still = abs(goal - at) < fine && abs(speed) < fine * 8;
    if (still) [at, speed] = [goal, 0];
    apply(at);
    return !still;
  };
  return {
    to(value) {
      const next = circle ? goal + around(value - goal + circle / 2, circle) - circle / 2 : value;
      if (!placed || prefersReducedMotion()) {
        [at, goal, speed, placed] = [placed ? next : value, placed ? next : value, 0, true];
        return apply(at);
      }
      if (abs(next - goal) < fine / 2) return;
      goal = next;
      run(move);
    },
    knock(by) {
      if (prefersReducedMotion()) return;
      speed += by;
      run(move);
    },
    at: () => at,
  };
}
