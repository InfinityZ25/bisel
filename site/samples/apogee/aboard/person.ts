import { at, grown, mix, moved, turned, type Mat, type Vec } from "./maths.js";
import { sculpt } from "./mesh.js";
import { PAINT as P } from "./paints.js";

/* You. Eleven pieces hung from each other, and the ways they can hang. Nobody has ever seen who's behind the visor. */

const BODY = { hips: 0, chest: 1, head: 2, armL: 3, handL: 4, armR: 5, handR: 6, legL: 7, footL: 8, legR: 9, footR: 10, many: 11 } as const;
/** A little smaller than it's drawn. */
const SIZE = 0.92;

export function buildPerson() {
  const it = sculpt();
  it.on(BODY.hips, P.suit).box([0, -0.02, 0], [0.38, 0.3, 0.29], 0.125, 5);
  it.in(P.rubber).box([0, 0.1, 0], [0.385, 0.05, 0.295], 0.024);
  it.in(P.metal).box([0, 0.1, 0.148], [0.09, 0.055, 0.02], 0.008);

  it.on(BODY.chest, P.suit).box([0, 0.29, 0], [0.5, 0.54, 0.34], 0.15, 6);
  it.in(P.enamel).box([0, 0.27, 0.185], [0.27, 0.2, 0.09], 0.028);
  it.in(P.red).box([-0.075, 0.31, 0.232], [0.045, 0.045, 0.02], 0.009);
  it.in(P.teal).box([0, 0.31, 0.232], [0.045, 0.045, 0.02], 0.009);
  it.in(P.yellow).box([0.075, 0.31, 0.232], [0.045, 0.045, 0.02], 0.009);
  it.in(P.sign).box([0, 0.232, 0.23], [0.2, 0.05, 0.012], 0.005);
  it.in(P.stripe).box([0.155, 0.42, 0.155], [0.1, 0.07, 0.03], 0.012);
  it.in(P.metal).ring([0, 0.55, 0], 0.178, 0.028, 32);
  // What you breathe, and what moves you: on your back.
  it.in(P.enamel).box([0, 0.3, -0.265], [0.5, 0.68, 0.25], 0.075, 5);
  it.in(P.stripe).box([0, 0.5, -0.27], [0.506, 0.07, 0.256], 0.03);
  it.in(P.rubber).box([0, -0.02, -0.28], [0.36, 0.1, 0.18], 0.03);
  for (const x of [-0.27, 0.27]) {
    it.in(P.metal).limb([x, 0.02, -0.27], [x * 1.12, -0.04, -0.27], 0.03, 0.045, 12).limb([x, 0.58, -0.27], [x * 1.12, 0.64, -0.27], 0.03, 0.045, 12);
    it.in(P.rubber).limb([x * 0.55, 0.12, 0.185], [x * 0.95, 0.06, -0.1], 0.02, 0.02, 10);
  }

  it.on(BODY.head, P.enamel).ball([0, 0.2, 0], [0.262, 0.268, 0.262], 40);
  it.in(P.visor).ball([0, 0.202, 0.082], [0.214, 0.178, 0.205], 40);
  it.in(P.rubber, turned(at(0, 0.202, 0.128), "x", Math.PI / 2)).ring([0, 0, 0], 0.202, 0.022, 40);
  for (const x of [-0.252, 0.252]) {
    it.in(P.metal, turned(at(x, 0.215, 0.02), "z", Math.PI / 2)).lathe([[0, -0.03], [0.058, -0.03], [0.066, -0.018], [0.066, 0.018], [0.058, 0.03], [0, 0.03]], { sides: 20 });
    it.in(P.enamel).box([x * 1.02, 0.31, 0.05], [0.07, 0.07, 0.11], 0.02);
    it.in(P.lamp).box([x * 1.02, 0.31, 0.105], [0.048, 0.048, 0.012], 0.005);
  }

  for (const [arm, hand, side] of [[BODY.armL, BODY.handL, -1], [BODY.armR, BODY.handR, 1]] as const) {
    it.on(arm, P.suit).ball([0, 0, 0], 0.118, 20).limb([0, -0.02, 0], [0, -0.27, 0], 0.106, 0.09);
    if (side > 0) it.in(P.stripe, at(0, -0.12, 0)).lathe([[0.1, -0.032], [0.107, -0.026], [0.108, 0.026], [0.101, 0.032]], { sides: 24 });
    it.on(hand, P.suit).ball([0, 0, 0], 0.092, 18).limb([0, -0.01, 0], [0, -0.2, 0], 0.091, 0.076);
    it.in(P.metal, at(0, -0.215, 0)).lathe([[0.07, -0.022], [0.083, -0.016], [0.083, 0.016], [0.07, 0.022]], { sides: 22 });
    it.in(P.rubber).ball([0, -0.3, 0.005], [0.062, 0.085, 0.078], 16).limb([side * -0.03, -0.27, 0.05], [side * -0.045, -0.33, 0.085], 0.026, 0.022, 10);
  }
  for (const [leg, foot] of [[BODY.legL, BODY.footL], [BODY.legR, BODY.footR]] as const) {
    it.on(leg, P.suit).ball([0, 0, 0], 0.128, 18).limb([0, -0.02, 0], [0, -0.36, 0], 0.126, 0.106);
    it.on(foot, P.suit).ball([0, 0, 0], 0.108, 18).limb([0, -0.02, 0], [0, -0.3, 0], 0.106, 0.092);
    it.in(P.rubber).box([0, -0.02, 0.095], [0.12, 0.14, 0.045], 0.02);
    it.in(P.suit).box([0, -0.375, 0.04], [0.185, 0.15, 0.31], 0.07, 4);
    it.in(P.rubber).box([0, -0.442, 0.042], [0.2, 0.055, 0.33], 0.022, 3).box([0, -0.33, 0.005], [0.2, 0.03, 0.2], 0.012);
  }
  return it.done();
}

