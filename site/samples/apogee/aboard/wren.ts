import { at, moved, times, turned, type Mat, type Vec } from "./maths.js";
import { sculpt } from "./mesh.js";
import { PAINT as P } from "./paints.js";
import { BELL, CEILING, CORD, FLOOR, HATCH, PORTS, SEAT, SKIN, TAP, WING, skinAt } from "./shape.js";

/* Wren herself: a cabin with a wall you could put your thumb through, a tank in gold foil, an engine, four legs that fold up along her sides, and two wings. */

/** What of her moves by itself. */
export const PART = { hull: 0, lower: 1, door: 2, left: 3, right: 7, legs: 11, dish: 15, picture: 16, many: 17 } as const;
/** Where a leg hangs, and its foot from there. */
export const LEG = { out: 3.16, high: -3.3, foot: [1.95, -4.02] as const, folded: 2.46 };
const inner = (high: number) => skinAt(high) - 0.2;
/** Against the wall, looking in: from straight at us round to the right. */
const wall = (turn: number, high: number, off = 0): Mat => {
  const far = inner(high) - off;
  return turned(at(Math.sin(turn) * far, high, Math.cos(turn) * far), "y", turn + Math.PI);
};

export function buildWren() {
  const it = sculpt();
  const { PI } = Math;
  const half = PI / 2;

  // Her skin, and the padding inside it.
  it.on(PART.hull, P.hull).lathe(SKIN, { sides: 96 });
  const rows = Array.from({ length: 13 }, (_, row) => FLOOR + ((CEILING - FLOOR) * row) / 12);
  it.in(P.quilt).lathe(rows.map((high) => [inner(high), high] as const), { sides: 96, inside: true });
  // The face of the cut, on both sides: from the padding to the skin.
  it.in(P.cut);
  for (const side of [-1, 1]) {
    const line = rows.map((high) => [it.point([side * inner(high), high, 0], [0, 0, 1], 0), it.point([side * skinAt(high), high, 0], [0, 0, 1], 255)]);
    line.slice(1).forEach(([near, far], row) => (side > 0 ? it.four(line[row][0], line[row][1], far, near) : it.four(line[row][1], line[row][0], near, far)));
  }
  it.in(P.metal).lathe([[0.86, 4.7], [0.92, 4.74], [0.92, 4.98], [0.78, 5.04], [0.7, 4.98], [0.66, 4.86], [0, 4.86]]);
  for (const { turn, high, wide } of PORTS) {
    const from = skinAt(high);
    const rim = turned(turned(at(Math.sin(turn) * (from - 0.03), high, Math.cos(turn) * (from - 0.03)), "y", turn), "x", half);
    it.in(P.metal, rim).ring([0, 0, 0], wide + 0.045, 0.06);
    // As deep as the wall is thick, and a little proud of the padding.
    const deep = turned(turned(at(Math.sin(turn) * (inner(high) - 0.1), high, Math.cos(turn) * (inner(high) - 0.1)), "y", turn), "x", half);
    it.in(P.metal, deep).ring([0, 0, 0], wide + 0.05, 0.055, 56);
    it.in(P.enamel, deep).lathe([[wide + 0.01, -0.02], [wide + 0.01, 0.3]], { sides: 56, inside: true }).lathe([[wide + 0.1, 0.18], [wide + 0.1, 0]], { sides: 56, inside: true });
  }

  // The floor and the ceiling, with a round lamp in it.
  it.in(P.panel).lid(FLOOR, 2.95, 72).lathe([[0, CEILING], [2.74, CEILING]], { sides: 72 });
  it.in(P.lamp).lathe([[1.02, CEILING - 0.05], [1.36, CEILING - 0.05]], { sides: 60 });
  it.in(P.metal).ring([0, CEILING - 0.03, 0], 1, 0.035).ring([0, CEILING - 0.03, 0], 1.38, 0.035);
  for (const turn of [PI - 1.18, PI + 1.18]) it.in(P.lamp, wall(turn, 0.75, 0.05)).box([0, 0, 0], [0.09, 1.7, 0.07], 0.03);

  // What you fly her with: a chair, a desk, and a stick with a red knob.
  const { x, y } = SEAT;
  it.in(P.metal, at(x + 0.02, 0, -0.1)).limb([0, FLOOR, 0], [0, y - 0.5, 0], 0.07).lathe([[0.32, FLOOR + 0.02], [0.3, FLOOR + 0.05], [0, FLOOR + 0.06]], { sides: 30 });
  it.in(P.cloth).box([x - 0.02, y - 0.42, -0.1], [0.66, 0.16, 0.66], 0.07).box([x + 0.36, y + 0.12, -0.1], [0.16, 1.12, 0.6], 0.07).box([x + 0.34, y + 0.82, -0.1], [0.15, 0.26, 0.4], 0.07);
  it.in(P.panel).box([-2.52, -2.02, -0.25], [0.5, 1.16, 1.3], 0.07).box([-2.34, -1.38, -0.25], [0.62, 0.14, 1.35], 0.05);
  it.in(P.sign, turned(at(-2.52, -1.02, -0.3), "z", -0.34)).box([0, 0, 0], [0.06, 0.62, 1.05], 0.02);
  it.in(P.metal).limb([-2.18, -1.34, 0.12], [-2.1, -1.04, 0.12], 0.025);
  it.in(P.red).ball([-2.09, -1, 0.12], 0.07);
  // And two screens on the wall beside it, for whoever's looking in.
  for (const [turn, high] of [[PI + 0.86, -0.62], [PI + 0.86, -1.24]] as const) {
    it.in(P.panel, wall(turn, high, 0.08)).box([0, 0, 0], [0.82, 0.56, 0.1], 0.04);
    it.in(P.sign, wall(turn, high, 0.14)).sheet([[-0.35, -0.21, 0], [0.35, -0.21, 0], [0.35, 0.21, 0], [-0.35, 0.21, 0]], [0, 0, 1]);
  }

  // Lockers under the big window with a cushion on them, and something green.
  for (const across of [-0.78, 0, 0.78]) it.in(P.enamel).box([across, -2.2, -2.32], [0.74, 0.76, 0.7], 0.05);
  for (const across of [-0.78, 0, 0.78]) it.in(P.yellow).limb([across - 0.12, -2.1, -1.94], [across + 0.12, -2.1, -1.94], 0.022, 0.022, 10);
  it.in(P.cloth).box([0, -1.76, -2.3], [2.36, 0.14, 0.72], 0.06);
  it.in(P.teal, at(-0.78, -1.68, -2.3)).lathe([[0.1, 0], [0.15, 0.02], [0.18, 0.24], [0.15, 0.25], [0.13, 0.2], [0, 0.2]], { sides: 28 });
  it.in(P.leaf);
  for (let leaf = 0; leaf < 11; leaf += 1) {
    const [round, up] = [leaf * 2.4, 0.16 + 0.03 * leaf];
    const tip: Vec = [-0.78 + Math.sin(round) * (0.2 - leaf * 0.012), -1.44 + up + 0.06 * (leaf % 3), -2.3 + Math.cos(round) * (0.2 - leaf * 0.012)];
    it.limb([-0.78, -1.47, -2.3], tip, 0.012, 0.01, 6).ball(tip, [0.085, 0.045, 0.085], 10);
  }
  // Where you sleep: on the wall, standing up, tied in.
  it.in(P.cloth, turned(at(1.62, -1.02, -2.28), "y", -0.6)).box([0, 0, 0], [0.62, 1.5, 0.3], 0.14).box([0, 0.86, 0], [0.5, 0.3, 0.2], 0.09);
  it.in(P.metal, turned(at(1.62, -1.02, -2.28), "y", -0.6)).box([0, 0.3, 0.02], [0.66, 0.05, 0.3], 0.02).box([0, -0.3, 0.02], [0.66, 0.05, 0.3], 0.02);
  // Rails, to pull yourself along by.
  const rail = (from: Vec, to: Vec) => void it.in(P.yellow).limb(from, to, 0.028, 0.028, 12);
  rail([-0.7, -0.2, -2.74], [0.7, -0.2, -2.74]);
  rail([-1.5, 2.05, -2.2], [1.5, 2.05, -2.2]);
  rail([2.62, -0.15, -1], [2.62, 0.75, -1]);
  // The tap, on its own arm.
  it.in(P.metal).limb([TAP.x, TAP.y + 0.05, -2.84], [TAP.x, TAP.y + 0.05, -2.45], 0.05).limb([TAP.x, TAP.y + 0.05, -2.45], [TAP.x, TAP.y - 0.1, -2.38], 0.035);
  it.in(P.teal).box([TAP.x, TAP.y + 0.16, -2.68], [0.2, 0.2, 0.16], 0.04);
  // Where the bell hangs from.
  it.in(P.metal).limb([CORD.x, CEILING, 0], [CORD.x, CEILING - 0.06, 0], 0.05);

  // Outside: what steers her, and a rod for the radio.
  for (const side of [-1, 1]) {
    for (const front of [-1, 1]) {
      const [out, deep] = [side * 2.22, front * 2.1];
      it.in(P.enamel).box([out, 2.62, deep], [0.36, 0.36, 0.36], 0.08);
      it.in(P.metal);
      for (const [dx, dy] of [[side, 0], [0, 1], [0, -1]]) it.limb([out + dx * 0.16, 2.62 + dy * 0.16, deep], [out + dx * 0.32, 2.62 + dy * 0.32, deep], 0.04, 0.075, 12);
    }
  }
  it.in(P.metal).limb([1.35, 4.35, 0.2], [1.75, 6.1, 0.2], 0.022, 0.01, 8).ball([1.75, 6.12, 0.2], 0.05, 12);

  // Under the cabin, what takes the heat when there's nothing else left of her.
  it.in(P.shield).lathe([[0, -3.32], [1, -3.27], [1.9, -3.14], [2.7, -2.96], [3.06, -2.82]], { sides: 72 });

  // The half that stays behind: the tank, the engine, and the way down.
  it.on(PART.lower, P.foil).lathe([[0.9, -5.02], [1.9, -4.98], [2.5, -4.78], [2.86, -4.4], [2.98, -3.9], [3, -3.3], [2.98, -3.02]], { sides: 72 });
  it.in(P.metal).lathe([[2.98, -3.04], [3.1, -3.02], [3.1, -2.84], [2.9, -2.82]], { sides: 72 }).lathe([[2.99, -4.02], [3.05, -4], [3.05, -3.9], [2.99, -3.88]], { sides: 72 });
  const bell = [[BELL.wide, BELL.foot], [1.04, -6.1], [0.88, -5.72], [0.64, -5.32], [0.42, -5.02]] as const;
  it.in(P.bell).lathe(bell, { sides: 48 }).lathe(bell, { sides: 48, inside: true });
  it.in(P.metal).ring([0, BELL.foot, 0], BELL.wide, 0.035).ring([0, -5.3, 0], 0.66, 0.05);
  for (const z of [-0.24, 0.24]) it.in(P.enamel).limb([3.14, -2.75, z], [3.62, -7.05, z], 0.035, 0.035, 10);
  for (let rung = 0; rung < 11; rung += 1) it.limb([3.18 + rung * 0.0435, -3.05 - rung * 0.39, -0.24], [3.18 + rung * 0.0435, -3.05 - rung * 0.39, 0.24], 0.026, 0.026, 8);

  // What holds the wings goes when they do.
  for (const side of [-1, 1]) it.in(P.metal).limb([side * 3.1, WING.high, 0], [side * WING.root, WING.high, 0], 0.085).box([side * 3.3, WING.high, 0], [0.3, 0.5, 0.5], 0.06).box([side * WING.root, WING.high, 0], [0.16, 1.1, 0.18], 0.05);

  // The door, hung at the back, so that it opens away from us.
  it.on(PART.door, P.enamel).box([0.02, 0, HATCH.wide / 2], [0.17, HATCH.high - 0.05, HATCH.wide - 0.05], 0.075);
  it.in(P.stripe).box([0.05, 0.55, HATCH.wide / 2], [0.15, 0.12, HATCH.wide - 0.04], 0.03);
  it.in(P.yellow).limb([0.17, -0.35, HATCH.wide - 0.28], [0.17, 0.2, HATCH.wide - 0.28], 0.03).limb([-0.14, -0.35, HATCH.wide - 0.28], [-0.14, 0.2, HATCH.wide - 0.28], 0.03);

  // Each piece of a wing: cells to the sun, and a frame round them.
  for (let piece = 0; piece < WING.many * 2; piece += 1) {
    const [wide, tall] = [WING.each, WING.tall];
    it.on(PART.left + piece, P.metal).box([wide / 2, 0, -0.012], [wide - 0.03, tall, 0.045], 0.02, 2);
    it.in(P.cells).sheet([[0.07, -tall / 2 + 0.05, 0.016], [wide - 0.07, -tall / 2 + 0.05, 0.016], [wide - 0.07, tall / 2 - 0.05, 0.016], [0.07, tall / 2 - 0.05, 0.016]], [0, 0, 1]);
    it.in(P.foil).sheet([[wide - 0.07, -tall / 2 + 0.05, -0.04], [0.07, -tall / 2 + 0.05, -0.04], [0.07, tall / 2 - 0.05, -0.04], [wide - 0.07, tall / 2 - 0.05, -0.04]], [0, 0, -1]);
    for (const high of [-0.8, 0.8]) it.in(P.metal).limb([0, high - 0.12, 0], [0, high + 0.12, 0], 0.035, 0.035, 10);
  }

  // Four legs, all alike.
  for (let leg = 0; leg < 4; leg += 1) {
    const [out, down] = LEG.foot;
    it.on(PART.legs + leg, P.metal).limb([0, 0, 0], [out * 0.62, down * 0.62, 0], 0.115, 0.1).limb([out * 0.55, down * 0.55, 0], [out, down, 0], 0.07, 0.07);
    for (const z of [-0.42, 0.42]) it.limb([-0.1, -0.7, z], [out * 0.6, down * 0.6, 0], 0.045, 0.045, 10);
    it.in(P.foil).limb([out * 0.12, down * 0.12, 0], [out * 0.5, down * 0.5, 0], 0.15, 0.135);
    it.in(P.metal, at(out, down - 0.08, 0)).lathe([[0, -0.02], [0.4, 0], [0.5, 0.05], [0.5, 0.09], [0.3, 0.13], [0.1, 0.18], [0, 0.19]], { sides: 30 });
  }

  // The dish that talks to home.
  it.on(PART.dish, P.metal).limb([0, -0.75, 0], [0, 0, 0], 0.045, 0.045, 12);
  const bowl = [[0.03, 0], [0.24, 0.05], [0.44, 0.16], [0.58, 0.31]] as const;
  it.in(P.enamel).lathe(bowl, { sides: 40 }).lathe(bowl, { sides: 40, inside: true });
  it.in(P.metal).limb([0, 0, 0], [0, 0.4, 0], 0.018, 0.018, 8).ball([0, 0.42, 0], 0.05, 12);

  it.on(PART.picture, P.picture).sheet([[-0.26, -0.2, 0], [0.26, -0.2, 0], [0.26, 0.2, 0], [-0.26, 0.2, 0]], [0, 0, 1]);
  return it.done();
}

