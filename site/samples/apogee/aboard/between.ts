import { chance } from "../chance.js";
import { recall } from "./fight.js";
import { between, soon } from "./maths.js";
import { asFound, enter, say, type Input, type Trip } from "./state.js";

/* From one world to the next, seen from behind her. What's in the way only slows her down. Metres, to where her nose points. */

export type Thing = { kind: "crystal" | "rock" | "gate" | "dish"; x: number; y: number; /** How far along it is. */ at: number; size: number; turn: number; gone: boolean; /** How much more it takes. */ left: number };
export type Hop = {
  /** How far she's come, and how fast she's going. */
  gone: number;
  speed: number;
  /** For how much longer a gate carries her, and a knock slows her. */
  burst: number;
  hurt: number;
  things: Thing[];
  /** What she's shot, and how soon she can again. */
  shots: { x: number; y: number; at: number; left: number }[];
  cool: number;
};
/** Metres a second, and how far ahead she bothers. */
const SHOT = { fast: 190, far: 105, every: 0.16 };

/** How far it is, however far it is, and how fast she goes by herself. */
export const LONG = 1500;
const SPEED = 44;
/** How far she can go to the sides, and up and down. */
export const ROOM = { x: 12, y: 6.4 };
/** How wide a gate is, and how near to one is through it. */
export const GATE = 5.4;

/** What lies on the way: always the same between the same two. */
export function setOff(trip: Trip) {
  const luck = chance(700 + trip.world.index * 31 + (trip.to?.index ?? -1) * 7);
  const things: Thing[] = [];
  const add = (kind: Thing["kind"], x: number, y: number, at: number, size = 1) => things.push({ kind, x, y, at, size, turn: luck() * 6.28, gone: false, left: kind === "rock" ? 1 + size : 2 });
  let [x, y] = [0, 0];
  for (let at = 150; at < LONG - 130; at += luck.between(70, 88)) {
    [x, y] = [between(x + luck.between(-9, 9), -8.5, 8.5), between(y + luck.between(-5, 5), -4.4, 4.4)];
    const kind = luck();
    if (kind < 0.3) for (let each = 0; each < 4; each += 1) add("crystal", between(x + 2.6 * Math.sin(each * 0.9), -11, 11), y, at + each * 11);
    else if (kind < 0.5) for (let each = 0; each < 5; each += 1) add("crystal", x + 2.7 * Math.cos(each * 1.25), y + 2.7 * Math.sin(each * 1.25), at + each * 9);
    else if (kind < 0.7) {
      add("gate", x, y, at, GATE);
      for (let each = 1; each < 4; each += 1) add("crystal", x, y, at + each * 15);
    } else {
      // There's always a way through, and something shiny shows it.
      for (let each = 0; each < 7; each += 1) {
        const [round, off] = [each * 0.9 + luck(), luck.between(7.5, 15)];
        add("rock", x + off * Math.cos(round), (y + off * Math.sin(round)) * 0.9, at + luck.between(-12, 38), luck.between(1.3, 3.6));
      }
      for (let each = 0; each < 2; each += 1) add("crystal", x, y, at + each * 14);
    }
  }
  // Whoever has something to shoot with is worth coming out to look at. They're where nothing else is.
  if (trip.made.blaster) {
    const more = chance(1900 + trip.world.index * 17 + (trip.to?.index ?? -1) * 5);
    for (let at = 260; at < LONG - 160; at += more.between(110, 190)) for (let each = 0; each < 1 + (at % 3 > 1 ? 1 : 0); each += 1) things.push({ kind: "dish", x: more.between(-7, 7), y: more.between(-3.5, 4), at: at + each * 14, size: 2.1, turn: more() * 6.28, gone: false, left: 2 });
  }
  trip.hop = { shots: [], cool: 0, gone: 0, speed: SPEED * 0.5, burst: 0, hurt: 0, things: things.sort((a, b) => a.at - b.at) };
  Object.assign(trip.ship, { x: 0, y: 0, vx: 0, vy: 0, turn: 0, spin: 0 });
  trip.you.sitting = true;
  trip.far = 0;
  enter(trip, "between");
}

