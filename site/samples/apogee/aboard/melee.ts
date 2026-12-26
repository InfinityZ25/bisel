import type { Arm } from "./arms.js";
import { BIG, BOLTS } from "./beasts.js";
import type { Foe, Shot } from "./foes.js";
import { at, blend, grown, moved, placed, towards, turned, unit, type Mat, type Vec } from "./maths.js";
import type { Item } from "./stage.js";
import { boxAt, type Trip } from "./state.js";

/* What a fight looks like: whoever's come, what flies, and what's left of it for a while. */

export type Glow = { at: Vec; size: number; tone: Vec; much: number };
/** What colour each sort of shot is, from 0 to 1. Theirs is the only pink there is. */
export const hueOf: Record<Arm | "foe", number> = { dart: 0.14, fan: 0.06, bounce: 0.36, frost: 0.53, seek: 0.74, foe: 0.91 };
export const toneOf = (hue: number, much = 1): Vec => [0, 0.333, 0.667].map((from) => much * (0.5 + 0.5 * Math.cos(6.2832 * (hue - from)))) as Vec;
/** Tells the card what's only true of this one, now: up to three things its paint wants to know. */
const own = (part: Mat, one: number, two = 0) => {
  const out = part.slice();
  (out[3] = one), (out[7] = two);
  return out;
};
const NOWHERE: Mat = grown(at(0, -500, 0), 0);
export const bolts = (all: { x: number; y: number; z?: number; vx: number; vy: number; hue: number; long: number; wide: number }[]): Item[] =>
  Array.from({ length: Math.ceil(all.length / BOLTS) }, (_, group) => ({
    shape: "bolts", bright: true,
    parts: Array.from({ length: BOLTS }, (_, each) => {
      const bolt = all[group * BOLTS + each];
      return bolt ? own(grown(turned(at(bolt.x, bolt.y, bolt.z ?? 0), "z", Math.atan2(bolt.vy, bolt.vx)), bolt.long, bolt.wide, bolt.wide), bolt.hue, 1) : NOWHERE;
    }),
  }));
export const boltOf = ({ x, y, vx, vy, arm, large }: Shot, time: number) => {
  const size = large ? 1.9 : 1;
  // Theirs beats, slowly. It's the one thing that has to be seen.
  if (arm === "foe") return { x, y, vx, vy, hue: hueOf.foe, long: 0.42 + 0.05 * Math.sin(time * 9), wide: 0.42 + 0.05 * Math.sin(time * 9) };
  return { x, y, vx, vy, hue: hueOf[arm], long: size * (arm === "bounce" ? 0.26 : 0.6), wide: size * (arm === "bounce" ? 0.26 : arm === "seek" ? 0.2 : 0.15) };
};