/** Angles in radians. Forward and outward are more than nought, and so is a bent elbow or knee. */
export type Pose = { lean: number; bow: number; nod: number; look: number; armL: Vec; armR: Vec; legL: Vec; legR: Vec };
/* Arms and legs: how far forward, how far out, and how bent. */
const POSES = {
  stand: { lean: 0, bow: 0.02, nod: 0, look: 0, armL: [0.08, 0.2, 0.3], armR: [0.08, 0.2, 0.3], legL: [0, 0.05, 0.04], legR: [0, 0.05, 0.04] },
  drift: { lean: 0.12, bow: 0.12, nod: -0.05, look: 0, armL: [0.62, 0.5, 0.75], armR: [0.5, 0.62, 0.6], legL: [0.5, 0.16, 0.8], legR: [0.22, 0.12, 0.55] },
  /** Off to somewhere, one hand first. */
  fly: { lean: 0.75, bow: 0.05, nod: -0.55, look: 0, armL: [0.1, 0.35, 0.3], armR: [2.3, 0.15, 0.25], legL: [-0.12, 0.1, 0.3], legR: [-0.3, 0.12, 0.55] },
  leap: { lean: 0.06, bow: 0.06, nod: -0.12, look: 0, armL: [0.5, 1.25, 0.4], armR: [0.5, 1.25, 0.4], legL: [0.75, 0.14, 1.1], legR: [0.2, 0.14, 0.75] },
  fall: { lean: 0.05, bow: 0.1, nod: 0.12, look: 0, armL: [0.35, 0.95, 0.5], armR: [0.35, 0.95, 0.5], legL: [0.35, 0.16, 0.45], legR: [0.1, 0.16, 0.35] },
  crouch: { lean: 0.25, bow: 0.35, nod: -0.2, look: 0, armL: [0.5, 0.5, 0.6], armR: [0.5, 0.5, 0.6], legL: [0.85, 0.12, 1.25], legR: [0.7, 0.12, 1.15] },
  bend: { lean: 0.45, bow: 0.75, nod: 0.1, look: 0, armL: [1.15, 0.1, 0.1], armR: [1.35, 0.05, 0.05], legL: [0.95, 0.14, 1.15], legR: [0.55, 0.14, 1.05] },
  carry: { lean: 0.08, bow: 0.05, nod: 0.05, look: 0, armL: [1.2, -0.04, 0.35], armR: [1.2, -0.04, 0.35], legL: [0.3, 0.1, 0.5], legR: [0.15, 0.1, 0.4] },
  pull: { lean: 0.1, bow: -0.05, nod: -0.25, look: 0, armL: [1.75, 0.05, 0.15], armR: [1.85, 0.05, 0.1], legL: [0.35, 0.12, 0.6], legR: [0.05, 0.12, 0.4] },
  sit: { lean: 0, bow: 0.06, nod: 0.02, look: 0, armL: [0.75, 0.1, 0.75], armR: [0.95, 0.06, 0.5], legL: [1.42, 0.08, 1.35], legR: [1.42, 0.08, 1.35] },
  wave: { lean: 0, bow: 0, nod: -0.1, look: 0, armL: [0.15, 0.3, 0.35], armR: [0.1, 2.35, 0.35], legL: [0.05, 0.1, 0.1], legR: [0, 0.1, 0.1] },
  climb: { lean: 0.02, bow: 0.05, nod: -0.3, look: 0, armL: [2.2, 0.08, 0.5], armR: [1.5, 0.08, 0.9], legL: [1, 0.08, 1.35], legR: [0.25, 0.08, 0.35] },
} satisfies Record<string, Pose>;
export type PoseName = keyof typeof POSES;
export const poseOf = (name: PoseName): Pose => POSES[name] as Pose;

