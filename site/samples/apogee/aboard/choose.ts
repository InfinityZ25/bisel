import { armOf, arms, type Arm } from "./arms.js";
import { SEAT } from "./shape.js";
import { enter, say, type Deed, type Input, type Made, type Trip } from "./state.js";
import { worldOf, type World } from "./worlds.js";

/* Where to go next, and what to have made. Both are a row of things, one of them in front of you, and the same stick and the same button as everything else. */

export type Choice = { of: "chart" | "drawers"; /** Which one's in front, and which one was. */ at: number; was: number; /** Seconds since it was opened and since it last moved, and how long the stick's been over. */ open: number; since: number; held: number; /** The stick's been let go of since it was opened. */ free: boolean };
export type Part = Exclude<keyof Made, "engine">;
export type Option = {
  id: string;
  /** On the chart: where. null is home, and what's further than anyone knows has none. */
  world?: World | null;
  part?: Part;
  /** Something for the blaster to do. It's paid for in stones. */
  arm?: Arm;
  state: "here" | "open" | "far" | "unknown" | "full";
  /** How many crystals the next one costs, or stones. */
  price: number;
};
/** What each better one costs, up to the best there is. For the engine there's always a better one. */
const prices: Record<Part, readonly number[]> = {
  jets: [5, 9, 15, 23, 32], pack: [6, 10, 16, 24, 34], boots: [6, 10, 16, 24, 34], magnet: [6, 10, 16, 24, 34],
  // The first blaster's found, not made.
  blaster: [0, 10, 16, 24, 34], shield: [12, 22, 36], bot: [18, 30, 44],
};
export const parts = Object.keys(prices) as Part[];
export const bestOf = (part: Part) => prices[part].length;
export const partPrice = (part: Part, level: number) => prices[part][level] ?? 0;
/** All that can be made of anything, and how much of it has been. */
export const MOST = parts.reduce((all, part) => all + bestOf(part), 0);
export const madeOf = ({ made }: Pick<Trip, "made">) => parts.reduce((all, part) => all + made[part], 0);
/** What's in the drawers by now. Nobody needs a shield who hasn't met anybody. */
const drawersOf = ({ made }: Trip): Part[] => (made.blaster ? parts : parts.slice(0, 4));

export const enginePrice = (level: number) => Math.min(60, 8 + 6 * level);

export function optionsOf(trip: Trip): Option[] {
  const { known, made, choice, world, chapter } = trip;
  if (choice?.of === "drawers") return [
    ...drawersOf(trip).map((part): Option => ({ id: part, part, state: made[part] >= bestOf(part) ? "full" : "open", price: partPrice(part, made[part]) })),
    ...(made.blaster ? arms : []).map((arm): Option => ({ id: arm, arm, state: trip.arm === arm ? "here" : trip.arms.includes(arm) ? "full" : "open", price: armOf[arm].stones })),
  ];
  const price = enginePrice(made.engine);
  const away = chapter === "landed";
  return [
    { id: "home", world: null, state: away ? "open" : "here", price },
    ...Array.from({ length: known }, (_, index): Option => ({ id: worldOf(index).id, world: worldOf(index), state: away && index === world.index ? "here" : index > made.engine ? "far" : "open", price })),
    { id: "unknown", state: "unknown", price },
  ];
}
const current = (trip: Trip) => optionsOf(trip)[trip.choice!.at];

/** The one most would go to next: the furthest she can get to, or could with what's been found. Otherwise home. */
export function next(trip: Trip): number {
  const { known, made, crystals, chapter, world } = trip;
  const here = chapter === "landed" ? world.index : -1;
  const last = known - 1;
  if (last !== here && (made.engine >= last || crystals >= enginePrice(made.engine))) return last + 1;
  const furthest = Math.min(last, made.engine);
  return here < 0 || furthest > here ? furthest + 1 : 0;
}

