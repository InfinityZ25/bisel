import { deedOn, next } from "./choose.js";
import { isArmed, nearest } from "./fight.js";
import { FAR } from "./land.js";
import { between } from "./maths.js";
import { FEET, SEAT, STAND, WING } from "./shape.js";
import { DOWN, boxAt, grip, isReady, ladder, type Deed, type Input, type Trip } from "./state.js";
import { deed } from "./trip.js";
import { wants } from "./words.js";

/* Where to go next, and Wren's computer, which can take you there. It has the same stick and the same button as you have. */

export type Goal = { /** What it's called over the window. */ name: string; x: number; y: number; /** What's done there. null if it's enough to get there. */ does: Deed | null };

/** The one place that takes the story on. null when there's nowhere to be. */
export function goal(trip: Trip): Goal | null {
  const { chapter, you, parcel, wing, flag, probe, world } = trip;
  const seat = { name: "Chair", x: SEAT.x + 0.3, y: SEAT.y + 0.45, does: "sit" } as const;
  const door = { name: "Door", x: 2.2, y: -1.4, does: "out" } as const;
  if (trip.way || you.sitting || trip.choice) return null;
  switch (chapter) {
    case "aboard": return isReady(trip) ? seat : door;
    case "above": case "near": return seat;
    case "landed": return flag !== null && probe ? seat : door;
    case "outside": {
      if (you.holding) return { name: "Door", x: 5, y: -1.35, does: "in" };
      if (wing < 3) return { name: "Wing", ...grip(wing), does: "pull" };
      return parcel.where === "out" ? { name: "Parcel", x: parcel.x, y: parcel.y, does: "take" } : { name: "Door", x: 5, y: -1.35, does: "in" };
    }
    case "walk": {
      const on = (x: number) => ({ x, y: world.ground(x) + STAND });
      const box = boxAt(trip);
      if (box !== null) return { name: "A box", ...on(box), does: "box" };
      if (trip.fight.foes.length) {
        // Whoever's in the window can be seen to be there.
        const foe = nearest(trip, you.x, you.y, Infinity)!;
        return Math.abs(foe.x - you.x) > 8 ? { name: "This way", x: foe.x, y: foe.y, does: null } : null;
      }
      if (trip.fight.siege) return null;
      if (flag === null) return { name: "The rise", ...on(world.rise), does: "plant" };
      if (!probe) return { name: "Something shiny", ...on(world.probe + 0.8), does: "wake" };
      const some = isArmed(trip) && trip.fight.raids.find(({ done }) => !done);
      return shining(trip) ?? (some ? { name: "Somebody", ...on(some.x), does: null } : { name: "Ladder", ...on(ladder(trip)), does: "climb" });
    }
    default: return null;
  }
}
/** The nearest crystal that a jump would reach, for as long as her engine needs some. */
function shining(trip: Trip): Goal | null {
  const { world, taken, you } = trip;
  if (wants(trip) <= trip.crystals + trip.coming.length) return null;
  let [best, off] = [null as Goal | null, Infinity];
  world.crystals.forEach(({ x, y }, index) => {
    const far = Math.abs(x - you.x);
    if (far >= off || taken.includes(index) || y - world.ground(x) > 3.3 || Math.abs(x) > FAR - 1) return;
    [best, off] = [{ name: "Crystals", x, y, does: null }, far];
  });
  return best;
}