const each = (a: Vec, b: Vec, share: number): Vec => [mix(a[0], b[0], share), mix(a[1], b[1], share), mix(a[2], b[2], share)];
export const between = (a: Pose, b: Pose, share: number): Pose => ({
  lean: mix(a.lean, b.lean, share), bow: mix(a.bow, b.bow, share), nod: mix(a.nod, b.nod, share), look: mix(a.look, b.look, share),
  armL: each(a.armL, b.armL, share), armR: each(a.armR, b.armR, share), legL: each(a.legL, b.legL, share), legR: each(a.legR, b.legR, share),
});

/** Going along on foot, where there's hardly any weight: long steps, and a while in the air between them. `phase` goes once round for two steps. */
export function stride(phase: number, much: number): Pose {
  const swing = Math.sin(phase);
  const knee = (turn: number) => 0.18 + 0.75 * Math.max(0, Math.cos(turn)) ** 1.5;
  return between(poseOf("stand"), {
    lean: 0.2, bow: 0.1, nod: -0.1, look: swing * 0.08,
    armL: [-swing * 0.65 + 0.15, 0.28, 0.75], armR: [swing * 0.65 + 0.15, 0.28, 0.75],
    legL: [swing * 0.72 + 0.12, 0.05, knee(phase)], legR: [-swing * 0.72 + 0.12, 0.05, knee(phase + Math.PI)],
  }, much);
}

/** Every piece, from where the middle of you is. `face` is from -1, to the left, to 1. */
export function posePerson(where: Mat, face: number, turn: number, pose: Pose): Mat[] {
  const { PI } = Math;
  const parts: Mat[] = [];
  const hips = grown(turned(turned(turned(where, "z", turn), "y", face * PI * 0.3), "x", pose.lean), SIZE);
  parts[BODY.hips] = hips;
  const chest = turned(moved(hips, 0, 0.1, 0), "x", pose.bow);
  parts[BODY.chest] = chest;
  parts[BODY.head] = turned(turned(moved(chest, 0, 0.56, 0), "y", pose.look), "x", pose.nod);
  for (const [arm, hand, side, [forward, out, bent]] of [[BODY.armL, BODY.handL, -1, pose.armL], [BODY.armR, BODY.handR, 1, pose.armR]] as const) {
    parts[arm] = turned(turned(moved(chest, side * 0.305, 0.45, 0), "z", side * out), "x", -forward);
    parts[hand] = turned(moved(parts[arm], 0, -0.29, 0), "x", -bent);
  }
  for (const [leg, foot, side, [forward, out, bent]] of [[BODY.legL, BODY.footL, -1, pose.legL], [BODY.legR, BODY.footR, 1, pose.legR]] as const) {
    parts[leg] = turned(turned(moved(hips, side * 0.115, -0.1, 0), "z", side * out), "x", -forward);
    parts[foot] = turned(moved(parts[leg], 0, -0.38, 0), "x", bent);
  }
  return parts;
}
/** Where what you're holding is. */
export const inHand = (parts: Mat[]) => parts[BODY.chest];
export const feet = (parts: Mat[]) => [parts[BODY.footL], parts[BODY.footR]] as const;
