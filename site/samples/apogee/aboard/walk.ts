import { FAR } from "./land.js";
import { ease, soon } from "./maths.js";
import { STAND } from "./shape.js";
import { boxAt, ladder, say, still, type Deed, type Input, type Trip, type Way } from "./state.js";
import { worldOf, type World } from "./worlds.js";

/* On foot, on whichever world it is: walking, jumping, flying where there's the air for it, and being driven about. */

/** How high you jump there, in metres, and how fast that has you leave the ground. The less it holds you, the higher. */
const leapOf = ({ world: { pull }, made }: Trip) => Math.sqrt(2 * pull * 2.97 * Math.sqrt(1.62 / pull) * (1 + 0.16 * made.boots));
/** How fast you run. */
const paceOf = ({ made }: Trip) => 3.5 * (1 + 0.07 * made.boots);
/** How high wings take you, and what comes out of the ground. */
const CEILING = 15;
const BLOWN = 11.5;
/** The middle of you over what the wheels stand on. */
export const SADDLE = 1.32;
const DRIVE = 9;

/** How hard it's coming out of the ground there now, from 0 to 1. A little of it comes first, so that nobody's surprised. */
export function blows(time: number, x: number): number {
  const at = (time + Math.abs(x) * 0.61) % 6.5;
  return at < 1.1 ? 0.18 * ease(at, 0, 0.6) : at < 3.5 ? 0.18 + 0.82 * ease(at, 1.1, 1.35) : 1 - ease(at, 3.5, 4);
}

/** What's under your feet: the ground, or something that hangs over it. */
export function footing({ ground, stones }: World, x: number, feet: number): { high: number; hangs: boolean } {
  let [high, hangs] = [ground(x), false];
  for (const stone of stones) if (Math.abs(x - stone.x) < stone.wide / 2 + 0.12 && feet >= stone.y - 0.08 && stone.y > high) [high, hangs] = [stone.y, true];
  return { high, hangs };
}

const rockBy = ({ you, world, rocks }: Trip) => world.finds.find(({ id, x }) => !rocks.includes(id) && Math.abs(you.x - x) < 1.3);

/* ---- Off, that way ---- */
/** How many times before you've to touch the ground again, how fast it is, and how long it takes. */
export const jetsOf = ({ made: { jets } }: Trip) => (jets ? 2 + Math.floor((jets - 1) / 2) : 0);
const DASH = { takes: 0.2, fast: 13, more: 1.1 };
const leans = (way: Way | null | undefined, much = 0.4): way is Way => !!way && Math.hypot(...way) > much;
/** Which way the button would have you off now. Held over, the other stick says. Without it, it's a second press in the air. */
export function off(trip: Trip): Way | null {
  const { you, hand, world, rover } = trip;
  if (you.jets < 1 || rover?.on || you.inside) return null;
  if (leans(hand.lean)) return hand.lean;
  const way: Way = [hand.x, hand.y];
  if (trip.chapter !== "walk" || world.wings || you.grounded || !leans(way)) return null;
  // Between two steps nobody's on the ground either, and what they want then is to jump.
  return trip.jump || you.y - STAND - footing(world, you.x, you.y - STAND).high > 0.5 ? way : null;
}
export function dash(trip: Trip, [x, y]: Way) {
  const { you } = trip;
  if (you.jets < 1 || trip.rover?.on || you.busy) return;
  const long = Math.hypot(x, y) || 1;
  you.jets -= 1;
  you.dash = DASH.takes;
  you.push = [x / long, y / long];
  you.safe = Math.max(you.safe, DASH.takes + 0.15);
  if (Math.abs(x / long) > 0.2) you.face = Math.sign(x);
  // It isn't the jump that got you up there.
  trip.jump = null;
  if (you.grounded && y / long > -0.3) (you.y += 0.09), (you.grounded = false);
  say(trip, "dash");
}
/** As fast as that, for as long as it lasts, and at the end of it what's left. True while it does. */
export function dashing(trip: Trip, dt: number): boolean {
  const { you, made } = trip;
  if (you.dash <= 0) return (you.dash = 0), false;
  you.dash -= dt;
  const fast = DASH.fast + DASH.more * made.jets;
  const [x, y] = you.push;
  Object.assign(you, { vx: x * fast, vy: y * fast });
  if (you.dash <= 0) Object.assign(you, { dash: 0, vx: you.vx * 0.5, vy: you.vy * (y > 0 ? 0.26 : 0.7) });
  return true;
}

