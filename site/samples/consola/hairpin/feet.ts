/* What a car here can do, in metres and seconds, as far as the roads have to know: how fast a bend can be taken goes by these. What each of them does better or worse is in `rides`. */

/** How hard it holds the road to the side, and how hard it stops. More than any real one: nobody has all evening. */
export const GRIP = 31;
export const BRAKES = 36;
/** What the road takes. */
export const ROLL = 0.5;

/** What a driver is doing. */
export type Feet = {
  /** From -1, all the way to the left, to 1. */
  steer: number;
  /** Each from 0 to 1. */
  go: number;
  brake: number;
  /** Letting the battery out. */
  push: boolean;
};
export const still: Feet = { steer: 0, go: 0, brake: 0, push: false };
