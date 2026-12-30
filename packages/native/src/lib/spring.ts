import { defineAnimation, Easing, ReduceMotion, withTiming, type AnimationObject } from "react-native-reanimated";

import { curves } from "../theme/tokens";

/**
 * A spring, in two numbers: how soon it gets there, in seconds, and how it
 * settles. A damping of 1 arrives and stays, and less goes past and comes back.
 */
export type Spring = {
  damping?: number;
  response?: number;
  /** The speed it sets off with, in points a second. Left out, it's the one it already has. */
  velocity?: number;
  /** The smallest difference worth drawing. Half a point, or a thousandth for a share of something. */
  precision?: number;
  /** For whoever asked for less motion: it's there at once. Left out, it's what the phone says. */
  still?: boolean;
};

type Springing = AnimationObject<number> & { velocity: number; last: number };

const STEP = 1 / 240;

/**
 * Sends a shared value somewhere on a spring: `x.value = springTo(0)`. It's the
 * web's createSpring, sum for sum. A new target starts from where it is, at the
 * speed it has, and that's why it isn't withSpring: that one forgets a speed
 * that points away from where it's going, and a card thrown outwards and called
 * back would stop dead before it turned. With a `velocity` it sets off from where
 * it already stands too, and comes back: that's a nudge.
 */
export const springTo = (to: number, { damping = 1, response = 0.32, velocity, precision = 0.5, still }: Spring = {}, done?: (arrived?: boolean) => void): number => {
  "worklet";
  return defineAnimation<Springing>(to as unknown as Springing, () => {
    "worklet";
    const stiffness = ((2 * Math.PI) / response) ** 2;
    const friction = (4 * Math.PI * damping) / response;
    return {
      toValue: to,
      // Reanimated looks at this one before it starts, and what's there already isn't started at all.
      current: velocity ? Number.NaN : to,
      velocity: 0,
      last: 0,
      callback: done,
      reduceMotion: still,
      onStart: (animation: Springing, value: number, now: number, previous: Springing | null) => {
        animation.current = value;
        animation.velocity = velocity ?? previous?.velocity ?? 0;
        animation.last = previous?.last || now;
      },
      onFrame: (animation: Springing, now: number) => {
        // One long frame is a hitch, and it carries on from where it was last seen.
        let elapsed = Math.min(Math.max(now - animation.last, 0), 64) / 1000;
        animation.last = now;
        while (elapsed > 0) {
          const step = Math.min(elapsed, STEP);
          animation.velocity += (-stiffness * (animation.current! - to) - friction * animation.velocity) * step;
          animation.current! += animation.velocity * step;
          elapsed -= step;
        }
        if (Math.abs(animation.current! - to) >= precision || Math.abs(animation.velocity) >= precision * 20) return false;
        animation.current = to;
        animation.velocity = 0;
        animation.last = 0;
        return true;
      },
    } as unknown as Springing;
  }) as unknown as number;
};

/* Made once, out here: a curve made for each move would be sent to the other thread each time. */
const eases = { out: Easing.bezier(...curves.out), move: Easing.bezier(...curves.move), drawer: Easing.bezier(...curves.drawer), linear: Easing.linear };

/**
 * Sends a shared value somewhere in so many milliseconds: for what fades, and
 * for what leaves, and for a colour that becomes another. It does so for everyone. Whoever asked for less motion still
 * sees a fade, so what mustn't move for them is the caller's to say.
 */
export const easeTo = <To extends number | string>(to: To, ms: number, curve: keyof typeof eases = "out", done?: (arrived?: boolean) => void): To extends number ? number : string => {
  "worklet";
  return withTiming(to, { duration: ms, easing: eases[curve], reduceMotion: ReduceMotion.Never }, done) as unknown as To extends number ? number : string;
};
