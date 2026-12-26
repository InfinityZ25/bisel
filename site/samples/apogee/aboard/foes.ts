import { chance } from "../chance.js";
import type { Arm } from "./arms.js";
import type { World } from "./worlds.js";

/* Who else is out there, where they wait, and what they leave behind. None of them is on the Moon. */

export type FoeName = "bob" | "hop" | "dish" | "puff" | "big";
export type Foe = {
  kind: FoeName;
  x: number;
  y: number;
  vx: number;
  vy: number;
  face: number;
  /** How much it still takes, and how much it took to begin with. */
  left: number;
  most: number;
  wide: number;
  /** Seconds since it came, until it does the next thing, and for how much longer it's cold and it's squashed. */
  age: number;
  waits: number;
  cold: number;
  hit: number;
  grounded: boolean;
  /** Its own number, so that no two go the same way. */
  own: number;
  /** What the big one's about, and how many things it has done. */
  does: "hover" | "aim" | "dive" | "sit";
  turns: number;
};
export type Shot = { x: number; y: number; vx: number; vy: number; left: number; hard: number; /** Whose it is, if it isn't yours. */ arm: Arm | "foe"; large: boolean; hops: number };
export type Power = "quick" | "large" | "star";
export type Loot = { kind: "crystal" | "heart" | Power; x: number; y: number; vx: number; vy: number; age: number };
export type Raid = { x: number; /** Whoever's still to be seen off there. */ who: FoeName[]; /** The big one. It only comes after all the others, wherever you are by then. */ big: boolean; done: boolean };
export type Fight = {
  foes: Foe[];
  shots: Shot[];
  loot: Loot[];
  raids: Raid[];
  /** Which of them it is now. */
  raid: number | null;
  /** Everybody here has been seen off. */
  won: boolean;
  /** Seconds until the next of them come. */
  waits: number;
  /** Which wave it is, for whoever has called them back. 0 if nobody has. */
  siege: number;
  /** How many one after another, how long ago the last was, and how many there have been in all. */
  row: number;
  ago: number;
  count: number;
  /** Who went last, and where. */
  gone: Pick<Foe, "x" | "y" | "kind" | "wide">;
  power: { kind: Power; left: number } | null;
  /** Seconds until it can shoot again. Where your arm points, and how far it's up. */
  cool: number;
  aim: number;
  up: number;
  /** Seconds left of being fetched back to the ladder. */
  out: number;
  bot: { x: number; y: number; cool: number };
};

/** How much each takes, how wide it is in metres, how many crystals it had on it, and its colour, from 0 to 1. */
export const foeOf: Record<FoeName, { strong: number; wide: number; pays: number; hue: number }> = {
  bob: { strong: 2, wide: 0.46, pays: 2, hue: 0.87 },
  hop: { strong: 3, wide: 0.5, pays: 2, hue: 0.27 },
  dish: { strong: 4, wide: 0.8, pays: 3, hue: 0.55 },
  puff: { strong: 7, wide: 0.9, pays: 3, hue: 0.08 },
  big: { strong: 34, wide: 2.1, pays: 16, hue: 0.76 },
};
/** What the big ones are called. Nobody's frightened of a Mister Wobble. */
const BIG = ["Mister Wobble", "Old Grumble", "Madam Ooze", "The Great Blurp", "Captain Squish", "Aunt Gloop", "Professor Slurp", "Little Tim"];
export const bigName = (index: number) => BIG[Math.max(0, index - 2) % BIG.length];
/** Who there is by then: a new sort on each of the first few. */
const known = (index: number): FoeName[] => (["bob", "hop", "dish", "puff"] as const).slice(0, Math.max(1, Math.min(4, index + 1)));

/** Where they are on a world, nearest first, and who. */
export function raidsOf({ index }: Pick<World, "index">): Raid[] {
  if (!index) return [];
  const luck = chance(1300 + index);
  const [side, all] = [luck.happens(0.5) ? 1 : -1, known(index)];
  const raids = [side * 25, -side * 25, side * 42, -side * 42, side * 59, -side * 59].slice(0, Math.min(6, 2 + index)).map((x, which): Raid => {
    const many = Math.min(6, 2 + Math.floor((index + which) / 2));
    // The first are always the ones who were there first, and the last to come brings the newest.
    const who = Array.from({ length: many }, (_, each) => (which === 0 ? all[0] : each === 0 ? all.at(-1)! : luck.of(all)));
    return { x: x + luck.between(-2, 2), who, big: false, done: false };
  });
  // The first of them have nobody large to send for.
  return index > 1 ? [...raids, { x: side * 24, who: ["big"], big: true, done: false }] : raids;
}
/** Who comes in which wave, for whoever holds out against them. Every fifth brings a big one. */
export function waveOf(wave: number, index: number): FoeName[] {
  const luck = chance(5000 + wave * 13 + index);
  const all = known(Math.max(index, wave));
  if (wave % 5 === 0) return ["big", ...Array.from({ length: wave / 5 }, () => luck.of(all))];
  return Array.from({ length: Math.min(9, 2 + wave) }, () => luck.of(all));
}
/** Nobody's come yet, and nobody's been. */
export const quiet = (world: Pick<World, "index">): Fight => ({
  foes: [], shots: [], loot: [], raids: raidsOf(world), raid: null, won: false, waits: 0, siege: 0, row: 0, ago: 9, count: 0, gone: { x: 0, y: 0, kind: "bob", wide: 0.5 }, power: null, cool: 0, aim: 0, up: 0, out: 0, bot: { x: 0, y: 0, cool: 1 },
});