/** The glass in her windows. */
export function buildPanes() {
  const it = sculpt();
  for (const { turn, high, wide } of PORTS) {
    const far = skinAt(high) - 0.08;
    it.on(0, P.glass, turned(turned(at(Math.sin(turn) * far, high, Math.cos(turn) * far), "y", turn), "x", Math.PI / 2)).lathe([[wide + 0.02, 0], [wide * 0.5, 0.012], [0, 0.015]], { sides: 36 });
  }
  return it.done();
}

/** Where the drawing hangs. */
const PICTURE = wall(Math.PI - 0.36, 1.78, 0.03);

/** Each part of her, for how she stands and what's open. */
export function poseWren(where: Mat, { door, left, right, legs, lower, dish }: { /** From shut to open, 0 to 1. */ door: number; /** How far each piece of each wing has opened. */ left: readonly number[]; right: readonly number[]; legs: number; /** How far the lower half has dropped away, in metres. */ lower: number; dish: number }): Mat[] {
  const parts: Mat[] = Array.from({ length: PART.many }, () => where);
  const under = moved(where, 0, -lower, 0);
  parts[PART.lower] = under;
  parts[PART.door] = turned(moved(where, HATCH.x - 0.06, HATCH.y, -HATCH.wide / 2), "y", door * 1.9);
  for (const [first, side, open] of [[PART.left, -1, left], [PART.right, 1, right]] as const) {
    let hinge = moved(under, side * (WING.root + 0.09), WING.high, 0);
    if (side < 0) hinge = turned(hinge, "z", Math.PI);
    open.forEach((much, piece) => {
      // Folded, they lie on each other like a map.
      const lean = (piece % 2 ? -1 : 1) * (1 - much) * 1.5;
      const own = turned(hinge, "y", lean);
      parts[first + piece] = own;
      const tip = moved(own, WING.each, 0, 0);
      hinge = hinge.slice();
      hinge.set(tip.subarray(12, 15), 12);
    });
  }
  for (let leg = 0; leg < 4; leg += 1) parts[PART.legs + leg] = turned(moved(turned(under, "y", Math.PI / 4 + (leg * Math.PI) / 2), LEG.out, LEG.high, 0), "z", (1 - legs) * LEG.folded);
  parts[PART.dish] = turned(turned(moved(where, -1.95, 4.35, 0.3), "z", 0.5 + dish * 0.2), "x", 0.35);
  parts[PART.picture] = times(where, PICTURE);
  return parts;
}
