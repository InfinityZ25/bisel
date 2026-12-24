/** One stage: what it weighs empty and what goes in it, in kilograms, and what its engines do, in newtons and in seconds. */
export type Stage = { dry: number; ox: number; fuel: number; engines: number; /** At the ground and in nothing. */ thrust: [sea: number, vacuum: number]; isp: [sea: number, vacuum: number] };

export type RocketId = "thimble" | "needle" | "anvil";
export type FaultKind = "valve" | "wind" | "sensor" | "chill" | "battery" | "boat";

export type Rocket = {
  id: RocketId;
  name: string;
  /** What it is, in a few words. */
  kind: string;
  about: string;
  /** Metres. */
  height: number;
  width: number;
  stages: [Stage, Stage];
  /** What it can lift, in kilograms: the least worth going for, the usual, and the most it says it can. */
  cargo: [least: number, usual: number, most: number];
  /** How hard it may be pushed against the air, in kilopascals, and the wind aloft it stands, in metres a second. */
  limits: { load: number; wind: number };
  /** Degrees from upright when its first stage is done, and how early it leans over. */
  lean: [degrees: number, bend: number];
  /** What the second stage burns: hydrogen is colder, stronger and slower to get ready. */
  cold: boolean;
  /** How likely each thing is to go wrong on the ground, and in the air. */
  faults: Record<FaultKind, number>;
  engineOut: number;
  hangs: number;
};

export const rockets: Rocket[] = [
  {
    id: "thimble",
    name: "Thimble",
    kind: "Small and quick",
    about: "Jumps off the pad and forgives nearly everything. It can’t carry much.",
    height: 17,
    width: 1.35,
    stages: [
      { dry: 960, ox: 6550, fuel: 2700, engines: 5, thrust: [196e3, 226e3], isp: [298, 312] },
      { dry: 262, ox: 1475, fuel: 610, engines: 1, thrust: [20e3, 27e3], isp: [220, 341] },
    ],
    cargo: [40, 120, 180],
    limits: { load: 32, wind: 34 },
    lean: [66, 0.62],
    cold: false,
    faults: { valve: 0.3, wind: 0.25, sensor: 0.3, chill: 0.15, battery: 0.2, boat: 0.3 },
    engineOut: 0,
    hangs: 0.08,
  },
  {
    id: "needle",
    name: "Needle",
    kind: "Tall and thin",
    about: "Runs on hydrogen up top and goes a long way on little. Minds the wind, and takes its time to get cold.",
    height: 33,
    width: 1.75,
    stages: [
      { dry: 3200, ox: 27200, fuel: 11200, engines: 3, thrust: [700e3, 786e3], isp: [288, 316] },
      { dry: 1145, ox: 3740, fuel: 710, engines: 1, thrust: [40e3, 66e3], isp: [260, 440] },
    ],
    cargo: [200, 640, 920],
    limits: { load: 30.5, wind: 24 },
    lean: [64, 0.6],
    cold: true,
    faults: { valve: 0.35, wind: 0.55, sensor: 0.25, chill: 0.5, battery: 0.2, boat: 0.25 },
    engineOut: 0,
    hangs: 0.12,
  },
  {
    id: "anvil",
    name: "Anvil",
    kind: "Short, broad and slow",
    about: "Nine engines, and it needs them. It leaves as if it might change its mind, and lifts more than the other two together.",
    height: 27,
    width: 3,
    stages: [
      { dry: 6100, ox: 48500, fuel: 20500, engines: 9, thrust: [1090e3, 1200e3], isp: [285, 309] },
      { dry: 1300, ox: 10900, fuel: 4650, engines: 1, thrust: [100e3, 148e3], isp: [240, 340] },
    ],
    cargo: [500, 1300, 1750],
    limits: { load: 20.5, wind: 44 },
    lean: [62, 0.66],
    cold: false,
    faults: { valve: 0.45, wind: 0.15, sensor: 0.35, chill: 0.25, battery: 0.35, boat: 0.3 },
    engineOut: 0.3,
    hangs: 0.08,
  },
];
export const rocketOf = (id: string) => rockets.find((rocket) => rocket.id === id) ?? rockets[0];

/** What there is to carry: who it's for, and what it is. All of it weighs what the rocket is asked to lift. */
export const errands = ["A weather eye for the fishing fleet", "Forty kinds of seed, to see if they mind", "A clock that’s never been wrong", "A very small telescope", "Post for whoever’s up there", "A bell, to hear what it does in nothing"];
