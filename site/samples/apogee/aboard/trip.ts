import { fly, reach, setOff } from "./between.js";
import { choosing, deedOn, openChart, openDrawers, pressOn } from "./choose.js";
import { brawl, part } from "./fight.js";
import { LEVEL } from "./land.js";
import { ease, mix, soon } from "./maths.js";
import { CEILING, CORD, FEET, FLOOR, HATCH, SEAT, SKIN, STAND, TALL, TAP, WALL } from "./shape.js";
import { AWAY, DOWN, LINE, MOON_FAR, ORBIT, PARCEL, SILL, arrive, crewOf, enter, grip, heartsOf, isReady, near, say, still, type Body, type Deed, type Input, type Stop, type Toy, type Trip, type Way } from "./state.js";
import { around, company, dash, dashing, deedOnFoot, jetsOf, leap, off, onFoot, pressOnFoot, steps } from "./walk.js";
import { MOON } from "./worlds.js";

/*
 * All that happens after orbit, a hundredth of a second at a time. Nothing in
 * here can be lost: whatever goes wrong, Wren's computer has it in hand, and
 * says so. Metres and seconds, except where it says kilometres.
 */

/** Seconds from home to the Moon, and back. */
export const [ACROSS, BACK] = [26, 18];
/** Where you kneel to get at the drawers, under the window. */
export const DRAWERS = { x: 0.15, y: FLOOR + STAND };

/** What the button would do if it were pressed now. */
export function deed(trip: Trip): Deed | null {
  const { you, chapter } = trip;
  if (trip.way || (you.busy && !["down", "burn", "up"].includes(chapter))) return null;
  if (trip.choice) return deedOn(trip);
  if (chapter === "between") return "boost";
  if (chapter === "burn" || chapter === "down" || chapter === "up") return "engine";
  if (chapter === "fall") return trip.chute === 0 && trip.high < 9 && trip.high > 0 ? "chute" : null;
  if (chapter === "sea") return null;
  if (chapter === "outside") {
    if (you.holding) return near(you, SILL.out.x, SILL.out.y, 1.7) ? "in" : null;
    if (trip.wing < 3 && near(you, grip(trip.wing).x, grip(trip.wing).y, 1.5)) return "pull";
    if (trip.parcel.where === "out" && near(you, trip.parcel.x, trip.parcel.y, 1.35)) return "take";
    return near(you, SILL.out.x, SILL.out.y, 1.7) ? "in" : off(trip) ? "dash" : "spin";
  }
  if (chapter === "walk") return deedOnFoot(trip);
  if (you.looking) return "back";
  if (you.toy) return "throw";
  if (near(you, SEAT.x + 0.2, SEAT.y + 0.2, 1.15) && (chapter === "above" || chapter === "near" || (chapter === "aboard" && isReady(trip)) || (chapter === "landed" && (trip.flag !== null || trip.probe)))) return "sit";
  if (you.x > 1.35 && you.y < -0.4 && (chapter === "aboard" ? !isReady(trip) : chapter === "landed")) return "out";
  const toy = toyBy(trip);
  // Whichever of the two you're nearer to.
  const far = Math.hypot(DRAWERS.x - you.x, DRAWERS.y - you.y);
  if (hasDrawers(trip) && far < 0.75 && !(toy && Math.hypot(trip[toy].x - you.x, trip[toy].y - you.y) < Math.min(0.5, far))) return "drawers";
  if (toy) return toy;
  if (near(you, CORD.x, CORD.y - CORD.long - 0.3, 0.95)) return "ring";
  if (near(you, TAP.x, TAP.y, 0.7)) return "water";
  if (near(you, 0, 0.45, 0.62) && !trip.ship.engine) return "look";
  return trip.weight > 0.5 ? "jump" : "spin";
}

/** There's nothing to do at the drawers for whoever's never found anything to put in them. */
export const hasDrawers = ({ crystals, stones, made: { engine: _, ...made } }: Trip) => crystals > 0 || stones > 0 || Object.values(made).some((level) => level > 0);