/** What the button would do from here. */
export function deedOnFoot(trip: Trip): Deed {
  const { you, world, friend, rover } = trip;
  if (off(trip)) return "dash";
  // From up on a stone nobody can reach the ground.
  if (you.grounded && you.y - STAND - world.ground(you.x) < 0.7) {
    if (trip.flag === null && Math.abs(you.x - world.rise) < 2.4) return "plant";
    if (!trip.probe && Math.abs(you.x - world.probe) < 1.8) return "wake";
    // Awake, it can call them back, for whoever hasn't had enough of them.
    if (trip.fight.won && !trip.fight.siege && Math.abs(you.x - world.probe) < 1.3) return "call";
    const box = boxAt(trip);
    if (box !== null && Math.abs(you.x - box) < 1.3) return "box";
    if (rockBy(trip)) return "rock";
    if (Math.abs(you.x - ladder(trip)) < 1.15) return "climb";
    if (friend && !friend.with && Math.abs(friend.x - you.x) < 2.6) return "wave";
    if (rover && !rover.on && Math.abs(rover.x - you.x) < 1.6) return "ride";
  }
  // Between two steps nobody's on the ground either.
  return world.wings && !you.grounded && you.y - STAND - world.ground(you.x) > 0.6 ? "fly" : "jump";
}
/** Does it. False for what the trip has to do itself. */
export function pressOnFoot(trip: Trip, what: Deed): boolean {
  const { you, world } = trip;
  if (what !== "jump") leave(trip);
  switch (what) {
    case "dash": dash(trip, off(trip)!); return true;
    case "box": {
      you.busy = { pose: "bend", left: 0.9 };
      you.vx = 0;
      trip.made.blaster = 1;
      trip.fight.waits = 2.4;
      say(trip, "box");
      return true;
    }
    case "call": {
      you.busy = { pose: "wave", left: 0.8 };
      you.vx = 0;
      Object.assign(trip.fight, { siege: 1, waits: 2.2, foes: [], shots: [] });
      say(trip, "siege");
      return true;
    }
    case "jump": leap(trip); return true;
    case "fly": return true;
    case "rock": {
      const rock = rockBy(trip)!;
      you.busy = { pose: "bend", left: 0.9 };
      you.face = Math.sign(rock.x - you.x) || you.face;
      you.vx = 0;
      trip.rocks.push(rock.id);
      trip.stones += 1;
      say(trip, "rock");
      return true;
    }
    case "plant": {
      you.busy = { pose: "carry", left: 1.5 };
      you.vx = 0;
      trip.flag = you.x + you.face * 0.75;
      say(trip, "plant");
      return true;
    }
    case "wake": {
      you.busy = { pose: "bend", left: 1.3 };
      you.face = Math.sign(world.probe - you.x) || you.face;
      you.vx = 0;
      trip.probe = true;
      // It knows where the next one is.
      trip.known = Math.max(trip.known, world.index + 2);
      say(trip, "wake");
      return true;
    }
    case "wave": {
      const friend = trip.friend!;
      you.busy = { pose: "wave", left: 1.3 };
      you.face = Math.sign(friend.x - you.x) || you.face;
      you.vx = 0;
      Object.assign(friend, { with: true, joy: 2.6, rests: 0.35 });
      say(trip, "wave");
      return true;
    }
    case "ride": {
      const rover = trip.rover!;
      Object.assign(rover, { on: true, vx: 0, vy: 0, grounded: true });
      Object.assign(you, { x: rover.x, y: rover.y + SADDLE, vx: 0, vy: 0, spin: 0, turn: 0 });
      say(trip, "ride");
      return true;
    }
  }
  return false;
}
function leave(trip: Trip) {
  const { rover, you, world } = trip;
  if (!rover?.on) return;
  Object.assign(rover, { on: false, vx: 0 });
  Object.assign(you, { y: world.ground(you.x) + STAND, vx: 0, vy: 0, grounded: true, turn: 0 });
  say(trip, "leave");
}
export function leap(trip: Trip) {
  const { you, rover, world } = trip;
  if (!you.grounded && (you.inside || trip.jump || you.y - STAND - world.ground(you.x) > 0.35)) return;
  you.vy = you.inside ? 2 : leapOf(trip) * (rover?.on ? 1.12 : 1);
  you.grounded = false;
  if (rover?.on) Object.assign(rover, { vy: you.vy, grounded: false });
  trip.jump = { from: you.y, top: you.y };
  say(trip, "jump");
}

