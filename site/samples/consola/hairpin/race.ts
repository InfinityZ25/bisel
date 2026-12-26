/*
 * The race: four cars, a road, and what each driver's feet are doing. Time goes
 * by in steps that are always as long, so it's as fair on a slow screen as on a
 * quick one. No page and no picture in here.
 */
import { GRIP, ROLL, type Feet } from "./feet.js";
import { rideOf, type Ride, type RideId } from "./rides.js";
import { along, find, highAt, KERB, placeAt, turned, VERGE, type Road } from "./road.js";

/** How long a step is, in seconds. */
export const TICK = 1 / 120;
export const LAPS = 3;

export type Car = {
  who: string;
  /** What they sit in, or on. */
  ride: Ride;
  x: number;
  y: number;
  z: number;
  heading: number;
  /** Where it's really going, which in a slide isn't where it's looking. */
  vx: number;
  vz: number;
  /** The same as the car has it: ahead, and to its right. */
  speed: number;
  aside: number;
  /** Where its wheels are, from -1 to 1. They take a moment to get there. */
  steer: number;
  /** How much of its hold on the road it has let go of, from 0 to 1. */
  slide: number;
  /** What's in the battery, from 0 to 1. */
  charge: number;
  pushing: boolean;
  braking: boolean;
  /** How far behind somebody's back it is, out of the wind, from 0 to 1. */
  lee: number;
  /** The place of the road it's at, and how far to the right of its middle. */
  near: number;
  side: number;
  /** How far it has come since the start, in metres. The start is 0, and going back takes it off again. */
  at: number;
  off: boolean;
  /** Each lap so far, in seconds, and the moment it began the one it's on. */
  laps: number[];
  since: number;
  /** When it was over the line for the last time. */
  ended: number | null;
  /** How often it has been off the road or into the rail. Two cars that touch are only racing. */
  slips: number;
};
export type Race = {
  road: Road;
  cars: Car[];
  /** Seconds since it was let go. Below 0 it's still being counted. */
  clock: number;
  /** How many laps it takes, or null for as long as somebody likes. */
  laps: number | null;
};
export type Happened =
  | { type: "wall"; car: number; hard: number; /** To its right, or its left. */ way: -1 | 1 }
  | { type: "bump"; car: number; other: number; hard: number }
  | { type: "off"; car: number }
  | { type: "lap"; car: number; time: number }
  | { type: "end"; car: number };

const { abs, cos, exp, hypot, max, min, sign, sin } = Math;
const between = (value: number, low: number, high: number) => min(high, max(low, value));

/** How far apart they stand at the start, and how far to each side. */
const [ROW, LANE] = [9, 2.6];
/** Two and two, and whoever is last in the list stands at the back. Whoever hasn't chosen anything has a single-seater. */
export function line(road: Road, who: readonly string[], laps: number | null, rides: readonly (RideId | undefined)[] = []): Race {
  const cars = who.map((each, index): Car => {
    const at = who.length === 1 ? -14 : -7 - index * ROW;
    const side = who.length === 1 ? 0 : index % 2 ? LANE : -LANE;
    const { x, y, z, heading } = placeAt(road, at, side);
    return { who: each, ride: rideOf(rides[index]), x, y, z, heading, vx: 0, vz: 0, speed: 0, aside: 0, steer: 0, slide: 0, charge: 0.4, pushing: false, braking: false, lee: 0, near: Math.round((at + road.long) / road.step) % road.count, side, at, off: false, laps: [], since: 0, ended: null, slips: 0 };
  });
  return { road, cars, clock: 0, laps };
}

/** How much of what the brakes take ends up in the battery. */
const KEEPS = 1 / 3400;
/** Where two cars meet: three places along each, as far apart as it's long. */
const ALONG = [-1, 0, 1];