/** What's within reach of your hands, and hasn't just left them. */
function toyBy(trip: Trip): Toy | null {
  const { you, tossed, handy } = trip;
  const far = (toy: Toy) => (tossed?.toy === toy ? Infinity : Math.hypot(trip[toy].x - you.x, trip[toy].y - you.y - 0.1));
  const nearer = far("duck") <= far("ball") + 0.2 ? "duck" : "ball";
  return far(nearer) < (handy === nearer ? 1.4 : 0.95) ? nearer : null;
}
/** What's under a finger, if it's within reach: it's in your hands now. */
export function pick(trip: Trip, x: number, y: number): boolean {
  const { you } = trip;
  const toy = (["duck", "ball"] as const).find((each) => near(trip[each], x, y, 0.36) && near(trip[each], you.x, you.y + 0.1, 1.35));
  if (!toy || you.sitting || you.looking || you.busy) return false;
  you.toy = toy;
  say(trip, toy);
  return true;
}
/** How hard it's thrown. It takes a good arm to hit the bell from the chair. */
const THROW = 6.6;
/** Off it goes, where you point, or where you're going, or where you look. */
function toss(trip: Trip) {
  const { you, hand, weight } = trip;
  const { toy } = you;
  if (!toy) return;
  const points = [hand.lean, hand.aim, [hand.x, hand.y] as Way].find((way) => way && Math.hypot(...way) > 0.35);
  const [x, y] = points ?? [you.face, weight > 0.3 ? 0.55 : 0.12];
  const long = Math.hypot(x, y) || 1;
  const it = trip[toy];
  Object.assign(it, { vx: you.vx + (x / long) * THROW, vy: you.vy + (y / long) * THROW, spin: -Math.sign(x || 1) * 7 });
  if (Math.abs(x / long) > 0.25) you.face = Math.sign(x);
  // With nothing to stand on, what you throw throws you.
  if (weight < 0.3) (you.vx -= (x / long) * 0.8), (you.vy -= (y / long) * 0.8);
  you.toy = null;
  trip.tossed = { toy, left: 0.45 };
  say(trip, "throw");
}

const lead = (trip: Trip, then: NonNullable<Trip["way"]>["then"], stops: Stop[]) => {
  const { x, y, z, face } = trip.you;
  // It stays here, whatever it was that you were holding.
  Object.assign(trip.you, { vx: 0, vy: 0, looking: false, grounded: false, toy: null, dash: 0 });
  trip.way = { stops, from: { x, y, z, face }, gone: 0, then };
};