/** One of them, as it is just now. */
function foe(it: Foe, time: number, you: { x: number; y: number }): Item {
  const { kind, x, y, wide, vx, vy, face, cold, hit, age, own: number_, waits } = it;
  // It isn't as if the ground could be seen through them: they come down out of the sky, and grow.
  const size = wide * Math.min(1, 0.4 + age * 1.6);
  const flash = (hit / 0.16) * (kind === "big" ? 0.16 : 0.5);
  const chill = Math.min(1, cold * 2);
  const beat = cold ? 0 : time;
  const squash = 1 - (hit / 0.16) * 0.16;
  const stand = (lean: number, stretch = 1) => grown(turned(turned(at(x, y, 0), "z", lean), "y", face * 0.6), (size * squash) / Math.sqrt(stretch), size * stretch * (2 - squash) , (size * squash) / Math.sqrt(stretch));
  const parts = ((): Mat[] => {
    switch (kind) {
      case "bob": {
        const swim = Math.sin(beat * 4 + number_ * 2);
        const body = stand(-vx * 0.07, 1 + 0.07 * swim);
        return [body, ...[0, 1, 2].map((leg) => turned(body, "z", 0.16 * Math.sin(beat * 4 + number_ * 2 - 0.9 + leg * 1.1) + vx * 0.05))];
      }
      case "hop": {
        const stretch = it.grounded ? 1 - 0.13 * Math.max(0, 0.35 - waits) - 0.03 * Math.sin(beat * 5) : 1 + Math.min(0.3, Math.abs(vy) * 0.05);
        const body = stand(-vx * 0.04, stretch);
        return [body, ...[-1, 1].map((side) => turned(moved(body, 0, it.grounded ? 0 : -0.1, 0), "x", it.grounded ? 0 : 0.5 + side * 0.1))];
      }
      case "dish": {
        const body = stand(-vx * 0.09 + 0.06 * Math.sin(beat * 2.3 + number_));
        return [body, turned(body, "y", beat * 2.4), moved(body, 0, 0.012 * Math.sin(beat * 6), 0)];
      }
      case "puff": {
        const breath = 1 + 0.05 * Math.sin(beat * 2.2 + number_);
        const body = grown(stand(0.1 * Math.sin(beat * 1.1 + number_)), breath);
        return [body, ...[-1, 1].map((side) => turned(body, "z", side * 0.18 * Math.sin(beat * 8)))];
      }
      case "big": {
        // About to come down it draws its arms in and shivers. Without the shiver there's still the rest.
        const poised = it.does === "dive" && waits > 0;
        const shivers = poised ? 0.035 * Math.sin(time * 38) : 0;
        const breath = it.does === "aim" ? 1.1 : poised ? 0.9 : it.does === "sit" ? 0.84 + 0.02 * Math.sin(time * 7) : 1 + 0.03 * Math.sin(time * 2.4);
        const body = stand(-vx * 0.03 + shivers, breath);
        // It looks where you are.
        const [dx, dy] = [you.x - x, you.y - y];
        const far = Math.hypot(dx, dy) || 1;
        const dizzy = it.does === "sit";
        const [lx, ly] = dizzy ? [0.07 * Math.sin(time * 8), 0.07 * Math.cos(time * 8)] : [(dx / far) * 0.085, (dy / far) * 0.08];
        const wave = it.does === "aim" ? 0.9 : poised ? -0.55 : 0.25 * Math.sin(time * 3);
        return [
          body,
          ...[-1, 1].map((side) => turned(moved(body, side * BIG.arm.x, BIG.arm.y, BIG.arm.z), "z", side * wave)),
          moved(body, BIG.look.x + lx, BIG.look.y + ly, BIG.look.z),
          turned(moved(body, BIG.hat.x, BIG.hat.y + (dizzy ? 0.06 : 0), BIG.hat.z), "z", 0.2 + (dizzy ? 0.15 * Math.sin(time * 8) : 0)),
        ];
      }
    }
  })();
  return { shape: kind, parts: parts.map((part) => own(part, flash, chill)) };
}

