/*
 * What there is to drive. Each does one thing better than the others and another
 * one worse, and somebody who drives as well gets round in about as long in any of
 * them: a test sends Nan round in all five. In metres and seconds, looking along
 * x, with its middle halfway between its axles.
 */
export type RideId = "racer" | "bike" | "kart" | "coupe" | "truck";
export type Wheel = { x: number; z: number; round: number; wide: number; /** The driver turns it. */ turns: boolean };

/** What it can do. */
type Does = {
  /** How hard it holds the road to the side, and how hard it stops. */
  grip: number;
  brakes: number;
  /** How hard it goes off from standing, what it can do once it's going, and what's added while the battery is let out. */
  punch: number;
  power: number;
  more: number;
  /** What the air takes. */
  air: number;
  /** How tight it turns at a crawl. */
  turns: number;
  /** How fast the battery is let out, and how fast a slide fills it. */
  lets: number;
  slides: number;
  /** How much of the grass it feels: 1 is all of it. */
  grass: number;
  /** Of two that touch, the heavier gives less. */
  weight: number;
  /** For the others it's a row of three discs, this large and so far from its middle. */
  round: number;
  ends: number;
};
/** How it's seen. */
type Looks = {
  wheels: readonly Wheel[];
  /** Its tyres have lugs on them. */
  lugs?: boolean;
  /** From its middle to its nose and to its tail, half as wide as it is, how high with somebody in it, and how high its floor is. */
  nose: number;
  tail: number;
  wide: number;
  high: number;
  low: number;
  /** Where its lamps are: in front, at the very tail, and down each side of that. One that's in its middle is only one. */
  head: { x: number; y: number; z: number };
  back: { x: number; y: number };
  sides?: { x: number; y: number; z: number };
  /** How far behind it and over it whoever looks from there is, and how large the dial is that lies round it. */
  behind: number;
  over: number;
  dial: number;
  /** How far it leans over in a bend: to the inside, as only a motorbike does, and its wheels along with it. Everything else is pushed to the outside, and only what stands on the wheels. */
  leans: number;
  /** How far its nose goes up or down for so much of a push or a pull. */
  dives: (pull: number) => number;
  /** How high its motor sings. */
  voice: number;
};
export type Ride = { id: RideId; name: string; /** What it's for, in a few words. */ about: string } & Does & Looks;

const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
/** Two behind and two in front, those a little narrower. */
const four = (back: number, front: number, z: number, round: number, wide: number, [fz, fround, fwide] = [z, round, wide]): Wheel[] =>
  [[back, z, round, wide, false], [front, fz, fround, fwide, true]].flatMap(([x, out, round, wide, turns]) => [-1, 1].map((side) => ({ x, z: (out as number) * side, round, wide, turns }) as Wheel));

export const rides: Ride[] = [
  {
    id: "racer", name: "Single-seater", about: "Holds the road best",
    grip: 31, brakes: 36, punch: 17, power: 760, more: 520, air: 0.0031, turns: 2.7, lets: 0.42, slides: 0.2, grass: 1, weight: 1, round: 1, ends: 1.65,
    wheels: four(-1.78, 1.74, 0.8, 0.37, 0.42, [0.83, 0.355, 0.33]), nose: 2.8, tail: -2.5, wide: 1.05, high: 1.05, low: 0.05,
    head: { x: 2.32, y: 0.4, z: 0.2 }, back: { x: -2.3, y: 0.36 }, sides: { x: -2.5, y: 0.72, z: 0.6 },
    behind: 8, over: 3, dial: 1, leans: -0.022, dives: (pull) => between(pull * 0.0007, -0.026, 0.014), voice: 1,
  },
  {
    id: "bike", name: "Motorbike", about: "First away, and fits any gap",
    grip: 29.6, brakes: 33, punch: 23, power: 800, more: 520, air: 0.0032, turns: 3, lets: 0.42, slides: 0.2, grass: 1, weight: 0.6, round: 0.62, ends: 0.85,
    wheels: [{ x: -0.98, z: 0, round: 0.43, wide: 0.3, turns: false }, { x: 1, z: 0, round: 0.43, wide: 0.2, turns: true }], nose: 1.45, tail: -1.45, wide: 0.45, high: 1.8, low: 0.25,
    head: { x: 1.2, y: 1, z: 0 }, back: { x: -1.36, y: 1.16 },
    behind: 6.6, over: 2.7, dial: 0.78, leans: 0.68, dives: (pull) => (pull > 0 ? Math.min(0.34, Math.max(0, pull - 14) * 0.024) : Math.max(-0.05, pull * 0.0016)), voice: 1.32,
  },
  {
    id: "kart", name: "Kart", about: "Turns on a coin",
    grip: 32.4, brakes: 35, punch: 18.5, power: 640, more: 520, air: 0.0031, turns: 3.5, lets: 0.42, slides: 0.42, grass: 1, weight: 0.7, round: 0.85, ends: 0.8,
    wheels: four(-0.86, 0.9, 0.78, 0.29, 0.4, [0.76, 0.27, 0.28]), nose: 1.55, tail: -1.3, wide: 1, high: 1.5, low: 0.06,
    head: { x: 1.42, y: 0.34, z: 0.3 }, back: { x: -1.26, y: 0.4 },
    behind: 6.6, over: 2.6, dial: 0.78, leans: -0.03, dives: (pull) => between(pull * 0.001, -0.03, 0.03), voice: 1.18,
  },
  {
    id: "coupe", name: "Coupé", about: "Its battery lasts longest",
    grip: 29.8, brakes: 34, punch: 16.5, power: 820, more: 520, air: 0.0031, turns: 2.6, lets: 0.27, slides: 0.2, grass: 0.85, weight: 1.4, round: 1.02, ends: 1.4,
    wheels: four(-1.36, 1.4, 0.84, 0.37, 0.32), nose: 2.3, tail: -2.25, wide: 1, high: 1.3, low: 0.12,
    head: { x: 2.1, y: 0.62, z: 0.66 }, back: { x: -2.24, y: 0.78 }, sides: { x: -2.24, y: 0.78, z: 0.62 },
    behind: 8, over: 3.1, dial: 1, leans: -0.045, dives: (pull) => between(pull * 0.0016, -0.04, 0.03), voice: 0.82,
  },
  {
    id: "truck", name: "Monster truck", about: "Grass is a road to it",
    grip: 29, brakes: 32, punch: 15.5, power: 870, more: 560, air: 0.0032, turns: 2.4, lets: 0.42, slides: 0.2, grass: 0.12, weight: 3, round: 1.5, ends: 1.5,
    wheels: four(-1.6, 1.6, 1.32, 0.92, 0.8), lugs: true, nose: 2.75, tail: -2.65, wide: 1.72, high: 3.4, low: 1.2,
    head: { x: 2.42, y: 2.1, z: 0.68 }, back: { x: -2.46, y: 2.12 }, sides: { x: -2.46, y: 2.12, z: 0.78 },
    behind: 9.8, over: 4.9, dial: 1.12, leans: -0.1, dives: (pull) => between(pull * 0.0045, -0.09, 0.09), voice: 0.56,
  },
];
/** The one after it, and after the last the first. */
export const nextRide = (id: string): RideId => rides[(rides.indexOf(rideOf(id)) + 1) % rides.length].id;
export const rideOf = (id: string | undefined): Ride => rides.find((ride) => ride.id === id) ?? rides[0];