export function onFoot(trip: Trip, input: Input, dt: number) {
  const { you, world, made } = trip;
  you.z += (0 - you.z) * soon(dt, 0.3);
  you.spin = 0;
  if (trip.rover?.on) return drive(trip, input, dt);
  you.turn *= 1 - soon(dt, 0.2);
  const busy = you.busy !== null;
  const going = dashing(trip, dt);
  const spread = world.wings && !you.grounded && !going;
  you.wings += ((spread ? 1 : 0) - you.wings) * soon(dt, 0.14);
  const wish = busy ? 0 : input.x * (spread ? 5.6 : paceOf(trip));
  const under = world.ground(you.x);
  if (you.grounded) {
    you.vx += (wish - you.vx) * soon(dt, 0.28);
    if (input.y > 0.5 && !busy) leap(trip);
    you.boost = Math.min(1, you.boost + dt * 2);
    you.jets = Math.min(jetsOf(trip), you.jets + dt * 5);
  } else if (!going) {
    you.vx += (wish - you.vx) * soon(dt, spread ? 0.5 : 0.9);
    const up = input.press || input.y > 0.5;
    const { lean } = input;
    if (input.press && made.jets && you.boost > 0 && leans(lean)) {
      // With the other stick over, the pack pushes that way and not up.
      const [x, y] = lean;
      const push = 15 + made.jets;
      you.vx += (x * 9.5 - you.vx) * soon(dt, 0.3) * Math.abs(x);
      you.vy += y * push * dt + world.pull * Math.max(0, 1 + Math.min(0, y) * 2) * dt;
      you.vy = Math.max(-11, Math.min(5.5, you.vy));
      you.boost -= dt / (1.1 * (1 + 0.2 * made.pack));
      trip.jump = null;
    } else if (input.y < -0.5) {
      // Nobody who wants to be down has to wait for it.
      if (you.vy > -10) you.vy -= (spread ? 7 : 16) * dt;
    } else if (spread && up) {
      // As often as you like, for as long as you like.
      const beat = Math.floor(you.beat);
      you.beat += dt * 1.9;
      if (Math.floor(you.beat) !== beat) say(trip, "flap");
      if (you.y - STAND - under < CEILING) you.vy += (world.pull + 4.2) * dt;
      you.vy = Math.min(2.8, you.vy);
      trip.jump = null;
    } else if (up && you.boost > 0 && trip.jump) {
      // Held, the pack on your back carries you further up.
      you.vy += (world.pull + (you.vy < Math.sqrt(world.pull) * 4 ? 1.48 : 0)) * dt;
      you.boost -= dt / (1.35 * (1 + 0.2 * made.pack));
    } else if (!up && trip.jump && you.vy > 0) {
      // Let go of early, it's only a small jump.
      you.vy -= (2.2 + world.pull * 1.1) * dt;
    }
  }
  // Pointing somewhere, that's where you look, whichever way you run.
  if (Math.abs(input.x) > 0.15 && !busy && trip.fight.up < 0.5) you.face += (Math.sign(input.x) - you.face) * soon(dt, 0.1);
  if (!going) you.vy -= world.pull * dt;
  // Air holds on to what falls through it.
  if (you.vy < 0 && !going && input.y > -0.5) you.vy -= you.vy * Math.min(1, ((world.pull * world.air) / 1.2) * dt);
  // With somebody about nobody wants to be up there for long.
  const [most, fast] = trip.fight.foes.length ? [BLOWN / 3, 3.5] : [BLOWN, 8];
  for (const vent of world.vents) {
    if (Math.abs(you.x - vent) > 1.4 || blows(trip.time, vent) < 0.6 || you.y - STAND - under > most) continue;
    if (you.vy < 1) say(trip, "vent");
    you.vy = Math.min(Math.max(fast, you.vy), you.vy + (world.pull + 26) * dt);
    you.vx *= 1 - soon(dt, 0.4);
    Object.assign(you, { grounded: false, boost: 1, jets: jetsOf(trip) });
    trip.jump = null;
  }
  const feet = you.y - STAND;
  you.x += you.vx * dt;
  you.y += you.vy * dt;
  if (Math.abs(you.x) > FAR) (you.x = Math.sign(you.x) * FAR), (you.vx = 0);
  // Pushed down, you go through what hangs there.
  const { high, hangs } = footing(world, you.x, input.y < -0.6 ? -Infinity : feet);
  const foot = high + STAND;
  if (trip.jump) trip.jump.top = Math.max(trip.jump.top, you.y);
  if (you.y <= foot) {
    if (!you.grounded) {
      // Come down on them as hard as that, and whoever's near feels it.
      if (you.vy < -11 && made.jets) (you.dash = -1), (you.vx *= 0.4), say(trip, "stomp");
      fall(trip, -you.vy, hangs);
    }
    Object.assign(you, { y: foot, vy: 0, grounded: true });
  } else if (you.y > foot + 0.07) you.grounded = false;
  else if (you.grounded) Object.assign(you, { y: foot, vy: 0 });
  steps(trip, dt, hangs);
}
/** Down again, and how hard. */
function fall(trip: Trip, hard: number, hangs: boolean) {
  const { you } = trip;
  if (trip.jump) {
    trip.best = Math.max(trip.best, trip.jump.top - trip.jump.from);
    trip.jump = null;
  }
  if (hard <= 0.6) return;
  say(trip, "fell", Math.min(1, hard / 5));
  you.dust = Math.min(1, you.dust + 0.05);
  if (hangs || trip.rover?.on) return;
  print(trip, 0.16);
  print(trip, -0.12);
}
const print = (trip: Trip, ahead: number) => {
  const x = trip.you.x + ahead;
  trip.prints.push({ x, y: trip.prints.length % 2 ? 0.13 : -0.13, face: Math.sign(trip.you.face) });
  if (trip.prints.length > 420) trip.prints.shift();
};
/** Steps, for as long as there's ground under them. */
export function steps(trip: Trip, dt: number, hangs = false) {
  const { you } = trip;
  const fast = Math.abs(you.vx);
  if (!you.grounded || fast < 0.12) return void (you.grounded && (you.stride *= 1 - soon(dt, 0.2)));
  const before = Math.floor(you.stride / Math.PI);
  you.stride += dt * (2.4 + fast * 1.55);
  if (Math.floor(you.stride / Math.PI) === before) return;
  say(trip, "step", Math.min(1, fast / 3.5));
  if (you.inside) return;
  if (!hangs) print(trip, 0.1);
  you.dust = Math.min(1, you.dust + 0.012);
  // Where there's little to hold them nobody walks for long. They lope.
  if (fast > 2) (you.vy = 0.46 * trip.world.pull), (you.grounded = false);
}

