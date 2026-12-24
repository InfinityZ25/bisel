import type { Rocket } from "./rockets.js";

/* The way up, in two dimensions, round a round world that doesn't turn. Metres, seconds, kilograms, newtons. */

export const RADIUS = 6.371e6;
const PULL = 3.986e14;
const G = 9.81;
/** The air, as pressure in kilopascals and as weight in kilograms a cubic metre. Half gone every five kilometres and a half. */
export const pressureAt = (height: number) => 101.3 * Math.exp(-Math.max(0, height) / 7600);
export const airAt = (height: number) => (height > 140e3 ? 0 : 1.225 * Math.exp(-Math.max(0, height) / 8000));
/** The speed of sound there, near enough. */
const soundAt = (height: number) => Math.max(290, 340 - height / 250);
/** The wind that matters is ten kilometres up, where the air is still thick and the rocket already fast. */
export const windAt = (height: number, aloft: number) => aloft * Math.exp(-(((height - 10e3) / 5200) ** 2));

/** Where it's going: up there it lets go of its engine, coasts half way round, and makes a circle of it. */
export const GOAL = { cutOff: 185e3, orbit: 400e3 };

export type Body = {
  /** Above the ground, and round the world from the pad, in radians. */
  height: number;
  round: number;
  /** Upwards, and along. */
  up: number;
  along: number;
  /** From upright, in degrees: 90 is lying flat. */
  tilt: number;
  /** What's left in each stage, from 0 to 1. */
  left: [number, number];
  /** How much of the first stage's engines there are: one of nine gone is 8/9. */
  engines: number;
  stage: 0 | 1;
};

export const newBody = (left: [number, number]): Body => ({ height: 0, round: 0, up: 0, along: 0, tilt: 0, left, engines: 1, stage: 0 });

const propellant = (rocket: Rocket, stage: 0 | 1) => rocket.stages[stage].ox + rocket.stages[stage].fuel;
/** All of it that's still going, in kilograms. */
export function massOf(rocket: Rocket, body: Body, cargo: number) {
  const [first, second] = rocket.stages;
  const upper = second.dry + propellant(rocket, 1) * body.left[1] + cargo;
  return body.stage === 0 ? upper + first.dry + propellant(rocket, 0) * body.left[0] : upper;
}

/** The highest and the lowest of the way it's on, above the ground, if nothing more happens to it. */
export function orbitOf({ height, up, along }: Pick<Body, "height" | "up" | "along">): { apogee: number; perigee: number } {
  const far = RADIUS + height;
  const energy = (up ** 2 + along ** 2) / 2 - PULL / far;
  const turn = far * along;
  if (energy >= 0) return { apogee: Infinity, perigee: height };
  const half = -PULL / (2 * energy);
  const round = Math.sqrt(Math.max(0, 1 - turn ** 2 / (PULL * half)));
  return { apogee: half * (1 + round) - RADIUS, perigee: half * (1 - round) - RADIUS };
}
/** How fast it goes along at `height` for its other end to be at `other`. */
export const speedFor = (height: number, other: number) => Math.sqrt(PULL * (2 / (RADIUS + height) - 2 / (2 * RADIUS + height + other)));

export type Flow = {
  /** Newtons, and what it had been asked for, from 0 to 1. */
  thrust: number;
  /** Against the air, in kilopascals. */
  load: number;
  /** What that and the wind do to it, against what it stands. Past 1 it doesn't. */
  strain: number;
  /** What whoever's in it would feel, in g. */
  felt: number;
  speed: number;
  mach: number;
  /** Kilograms. */
  mass: number;
};

/** What pushes and pulls on it right now. */
export function flowOf(rocket: Rocket, body: Body, cargo: number, throttle: number, aloft: number): Flow {
  const mass = massOf(rocket, body, cargo);
  const { thrust: [sea, vacuum] } = rocket.stages[body.stage];
  const thin = pressureAt(body.height) / 101.3;
  const thrust = throttle * (vacuum + (sea - vacuum) * thin) * (body.stage === 0 ? body.engines : 1);
  const speed = Math.hypot(body.up, body.along);
  const load = (airAt(body.height) * speed ** 2) / 2000;
  const gust = windAt(body.height, aloft) / rocket.limits.wind;
  // Its own engines push it into the air as well, and what stands on top of it bends it the more it weighs.
  const strain = (load / rocket.limits.load) * (0.72 + 0.4 * gust) * (0.8 + 0.2 * throttle) * bends(rocket, cargo);
  return { thrust, load, strain, felt: Math.max(0, thrust - dragOf(rocket, body, speed)) / mass / G, speed, mach: speed / soundAt(body.height), mass };
}

/** How much more, or less, it bends than with what it usually carries. */
export const bends = ({ cargo: [least, usual, most] }: Rocket, cargo: number) => 1 + 0.1 * (cargo > usual ? (cargo - usual) / (most - usual) : (cargo - usual) / (usual - least));