function drive(car: Car, { steer, go, brake, push }: Feet, road: Road, dt: number) {
  const { slide, ride } = car;
  /** How much of what the grass does to anybody it does to them. */
  const grass = car.off ? ride.grass : 0;
  // To where they're turned to, sooner back than out.
  car.steer += (steer - car.steer) * (1 - exp(-dt * (abs(steer) < abs(car.steer) || steer * car.steer < 0 ? 16 : 9)));
  const [fx, fz] = [cos(car.heading), sin(car.heading)];
  let [ahead, aside] = [car.vx * fx + car.vz * fz, -car.vx * fz + car.vz * fx];
  const speed = abs(ahead);
  car.pushing = push && car.charge > 0 && go > 0 && ahead > 2;
  car.braking = brake > 0.05 && ahead > 0.5;

  // What moves it, and what holds it back.
  const steep = along(road, road.slope, car.near * road.step) * (fx * road.ahead[car.near] + fz * road.across[car.near]);
  let pull = go * min(ride.punch + (car.pushing ? 9 : 0), (ride.power + (car.pushing ? ride.more : 0)) / max(8, speed));
  pull -= sign(ahead) * (ride.air * (1 - 0.32 * car.lee) * ahead * ahead + ROLL) + 7 * steep;
  if (!go && !brake) pull -= sign(ahead) * 1.6;
  if (grass) pull -= sign(ahead) * (4 + 0.42 * speed) * grass;
  if (car.pushing) car.charge = max(0, car.charge - ride.lets * dt);
  const stops = brake * (ride.brakes - 15 * slide) * (1 - 0.4 * grass);
  if (ahead > 0.4) {
    pull -= stops;
    car.charge = min(1, car.charge + stops * ahead * KEEPS * dt);
  } else if (brake && ahead > -7) pull -= brake * 9;
  // At rest it stays there, and doesn't roll about round nothing.
  const next = ahead + pull * dt;
  ahead = !go && !brake && ahead * next <= 0 ? 0 : next;

  // As much to the side as the road will take, and at a crawl as far as the wheels go.
  const hold = ride.grip * (1 - 0.4 * grass);
  const turn = min(ride.turns * min(1, speed / 6), hold / max(speed, 7)) * (1 + 0.42 * slide);
  car.heading += car.steer * turn * sign(ahead) * dt;
  // The brakes in a bend let its tail go. It's got back by steering straight.
  const loose = speed > 12 && abs(car.steer) > 0.45 && !car.off && (brake > 0.3 || slide > 0.25) ? 1 : 0;
  car.slide += (loose - slide) * (1 - exp(-dt * (loose ? 7 : 5)));
  if (car.slide < 0.01) car.slide = 0;
  if (slide > 0.4) car.charge = min(1, car.charge + slide * ride.slides * min(1, abs(aside) / 5) * dt);
  const kept = aside * exp(-dt * (9.5 - 6.7 * car.slide) * (1 - 0.4 * grass));
  // What it stops doing to the side it mostly goes on doing ahead.
  const [was, now] = [hypot(ahead, aside), hypot(ahead, kept)];
  ahead *= 1 + (0.62 * (was - now)) / max(1, now);

  // The heading has moved on, and so has what's ahead of it.
  const [nx, nz] = [cos(car.heading), sin(car.heading)];
  // Turning it leaves the speed where it was going: that's what slides.
  const [ox, oz] = [fx * ahead - fz * kept, fz * ahead + fx * kept];
  [car.vx, car.vz] = [ox, oz];
  [car.speed, car.aside] = [ox * nx + oz * nz, -ox * nz + oz * nx];
  car.x += car.vx * dt;
  car.z += car.vz * dt;
}

/** Whoever goes past the grass meets the rail. It gives a little, takes some of the speed, and points them the right way again. */
function rail(car: Car, index: number, { ahead: a, across: b, half, heading }: Road, said: Happened[]) {
  // Whoever leans over it needs the room for that as well.
  const room = half + VERGE - 0.9 * car.ride.round - max(0, car.ride.leans);
  if (abs(car.side) <= room) return;
  const way = sign(car.side) as -1 | 1;
  const [rx, rz] = [-b[car.near], a[car.near]];
  const over = abs(car.side) - room;
  car.x -= rx * way * over;
  car.z -= rz * way * over;
  car.side = way * room;
  const out = (car.vx * rx + car.vz * rz) * way;
  if (out <= 0) return;
  const lost = 1 - min(0.5, out * 0.022);
  const [px, pz] = [rx * way, rz * way];
  car.vx = (car.vx - px * out * 1.3) * lost;
  car.vz = (car.vz - pz * out * 1.3) * lost;
  car.slide *= 0.5;
  const off = turned(heading[car.near] - car.heading);
  // Only for whoever is going round it the right way, and only if they're heading into it.
  if (abs(off) < 1.5 && off * way < 0) car.heading += off * min(0.35, out * 0.03);
  if (out > 1.5) {
    car.slips++;
    said.push({ type: "wall", car: index, hard: min(1, out / 22), way: cos(car.heading) * pz - sin(car.heading) * px > 0 ? 1 : -1 });
  }
}