function drive(trip: Trip, input: Input, dt: number) {
  const { you, world } = trip;
  const rover = trip.rover!;
  const busy = you.busy !== null;
  if (input.y < -0.7) return leave(trip);
  if (rover.grounded && input.y > 0.5) leap(trip);
  rover.vx += ((busy ? 0 : input.x * DRIVE) - rover.vx) * soon(dt, rover.grounded ? 0.55 : 1.4);
  rover.vy -= world.pull * dt;
  rover.x += rover.vx * dt;
  rover.y += rover.vy * dt;
  if (Math.abs(rover.x) > FAR - 1) (rover.x = Math.sign(rover.x) * (FAR - 1)), (rover.vx = 0);
  const under = (off: number) => world.ground(rover.x + off);
  const high = Math.max(under(0), (under(-0.8) + under(0.8)) / 2);
  if (trip.jump) trip.jump.top = Math.max(trip.jump.top, you.y);
  if (rover.y <= high) {
    if (!rover.grounded) fall(trip, -rover.vy, false);
    Object.assign(rover, { y: high, vy: 0, grounded: true });
  } else if (rover.y > high + 0.12) rover.grounded = false;
  else if (rover.grounded) Object.assign(rover, { y: high, vy: 0 });
  rover.turn += ((rover.grounded ? Math.atan2(under(0.8) - under(-0.8), 1.6) : rover.vy * 0.05 * Math.sign(rover.vx || 1)) - rover.turn) * soon(dt, 0.09);
  rover.wheel += (rover.vx * dt) / 0.36;
  if (Math.abs(input.x) > 0.15) you.face += (Math.sign(input.x) - you.face) * soon(dt, 0.12);
  Object.assign(you, { x: rover.x, y: rover.y + SADDLE, vx: rover.vx, vy: rover.vy, grounded: rover.grounded, turn: rover.turn });
}

