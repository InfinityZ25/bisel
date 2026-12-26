import { FAR, LEVEL, PROBE, RISE, ground } from "./land.js";
import { ease, mix, soon } from "./maths.js";
import type { PoseName } from "./person.js";
import { CEILING, CORD, FEET, FLOOR, HATCH, SEAT, SKIN, STAND, TALL, TAP, WALL, WING } from "./shape.js";

/*
 * All that happens after orbit, a hundredth of a second at a time. Nothing in
 * here can be lost: whatever goes wrong, Wren's computer has it in hand, and
 * says so. Metres and seconds, except where it says kilometres.
 */

/** Where the story is. */
export const chapters = ["aboard", "outside", "burn", "across", "above", "down", "landed", "moon", "up", "back", "near", "fall", "sea"] as const;
export type Chapter = (typeof chapters)[number];
/** What a hand asks for: which way, from -1 to 1, and whether the button's down. */
export type Input = { x: number; y: number; press: boolean };
/** What's just happened, for whoever wants to make a noise about it. */
export type Happened =
  | "bump" | "toy" | "ring" | "water" | "drink" | "spin" | "look" | "door" | "sit" | "stand" | "out" | "in"
  | "pull" | "power" | "take" | "stow" | "burning" | "burnt" | "caught" | "land" | "step" | "jump" | "fell" | "rock" | "plant" | "wake" | "climb"
  | "part" | "hot" | "cool" | "chute" | "splash" | "chapter";
export type Deed = "spin" | "ring" | "water" | "look" | "back" | "sit" | "out" | "in" | "pull" | "take" | "engine" | "jump" | "rock" | "plant" | "wake" | "climb" | "chute";

export type Body = { x: number; y: number; vx: number; vy: number; turn: number; spin: number };
export type Drop = Body & { size: number; age: number };
type Stop = { x: number; y: number; z: number; takes: number; pose?: PoseName; face?: number };
export type RockId = "lava" | "glass" | "white" | "mixed" | "orange";
/** What there is to pick up, where it lies, and what it turns out to be. All of it is true of the real one. */
export const rocks: { id: RockId; name: string; x: number; says: string }[] = [
  { id: "white", name: "A white one", x: 23, says: "It’s nearly as old as the Moon itself." },
  { id: "mixed", name: "A lumpy one", x: 45, says: "Bits of other rocks, stuck together when something hit them." },
  { id: "orange", name: "Orange soil", x: 58, says: "Tiny beads of glass, out of a volcano." },
  { id: "lava", name: "A dark one", x: -23, says: "This was lava once, long before there were dinosaurs." },
  { id: "glass", name: "A green one", x: -31, says: "A fountain of lava, frozen into glass." },
];