/** Two that want to be in the same place. Each gives half, or the lighter of them more, and the quicker gives some of its speed away. */
function meet(cars: Car[], said: Happened[]) {
  for (let one = 0; one < cars.length; one++) for (let other = one + 1; other < cars.length; other++) {
    const [a, b] = [cars[one], cars[other]];
    const both = a.ride.round + b.ride.round;
    if (hypot(a.x - b.x, a.z - b.z) > a.ride.ends + b.ride.ends + both) continue;
    let [near, nx, nz] = [both, 0, 0];
    for (const i of ALONG) for (const j of ALONG) {
      const [p, q] = [i * a.ride.ends, j * b.ride.ends];
      const [dx, dz] = [b.x + cos(b.heading) * q - a.x - cos(a.heading) * p, b.z + sin(b.heading) * q - a.z - sin(a.heading) * p];
      const far = hypot(dx, dz);
      if (far < near) [near, nx, nz] = [far, dx / (far || 1), dz / (far || 1)];
    }
    const over = both - near;
    if (over <= 0 || (!nx && !nz)) continue;
    /** How much of it each has to give. */
    const [own, theirs] = [b, a].map(({ ride }) => ride.weight / (a.ride.weight + b.ride.weight));
    a.x -= nx * over * own; a.z -= nz * over * own;
    b.x += nx * over * theirs; b.z += nz * over * theirs;
    const hits = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
    if (hits <= 0) continue;
    const push = hits * 1.24;
    a.vx -= nx * push * own; a.vz -= nz * push * own;
    b.vx += nx * push * theirs; b.vz += nz * push * theirs;
    if (hits > 1.2) said.push({ type: "bump", car: one, other, hard: min(1, hits / 14) });
  }
}

/** One step on, for everybody. `feet` is asked for each car. */
export function step(race: Race, feet: (car: Car, index: number) => Feet, dt = TICK): Happened[] {
  const { road, cars } = race;
  const said: Happened[] = [];
  race.clock += dt;
  if (race.clock < 0) return said;
  cars.forEach((car, index) => {
    // Out of the wind, behind whoever is just ahead.
    let lee = 0;
    for (const other of cars) {
      if (other === car) continue;
      const [gap, off] = [other.at - car.at, abs(other.side - car.side)];
      if (gap > 3 && gap < 26 && off < 2) lee = max(lee, (1 - off / 2) * min(1, (26 - gap) / 14));
    }
    car.lee += (lee - car.lee) * (1 - exp(-dt * 3));
    drive(car, feet(car, index), road, dt);
  });
  meet(cars, said);
  cars.forEach((car, index) => {
    const spot = find(road, car.x, car.z, car.near);
    let went = spot.at - ((car.at % road.long) + road.long) % road.long;
    if (went > road.long / 2) went -= road.long;
    if (went < -road.long / 2) went += road.long;
    const before = car.at;
    car.at += went;
    car.near = Math.round(spot.at / road.step) % road.count;
    car.side = spot.side;
    rail(car, index, road, said);
    car.y = highAt(road, car.at, car.side);
    const off = abs(car.side) > road.half + KERB;
    if (off && !car.off) {
      car.slips++;
      said.push({ type: "off", car: index });
    }
    car.off = off;
    // A lap counts when it's further than ever before: over the line, back and over it again is none.
    if (car.ended === null && car.at >= road.long * (car.laps.length + 1)) {
      // It was over it somewhere within the step.
      const when = race.clock - dt * ((car.at - road.long * (car.laps.length + 1)) / max(0.001, car.at - before));
      const time = when - car.since;
      car.laps.push(time);
      car.since = when;
      said.push({ type: "lap", car: index, time });
      if (race.laps !== null && car.laps.length >= race.laps) {
        car.ended = when;
        said.push({ type: "end", car: index });
      }
    }
  });
  return said;
}