/** What the computer would do now. It presses, and lets go, and presses again. `homeward` it goes no further than here, and then home. */
export function pilot(trip: Trip, homeward = false): Input {
  const { chapter, you, ship, since, world, hop } = trip;
  const beat = trip.time % 0.6 < 0.3;
  const idle: Input = { x: 0, y: 0, press: false };
  if (trip.choice) {
    const [does, at] = [deedOn(trip), homeward && chapter === "landed" ? 0 : next(trip)];
    if (trip.choice.of === "drawers" || trip.choice.at === at) return { ...idle, press: does !== null && trip.choice.since > 0.7 && beat };
    return { ...idle, x: beat ? Math.sign(at - trip.choice.at) : 0 };
  }
  if (chapter === "burn" || chapter === "up") return { ...idle, press: true };
  if (chapter === "fall") return { x: between(ship.turn * 3 + ship.spin * 1.5, -1, 1), y: 0, press: deed(trip) === "chute" && beat };
  if (chapter === "between") {
    if (!hop) return idle;
    const ahead = hop.things.filter(({ gone, at }) => !gone && at > hop.gone + 3 && at < hop.gone + 85);
    const to = ahead.find(({ kind }) => kind === "crystal" || kind === "gate");
    let [x, y] = to ? [(to.x - ship.x) * 0.4, (to.y - ship.y) * 0.4] : [ship.x * -0.1, ship.y * -0.1];
    for (const { x: rx, y: ry, size, kind } of ahead) {
      const [dx, dy] = [ship.x - rx, ship.y - ry];
      const [off, room] = [Math.hypot(dx, dy) || 1, size * 0.8 + 4];
      if (kind === "crystal" || kind === "gate" || off > room) continue;
      (x += (dx / off) * 1.6), (y += (dy / off) * 1.6);
    }
    return { x: between(x, -1, 1), y: between(y, -1, 1), press: false };
  }
  if (chapter === "down") {
    const height = ship.y - (world.ground(ship.x) - FEET);
    // As fast as can still be stopped with a good deal to spare, and at the end hardly at all.
    const wish = Math.max(1.1, Math.min(8, Math.sqrt(2 * 0.55 * DOWN.push * Math.max(0, height - 2))));
    return { x: between((3 - ship.x) * 0.16 - ship.vx * 0.9, -1, 1), y: 0, press: ship.vy < -wish };
  }
  if (chapter === "walk" && trip.fight.foes.length && !trip.way) return brawls(trip);
  const to = homeward && chapter === "walk" && trip.flag !== null && trip.probe ? { name: "Ladder", x: ladder(trip), y: 0, does: "climb" as const } : goal(trip);
  if (!to || trip.way || you.busy) return idle;
  const [dx, dy] = [to.x - you.x, to.y - you.y];
  if (chapter === "walk") {
    const does = deed(trip);
    // Somebody small is waved to, and a stone on the way is picked up in passing.
    if (does === "wave" || does === "rock") return { ...idle, press: beat };
    if (to.does && Math.abs(dx) < (to.does === "climb" ? 0.8 : 1)) return { ...idle, press: does === to.does && beat };
    // What's out of reach is jumped for.
    const jumps = !to.does && dy > 0.9 && Math.abs(dx) < 1.6;
    return { x: between(dx * (jumps ? 0.5 : 1), -1, 1), y: 0, press: jumps && (you.grounded ? does === "jump" && beat : true) };
  }
  if (deed(trip) === to.does && Math.hypot(dx, dy) < 1.1) return { ...idle, press: beat };
  if (trip.weight > 0.3) return { x: between(dx * 1.4, -1, 1), y: 0, press: false };
  // Round the end of the wing, not into it: it's not as if she'd mind, but it looks better.
  const over = chapter === "outside" && since > 0 && you.x > 3.6 && dx < -6 && you.y < WING.high + 2 ? 2.6 : dy;
  const wish = (off: number, now: number, most: number) => between((between(off * 0.75, -most, most) - now) * 1.6, -1, 1);
  const most = chapter === "outside" ? 3.6 : 1.3;
  return { x: wish(dx, you.vx, most), y: wish(over, you.vy, most), press: false };
}
/** Points at whoever's nearest, keeps out of reach of them, and jumps over what comes along the ground. */
function brawls(trip: Trip): Input {
  const { you, fight, world } = trip;
  const foe = nearest(trip, you.x, you.y, Infinity)!;
  const [dx, dy] = [foe.x - you.x, foe.y - you.y - 0.47];
  const long = Math.hypot(dx, dy) || 1;
  // Away from the edge of the world, whoever's there.
  const wall = Math.abs(you.x) > FAR - 8 ? -Math.sign(you.x) : 0;
  const large = foe.kind === "big";
  const far = Math.abs(dx);
  const flees = large && (foe.does === "dive" || far < 4);
  const x = wall || (flees ? -Math.sign(dx || 1) : far > 8 ? Math.sign(dx) : far < 4.5 ? -Math.sign(dx || 1) * 0.8 : 0);
  const shot = fight.shots.some((each) => each.arm === "foe" && Math.hypot(each.x - you.x, each.y - you.y) < 2.4);
  const jumps = you.grounded && (shot || (far < 1.8 && foe.y - world.ground(foe.x) < 1.2));
  return { x, y: 0, press: jumps && trip.time % 0.3 < 0.15, aim: [dx / long, dy / long], shoot: true };
}
