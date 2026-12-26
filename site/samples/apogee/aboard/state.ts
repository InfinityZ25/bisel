import type { Hop } from "./between.js";
import type { Choice } from "./choose.js";
import type { PoseName } from "./person.js";
import { FEET, FLOOR, HATCH, SEAT, STAND, WING } from "./shape.js";
import { MOON, worldOf, type World } from "./worlds.js";

/* Everything there is to know about a trip, and how one begins. Metres and seconds, except where it says kilometres. */

/** Where the story is. */
export const chapters = ["aboard", "outside", "burn", "across", "between", "above", "down", "landed", "walk", "up", "back", "near", "fall", "sea"] as const;
export type Chapter = (typeof chapters)[number];
/** What a hand asks for: which way, from -1 to 1, and whether the button's down. */
export type Input = { x: number; y: number; press: boolean };
/** What's just happened, for whoever wants to make a noise about it. */
export type Happened =
  | "bump" | "toy" | "ring" | "water" | "drink" | "spin" | "look" | "door" | "sit" | "stand" | "out" | "in"
  | "pull" | "power" | "take" | "stow" | "burning" | "burnt" | "caught" | "land" | "step" | "jump" | "fell" | "rock" | "plant" | "wake" | "climb"
  | "part" | "hot" | "cool" | "chute" | "splash" | "chapter"
  | "crystal" | "vent" | "flap" | "ride" | "leave" | "wave" | "friend" | "knock" | "gate" | "boost" | "open" | "move" | "shut" | "make" | "go";
export type Deed =
  | "spin" | "ring" | "water" | "look" | "back" | "sit" | "out" | "in" | "pull" | "take" | "engine" | "jump" | "rock" | "plant" | "wake" | "climb" | "chute"
  | "drawers" | "go" | "make" | "stay" | "shut" | "ride" | "fly" | "wave" | "boost";

export type Body = { x: number; y: number; vx: number; vy: number; turn: number; spin: number };
export type Drop = Body & { size: number; age: number };
export type Stop = { x: number; y: number; z: number; takes: number; pose?: PoseName; face?: number };
/** What Wren and you have been given, and how good each is. */
export type Made = { engine: number; pack: number; boots: number; magnet: number };

export type Trip = {
  chapter: Chapter;
  /** Seconds, since it began and since this part of it did. */
  time: number;
  since: number;
  /** Where she is, or was last. Where she's bound for: null is home. */
  world: World;
  to: World | null;
  /** How many worlds anyone knows the way to. What's asleep on the last of them knows one more. */
  known: number;
  crystals: number;
  made: Made;
  /** What's open in front of you to choose from. */
  choice: Choice | null;
  hop: Hop | null;
  you: Body & {
    /** How near to us, and which way you're looking: -1 is left. */
    z: number;
    face: number;
    /** In the cabin, where places are told from its middle. */
    inside: boolean;
    grounded: boolean;
    /** How far through a pair of steps. */
    stride: number;
    sitting: boolean;
    looking: boolean;
    holding: boolean;
    /** How much there's left to give yourself a push with, from 0 to 1. */
    boost: number;
    dust: number;
    /** What you're doing with your hands, and for how much longer. */
    busy: { pose: PoseName; left: number } | null;
    /** How far through a beat of your wings, and how far they're out. */
    beat: number;
    wings: number;
  };
  /** Being taken somewhere: what's left of the way, and what happens at the end of it. */
  way: { stops: Stop[]; from: Omit<Stop, "takes">; gone: number; then: "out" | "in" | "sit" | "ground" | "home" | "stand" } | null;
  ship: Body & { door: number; left: number[]; right: number[]; legs: number; lower: number; engine: number; bell: number; hot: number; scorch: number };
  /** What the cabin feels, in m/s². */
  weight: number;
  /** Kilometres up over the world, along it, and how much of the way to the Moon that is. */
  high: number;
  along: number;
  far: number;
  /** Kilometres a second. */
  speed: number;
  ball: Body;
  duck: Body;
  bell: { swing: number; speed: number };
  drops: Drop[];
  parcel: Body & { where: "out" | "held" | "in" };
  /** How many pieces of the wing have been pulled open. */
  wing: number;
  /** What's been found this time, and where the flag is, if it is. */
  rocks: string[];
  flag: number | null;
  probe: boolean;
  prints: { x: number; y: number; face: number }[];
  /** Which crystals have gone from where they were, and those on their way to you. */
  taken: number[];
  coming: { x: number; y: number; left: number }[];
  /** Four wheels, where there are any, and whether you're on them. */
  rover: (Body & { on: boolean; wheel: number; grounded: boolean; up: number }) | null;
  friend: (Body & { /** Which world they're from. */ from: number; hue: number; ears: number; face: number; with: boolean; joy: number; rests: number; grounded: boolean }) | null;
  /** Everybody who's come along, by the world they're from, and the last few of them as they float about. */
  friends: number[];
  crew: (Body & { from: number; hue: number; ears: number })[];
  /** Metres: the highest you've jumped, and what's just been reached. */
  best: number;
  jump: { from: number; top: number } | null;
  /** How hard she came down, in metres a second, and whether the computer had to help. */
  touched: number | null;
  caught: boolean;
  dust: number;
  chute: number;
  /** The button as it was, so that it's known when it goes down, and whether the engine was asked for. */
  held: boolean;
  lit: boolean;
  /** They'd rather be there already. */
  hurry: boolean;
  news: { what: Happened; hard: number }[];
};