function press(trip: Trip) {
  const { you, ship, world } = trip;
  if (trip.choice) return pressOn(trip);
  const what = deed(trip);
  if (what && trip.chapter === "walk" && pressOnFoot(trip, what)) return;
  switch (what) {
    case "drawers": return openDrawers(trip);
    case "duck": case "ball": {
      you.toy = what;
      return say(trip, what);
    }
    case "throw": return toss(trip);
    case "dash": return dash(trip, off(trip)!);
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
    case "sit": return lead(trip, "sit", [{ x: SEAT.x + 0.5, y: SEAT.y + 0.7, z: 0.5, takes: 0.6 }, { x: SEAT.x, y: SEAT.y, z: -0.1, takes: 0.7, pose: "sit", face: -1 }]);
    case "out": {
      say(trip, "door");
      const stops: Stop[] = [{ ...SILL.in, takes: 0.7, face: 1 }, { x: 3.7, y: SILL.in.y + 0.05, z: 0, takes: 0.9, face: 1 }];
      if (trip.chapter !== "landed") return lead(trip, "out", [...stops, { ...SILL.out, takes: 0.8, face: 1 }]);
      return lead(trip, "ground", [...stops, { x: 4.3, y: SILL.in.y + 0.45, z: 0, takes: 0.5, pose: "leap", face: 1 }]);
    }
    case "in": {
      say(trip, "door");
      return lead(trip, "in", [{ x: 4.1, y: SILL.in.y + 0.05, z: 0, takes: 0.7, face: -1 }, { ...SILL.in, takes: 0.9, face: -1 }, { x: 1.2, y: -0.9, z: 0.5, takes: 0.7, face: -1 }]);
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
    case "climb": {
      say(trip, "climb");
      part(trip);
      const foot = ship.x + 4.05;
      return lead(trip, "home", [{ x: foot, y: world.ground(foot) + STAND + 0.35, z: 0, takes: 0.6, pose: "climb", face: -1 }, { x: ship.x + 3.85, y: ship.y - 2.4, z: 0, takes: 2.2, pose: "climb", face: -1 }, { x: ship.x + 3.4, y: ship.y + SILL.in.y + 0.06, z: 0, takes: 0.8, pose: "climb", face: -1 }, { x: ship.x + 1.6, y: ship.y + SILL.in.y, z: 0.4, takes: 0.8, face: -1 }]);
    }
    case "chute": {
      trip.chute = 0.001;
      return say(trip, "chute");
    }
  }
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
  const away = input.dash && !trip.hand.dash;
  trip.hand = input;
  trip.held = input.press;
  if (down) press(trip);
  if (away && !trip.way && !trip.choice && ["walk", "outside"].includes(trip.chapter)) dash(trip, input.dash!);
  if (you.busy && (you.busy.left -= dt) <= 0) you.busy = null;
  if (you.looking && Math.hypot(input.x, input.y) > 0.4) you.looking = false;
  if (trip.choice) choosing(trip, input, dt);

  story(trip, input, dt);
  if (trip.way) along(trip, dt);
  else if (!you.sitting && !you.looking && !trip.choice) {
    if (you.inside) cabin(trip, input, dt);
    else if (trip.chapter === "outside") space(trip, input, dt);
    else if (trip.chapter === "walk") onFoot(trip, input, dt);
  }
  around(trip, dt);
  brawl(trip, input, dt);
  things(trip, dt);

  // The pieces of the wing swing out one after another, and shake a little when they're there.
  ship.right.forEach((much, piece) => {
    const goal = piece <= trip.wing ? 1 : 0;
    ship.right[piece] = much + (goal - much) * soon(dt, 0.16);
  });
  const open = trip.chapter === "outside" || trip.chapter === "walk" || (trip.way !== null && ["out", "in", "ground", "home"].includes(trip.way.then));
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
      company(trip);
      trip.hearts = heartsOf(trip);
      say(trip, "out");
      return enter(trip, "walk");
    }
    case "home": {
      Object.assign(you, { x: you.x - ship.x, y: you.y - ship.y, inside: true, vx: 0, vy: 0, grounded: true });
      say(trip, "in");
      const { friend } = trip;
      if (friend?.with) {
        trip.friend = null;
        if (!trip.friends.includes(friend.from)) {
          trip.friends.push(friend.from);
          trip.crew = crewOf(trip.friends);
          say(trip, "friend");
        }
      }
      return enter(trip, "landed");
    }
    case "sit": {
      Object.assign(you, { sitting: true, vx: 0, vy: 0, turn: 0, face: -1 });
      say(trip, "sit");
      switch (trip.chapter) {
        case "above": return arrive(trip), enter(trip, "down");
        case "near": return enter(trip, "fall");
        // Where to, when there's more than one answer.
        case "aboard": return openChart(trip) ? undefined : ((trip.to = MOON), enter(trip, "burn"));
        case "landed": return openChart(trip) ? undefined : ((trip.to = null), enter(trip, "up"));
      }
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
  // Whatever threw you wears off. It doesn't stop.
  const limit = Math.max(most, fast * (1 - soon(dt, 0.35)));
  if (fast > limit) (you.vx *= limit / fast), (you.vy *= limit / fast);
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
    steps(trip, dt);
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
  you.jets = Math.min(jetsOf(trip), you.jets + dt * 1.1);
  if (dashing(trip, dt)) {
    you.x += you.vx * dt;
    you.y += you.vy * dt;
  } else float(you, input, dt, { push: 3.4, most: 4.6, steady: 2.2 });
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
        // The Moon's near enough to drift to. Everywhere else you fly.
        if (trip.to === MOON) enter(trip, "across");
        else setOff(trip);
      }
      return;
    }
    case "across": case "back": {
      engine(0, 0.1);
      trip.weight *= 1 - soon(dt, 0.1);
      if (trip.weight < 0.05) trip.weight = 0;
      const takes = chapter === "across" ? ACROSS : BACK;
      const share = Math.min(1, since / takes);
      const way = Math.min(1, glide(share));
      trip.far = chapter === "across" ? way : 1 - way;
      trip.high = chapter === "across" ? mix(600, MOON_FAR, trip.far ** 1.6) : mix(ORBIT, MOON_FAR, trip.far ** 1.6);
      trip.speed = mix(chapter === "across" ? AWAY : AWAY + 0.1, 0.9, Math.min(1, Math.sin(share * Math.PI * (chapter === "across" ? 0.5 : 1)) ** 0.5));
      if (chapter === "back") dish();
      if (share < 1) return;
      if (chapter === "across") reach(trip);
      else enter(trip, "near");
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
    case "between": return hop(trip, input, dt);
    case "down": return coming(trip, input, dt);
    case "landed": {
      trip.weight = trip.world.pull;
      if (you.sitting && since > 1.4 && !trip.choice) {
        you.sitting = false;
        Object.assign(you, { x: SEAT.x + 0.75, y: FLOOR + STAND, z: 0.4, grounded: true });
        say(trip, "stand");
      }
      return engine(0, 0.08);
    }
    case "walk": return engine(0, 0.08);
    case "up": {
      const on = input.press && since > 0.5;
      if (light(trip, on)) trip.dust = 1;
      const { ground, pull } = trip.world;
      const height = ship.y - (ground(ship.x) - FEET);
      const push = pull + 2.98;
      // Let go of halfway, and she comes down again as slowly as she has to.
      engine(on ? 1 : height > 0.05 && ship.vy < -1.5 ? (pull + 0.31) / push : 0);
      ship.vy += (ship.engine * push - pull) * dt;
      ship.y += ship.vy * dt;
      if (height < 0 || (height <= 0.001 && ship.vy < 0)) Object.assign(ship, { y: ground(ship.x) - FEET, vy: Math.max(0, ship.vy) });
      trip.weight = Math.max(pull, ship.engine * push);
      if (height > 95) {
        you.sitting = false;
        Object.assign(you, { vx: 0.4, vy: 0.4, z: 0.3 });
        Object.assign(ship, { x: 0, y: 0, vx: 0, vy: 0, turn: 0, spin: 0 });
        say(trip, "burnt");
        trip.high = MOON_FAR;
        if (trip.to === null && trip.world === MOON) enter(trip, "back");
        else setOff(trip);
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
function hop(trip: Trip, input: Input, dt: number) {
  if (!trip.hop) setOff(trip);
  trip.weight *= 1 - soon(dt, 0.1);
  fly(trip, input, dt);
  if (trip.chapter === "near") Object.assign(trip, { far: 0, high: ORBIT });
}
/** Off slowly, on slowly, and quick in between. */
const glide = (share: number) => share * share * share * (share * (share * 6 - 15) + 10);

function coming(trip: Trip, input: Input, dt: number) {
  const { ship, world: { ground, pull } } = trip;
  const push = pull + DOWN.push;
  const floor = Math.max(ground(ship.x - 3.6), ground(ship.x), ground(ship.x + 3.6)) - FEET;
  const height = ship.y - floor;
  if (trip.touched !== null) {
    // Down. The dust goes, and it's quiet.
    ship.engine *= 1 - soon(dt, 0.06);
    ship.turn *= 1 - soon(dt, 0.2);
    trip.weight = pull;
    if (trip.since > 2.2) enter(trip, "landed");
    return;
  }
  ship.legs += (1 - ship.legs) * soon(dt, 0.7);
  // What it would take to stop her now, and a little to spare: then it isn't up to anyone any more.
  const needs = ship.vy < 0 ? (ship.vy * ship.vy) / (2 * DOWN.push) : 0;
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
  const much = on ? (ship.vy > -1 - height * 0.045 ? (pull - 0.255) / push : 1) : 0;
  ship.engine += (much - ship.engine) * soon(dt, 0.14);
  const middle = Math.abs(ship.x) > LEVEL - 7 ? -Math.sign(ship.x) * (Math.abs(ship.x) - LEVEL + 7) * 1.6 : 0;
  const side = input.x * DOWN.side + middle;
  ship.vx += (side - (Math.abs(input.x) < 0.1 ? ship.vx * 0.55 : ship.vx * 0.12)) * dt;
  ship.vy += (ship.engine * push - pull) * dt;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.turn += (-input.x * 0.09 - ship.vx * 0.012 - ship.turn) * soon(dt, 0.5);
  trip.weight = Math.max(0.6, ship.engine * push);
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
  if (trip.tossed && (trip.tossed.left -= dt) <= 0) trip.tossed = null;
  trip.handy = you.inside && !you.toy ? toyBy(trip) : null;
  const loose = (it: Body, size: number, bounce: number, toy?: Toy) => {
    if (toy && you.toy === toy) {
      // Held in front of you, and as fast as you are.
      const share = soon(dt, 0.05);
      return void Object.assign(it, { x: it.x + (you.x + you.face * 0.46 - s * 0.2 - it.x) * share, y: it.y + (you.y + 0.2 - it.y) * share, vx: you.vx, vy: you.vy, turn: it.turn * (1 - share), spin: 0 });
    }
    const knock = (speed: number) => void (toy && Math.abs(speed) > 1.6 && say(trip, toy === "duck" ? "quack" : "toy", Math.min(1, Math.abs(speed) / 7)));
    it.vy -= weight * dt;
    it.x += it.vx * dt;
    it.y += it.vy * dt;
    it.turn += it.spin * dt;
    const slow = soon(dt, 14);
    it.vx -= it.vx * slow;
    it.vy -= it.vy * slow;
    if (there && !(toy && trip.tossed?.toy === toy)) for (const part of parts) {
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
    if (Math.abs(it.x) > side && it.x * it.vx > 0) (knock(it.vx), (it.vx *= -bounce), (it.x = Math.sign(it.x) * side));
    if (it.y < FLOOR + size) {
      if (it.vy < 0) knock(it.vy);
      it.vy = it.vy < -0.25 ? -it.vy * bounce : 0;
      it.y = FLOOR + size;
      // It rolls, and then it doesn't.
      if (weight > 0.3) (it.vx *= 1 - soon(dt, 0.9)), (it.spin = -it.vx / size);
    }
    if (it.y > CEILING - size && it.vy > 0) (knock(it.vy), (it.vy *= -bounce), (it.y = CEILING - size));
    if (toy && Math.hypot(it.x - CORD.x - Math.sin(bell.swing) * CORD.long, it.y - CORD.y + Math.cos(bell.swing) * CORD.long) < size + 0.16 && Math.abs(it.vx) > 1 && bell.speed * it.vx < 9) {
      bell.speed = it.vx * 1.1;
      it.vx *= -0.35;
      say(trip, "ring", Math.min(1, Math.abs(bell.speed) / 5));
    }
  };
  loose(ball, 0.175, 0.72, "ball");
  loose(duck, 0.15, 0.6, "duck");
  for (const one of trip.crew) loose(one, 0.27, 0.6);
  // A duck with weight ends up on its feet.
  if (weight > 0.3) for (const one of [duck, ...trip.crew]) (one.turn *= 1 - soon(dt, 0.3)), (one.spin = 0);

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