function dragOf(rocket: Rocket, body: Body, speed: number) {
  const mach = speed / soundAt(body.height);
  // The wall of sound: it costs most just as it's gone through.
  const shape = 0.28 + 0.34 * Math.exp(-(((mach - 1.12) / 0.32) ** 2)) + 0.1 * Math.min(1, mach / 3);
  return (airAt(body.height) * speed ** 2 * shape * Math.PI * rocket.width ** 2) / 8;
}

/** Moves it on by so many seconds under a push, in four looks ahead so that long steps in empty space stay true. */
export function fly(rocket: Rocket, body: Body, cargo: number, throttle: number, aloft: number, seconds: number): Flow {
  const flow = flowOf(rocket, body, cargo, throttle, aloft);
  const lean = (body.tilt * Math.PI) / 180;
  const pull = (height: number, up: number, along: number): [number, number, number, number] => {
    const far = RADIUS + height;
    const speed = Math.hypot(up, along) || 1;
    const drag = height < 140e3 ? dragOf(rocket, { ...body, height }, speed) / flow.mass : 0;
    const push = flow.thrust / flow.mass;
    return [up, along / far, push * Math.cos(lean) - (drag * up) / speed - PULL / far ** 2 + along ** 2 / far, push * Math.sin(lean) - (drag * along) / speed - (up * along) / far];
  };
  const { height, up, along } = body;
  const a = pull(height, up, along);
  const half = seconds / 2;
  const b = pull(height + a[0] * half, up + a[2] * half, along + a[3] * half);
  const c = pull(height + b[0] * half, up + b[2] * half, along + b[3] * half);
  const d = pull(height + c[0] * seconds, up + c[2] * seconds, along + c[3] * seconds);
  const mean = (index: 0 | 1 | 2 | 3) => ((a[index] + 2 * b[index] + 2 * c[index] + d[index]) * seconds) / 6;
  body.height += mean(0);
  body.round += mean(1);
  body.up += mean(2);
  body.along += mean(3);
  if (throttle > 0) {
    const { isp: [low, high] } = rocket.stages[body.stage];
    // Eased, an engine burns worse for every kilo: that's the price of it.
    const isp = (high + (low - high) * (pressureAt(height) / 101.3)) * (1 - 0.36 * (1 - Math.min(1, throttle)) * (body.stage === 0 ? 1 : 0));
    body.left[body.stage] = Math.max(0, body.left[body.stage] - (flow.thrust * seconds) / (isp * G) / propellant(rocket, body.stage));
  }
  return flow;
}

/**
 * Where it should point, in degrees from upright. The first stage follows a
 * bend that was worked out beforehand. The second looks at where it is and how
 * fast, and finds its own way to arrive level.
 */
export function steer(rocket: Rocket, body: Body, cargo: number): number {
  if (body.stage === 0) {
    if (body.height < 260) return 0;
    const [most, bend] = rocket.lean;
    return Math.min(84, most * ((body.height - 260) / 62e3) ** bend);
  }
  const { thrust: [, push], isp: [, isp] } = rocket.stages[1];
  const mass = massOf(rocket, body, cargo);
  const wanted = speedFor(GOAL.cutOff, GOAL.orbit);
  const leaves = isp * G;
  const left = Math.max(6, (mass * leaves * (1 - Math.exp(-Math.max(0, wanted - body.along) / leaves))) / push);
  const far = RADIUS + body.height;
  const climb = (6 * (GOAL.cutOff - body.height)) / left ** 2 - (4 * body.up) / left + PULL / far ** 2 - body.along ** 2 / far;
  const share = Math.max(-0.3, Math.min(0.86, (climb * mass) / push));
  return 90 - (Math.asin(share) * 180) / Math.PI;
}

/** Whether its second stage is done: it's fast enough to reach the height it's going to. */
export const fastEnough = (body: Body) => body.along >= speedFor(body.height, GOAL.orbit);
/** How much of an orbit there is, from the pad to the place where it's highest. */
export const COMING_DOWN = 80e3;

/** The way it's on if nothing more pushes it: how far from the middle of the world at each angle round it, and where it comes down, in radians from the pad. null when it doesn't. */
export function wayOf({ height, round, up, along }: Pick<Body, "height" | "round" | "up" | "along">): { far: (angle: number) => number; lands: number | null } {
  const from = RADIUS + height;
  const turn = from * along;
  const wide = turn ** 2 / PULL;
  const [level, rising] = [wide / from - 1, (up * turn) / PULL];
  const flat = Math.hypot(level, rising);
  const lowest = round - Math.atan2(rising, level);
  const far = (angle: number) => wide / (1 + flat * Math.cos(angle - lowest));
  const meets = flat > 0 ? (wide / RADIUS - 1) / flat : 2;
  if (wide < 1) return { far, lands: round };
  if (meets >= 1) return { far, lands: null };
  // Down again is on the far side of the highest it gets, and the next time that comes round.
  const down = lowest + 2 * Math.PI - Math.acos(Math.max(-1, meets));
  return { far, lands: round + ((((down - round) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) };
}
