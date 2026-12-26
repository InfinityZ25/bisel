import { SEAT } from "./shape.js";
import { enter, say, type Deed, type Input, type Made, type Trip } from "./state.js";
import { worldOf, type World } from "./worlds.js";

/* Where to go next, and what to have made. Both are a row of things, one of them in front of you, and the same stick and the same button as everything else. */

export type Choice = { of: "chart" | "drawers"; /** Which one's in front, and which one was. */ at: number; was: number; /** Seconds since it was opened and since it last moved, and how long the stick's been over. */ open: number; since: number; held: number; /** The stick's been let go of since it was opened. */ free: boolean };
export type Option = {
  id: string;
  /** On the chart: where. null is home, and what's further than anyone knows has none. */
  world?: World | null;
  part?: Exclude<keyof Made, "engine">;
  state: "here" | "open" | "far" | "unknown" | "full";
  /** How many crystals the next one costs. */
  price: number;
};
/** The best there is of anything but the engine, for which there's always a better one. */
export const BEST = 5;
const parts = ["pack", "boots", "magnet"] as const;

export const enginePrice = (level: number) => Math.min(60, 8 + 6 * level);
export const partPrice = (level: number) => [6, 10, 16, 24, 34][level] ?? 0;

export function optionsOf(trip: Trip): Option[] {
  const { known, made, choice, world, chapter } = trip;
  if (choice?.of === "drawers") return parts.map((part) => ({ id: part, part, state: made[part] >= BEST ? "full" : "open", price: partPrice(made[part]) }));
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
export function openDrawers(trip: Trip) {
  open(trip, "drawers", Math.max(0, parts.findIndex((part) => trip.made[part] < BEST && partPrice(trip.made[part]) <= trip.crystals)));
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
  const { state, price } = current(trip);
  if (trip.choice!.of === "drawers") return state === "full" || price > trip.crystals ? "shut" : "make";
  if (state === "here") return "stay";
  if (state === "open") return "go";
  return state === "far" && price <= trip.crystals ? "make" : null;
}
export function pressOn(trip: Trip) {
  const { made, choice } = trip;
  const { world = null, part, price } = current(trip);
  switch (deedOn(trip)) {
    case "stay": case "shut": return shut(trip);
    case "make": {
      trip.crystals -= price;
      made[part ?? "engine"] += 1;
      choice!.open = 0.2;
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
export type Chip = { id: string; name: string; state: Option["state"]; /** Its colour, where it has one. */ hue: string | null; part: Option["part"] };
export const chipsOf = (trip: Trip): Chip[] =>
  optionsOf(trip).map(({ id, world, part, state }) => ({ id, name: part ? names[part] : world ? world.name : world === null ? "Home" : "?", state, part, hue: part || world === undefined ? null : hueOf(world) }));
const names = { pack: "Pack", boots: "Boots", magnet: "Magnet" };
/** The middle one of its colours, as a screen has it. */
const hueOf = (world: World | null) => (world ? (world.index ? `rgb(${world.look.ball.skin[1].map((part) => Math.round(255 * Math.min(1, part * 1.25) ** 0.4545)).join(" ")})` : "rgb(168 165 160)") : "rgb(66 122 190)");
