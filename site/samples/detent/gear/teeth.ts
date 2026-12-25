/* A strain wave gear, as it really works: how its teeth are cut, and where a cam puts them. */
import { TURN, rad } from "../gl/matrix.js";
import type { Spot } from "../gl/shape.js";

/**
 * The cup has two teeth fewer than the ring. Teeth of one size on both means the
 * cup is smaller by exactly one module all round, and that's how far it has to
 * be pushed out to reach.
 */
export const GEAR = { cup: 60, ring: 62, module: 2, push: 2 };
export const RATIO = GEAR.cup / (GEAR.ring - GEAR.cup);
export const PITCH = { cup: (GEAR.cup * GEAR.module) / 2, ring: (GEAR.ring * GEAR.module) / 2 };
/** A tooth, from its middle outwards: how wide it is where the pitch line crosses it, and how its flanks lean. */
const TOOTH = { half: 1.44, lean: 0.53, tip: 1.5, root: 1.9 };
const TIP = TOOTH.half - TOOTH.lean * TOOTH.tip;
const FOOT = TOOTH.half + TOOTH.lean * TOOTH.root;
/** Which way the machine looks before it's turned: at whoever's in front of it. */
export const HOME = rad(40);

/** The turn of what comes out for a turn of the crank: back, and thirty times less. */
export const outputOf = (input: number) => -input / RATIO;

/** Every tooth of the cup where the bent wall carries it. The wall bends, and doesn't stretch. */
export function cupTeeth(input: number, much: number, out = outputOf(input), from = HOME): Spot[] {
  return Array.from({ length: GEAR.cup }, (_, tooth) => {
    const at = from + out + (tooth / GEAR.cup) * TURN;
    const wave = 2 * (at - from - input);
    const [u, v] = [much * Math.cos(wave), (-much / 2) * Math.sin(wave)];
    const tilt = (((3 * much) / 2) * Math.sin(wave)) / PITCH.cup;
    const [er, et] = [[Math.cos(at), Math.sin(at)], [-Math.sin(at), Math.cos(at)]];
    const [x, y] = [(PITCH.cup + u) * er[0] + v * et[0], (PITCH.cup + u) * er[1] + v * et[1]];
    const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
    const n = [c * er[0] + s * et[0], c * er[1] + s * et[1]];
    const put = (h: number, w: number): Spot => [x + n[0] * h - n[1] * w, y + n[1] * h + n[0] * w];
    return [put(-TOOTH.root, -FOOT), put(TOOTH.tip, -TIP), put(TOOTH.tip, TIP), put(-TOOTH.root, FOOT)];
  }).flat();
}

/** The ring's teeth point inwards and never move. */
export function ringTeeth(): Spot[] {
  return Array.from({ length: GEAR.ring }, (_, gap) => {
    const at = HOME + ((gap + 0.5) / GEAR.ring) * TURN;
    const put = (h: number, w: number): Spot => [(PITCH.ring + h) * Math.cos(at) - w * Math.sin(at), (PITCH.ring + h) * Math.sin(at) + w * Math.cos(at)];
    return [put(TOOTH.root, -FOOT), put(-TOOTH.tip, -TIP), put(-TOOTH.tip, TIP), put(TOOTH.root, FOOT)];
  }).flat();
}

/** How many of the cup's teeth are in the ring's gaps, at both ends of the cam. */
export function meshing(much: number) {
  if (much < GEAR.push * 0.98) return 0;
  // A tooth has let go once its tip is clear of the tips it passes between.
  const clear = PITCH.ring - TOOTH.tip - PITCH.cup - TOOTH.tip;
  const half = Math.acos(Math.max(-1, Math.min(1, clear / much))) / 2;
  return Math.round(((4 * half) / TURN) * GEAR.cup);
}