/** Who's where, the first of them first. */
export const order = (cars: readonly Car[]) => [...cars].sort((a, b) => (a.ended !== null || b.ended !== null ? (a.ended ?? Infinity) - (b.ended ?? Infinity) : b.at - a.at));
/** When somebody will be there who isn't yet, if they go on as they have so far. */
export const willEnd = ({ clock, road, laps }: Race, car: Car) => car.ended ?? clock + max(0.4, (road.long * (laps ?? 1) - car.at) / max(12, car.at / max(1, clock)));

/** How somebody drives: how much of what's possible they do, how far off the best line they like to be, and how gladly they let the battery out. */
export type Hand = { skill: number; off: number; bold: number };
/** What somebody does who isn't here to do it. They have the same road as you, and cars that do no more than yours could. */
export function byItself({ road, cars }: Race, car: Car, { skill: does, off, bold }: Hand): Feet {
  // A bend is as fast as what they sit in can hold it.
  const skill = does * Math.sqrt(car.ride.grip / GRIP);
  const speed = max(0, car.speed);
  const side = (at: number) => along(road, road.line, at);
  // Whoever is just ahead and slower is gone round, on the side with more room.
  let round = off;
  for (const other of cars) {
    if (other === car) continue;
    const gap = other.at - car.at;
    if (gap < 1 || gap > 9 + max(0, speed - other.speed) * 1.6 || abs(other.side - car.side) > 2.6) continue;
    const goal = other.side + (other.side > side(other.at) - 0.2 ? -2.9 : 2.9);
    round = between(goal, -road.half + 1.1, road.half - 1.1) - side(car.at + 10);
  }
  const reach = 7 + speed * 0.34;
  const to = placeAt(road, car.at + reach, between(side(car.at + reach) + round, -road.half + 0.9, road.half - 0.9));
  const aim = turned(Math.atan2(to.z - car.z, to.x - car.x) - car.heading);
  const wanted = along(road, road.pace, car.at + speed * 0.06) * skill;
  const later = min(along(road, road.pace, car.at + 45), along(road, road.pace, car.at + 80)) * skill;
  const fast = speed - wanted;
  return { steer: between(aim * (speed > 25 ? 5 : 3.2), -1, 1), go: fast > 0 ? 0 : 1, brake: between(fast / 2.5, 0, 1), push: bold > 0 && car.charge > 1 - bold && later > speed + 6 };
}

/** What a wheel does by itself when nobody turns it: it goes along with the road, a little less than it should. Whoever has a finger on it has all of it. */
export function eased({ road }: Race, car: Car, feet: Feet): Feet {
  const by = 1 - min(1, abs(feet.steer) / 0.15);
  if (!by || car.speed < 6) return feet;
  const at = car.at + 5 + car.speed * 0.22;
  const off = turned(along(road, road.heading, Math.round(at / road.step) * road.step) - car.heading);
  // Not for somebody who has turned round.
  if (abs(off) > 0.9) return feet;
  return { ...feet, steer: feet.steer + by * between(off * 2.4 - (car.side / road.half) * 0.12, -0.55, 0.55) };
}
/** What whoever is so many metres behind the first of you is given: their battery fills by itself, up to once in eight seconds. When to let it out is still up to them. */
export const lent = (behind: number, dt = TICK) => dt * 0.125 * between((behind - 12) / 70, 0, 1);
/** How the others drive on each kind of road: how much of what they can do, how much of that they give up for somebody who's behind, and over how many metres. */
const WAITS = [[0.965, 0.42, 360], [0.98, 0.26, 520], [1, 0.14, 800]] as const;
/** How they drive while you're about: none of them is left far behind, and none of them gets far away. On the easy road they wait for anybody. It's more fun together. */
export const kindly = ({ road }: Race, hand: Hand, ahead: number): Hand => {
  const [skill, waits, far] = WAITS[road.hard - 1];
  return { ...hand, skill: hand.skill * skill * (1 + between(-ahead / far, -waits, 0.035)) };
};
