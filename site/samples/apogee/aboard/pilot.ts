import { PROBE, RISE, ground } from "./land.js";
import { between } from "./maths.js";
import { FEET, SEAT, STAND, WING } from "./shape.js";
import { DOWN, MOON, deed, grip, isReady, ladder, rocks, type Deed, type Input, type Trip } from "./trip.js";

/* Where to go next, and Wren's computer, which can take you there. It has the same stick and the same button as you have. */

export type Goal = { /** What it's called over the window. */ name: string; x: number; y: number; /** What's done there. */ does: Deed };

/** The one place that takes the story on. null when there's nowhere to be. */
export function goal(trip: Trip): Goal | null {
  const { chapter, you, parcel, wing, flag, probe } = trip;
  const seat = { name: "Chair", x: SEAT.x + 0.3, y: SEAT.y + 0.45, does: "sit" } as const;
  const door = { name: "Door", x: 2.2, y: -1.4, does: "out" } as const;
  if (trip.way || you.sitting) return null;
  switch (chapter) {
    case "aboard": return isReady(trip) ? seat : door;
    case "above": case "near": return seat;
    case "landed": return flag === null ? door : seat;
    case "outside": {
      if (you.holding) return { name: "Door", x: 5, y: -1.35, does: "in" };
      if (wing < 3) return { name: "Wing", ...grip(wing), does: "pull" };
      return parcel.where === "out" ? { name: "Parcel", x: parcel.x, y: parcel.y, does: "take" } : { name: "Door", x: 5, y: -1.35, does: "in" };
    }
    case "moon": {
      const on = (x: number) => ({ x, y: ground(x) + STAND });
      if (flag === null) return { name: "The rise", ...on(RISE), does: "plant" };
      if (!probe) return { name: "Something shiny", ...on(PROBE + 0.8), does: "wake" };
      return { name: "Ladder", ...on(ladder(trip)), does: "climb" };
    }
    default: return null;
  }
}

/** What the computer would do now. It presses, and lets go, and presses again. */
export function pilot(trip: Trip): Input {
  const { chapter, you, ship, since } = trip;
  const beat = trip.time % 0.6 < 0.3;
  const idle: Input = { x: 0, y: 0, press: false };
  if (chapter === "burn" || chapter === "up") return { ...idle, press: true };
  if (chapter === "fall") return { x: between(ship.turn * 3 + ship.spin * 1.5, -1, 1), y: 0, press: deed(trip) === "chute" && beat };
  if (chapter === "down") {
    const height = ship.y - (ground(ship.x) - FEET);
    // As fast as can still be stopped with a good deal to spare, and at the end hardly at all.
    const wish = Math.max(1.1, Math.min(8, Math.sqrt(2 * 0.55 * (DOWN.push - MOON) * Math.max(0, height - 2))));
    return { x: between((3 - ship.x) * 0.16 - ship.vx * 0.9, -1, 1), y: 0, press: ship.vy < -wish };
  }
  const to = goal(trip);
  if (!to || trip.way || you.busy) return idle;
  const [dx, dy] = [to.x - you.x, to.y - you.y];
  if (chapter === "moon") {
    // A stone on the way is picked up in passing.
    const rock = rocks.find(({ id, x }) => !trip.rocks.includes(id) && Math.abs(you.x - x) < 0.6);
    if (rock || Math.abs(dx) < (to.does === "climb" ? 0.8 : 1)) return { x: 0, y: 0, press: ["rock", to.does].includes(String(deed(trip))) && beat };
    return { x: between(dx, -1, 1), y: 0, press: false };
  }
  if (deed(trip) === to.does && Math.hypot(dx, dy) < 1.1) return { ...idle, press: beat };
  if (trip.weight > 0.3) return { x: between(dx * 1.4, -1, 1), y: 0, press: false };
  // Round the end of the wing, not into it: it's not as if she'd mind, but it looks better.
  const over = chapter === "outside" && since > 0 && you.x > 3.6 && dx < -6 && you.y < WING.high + 2 ? 2.6 : dy;
  const wish = (off: number, now: number, most: number) => between((between(off * 0.75, -most, most) - now) * 1.6, -1, 1);
  const most = chapter === "outside" ? 3.6 : 1.3;
  return { x: wish(dx, you.vx, most), y: wish(over, you.vy, most), press: false };
}