/** Puts it all where it is. `body` is you, piece by piece. `time` is only for what moves of its own accord, and stands at 0 for whoever would rather it didn't. */
export function melee(trip: Trip, body: readonly Mat[], items: Item[], clear: Item[], glows: Glow[], time: number) {
  const { fight, you, made, chapter } = trip;
  if (chapter !== "walk" && chapter !== "landed") return;
  const box = boxAt(trip);
  if (box !== null && chapter === "walk" && Math.abs(box - you.x) < 40) {
    const high = trip.world.ground(box);
    items.push({ shape: "parcel", parts: [turned(at(box, high + 0.3, -0.1), "y", 0.4)] });
    glows.push({ at: [box, high + 0.75, 0.2], size: 0.9 + 0.12 * Math.sin(time * 3), tone: [0.3, 1.1, 1], much: 0.35 });
  }
  if (!made.blaster || chapter !== "walk") return;
  if (!trip.way) items.push({ shape: "gun", parts: [body[6]] });
  for (const each of fight.foes) {
    items.push(foe(each, time, you));
    if (each.kind === "big" && each.does === "sit") for (let star = 0; star < 3; star += 1) {
      const turn = time * 4 + star * 2.09;
      items.push({ shape: "star", parts: [grown(turned(at(each.x + 0.75 * Math.cos(turn), each.y + 1.05, 0.75 * Math.sin(turn)), "y", turn), 0.7)] });
    }
    // Before a dish shoots there's a light under it, and it grows.
    if (each.kind === "dish" && each.waits < 0.8 && each.age > 1) glows.push({ at: [each.x, each.y - 0.22, 0.3], size: 0.25 + (0.8 - each.waits) * 0.7, tone: toneOf(hueOf.foe, 1.4), much: 0.9 });
    if (each.kind === "big" && each.does === "aim") glows.push({ at: [each.x, each.y - 0.35, 1.1], size: 0.5 + (0.9 - each.waits) * 1.1, tone: toneOf(hueOf.foe, 1.4), much: 0.9 });
  }
  items.push(...bolts(fight.shots.map((shot) => boltOf(shot, time))));
  for (const { x, y, arm, large } of fight.shots) glows.push({ at: [x, y, 0.1], size: arm === "foe" ? 0.75 : large ? 0.95 : 0.5, tone: toneOf(hueOf[arm]), much: 0.55 });
  const gems = fight.loot.filter(({ kind }) => kind === "crystal");
  if (gems.length) for (let from = 0; from < gems.length; from += 20) items.push({ shape: "gems", parts: Array.from({ length: 20 }, (_, each) => (gems[from + each] ? turned(at(gems[from + each].x, gems[from + each].y, 0.2), "y", time * 5 + each) : NOWHERE)) });
  for (const { kind, x, y, age } of fight.loot) {
    glows.push({ at: [x, y, 0.1], size: kind === "crystal" ? 0.55 : 0.95, tone: kind === "crystal" ? [0.12, 0.85, 0.8] : kind === "heart" ? [1, 0.25, 0.22] : [1, 0.75, 0.25], much: 0.3 });
    if (kind !== "crystal") items.push({ shape: kind, parts: [grown(turned(at(x, y + 0.06 * Math.sin(time * 3), 0.2), "y", Math.sin(time * 1.6) * 0.8), Math.min(1.25, 0.4 + age * 3))] });
  }
  if (made.bot) {
    const { x, y } = fight.bot;
    const floats = turned(turned(at(x, y, 0.25), "y", you.face * 0.7), "z", 0.08 * Math.sin(time * 2));
    items.push({ shape: "bot", parts: [floats, turned(floats, "y", time * 26)] });
  }
  // Nothing can touch you: that's a thing you can see.
  const star = fight.power?.kind === "star";
  if (star || (you.safe > 0.4 && fight.out <= 0)) clear.push({ shape: "drop", parts: [grown(at(you.x, you.y + 0.12, 0), 1.02 + 0.03 * Math.sin(time * 6), 1.24, 1.02)] });
  if (star) glows.push({ at: [you.x, you.y + 0.1, 0.4], size: 1.9, tone: [1, 0.72, 0.2], much: 0.4 });
  if (fight.power?.kind === "quick") glows.push({ at: placed(body[6], [0, -0.7, 0.05]), size: 0.5, tone: [1, 0.85, 0.2], much: 0.5 });
}

/** Your arm, held out where you point, and as far up as it's come. The rest of you goes on with what it was doing. */
export function points(body: Mat[], { fight }: Trip) {
  if (fight.up < 0.02) return;
  const [arm, size] = [body[5], Math.hypot(body[5][0], body[5][1], body[5][2])];
  const from: Vec = [arm[12], arm[13], arm[14]];
  const hangs = unit([-arm[4], -arm[5], -arm[6]]);
  // Kicked back a little by every shot.
  const kick = Math.min(0.12, fight.cool * 0.5);
  const goal = unit([Math.cos(fight.aim + kick * Math.sign(Math.cos(fight.aim))), Math.sin(fight.aim + kick * Math.sign(Math.cos(fight.aim))), -from[2] * 0.35]);
  const way = unit(blend(hangs, goal, fight.up));
  const next = grown(towards(from, [from[0] - way[0], from[1] - way[1], from[2] - way[2]]), size);
  // With the sights up, whichever way it is.
  const upright = Math.cos(fight.aim) < 0 ? turned(next, "y", -Math.PI / 2) : turned(next, "y", Math.PI / 2);
  body[5] = upright;
  body[6] = moved(upright, 0, -0.29, 0);
}
