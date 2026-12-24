import type { Chance } from "./chance.js";
import type { FaultKind, Rocket } from "./rockets.js";

/* What happens on the pad: everything that has to be full, cold, charged and quiet before it may leave. It goes on by itself, held or not. */

/** Seconds before it leaves: where the count starts, where it stops by itself until it's told to go on, and where it's sent back to. */
export const START = 180;
export const LAST_STOP = 10;
export const RECYCLED = 45;
export const IGNITION = 3;
/** Cold enough for what's about to go through it, in kelvin. Above HARSH it may well take the pad along. */
export const COLD = 125;
export const HARSH = 160;
/** What the tanks are kept at while they fill, what they fly at, and what they burst at, in bar. */
export const PRESSURE = { filling: 1.3, flying: 3.4, most: 4.2, bursts: 5.4 };
/** What it takes to get there, in per cent. */
export const CHARGE = 60;

export type Ground = {
  /** Seconds of the day since the count began. */
  since: number;
  /** How full, from 0 to 1: oxygen and fuel, below and above. */
  ox: [number, number];
  fuel: [number, number];
  pressure: number;
  /** Pressing the tanks for flight, on its own switch. */
  pressing: boolean;
  /** The valve that lets the oxygen breathe out. Stuck, the pressure only goes up. */
  vent: "works" | "stuck";
  /** Being opened and shut again, for so many seconds more. */
  cycling: number;
  cycles: number;
  /** The engine, in kelvin, and whether more is being let through to cool it. */
  engine: number;
  bleed: boolean;
  slow: boolean;
  battery: number;
  /** Off the cable, on its own. */
  internal: boolean;
  leaking: boolean;
  /** Being changed for a new one, for so many seconds more. */
  swapping: number;
  /** Aloft, in metres a second, and what it's tending to. */
  wind: number;
  tends: number;
  /** Which of the three gauges on the tank is wrong and by how much, and which has been left out of it. */
  odd: { which: 0 | 1 | 2; by: number } | null;
  out: 0 | 1 | 2 | null;
  /** Seconds until the boat is clear, or null when there's none. */
  boat: number | null;
  horn: boolean;
};

export const newGround = (rocket: Rocket, luck: Chance): Ground => {
  const wind = rocket.limits.wind * luck.between(0.3, 0.55);
  return { since: 0, ox: [0, 0], fuel: [0, 0], pressure: 1, pressing: false, vent: "works", cycling: 0, cycles: 0, engine: 288, bleed: false, slow: false, battery: 100, internal: false, leaking: false, swapping: 0, wind, tends: wind, odd: null, out: null, boat: null, horn: false };
};

/** What each of the three says the pressure is. They never quite agree, even when they do. */
export const gauges = ({ pressure, odd }: Ground): [number, number, number] => [0.02, -0.03, 0.01].map((off, index) => Math.max(0, pressure + off + (odd?.which === index ? odd.by : 0))) as [number, number, number];

const towards = (from: number, to: number, seconds: number, slowly: number) => from + (to - from) * (1 - Math.exp(-seconds / slowly));

/** What goes wrong, as it goes wrong. */
export function spoil(kind: FaultKind, ground: Ground, rocket: Rocket, luck: Chance) {
  if (kind === "valve") ground.vent = "stuck";
  if (kind === "wind") ground.tends = rocket.limits.wind * luck.between(1.12, 1.35);
  if (kind === "sensor") ground.odd = { which: luck.of([0, 1, 2] as const), by: luck.happens(0.5) ? luck.between(0.7, 1.1) : -luck.between(0.5, 0.8) };
  if (kind === "chill") ground.slow = true;
  if (kind === "battery") ground.leaking = true;
  if (kind === "boat") ground.boat = luck.between(90, 150);
}

export type GroundNews = "loaded" | "lull" | "clear" | "vented" | "stuck again" | "swapped" | "burst";

/** Moves the day on by a moment. `cooling` is whether the engine's being got ready yet. */
export function wear(ground: Ground, rocket: Rocket, luck: Chance, seconds: number, cooling: boolean): GroundNews[] {
  const news: GroundNews[] = [];
  const before = full(ground);
  ground.since += seconds;
  const { since } = ground;

  // Fuel first and then the cold, quickly at first and gently at the end.
  const pour = (tank: [number, number], stage: 0 | 1, from: number, long: number) => {
    if (since < from) return;
    const ease = tank[stage] < 0.06 ? 0.45 : tank[stage] > 0.94 ? 0.4 : 1;
    tank[stage] = Math.min(1, tank[stage] + (seconds / long) * ease);
  };
  pour(ground.fuel, 0, 1, 52);
  pour(ground.fuel, 1, 14, 40);
  pour(ground.ox, 0, 10, 84);
  pour(ground.ox, 1, 26, 62);
  if (!before && full(ground)) news.push("loaded");

  const cold = Math.min(1, ground.ox[0] * 3);
  if (ground.cycling > 0 && (ground.cycling -= seconds) <= 0) {
    // The second time it's asked, it always gives in.
    if (ground.cycles > 1 || luck.happens(0.6)) {
      ground.vent = "works";
      news.push("vented");
    } else news.push("stuck again");
  }
  if (ground.vent === "stuck") ground.pressure += seconds * (0.034 + (ground.pressing ? 0.03 : 0)) * cold;
  else ground.pressure = towards(ground.pressure, ground.pressing ? PRESSURE.flying : 1 + (PRESSURE.filling - 1) * cold, seconds, ground.pressing ? 4.5 : 3) + Math.sin(since * 1.7) * 0.003 * cold;
  if (ground.pressure > PRESSURE.bursts) news.push("burst");

  if (cooling) {
    const slowly = (rocket.cold ? 25 : 19) * (ground.slow ? 3.4 : 1) * (ground.bleed ? 0.3 : 1);
    ground.engine = towards(ground.engine, 92, seconds, slowly);
  }

  if (ground.swapping > 0 && (ground.swapping -= seconds) <= 0) {
    Object.assign(ground, { leaking: false, battery: 96 });
    news.push("swapped");
  }
  ground.battery = Math.min(100, Math.max(0, ground.battery + seconds * ((ground.internal ? -0.06 : 0.7) - (ground.leaking ? 1.25 : 0))));

  // It wanders about where it tends to. A blow lasts a minute or two, and then it doesn't.
  const { wind: most } = rocket.limits;
  if (ground.tends > most && luck.happens(seconds / 75)) {
    ground.tends = most * luck.between(0.4, 0.6);
    news.push("lull");
  }
  ground.wind = Math.max(0, towards(ground.wind, ground.tends, seconds, 9) + (luck() - 0.5) * Math.sqrt(seconds) * most * 0.035);

  if (ground.boat !== null && (ground.boat -= seconds * (ground.horn ? 5 : 1)) <= 0) {
    Object.assign(ground, { boat: null, horn: false });
    news.push("clear");
  }
  return news;
}

export const full = ({ ox, fuel }: Ground) => Math.min(...ox, ...fuel) > 0.985;
/** How much of it all is in, by how long it takes. */
export const loaded = ({ ox, fuel }: Ground) => (ox[0] * 4 + ox[1] * 2 + fuel[0] * 2 + fuel[1]) / 9;