/** Somebody small comes out with you, wherever there's nobody new to meet. */
export function company(trip: Trip) {
  const { you, world, friends } = trip;
  const from = friends.at(-1);
  if (trip.friend && friends.includes(trip.friend.from)) trip.friend = null;
  if (trip.friend || from === undefined) return;
  const { hue, ears } = worldOf(from).friend!;
  trip.friend = { ...still(you.x - 0.6, Math.max(world.ground(you.x - 0.6), you.y - 1)), from, hue, ears, face: 1, with: true, joy: 0, rests: 0.4, grounded: false };
}

/** What goes on there whatever you do: what glitters comes to you, and whoever's small comes along. */
export function around(trip: Trip, dt: number) {
  const { you, world, friend, rover } = trip;
  const out = trip.chapter === "walk";
  if (rover) rover.up += ((rover.on ? 1 : 0) - rover.up) * soon(dt, 0.4);
  const take = (x: number, y: number, reach: number) => world.crystals.forEach((crystal, index) => {
    if (Math.abs(crystal.x - x) > reach || Math.hypot(crystal.x - x, crystal.y - y) > reach || trip.taken.includes(index)) return;
    trip.taken.push(index);
    trip.coming.push({ x: crystal.x, y: crystal.y, left: 0.26 });
  });
  if (out && !trip.way) take(you.x, you.y + 0.15, 1.05 + trip.made.magnet * 0.6);
  trip.coming = trip.coming.filter((crystal) => {
    const share = soon(dt, 0.09);
    crystal.x += (you.x - crystal.x) * share;
    crystal.y += (you.y + 0.2 - crystal.y) * share;
    if ((crystal.left -= dt) > 0) return true;
    trip.crystals += 1;
    say(trip, "crystal");
    return false;
  });
  if (!friend || !out) return;
  const [dx, home] = [you.x - friend.x, world.friend?.x ?? friend.x];
  const close = Math.abs(dx) < 7;
  friend.joy = Math.max(0, friend.joy - dt);
  friend.rests -= dt;
  const wish = friend.with ? (Math.abs(dx) > 1.6 ? Math.sign(dx) * Math.min(9, 1.2 + Math.abs(dx) * 1.1) : 0) : Math.abs(friend.x - home) > 1.5 ? Math.sign(home - friend.x) * 1.4 : 0;
  if (close || friend.with) friend.face += ((Math.sign(dx) || 1) - friend.face) * soon(dt, 0.12);
  if (friend.grounded) {
    friend.vx += (wish - friend.vx) * soon(dt, 0.12);
    // It doesn't walk. It's only ever about to jump, or coming down from it.
    if (friend.rests < 0) {
      const high = wish ? 0.4 + Math.min(1.6, Math.abs(wish) * 0.16) : friend.joy ? 1.1 : close ? 0.42 : 0.16;
      Object.assign(friend, { vy: Math.sqrt(2 * world.pull * high), grounded: false, rests: wish || friend.joy ? 0.08 : 0.7 + 0.9 * Math.abs(Math.sin(trip.time * 3.7)) });
    }
  } else friend.vx += (wish - friend.vx) * soon(dt, 0.6);
  friend.vy -= world.pull * dt;
  friend.x = Math.max(-FAR, Math.min(FAR, friend.x + friend.vx * dt));
  friend.y += friend.vy * dt;
  const high = footing(world, friend.x, friend.y - friend.vy * dt).high;
  if (friend.y <= high) Object.assign(friend, { y: high, vy: 0, grounded: true });
  if (friend.with) take(friend.x, friend.y + 0.4, 1.3);
}
