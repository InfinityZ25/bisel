import type { Arm } from "./arms.js";
import { isArmed, nameOfBig, theBig } from "./fight.js";
import type { Power } from "./foes.js";
import { heartsOf, type Trip } from "./state.js";
import { jetsOf } from "./walk.js";
import { wants } from "./words.js";

/* What you have, told as figures and lamps over the picture. Only what's there is told: nobody counts what they've never seen. */
export type Hud = {
  crystals: number;
  /** How many her engine wants before it goes on. 0 when it wants none. */
  wants: number;
  stones: number;
  /** Out of how many. null while there's nobody to lose one to. */
  hearts: readonly [now: number, all: number] | null;
  jets: readonly [now: number, all: number] | null;
  arm: Arm | null;
  /** There's more than one to choose from. */
  more: boolean;
  power: { kind: Power; /** How much of it is left, in tenths. */ left: number } | null;
  row: number;
  big: { name: string; left: number } | null;
  /** Which wave it is, and the most there have ever been. */
  wave: readonly [now: number, best: number] | null;
};

export function hudOf(trip: Trip): Hud {
  const { fight, chapter, arms: has, arm, you, made } = trip;
  const out = chapter === "walk" && !trip.way;
  const armed = isArmed(trip);
  const big = theBig(trip);
  return {
    crystals: trip.crystals, wants: wants(trip), stones: trip.stones,
    hearts: out && armed ? [trip.hearts, heartsOf(trip)] : null,
    jets: (out || chapter === "outside") && made.jets ? [Math.floor(you.jets + 0.01), jetsOf(trip)] : null,
    arm: out && armed ? arm : null, more: has.length > 1,
    power: out && fight.power ? { kind: fight.power.kind, left: Math.ceil((fight.power.left / 9) * 10) } : null,
    row: out ? fight.row : 0,
    big: out && big ? { name: nameOfBig(trip), left: Math.max(0, Math.ceil((big.left / big.most) * 40) / 40) } : null,
    wave: out && fight.siege ? [fight.siege, trip.wave] : null,
  };
}
