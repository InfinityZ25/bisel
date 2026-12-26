/* What a car here can do, in metres and seconds. Everything that knows how fast a bend can be taken goes by these. */

/** How hard it holds the road to the side, and how hard it stops. More than any real one: nobody has all evening. */
export const GRIP = 31;
export const BRAKES = 36;
/** How hard it goes off from standing, what it can do once it's going, and what's added while the battery is let out. */
export const [PUNCH, POWER, MORE] = [17, 760, 520];
/** What the air takes, and what the road does. */
export const [AIR, ROLL] = [0.0031, 0.5];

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