/** Coming down: how high she starts, how much more than the pull she can push, and what's soft. */
export const DOWN = { high: 110, push: 2.28, side: 1.5, soft: 2.2, hard: 4.5 };
/** How fast she has to be going to get there, and how fast she goes round the world, in km/s. */
export const [ROUND, AWAY] = [7.7, 10.9];
export const ORBIT = 420;
export const MOON_FAR = 384400;
/** How far the line reaches that you hang on. */
export const LINE = 34;
export const VISITOR = { x: -17.5, y: 6.2, turn: -0.22 };
export const PARCEL = { x: -13.6, y: 8.4 };
/** Where you stand to go through the door, on either side of it. */
export const SILL = { in: { x: 2.15, y: FLOOR + STAND, z: 0 }, out: { x: 5, y: -1.35, z: 0.9 } };

export const still = (x: number, y: number): Body => ({ x, y, vx: 0, vy: 0, turn: 0, spin: 0 });
/** What there is on a world before anyone's touched it. */
export const asFound = (world: World): Pick<Trip, "world" | "rocks" | "flag" | "prints" | "taken" | "coming" | "rover" | "friend"> => ({
  world, rocks: [], flag: null, prints: [], taken: [], coming: [],
  rover: world.rover === null ? null : { ...still(world.rover, world.ground(world.rover)), on: false, wheel: 0, grounded: true, up: 0 },
  friend: world.friend && { ...still(world.friend.x, world.ground(world.friend.x)), from: world.index, hue: world.friend.hue, ears: world.friend.ears, face: -Math.sign(world.friend.x), with: false, joy: 0, rests: 1, grounded: true },
});
/** Whoever's come along, floating about in the cabin. There's room for four. */
export const crewOf = (friends: readonly number[]): Trip["crew"] =>
  friends.slice(-4).flatMap((from, index) => {
    const { friend } = worldOf(from);
    return friend ? [{ ...still(-1.3 + index * 0.75, 1.5 - (index % 2) * 0.5), vx: 0.09 * (index % 2 ? 1 : -1), vy: 0.05, spin: 0.25, from, hue: friend.hue, ears: friend.ears }] : [];
  });

