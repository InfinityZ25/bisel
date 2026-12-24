import { still } from "../flip.js";

/**
 * An upright scale that follows what's in view: closer to a quiet stretch, its
 * small ups and downs fill the height, and it gets there softly, so the eye can
 * go with it. For a log scale give it powers.
 */
export type Fit = {
  readonly low: number;
  readonly high: number;
  /** Where it should be by now. */
  aim: (low: number, high: number) => void;
  /** A frame of the way there. Gives back true while there's more to go. */
  step: (elapsed: number) => boolean;
  /** At once: for the first time, and when what's shown is something else altogether. */
  jump: () => void;
};

export function createFit(pace = 0.075): Fit {
  let [low, high] = [0, 1];
  let goal = [0, 1];
  let known = false;
  const jump = () => {
    [low, high] = goal;
    known = true;
  };
  return {
    get low() { return low; },
    get high() { return high; },
    aim(from, to) {
      goal = [from, to];
      if (!known) jump();
    },
    step(elapsed) {
      const span = goal[1] - goal[0];
      const left = Math.max(Math.abs(goal[0] - low), Math.abs(goal[1] - high));
      if (!left) return false;
      if (left < span * 0.0008 || still()) {
        jump();
        return false;
      }
      const share = 1 - Math.exp(-elapsed / pace);
      low += (goal[0] - low) * share;
      high += (goal[1] - high) * share;
      return true;
    },
    jump: () => void (known = false),
  };
}

/** The range that shows all of a low and a high, with a little air. It keeps to zero where the figures do: with `zero` always, and otherwise when the air alone would go past it. */
export function roomy(low: number, high: number, zero = false, air = 0.07): [low: number, high: number] {
  if (!(high >= low)) return [0, 1];
  const [from, to] = zero ? [Math.min(0, low), Math.max(0, high)] : [low, high];
  if (from === to) return from === 0 ? [0, 1] : [from - Math.abs(from) * 0.1, to + Math.abs(to) * 0.1];
  const more = (to - from) * air;
  return [from >= 0 && from - more < 0 ? 0 : zero && from === 0 ? 0 : from - more, to <= 0 && to + more > 0 ? 0 : zero && to === 0 ? 0 : to + more];
}