/** Opens the chart if there's more than one place to go. False if there isn't. */
export function openChart(trip: Trip): boolean {
  if (trip.known < 2) return false;
  open(trip, "chart", next(trip));
  return true;
}
/** With what they've least of in front, of all that they could have. */
export function openDrawers(trip: Trip) {
  const { made, crystals } = trip;
  const all = drawersOf(trip);
  const level = (part: Part) => made[part] - (part === "blaster" ? 1 : 0);
  const can = all.filter((part) => made[part] < bestOf(part) && partPrice(part, made[part]) <= crystals).sort((a, b) => level(a) - level(b));
  open(trip, "drawers", Math.max(0, all.indexOf(can[0])));
}
function open(trip: Trip, of: Choice["of"], at: number) {
  Object.assign(trip.you, { vx: 0, vy: 0, spin: 0 });
  trip.choice = { of, at, was: at, open: 0, since: 1, held: 0, free: false };
  say(trip, "open");
}
export function shut(trip: Trip) {
  const { choice, you, weight } = trip;
  if (!choice) return;
  trip.choice = null;
  say(trip, "shut");
  if (choice.of === "drawers") return;
  you.sitting = false;
  Object.assign(you, weight > 0.3 ? { x: SEAT.x + 0.75, y: SEAT.y, z: 0.4 } : { vx: 0.5, vy: 0.4, z: 0.3 });
  say(trip, "stand");
}

/** Puts another one in front. */
export function choose(trip: Trip, at: number) {
  const { choice } = trip;
  if (!choice) return;
  const to = Math.max(0, Math.min(optionsOf(trip).length - 1, at));
  if (to === choice.at) return;
  Object.assign(choice, { was: choice.at, at: to, since: 0 });
  say(trip, "move");
}
/** What the stick does to it: held over it goes on, quicker after the first, and down is out. */
export function choosing(trip: Trip, input: Input, dt: number) {
  const choice = trip.choice!;
  choice.open += dt;
  choice.since += dt;
  // Whoever comes to it with the stick held over hasn't chosen anything yet.
  choice.free ||= Math.hypot(input.x, input.y) < 0.3;
  if (!choice.free) return;
  const way = Math.abs(input.x) > 0.5 ? Math.sign(input.x) : 0;
  const before = choice.held;
  choice.held = way ? before + dt : 0;
  const ticks = (held: number) => (held <= 0 ? 0 : held < 0.42 ? 1 : 2 + Math.floor((held - 0.42) / 0.19));
  if (way && ticks(choice.held) > ticks(before)) choose(trip, choice.at + way);
  if (input.y < -0.7) shut(trip);
}

/** What the button does to the one in front. */
export function deedOn(trip: Trip): Deed | null {
  const { state, price, arm } = current(trip);
  if (arm) return state === "full" ? "use" : state === "open" && price <= trip.stones ? "make" : "shut";
  if (trip.choice!.of === "drawers") return state === "full" || price > trip.crystals ? "shut" : "make";
  if (state === "here") return "stay";
  if (state === "open") return "go";
  return state === "far" && price <= trip.crystals ? "make" : null;
}
export function pressOn(trip: Trip) {
  const { made, choice } = trip;
  const { world = null, part, arm, price } = current(trip);
  switch (deedOn(trip)) {
    case "stay": case "shut": return shut(trip);
    case "use": {
      trip.arm = arm!;
      return say(trip, "swap");
    }
    case "make": {
      choice!.open = 0.2;
      if (arm) {
        trip.stones -= price;
        trip.arms = arms.filter((each) => each === arm || trip.arms.includes(each));
        trip.arm = arm;
        return say(trip, "make");
      }
      trip.crystals -= price;
      made[part ?? "engine"] += 1;
      return say(trip, "make");
    }
    case "go": {
      trip.choice = null;
      trip.to = world;
      say(trip, "go");
      return enter(trip, trip.chapter === "landed" ? "up" : "burn");
    }
  }
}

/** One of them, as small as it can be told: for a row of things to press. */
export type Chip = { id: string; name: string; state: Option["state"]; /** Its colour, where it has one. */ hue: string | null; part: Option["part"]; arm: Option["arm"] };
export const chipsOf = (trip: Trip): Chip[] =>
  optionsOf(trip).map(({ id, world, part, arm, state }) => ({ id, name: part ? names[part] : arm ? armOf[arm].name : world ? world.name : world === null ? "Home" : "?", state, part, arm, hue: part || arm || world === undefined ? null : hueOf(world) }));
const names: Record<Part, string> = { jets: "Jets", pack: "Pack", boots: "Boots", magnet: "Magnet", blaster: "Blaster", shield: "Shield", bot: "Bot" };
/** The middle one of its colours, as a screen has it. */
const hueOf = (world: World | null) => (world ? (world.index ? `rgb(${world.look.ball.skin[1].map((part) => Math.round(255 * Math.min(1, part * 1.25) ** 0.4545)).join(" ")})` : "rgb(168 165 160)") : "rgb(66 122 190)");