/** The start of a part of it, as it would be if everything before had been done. */
export function begin(chapter: Chapter = "aboard", stands = 3, world = MOON): Trip {
  const past = (other: Chapter) => chapters.indexOf(chapter) >= chapters.indexOf(other);
  const there = past("down") && !past("back");
  const seated = ["burn", "between", "down", "up", "fall", "sea"].includes(chapter);
  const { ground } = world;
  const trip: Trip = {
    chapter, time: 0, since: 0,
    ...asFound(world), to: past("up") ? null : world, known: Math.max(1, world.index + 1), crystals: 0, made: { engine: world.index, pack: 0, boots: 0, magnet: 0 }, choice: null, hop: null,
    you: { ...still(seated ? SEAT.x : -0.4, seated ? SEAT.y : 0.1), z: seated ? -0.1 : 0.5, face: seated ? -1 : 1, inside: chapter !== "outside" && chapter !== "walk", grounded: false, stride: 0, sitting: seated, looking: false, holding: false, boost: 1, dust: past("up") ? 0.8 : 0, busy: null, beat: 0, wings: 0 },
    way: null,
    ship: { ...still(0, 0), door: 0, left: [1, 1, 1, 1], right: past("burn") ? [1, 1, 1, 1] : [1, 0, 0, 0], legs: there ? 1 : 0, lower: past("sea") ? 60 : 0, engine: 0, bell: 0, hot: 0, scorch: past("sea") ? 1 : 0 },
    weight: 0, high: past("across") && !past("near") ? MOON_FAR : ORBIT, along: 900, far: past("above") && !past("back") ? 1 : 0, speed: past("across") ? AWAY : ROUND,
    ball: { ...still(-0.9, 1.1), vx: 0.12, vy: 0.05, spin: 0.4 }, duck: { ...still(1.25, 1.35), vx: -0.1, vy: -0.06, spin: -0.3 }, bell: { swing: 0.25, speed: 0 }, drops: [],
    parcel: { ...still(PARCEL.x, PARCEL.y), turn: 0.4, spin: 0.12, where: past("burn") ? "in" : "out" },
    wing: past("burn") ? 3 : 0, probe: false, friends: [], crew: [], best: 0, jump: null, touched: past("landed") ? 0 : null, caught: false, dust: 0, chute: past("sea") ? 1 : 0, held: false, lit: false, hurry: false, news: [],
  };
  if (past("up")) trip.flag = world.rise;
  if (chapter === "down") arrive(trip);
  if (["landed", "walk", "up"].includes(chapter)) Object.assign(trip.ship, { x: stands, y: ground(stands) - FEET });
  if (chapter === "outside") Object.assign(trip.you, SILL.out), (trip.ship.door = 1);
  if (chapter === "walk") Object.assign(trip.you, { x: trip.ship.x + 5.2, y: ground(trip.ship.x + 5.2) + STAND, z: 0 }), (trip.ship.door = 1);
  return trip;
}
/** High over it, and falling. */
export const arrive = ({ ship, world }: Trip) => void Object.assign(ship, { x: -11, y: world.ground(-11) - FEET + DOWN.high, vx: 1.6, vy: -5, legs: 0 });

/** Whether she's ready to leave: the wing's open and what was sent has been fetched. */
export const isReady = ({ wing, parcel }: Trip) => wing >= 3 && parcel.where === "in";
export const near = (a: { x: number; y: number }, x: number, y: number, reach: number) => Math.hypot(a.x - x, a.y - y) < reach;
/** Where the next piece of the wing is taken hold of. */
export const grip = (wing: number) => ({ x: WING.root + 0.35 + WING.each * (wing + 1), y: WING.high - 0.55 });
/** Where you'd be, seen from outside the ship. */
export const placeOf = ({ you, ship }: Trip) => (you.inside ? { x: ship.x + you.x, y: ship.y + you.y } : { x: you.x, y: you.y });
/** The foot of the ladder. */
export const ladder = ({ ship }: Trip) => ship.x + 4.7;
/** How far out you are on the line. */
export const outBy = ({ you }: Trip) => Math.hypot(you.x - HATCH.x, you.y - HATCH.y);

export const say = (trip: Trip, what: Happened, hard = 1) => void trip.news.push({ what, hard });
export function enter(trip: Trip, chapter: Chapter) {
  Object.assign(trip, { chapter, since: 0, hurry: false });
  say(trip, "chapter");
}