export function fly(trip: Trip, input: Input, dt: number) {
  const { ship } = trip;
  const hop = trip.hop!;
  hop.burst = Math.max(0, hop.burst - dt);
  hop.hurt = Math.max(0, hop.hurt - dt);
  if (input.press && !trip.lit) say(trip, "boost");
  trip.lit = input.press;
  const wish = SPEED * (input.press ? 1.75 : 1) * (hop.burst ? 1.45 : 1) * (hop.hurt ? 0.45 : 1);
  hop.speed += (wish - hop.speed) * soon(dt, hop.hurt ? 0.12 : 0.55);
  ship.engine += ((input.press || hop.burst ? 1 : 0.42) - ship.engine) * soon(dt, 0.2);
  ship.vx += (input.x * 14 - ship.vx) * soon(dt, 0.2);
  ship.vy += (input.y * 11 - ship.vy) * soon(dt, 0.2);
  for (const [axis, speed] of [["x", "vx"], ["y", "vy"]] as const) {
    ship[axis] += ship[speed] * dt;
    if (Math.abs(ship[axis]) > ROOM[axis]) (ship[axis] = Math.sign(ship[axis]) * ROOM[axis]), (ship[speed] = 0);
  }
  ship.legs += (0 - ship.legs) * soon(dt, 0.6);
  ship.turn += (-ship.vx * 0.03 - ship.turn) * soon(dt, 0.18);

  if (trip.made.blaster) shoot(trip, dt);
  const before = hop.gone;
  hop.gone += hop.speed * dt;
  const reach = 3.7 + trip.made.magnet * 1.1;
  for (const thing of hop.things) {
    if (thing.gone || thing.at > hop.gone + 120) continue;
    // They're never quite where they were.
    if (thing.kind === "dish") (thing.x += 5 * Math.sin(trip.time * 1.3 + thing.turn) * dt), (thing.y += 2.4 * Math.cos(trip.time * 1.9 + thing.turn) * dt);
    if (thing.at > hop.gone + 40) continue;
    const off = Math.hypot(thing.x - ship.x, thing.y - ship.y);
    // From near enough they come by themselves.
    if (thing.kind === "crystal" && off < reach + 1.5) (thing.x += (ship.x - thing.x) * soon(dt, 0.22)), (thing.y += (ship.y - thing.y) * soon(dt, 0.22));
    if (thing.at > hop.gone || thing.at <= before) continue;
    if (thing.kind === "crystal" && off < reach) {
      thing.gone = true;
      trip.crystals += 1;
      say(trip, "crystal");
    } else if (thing.kind === "gate" && off < GATE) {
      thing.gone = true;
      hop.burst = 2.2;
      say(trip, "gate");
    } else if ((thing.kind === "rock" || thing.kind === "dish") && off < thing.size * 0.8 + 2.5) {
      hop.hurt = 1;
      const away = off || 1;
      ship.vx += ((ship.x - thing.x) / away) * 16;
      ship.vy += ((ship.y - thing.y) / away) * 12;
      say(trip, "knock", Math.min(1, thing.size / 3));
    }
  }
  trip.far = Math.min(1, hop.gone / LONG);
  trip.speed = hop.speed * 0.6;
  if (hop.gone >= LONG) land(trip);
}

/** At whatever's straight ahead, by itself. Whoever flies her has enough to do. */
function shoot(trip: Trip, dt: number) {
  const { ship, made } = trip;
  const hop = trip.hop!;
  hop.cool = Math.max(0, hop.cool - dt);
  const ahead = hop.things.find(({ kind, gone, at, x, y, size }) => (kind === "rock" || kind === "dish") && !gone && at > hop.gone + 6 && at < hop.gone + SHOT.far && Math.hypot(x - ship.x, y - ship.y) < size + 3.4);
  if (ahead && !hop.cool) {
    hop.cool = SHOT.every * 0.92 ** (made.blaster - 1);
    for (const side of [-1, 1]) hop.shots.push({ x: ship.x + side * 1.5, y: ship.y, at: hop.gone + 5, left: 0.75 });
    say(trip, "shoot", 0.6);
  }
  hop.shots = hop.shots.filter((shot) => {
    const before = shot.at;
    shot.at += (SHOT.fast + hop.speed) * dt;
    if ((shot.left -= dt) < 0) return false;
    // A little help: it's a long way off, and it moves.
    const met = hop.things.find(({ kind, gone, at, x, y, size }) => (kind === "rock" || kind === "dish") && !gone && at > before - 2 && at <= shot.at + 2 && Math.hypot(x - shot.x, y - shot.y) < size + 1.9);
    if (!met) return true;
    met.left -= 1 + 0.25 * (made.blaster - 1);
    if (met.left > 0) return say(trip, "hit", 0.4), false;
    met.gone = true;
    trip.hop!.things.push(...Array.from({ length: met.kind === "dish" ? 3 : met.size > 2.4 ? 2 : 1 }, (_, each): Thing => ({ kind: "crystal", x: met.x + 1.3 * Math.sin(each * 2.1), y: met.y + 1.3 * Math.cos(each * 2.1), at: met.at + each * 3, size: 1, turn: each, gone: false, left: 1 })));
    say(trip, "pop", Math.min(1, met.size / 3));
    return false;
  });
}

/** There. She goes round it until somebody sits down. */
function land(trip: Trip) {
  const { ship, you, to } = trip;
  Object.assign(ship, { x: 0, y: 0, vx: 0, vy: 0, turn: 0, spin: 0, engine: 0 });
  Object.assign(you, { sitting: false, vx: 0.5, vy: 0.5, z: 0.3 });
  trip.hop = null;
  trip.lit = false;
  say(trip, "burnt");
  if (to) reach(trip);
  else enter(trip, "near");
}
/** Round the one she was bound for, as it was before anyone set foot on it. Whoever went home from there has stayed at home. */
export function reach(trip: Trip) {
  const { to } = trip;
  if (to) Object.assign(trip, asFound(to), { probe: trip.known > to.index + 1, touched: null, caught: false });
  recall(trip, []);
  trip.far = 1;
  enter(trip, "above");
}