export type Trip = {
  chapter: Chapter;
  /** Seconds, since it began and since this part of it did. */
  time: number;
  since: number;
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
  rocks: RockId[];
  flag: number | null;
  probe: boolean;
  prints: { x: number; y: number; face: number }[];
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

/** Coming down: how high she starts, how much she can push, and what's soft. */
export const DOWN = { high: 110, push: 3.9, side: 1.5, soft: 2.2, hard: 4.5 };
export const MOON = 1.62;
/** How fast she has to be going to get there, and how fast she goes round the world, in km/s. */
export const [ROUND, AWAY] = [7.7, 10.9];
/** Seconds from the world to the Moon, and back. */
export const [ACROSS, BACK] = [26, 18];
export const ORBIT = 420;
const MOON_FAR = 384400;
/** How far the line reaches that you hang on. */
export const LINE = 34;
export const VISITOR = { x: -17.5, y: 6.2, turn: -0.22 };
const PARCEL = { x: -13.6, y: 8.4 };
/** Where you stand to go through the door, on either side of it. */
const SILL = { in: { x: 2.15, y: FLOOR + STAND, z: 0 }, out: { x: 5, y: -1.35, z: 0.9 } };


const still = (x: number, y: number): Body => ({ x, y, vx: 0, vy: 0, turn: 0, spin: 0 });
/** The start of a part of it, as it would be if everything before had been done. */
export function begin(chapter: Chapter = "aboard", stands = 3): Trip {
  const past = (other: Chapter) => chapters.indexOf(chapter) >= chapters.indexOf(other);
  const there = past("down") && !past("back");
  const seated = ["burn", "down", "up", "fall", "sea"].includes(chapter);
  const trip: Trip = {
    chapter, time: 0, since: 0,
    you: { ...still(seated ? SEAT.x : -0.4, seated ? SEAT.y : 0.1), z: seated ? -0.1 : 0.5, face: seated ? -1 : 1, inside: chapter !== "outside" && chapter !== "moon", grounded: false, stride: 0, sitting: seated, looking: false, holding: false, boost: 1, dust: past("up") ? 0.8 : 0, busy: null },
    way: null,
    ship: { ...still(0, 0), door: 0, left: [1, 1, 1, 1], right: past("burn") ? [1, 1, 1, 1] : [1, 0, 0, 0], legs: there ? 1 : 0, lower: past("sea") ? 60 : 0, engine: 0, bell: 0, hot: 0, scorch: past("sea") ? 1 : 0 },
    weight: 0, high: past("across") && !past("near") ? MOON_FAR : ORBIT, along: 900, far: past("above") && !past("back") ? 1 : 0, speed: past("across") ? AWAY : ROUND,
    ball: still(-0.9, 1.1), duck: still(1.25, 1.35), bell: { swing: 0.25, speed: 0 }, drops: [],
    parcel: { ...still(PARCEL.x, PARCEL.y), turn: 0.4, spin: 0.12, where: past("burn") ? "in" : "out" },
    wing: past("burn") ? 3 : 0, rocks: [], flag: past("up") ? RISE : null, probe: false, prints: [], best: 0, jump: null, touched: past("landed") ? 0 : null, caught: false, dust: 0, chute: past("sea") ? 1 : 0, held: false, lit: false, hurry: false, news: [],
  };
  Object.assign(trip.ball, { vx: 0.12, vy: 0.05, spin: 0.4 });
  Object.assign(trip.duck, { vx: -0.1, vy: -0.06, spin: -0.3 });
  if (chapter === "down") Object.assign(trip.ship, { x: -11, y: ground(-11) - FEET + DOWN.high, vx: 1.6, vy: -5 });
  if (["landed", "moon", "up"].includes(chapter)) Object.assign(trip.ship, { x: stands, y: ground(stands) - FEET });
  if (chapter === "outside") Object.assign(trip.you, SILL.out), (trip.ship.door = 1);
  if (chapter === "moon") Object.assign(trip.you, { x: trip.ship.x + 5.2, y: ground(trip.ship.x + 5.2) + STAND, z: 0 }), (trip.ship.door = 1);
  return trip;
}

/** Whether she's ready to leave: the wing's open and what was sent has been fetched. */
export const isReady = ({ wing, parcel }: Trip) => wing >= 3 && parcel.where === "in";
const near = (a: { x: number; y: number }, x: number, y: number, reach: number) => Math.hypot(a.x - x, a.y - y) < reach;
/** Where the next piece of the wing is taken hold of. */
export const grip = (wing: number) => ({ x: WING.root + 0.35 + WING.each * (wing + 1), y: WING.high - 0.55 });
/** Where you'd be, seen from outside the ship. */
export const placeOf = ({ you, ship }: Trip) => (you.inside ? { x: ship.x + you.x, y: ship.y + you.y } : { x: you.x, y: you.y });
/** The foot of the ladder. */
export const ladder = ({ ship }: Trip) => ship.x + 4.7;

/** What the button would do if it were pressed now. */
export function deed(trip: Trip): Deed | null {
  const { you, chapter, ship } = trip;
  if (trip.way || (you.busy && !["down", "burn", "up"].includes(chapter))) return null;
  if (chapter === "burn" || chapter === "down" || chapter === "up") return "engine";
  if (chapter === "fall") return trip.chute === 0 && trip.high < 9 && trip.high > 0 ? "chute" : null;
  if (chapter === "sea") return null;
  if (chapter === "outside") {
    if (you.holding) return near(you, SILL.out.x, SILL.out.y, 1.7) ? "in" : null;
    if (trip.wing < 3 && near(you, grip(trip.wing).x, grip(trip.wing).y, 1.5)) return "pull";
    if (trip.parcel.where === "out" && near(you, trip.parcel.x, trip.parcel.y, 1.35)) return "take";
    return near(you, SILL.out.x, SILL.out.y, 1.7) ? "in" : "spin";
  }
  if (chapter === "moon") {
    if (trip.flag === null && Math.abs(you.x - RISE) < 2.4 && you.grounded) return "plant";
    if (!trip.probe && Math.abs(you.x - PROBE) < 1.8 && you.grounded) return "wake";
    const rock = rocks.find(({ id, x }) => !trip.rocks.includes(id) && Math.abs(you.x - x) < 1.3);
    if (rock && you.grounded) return "rock";
    return Math.abs(you.x - ladder(trip)) < 1.15 && you.grounded ? "climb" : "jump";
  }
  if (you.looking) return "back";
  if (near(you, SEAT.x + 0.2, SEAT.y + 0.2, 1.15) && (chapter === "above" || chapter === "near" || (chapter === "aboard" && isReady(trip)) || (chapter === "landed" && trip.flag !== null))) return "sit";
  if (you.x > 1.35 && you.y < -0.4 && (chapter === "aboard" ? !isReady(trip) : chapter === "landed")) return "out";
  if (near(you, CORD.x, CORD.y - CORD.long - 0.3, 0.95)) return "ring";
  if (near(you, TAP.x, TAP.y, 0.7)) return "water";
  if (near(you, 0, 0.45, 0.62) && !ship.engine) return "look";
  return trip.weight > 0.5 ? "jump" : "spin";
}

const say = (trip: Trip, what: Happened, hard = 1) => void trip.news.push({ what, hard });
export function enter(trip: Trip, chapter: Chapter) {
  Object.assign(trip, { chapter, since: 0, hurry: false });
  say(trip, "chapter");
}
const walk = (trip: Trip, then: NonNullable<Trip["way"]>["then"], stops: Stop[]) => {
  const { x, y, z, face } = trip.you;
  Object.assign(trip.you, { vx: 0, vy: 0, looking: false, grounded: false });
  trip.way = { stops, from: { x, y, z, face }, gone: 0, then };
};

function press(trip: Trip) {
  const { you, ship } = trip;
  const what = deed(trip);
  switch (what) {
    case "spin": {
      you.spin = -you.face * 6.6;
      return say(trip, "spin");
    }
    case "ring": {
      trip.bell.speed += 5.5 * (you.x < CORD.x ? 1 : -1);
      return say(trip, "ring");
    }
    case "water": {
      if (trip.drops.length < 9) trip.drops.push({ ...still(TAP.x, TAP.y - 0.22), vx: 0.22 * Math.sin(trip.time * 7), vy: -0.16, size: 0.02, age: 0 });
      return say(trip, "water");
    }
    case "look": {
      Object.assign(you, { looking: true, vx: 0, vy: 0 });
      return say(trip, "look");
    }
    case "back": return void (you.looking = false);
    case "sit": return walk(trip, "sit", [{ x: SEAT.x + 0.5, y: SEAT.y + 0.7, z: 0.5, takes: 0.6 }, { x: SEAT.x, y: SEAT.y, z: -0.1, takes: 0.7, pose: "sit", face: -1 }]);
    case "out": {
      say(trip, "door");
      const stops: Stop[] = [{ ...SILL.in, takes: 0.7, face: 1 }, { x: 3.7, y: SILL.in.y + 0.05, z: 0, takes: 0.9, face: 1 }];
      if (trip.chapter !== "landed") return walk(trip, "out", [...stops, { ...SILL.out, takes: 0.8, face: 1 }]);
      return walk(trip, "ground", [...stops, { x: 4.3, y: SILL.in.y + 0.45, z: 0, takes: 0.5, pose: "leap", face: 1 }]);
    }
    case "in": {
      say(trip, "door");
      return walk(trip, "in", [{ x: 4.1, y: SILL.in.y + 0.05, z: 0, takes: 0.7, face: -1 }, { ...SILL.in, takes: 0.9, face: -1 }, { x: 1.2, y: -0.9, z: 0.5, takes: 0.7, face: -1 }]);
    }
    case "pull": {
      trip.wing += 1;
      you.busy = { pose: "pull", left: 0.75 };
      // What you pull at pulls at you.
      you.vx = -0.9;
      you.face = 1;
      say(trip, "pull");
      if (trip.wing === 3) say(trip, "power");
      return;
    }
    case "take": {
      trip.parcel.where = "held";
      you.holding = true;
      return say(trip, "take");
    }
    case "jump": return leap(trip);
    case "rock": {
      const rock = rocks.find(({ id, x }) => !trip.rocks.includes(id) && Math.abs(you.x - x) < 1.3)!;
      you.busy = { pose: "bend", left: 0.9 };
      you.face = Math.sign(rock.x - you.x) || you.face;
      you.vx = 0;
      trip.rocks.push(rock.id);
      return say(trip, "rock");
    }
    case "plant": {
      you.busy = { pose: "carry", left: 1.5 };
      you.vx = 0;
      trip.flag = you.x + you.face * 0.75;
      return say(trip, "plant");
    }
    case "wake": {
      you.busy = { pose: "bend", left: 1.3 };
      you.face = Math.sign(PROBE - you.x) || you.face;
      you.vx = 0;
      trip.probe = true;
      return say(trip, "wake");
    }
    case "climb": {
      say(trip, "climb");
      const foot = ship.x + 4.05;
      return walk(trip, "home", [{ x: foot, y: ground(foot) + STAND + 0.35, z: 0, takes: 0.6, pose: "climb", face: -1 }, { x: ship.x + 3.85, y: ship.y - 2.4, z: 0, takes: 2.2, pose: "climb", face: -1 }, { x: ship.x + 3.4, y: ship.y + SILL.in.y + 0.06, z: 0, takes: 0.8, pose: "climb", face: -1 }, { x: ship.x + 1.6, y: ship.y + SILL.in.y, z: 0.4, takes: 0.8, face: -1 }]);
    }
    case "chute": {
      trip.chute = 0.001;
      return say(trip, "chute");
    }
  }
}
function leap(trip: Trip) {
  const { you } = trip;
  if (!you.grounded) return;
  you.vy = you.inside ? 2 : 3.1;
  you.grounded = false;
  trip.jump = { from: you.y, top: you.y };
  say(trip, "jump");
}

const STEP = 1 / 120;
/** So many seconds on. What happened meanwhile is in `news` until somebody takes it out. */
export function go(trip: Trip, input: Input, seconds: number) {
  for (let left = Math.min(seconds, 0.25); left > 1e-6; left -= STEP) step(trip, input, Math.min(left, STEP));
}

function step(trip: Trip, input: Input, dt: number) {
  const { you, ship } = trip;
  trip.time += dt;
  trip.since += dt * (trip.hurry ? 5 : 1);
  const down = input.press && !trip.held;
  trip.held = input.press;
  if (down) press(trip);
  if (you.busy && (you.busy.left -= dt) <= 0) you.busy = null;
  if (you.looking && Math.hypot(input.x, input.y) > 0.4) you.looking = false;

  story(trip, input, dt);
  if (trip.way) along(trip, dt);
  else if (!you.sitting && !you.looking) {
    if (you.inside) cabin(trip, input, dt);
    else if (trip.chapter === "outside") space(trip, input, dt);
    else if (trip.chapter === "moon") moon(trip, input, dt);
  }
  things(trip, dt);

  // The pieces of the wing swing out one after another, and shake a little when they're there.
  ship.right.forEach((much, piece) => {
    const goal = piece <= trip.wing ? 1 : 0;
    ship.right[piece] = much + (goal - much) * soon(dt, 0.16);
  });
  const open = trip.chapter === "outside" || trip.chapter === "moon" || (trip.way !== null && ["out", "in", "ground", "home"].includes(trip.way.then));
  ship.door += ((open ? 1 : 0) - ship.door) * soon(dt, 0.28);
  ship.bell += (ship.engine - ship.bell) * soon(dt, ship.engine > ship.bell ? 0.5 : 2.4);
  trip.dust *= 1 - soon(dt, 1.6);
}

function along(trip: Trip, dt: number) {
  const { you, way, ship } = trip;
  if (!way) return;
  way.gone += dt;
  const [stop] = way.stops;
  const share = ease(way.gone, 0, stop.takes);
  const before = { x: you.x, y: you.y };
  Object.assign(you, { x: mix(way.from.x, stop.x, share), y: mix(way.from.y, stop.y, share), z: mix(way.from.z, stop.z, share) });
  Object.assign(you, { vx: (you.x - before.x) / dt, vy: (you.y - before.y) / dt });
  if (stop.face) you.face += (stop.face - you.face) * soon(dt, 0.12);
  if (stop.pose) you.busy = { pose: stop.pose, left: 0.05 };
  you.turn *= 1 - soon(dt, 0.15);
  you.spin = 0;
  if (way.then === "home") you.stride += dt * 5;
  if (way.gone < stop.takes) return;
  way.from = { x: stop.x, y: stop.y, z: stop.z, face: stop.face };
  way.gone = 0;
  way.stops.shift();
  if (way.stops.length) return;
  trip.way = null;
  switch (way.then) {
    case "out": {
      Object.assign(you, { inside: false, vx: 0.5, vy: 0 });
      say(trip, "out");
      return enter(trip, "outside");
    }
    case "in": {
      Object.assign(you, { inside: true, vx: -0.4, vy: 0.15 });
      if (you.holding) {
        you.holding = false;
        trip.parcel.where = "in";
        say(trip, "stow");
      }
      say(trip, "in");
      return enter(trip, "aboard");
    }
    case "ground": {
      Object.assign(you, { x: ship.x + you.x, y: ship.y + you.y, inside: false, vx: 0.75, vy: 0.2 });
      say(trip, "out");
      return enter(trip, "moon");
    }
    case "home": {
      Object.assign(you, { x: you.x - ship.x, y: you.y - ship.y, inside: true, vx: 0, vy: 0, grounded: true });
      say(trip, "in");
      return enter(trip, "landed");
    }
    case "sit": {
      Object.assign(you, { sitting: true, vx: 0, vy: 0, turn: 0, face: -1 });
      say(trip, "sit");
      const next: Partial<Record<Chapter, Chapter>> = { aboard: "burn", above: "down", landed: "up", near: "fall" };
      const to = next[trip.chapter];
      if (to === "down") Object.assign(ship, { x: -11, y: ground(-11) - FEET + DOWN.high, vx: 1.6, vy: -5, legs: 0 });
      if (to) enter(trip, to);
      return;
    }
  }
}

/** Weightless, or nearly: a push sends you off, and you go on until something's in the way. */
function float(you: Trip["you"], input: Input, dt: number, { push, most, steady }: { push: number; most: number; steady: number }) {
  const much = Math.min(1, Math.hypot(input.x, input.y));
  you.vx += input.x * push * dt;
  you.vy += input.y * push * dt;
  // Let go of, you slow down by yourself. Really you wouldn't, and really it takes years to learn.
  const slow = soon(dt, much > 0.1 ? steady * 1.6 : steady);
  you.vx -= you.vx * (Math.abs(input.x) > 0.1 && input.x * you.vx > 0 ? slow * 0.4 : slow);
  you.vy -= you.vy * (Math.abs(input.y) > 0.1 && input.y * you.vy > 0 ? slow * 0.4 : slow);
  const fast = Math.hypot(you.vx, you.vy);
  if (fast > most) (you.vx *= most / fast), (you.vy *= most / fast);
  if (Math.abs(input.x) > 0.15) you.face += (Math.sign(input.x) - you.face) * soon(dt, 0.18);
  you.x += you.vx * dt;
  you.y += you.vy * dt;
  // Upright again after a while, the shorter way round.
  you.turn += you.spin * dt;
  const wrapped = Math.atan2(Math.sin(you.turn), Math.cos(you.turn));
  if (Math.abs(you.spin) < 2.2) you.turn = wrapped;
  you.spin += (-wrapped * (Math.abs(you.spin) < 2.2 ? 2.4 : 0) - you.spin * 0.95) * dt;
}

function cabin(trip: Trip, input: Input, dt: number) {
  const { you, weight } = trip;
  // Only as wide as the door there, and in front of the furniture everywhere else.
  you.z += (0.5 * (1 - ease(you.x, 1.7, 2.5)) - you.z) * soon(dt, 0.12);
  const [foot, top] = [FLOOR + STAND, CEILING - TALL];
  const side = WALL - 0.62;
  if (weight < 0.3) {
    you.grounded = false;
    float(you, input, dt, { push: 2.9, most: 1.9, steady: 2.6 });
  } else {
    you.turn *= 1 - soon(dt, 0.2);
    you.spin = 0;
    if (you.grounded) {
      you.vx += (input.x * 1.9 - you.vx) * soon(dt, 0.16);
      if (input.y > 0.5) leap(trip);
    } else you.vx += input.x * 1.2 * dt;
    if (Math.abs(input.x) > 0.15) you.face += (Math.sign(input.x) - you.face) * soon(dt, 0.12);
    you.vy -= weight * dt;
    you.x += you.vx * dt;
    you.y += you.vy * dt;
    pace(trip, dt);
  }
  // Off the walls, softly.
  const hit = (speed: number) => void (Math.abs(speed) > 0.25 && say(trip, "bump", Math.min(1, Math.abs(speed) / 2)));
  if (Math.abs(you.x) > side) {
    if (you.x * you.vx > 0) (hit(you.vx), (you.vx *= weight > 0.3 ? 0 : -0.4), (you.spin += you.vy * 0.3));
    you.x = Math.sign(you.x) * side;
  }
  if (you.y < foot) {
    if (you.vy < 0) (hit(you.vy), (you.vy *= weight > 0.3 ? 0 : -0.4));
    you.y = foot;
    you.grounded = weight > 0.3;
    trip.jump = null;
  } else if (you.y > foot + 0.02) you.grounded = false;
  if (you.y > top) {
    if (you.vy > 0) (hit(you.vy), (you.vy *= -0.4));
    you.y = top;
  }
}

function space(trip: Trip, input: Input, dt: number) {
  const { you, ship } = trip;
  float(you, input, dt, { push: 3.4, most: 4.6, steady: 2.2 });
  // The line only pulls once it's tight.
  const [dx, dy] = [you.x - HATCH.x, you.y - HATCH.y];
  const long = Math.hypot(dx, dy);
  if (long > LINE - 3) {
    const pull = (long - LINE + 3) * 2.4;
    you.vx -= (dx / long) * pull * dt;
    you.vy -= (dy / long) * pull * dt;
  }
  // In front of her you go round her. Nobody bumps their head.
  you.z += (depth(you.x - ship.x, you.y - ship.y) - you.z) * soon(dt, 0.1);
}
/** How far out in front to be, so as to clear her. */
export function depth(x: number, y: number) {
  if (y > SKIN.at(-1)![1] + 1.2 || y < -8) return 0.9;
  const wide = 3.95;
  const round = x * x < wide * wide ? Math.sqrt(wide * wide - x * x) : 0;
  const fades = 1 - ease(y, 4.6, 5.9);
  return Math.max(0.9, round * fades);
}

function moon(trip: Trip, input: Input, dt: number) {
  const { you } = trip;
  you.z += (0 - you.z) * soon(dt, 0.3);
  you.turn *= 1 - soon(dt, 0.2);
  you.spin = 0;
  const busy = you.busy !== null;
  const wish = busy ? 0 : input.x * 3.5;
  if (you.grounded) {
    you.vx += (wish - you.vx) * soon(dt, 0.28);
    if (input.y > 0.5 && !busy) leap(trip);
    you.boost = Math.min(1, you.boost + dt * 2);
  } else {
    you.vx += (wish - you.vx) * soon(dt, 0.9);
    // Held, the pack on your back carries you further up.
    if ((input.press || input.y > 0.5) && you.boost > 0 && trip.jump && trip.time > 0) {
      you.vy += 3.1 * dt;
      you.boost -= dt / 1.35;
    }
  }
  if (Math.abs(input.x) > 0.15 && !busy) you.face += (Math.sign(input.x) - you.face) * soon(dt, 0.1);
  you.vy -= MOON * dt;
  you.x += you.vx * dt;
  you.y += you.vy * dt;
  if (Math.abs(you.x) > FAR) {
    you.x = Math.sign(you.x) * FAR;
    you.vx = 0;
  }
  const foot = ground(you.x) + STAND;
  if (trip.jump) trip.jump.top = Math.max(trip.jump.top, you.y);
  if (you.y <= foot) {
    if (!you.grounded) {
      const hard = -you.vy;
      if (trip.jump) {
        const high = trip.jump.top - trip.jump.from;
        trip.best = Math.max(trip.best, high);
        trip.jump = null;
      }
      if (hard > 0.6) {
        say(trip, "fell", Math.min(1, hard / 5));
        print(trip, 0.16);
        print(trip, -0.12);
        you.dust = Math.min(1, you.dust + 0.05);
      }
    }
    Object.assign(you, { y: foot, vy: 0, grounded: true });
  } else if (you.y > foot + 0.07) you.grounded = false;
  else if (you.grounded) Object.assign(you, { y: foot, vy: 0 });
  pace(trip, dt);
}
const print = (trip: Trip, ahead: number) => {
  const x = trip.you.x + ahead;
  trip.prints.push({ x, y: trip.prints.length % 2 ? 0.13 : -0.13, face: Math.sign(trip.you.face) });
  if (trip.prints.length > 420) trip.prints.shift();
};
/** Steps, for as long as there's ground under them. */
function pace(trip: Trip, dt: number) {
  const { you } = trip;
  const fast = Math.abs(you.vx);
  if (!you.grounded || fast < 0.12) return void (you.grounded && (you.stride *= 1 - soon(dt, 0.2)));
  const before = Math.floor(you.stride / Math.PI);
  you.stride += dt * (2.4 + fast * 1.55);
  if (Math.floor(you.stride / Math.PI) === before) return;
  say(trip, "step", Math.min(1, fast / 3.5));
  if (you.inside) return;
  print(trip, 0.1);
  you.dust = Math.min(1, you.dust + 0.012);
  // On the Moon nobody walks for long. They lope.
  if (fast > 2) (you.vy = 0.75), (you.grounded = false);
}

/** Says so once each time it's lit. */
function light(trip: Trip, on: boolean, hard = 1) {
  const now = on && !trip.lit;
  trip.lit = on;
  if (now) say(trip, "burning", hard);
  return now;
}

/** What the sky and the ship do, and when it's time for the next thing. */
function story(trip: Trip, input: Input, dt: number) {
  const { ship, you, since, chapter } = trip;
  const engine = (goal: number, takes = 0.22) => void (ship.engine += (goal - ship.engine) * soon(dt, takes));
  const round = () => void (trip.along += trip.speed * dt);
  const dish = () => void (ship.legs += ((trip.far > 0.98 ? 1 : 0) - ship.legs) * soon(dt, 0.9));
  switch (chapter) {
    case "aboard": case "outside": {
      round();
      return engine(0);
    }
    case "burn": {
      const on = input.press && since > 0.5;
      light(trip, on);
      engine(on ? 1 : 0);
      trip.speed += ship.engine * 0.5 * dt;
      trip.weight = ship.engine * 5;
      trip.high += ship.engine * 45 * dt;
      round();
      if (trip.speed >= AWAY) {
        you.sitting = false;
        Object.assign(you, { vx: 0.5, vy: 0.5, z: 0.3 });
        say(trip, "burnt");
        enter(trip, "across");
      }
      return;
    }
    case "across": case "back": {
      engine(0, 0.1);
      trip.weight *= 1 - soon(dt, 0.1);
      if (trip.weight < 0.05) trip.weight = 0;
      const takes = chapter === "across" ? ACROSS : BACK;
      const share = Math.min(1, since / takes);
      trip.far = chapter === "across" ? glide(share) : 1 - glide(share);
      trip.high = chapter === "across" ? mix(600, MOON_FAR, trip.far ** 1.6) : mix(ORBIT, MOON_FAR, trip.far ** 1.6);
      trip.speed = mix(chapter === "across" ? AWAY : AWAY + 0.1, 0.9, Math.min(1, Math.sin(share * Math.PI * (chapter === "across" ? 0.5 : 1)) ** 0.5));
      if (chapter === "back") dish();
      if (share >= 1) enter(trip, chapter === "across" ? "above" : "near");
      return;
    }
    case "above": {
      trip.speed = 1.6;
      trip.along += dt * 12;
      return engine(0);
    }
    case "near": {
      trip.speed = 11;
      round();
      return engine(0);
    }
    case "down": return coming(trip, input, dt);
    case "landed": {
      trip.weight = MOON;
      if (you.sitting && since > 1.4) {
        you.sitting = false;
        Object.assign(you, { x: SEAT.x + 0.75, y: FLOOR + STAND, z: 0.4, grounded: true });
        say(trip, "stand");
      }
      return engine(0, 0.08);
    }
    case "moon": return engine(0, 0.08);
    case "up": {
      const on = input.press && since > 0.5;
      if (light(trip, on)) trip.dust = 1;
      const height = ship.y - (ground(ship.x) - FEET);
      // Let go of halfway, and she comes down again as slowly as she has to.
      engine(on ? 1 : height > 0.05 && ship.vy < -1.5 ? 0.42 : 0);
      ship.vy += (ship.engine * 4.6 - MOON) * dt;
      ship.y += ship.vy * dt;
      if (height < 0 || (height <= 0.001 && ship.vy < 0)) Object.assign(ship, { y: ground(ship.x) - FEET, vy: Math.max(0, ship.vy) });
      trip.weight = Math.max(MOON, ship.engine * 4.6);
      if (height > 95) {
        you.sitting = false;
        Object.assign(you, { vx: 0.4, vy: 0.4, z: 0.3 });
        Object.assign(ship, { x: 0, y: 0, vx: 0, vy: 0, turn: 0, spin: 0 });
        say(trip, "burnt");
        enter(trip, "back");
      }
      return;
    }
    case "fall": return falling(trip, input, dt);
    case "sea": {
      trip.weight = 9.8;
      trip.high = 0.02;
      ship.turn = 0.075 * Math.sin(since * 0.9) + 0.22 * Math.exp(-since * 0.5) * Math.sin(since * 1.7);
      ship.y = 1.75 + 0.16 * Math.sin(since * 1.15) - 1.7 * Math.exp(-since * 1.1) * Math.cos(since * 2.4);
      trip.chute = Math.max(0, 1 - since / 9) * 0.999;
      ship.hot = 0;
      return;
    }
  }
}
/** Off slowly, on slowly, and quick in between. */
const glide = (share: number) => share * share * share * (share * (share * 6 - 15) + 10);

function coming(trip: Trip, input: Input, dt: number) {
  const { ship } = trip;
  const floor = Math.max(ground(ship.x - 3.6), ground(ship.x), ground(ship.x + 3.6)) - FEET;
  const height = ship.y - floor;
  if (trip.touched !== null) {
    // Down. The dust goes, and it's quiet.
    ship.engine *= 1 - soon(dt, 0.06);
    ship.turn *= 1 - soon(dt, 0.2);
    trip.weight = MOON;
    if (trip.since > 2.2) enter(trip, "landed");
    return;
  }
  ship.legs += (1 - ship.legs) * soon(dt, 0.7);
  // What it would take to stop her now, and a little to spare: then it isn't up to anyone any more.
  const needs = ship.vy < 0 ? (ship.vy * ship.vy) / (2 * (DOWN.push - MOON)) : 0;
  const late = ship.vy < -DOWN.soft && needs > height - 2.4;
  if (late && !trip.caught) {
    trip.caught = true;
    say(trip, "caught");
  }
  if (trip.caught && ship.vy > -1.4) trip.caught = height > 14;
  const slow = trip.caught && ship.vy < -1.5;
  const on = input.press || input.y > 0.4 || slow;
  light(trip, on, 0.6);
  // Slower and slower, but never up again. Whoever just holds it gets there too.
  const much = on ? (ship.vy > -1 - height * 0.045 ? 0.35 : 1) : 0;
  ship.engine += (much - ship.engine) * soon(dt, 0.14);
  const middle = Math.abs(ship.x) > LEVEL - 7 ? -Math.sign(ship.x) * (Math.abs(ship.x) - LEVEL + 7) * 1.6 : 0;
  const side = input.x * DOWN.side + middle;
  ship.vx += (side - (Math.abs(input.x) < 0.1 ? ship.vx * 0.55 : ship.vx * 0.12)) * dt;
  ship.vy += (ship.engine * DOWN.push - MOON) * dt;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.turn += (-input.x * 0.09 - ship.vx * 0.012 - ship.turn) * soon(dt, 0.5);
  trip.weight = Math.max(0.6, ship.engine * DOWN.push);
  trip.dust = Math.max(trip.dust, ship.engine * (1 - ease(height, 1, 17)));
  if (height > 0.01) return;
  const hard = -ship.vy;
  Object.assign(ship, { y: floor, vx: 0, vy: 0 });
  trip.touched = hard;
  trip.since = 0;
  say(trip, "land", Math.min(1, hard / DOWN.hard));
}

/** Seconds: the lower half goes, it gets hot, it's cool again. */
export const FALL = { part: 1.6, hot: 4.5, cool: 15.5 };
function falling(trip: Trip, input: Input, dt: number) {
  const { ship, since } = trip;
  ship.engine = 0;
  const passed = (when: number) => since >= when && since - dt < when;
  if (passed(FALL.part)) say(trip, "part");
  if (since > FALL.part) ship.lower = Math.min(80, ship.lower + (0.7 + (since - FALL.part) ** 2 * 1.4) * dt);
  if (passed(FALL.hot)) say(trip, "hot");
  if (passed(FALL.cool)) say(trip, "cool");
  const heat = ease(since, FALL.hot - 1.2, FALL.hot + 2.4) * (1 - ease(since, FALL.cool - 3, FALL.cool + 0.6));
  ship.hot = heat;
  ship.scorch = Math.min(1, ship.scorch + heat * dt * 0.14);
  // It buffets. Kept upright she's comfortable, and beyond a point she rights herself.
  const push = heat * (0.75 * Math.sin(since * 1.31 + 1) + 0.5 * Math.sin(since * 2.17));
  ship.spin += (push - input.x * 1.7 - ship.turn * (Math.abs(ship.turn) > 0.42 ? 5 : 0.35) - ship.spin * 1.1) * dt;
  ship.turn += ship.spin * dt;
  if (trip.chute > 0) trip.chute = Math.min(1, trip.chute + dt / 1.7);
  if (since < FALL.cool) {
    trip.high = mix(118, 11, ease(since, 0, FALL.cool + 1));
    trip.speed = mix(11, 0.3, ease(since, FALL.hot, FALL.cool));
    trip.weight = heat * 26;
  } else {
    // Under silk it takes as long as it takes to look about. Without, the computer pulls it.
    const fast = mix(0.42, 0.36, trip.chute);
    trip.high = Math.max(0, trip.high - fast * dt * (trip.chute > 0.9 && trip.high > 3 ? 2.6 : 1.6));
    trip.speed = mix(0.28, 0.009, trip.chute);
    trip.weight = 9.8;
    ship.turn *= 1 - soon(dt, trip.chute > 0.5 ? 1.4 : 4);
    if (trip.chute === 0 && trip.high < 4) {
      trip.chute = 0.001;
      trip.caught = true;
      say(trip, "chute");
    }
    if (trip.high <= 0.02) {
      say(trip, "splash");
      Object.assign(ship, { y: 0, turn: 0, spin: 0 });
      enter(trip, "sea");
    }
  }
}

/** What isn't you: a ball, a duck, a bell, water, a parcel. */
function things(trip: Trip, dt: number) {
  const { you, weight, ball, duck, bell, parcel } = trip;
  const there = you.inside && !you.sitting;
  // You, as three balls: head, chest and legs.
  const [c, s] = [Math.cos(you.turn), Math.sin(you.turn)];
  const parts = ([[0.72, 0.3], [0.2, 0.34], [-0.48, 0.28]] as const).map(([up, wide]) => ({ x: you.x - s * up, y: you.y + c * up, wide }));
  const loose = (it: Body, size: number, bounce: number) => {
    it.vy -= weight * dt;
    it.x += it.vx * dt;
    it.y += it.vy * dt;
    it.turn += it.spin * dt;
    const slow = soon(dt, 14);
    it.vx -= it.vx * slow;
    it.vy -= it.vy * slow;
    if (there) for (const part of parts) {
      const [dx, dy] = [it.x - part.x, it.y - part.y];
      const [off, both] = [Math.hypot(dx, dy) || 1, size + part.wide];
      if (off >= both) continue;
      const [nx, ny] = [dx / off, dy / off];
      const into = (it.vx - you.vx) * nx + (it.vy - you.vy) * ny;
      it.x = part.x + nx * both;
      it.y = part.y + ny * both;
      if (into > 0) continue;
      it.vx -= nx * into * 1.7;
      it.vy -= ny * into * 1.7;
      it.spin += (nx * you.vy - ny * you.vx) * 1.6;
      if (into < -0.2) say(trip, "toy", Math.min(1, -into / 2));
    }
    const side = WALL - 0.3 - size;
    if (Math.abs(it.x) > side && it.x * it.vx > 0) ((it.vx *= -bounce), (it.x = Math.sign(it.x) * side));
    if (it.y < FLOOR + size) {
      it.vy = it.vy < -0.25 ? -it.vy * bounce : 0;
      it.y = FLOOR + size;
      // It rolls, and then it doesn't.
      if (weight > 0.3) (it.vx *= 1 - soon(dt, 0.9)), (it.spin = -it.vx / size);
    }
    if (it.y > CEILING - size && it.vy > 0) ((it.vy *= -bounce), (it.y = CEILING - size));
  };
  loose(ball, 0.175, 0.72);
  loose(duck, 0.15, 0.55);
  // A duck with weight ends up on its feet.
  if (weight > 0.3) (duck.turn *= 1 - soon(dt, 0.3)), (duck.spin = 0);

  bell.speed += (-(weight / CORD.long) * Math.sin(bell.swing) - (weight < 0.3 ? bell.swing * 1.5 : 0) - bell.speed * 0.55) * dt;
  bell.swing += bell.speed * dt;
  if (Math.abs(bell.swing) > 1.25) ((bell.swing = Math.sign(bell.swing) * 1.25), (bell.speed *= -0.5));
  if (there) {
    const at = { x: CORD.x + Math.sin(bell.swing) * CORD.long, y: CORD.y - Math.cos(bell.swing) * CORD.long };
    for (const part of parts) {
      const [dx, dy] = [at.x - part.x, at.y - part.y];
      const both = 0.12 + part.wide;
      if (dx * dx + dy * dy >= both * both) continue;
      const push = Math.sign(dx || 1) * Math.max(0.6, Math.abs(you.vx) * 2.4 + Math.abs(you.vy));
      if (bell.speed * Math.sign(push) < Math.abs(push) * 0.6) {
        if (Math.abs(bell.speed - push) > 0.9) say(trip, "ring", Math.min(1, Math.abs(push) / 4));
        bell.speed = push;
      }
    }
  }

  trip.drops = trip.drops.filter((drop) => {
    drop.age += dt;
    // It comes out of the tap as it grows, and then it's let go.
    if (drop.age < 0.8) {
      drop.size = 0.03 + 0.085 * ease(drop.age, 0, 0.8);
      return weight < 0.3 || (say(trip, "drink", 0.4), false);
    }
    drop.vy -= weight * dt;
    drop.x += drop.vx * dt;
    drop.y += drop.vy * dt;
    if (weight > 0.3 && drop.y < FLOOR + drop.size) return say(trip, "drink", 0.5), false;
    if (Math.abs(drop.x) > WALL - 0.4) drop.vx = -Math.sign(drop.x) * Math.abs(drop.vx) * 0.6;
    if (drop.y > CEILING - 0.2 || drop.y < FLOOR + 0.2) drop.vy *= -0.6;
    // Swum into, it's drunk.
    if (there && parts.some((part) => Math.hypot(drop.x - part.x, drop.y - part.y) < part.wide + drop.size * 0.4)) return say(trip, "drink"), false;
    return true;
  });
  // Two that meet are one.
  for (const [index, one] of trip.drops.entries()) {
    const other = trip.drops.find((each, at) => at > index && each.age > 0.8 && one.age > 0.8 && Math.hypot(each.x - one.x, each.y - one.y) < (each.size + one.size) * 0.85);
    if (!other) continue;
    const [a, b] = [one.size ** 3, other.size ** 3];
    Object.assign(one, { x: (one.x * a + other.x * b) / (a + b), y: (one.y * a + other.y * b) / (a + b), vx: (one.vx * a + other.vx * b) / (a + b), vy: (one.vy * a + other.vy * b) / (a + b), size: Math.min(0.3, Math.cbrt(a + b)), age: 1 });
    trip.drops.splice(trip.drops.indexOf(other), 1);
    break;
  }

  if (parcel.where === "out") {
    parcel.turn += parcel.spin * dt;
    parcel.x = PARCEL.x + 0.25 * Math.sin(trip.time * 0.31);
    parcel.y = PARCEL.y + 0.2 * Math.sin(trip.time * 0.23 + 1);
  } else if (parcel.where === "held") Object.assign(parcel, { x: you.x + you.face * 0.55, y: you.y + 0.2, turn: you.turn });
}
