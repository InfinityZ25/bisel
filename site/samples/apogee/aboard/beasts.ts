import { at, cross, minus, turned, unit, type Vec } from "./maths.js";
import { sculpt, type Mesh, type Sculptor } from "./mesh.js";
import { PAINT as P } from "./paints.js";

/*
 * Who's out there, and what there is to see them off with. Each of them is a
 * metre wide until it's told otherwise, all jelly, and mostly eyes: nobody who's
 * six has to look at anything here through their fingers.
 */

/** Jelly of that colour, from 0 to 1. */
const jelly = (mesh: Mesh, hue: number): Mesh => {
  for (let row = 0; row < mesh.kinds.length; row += 4) if (mesh.kinds[row + 1] === P.slime) mesh.kinds[row + 2] = Math.round(hue * 255);
  return mesh;
};
/** An eye, all white, and what it looks with, and the light in that. */
const eye = (it: Sculptor, [x, y, z]: Vec, size: number, look = 0) => {
  it.in(P.enamel).ball([x, y, z], [size, size * 1.18, size * 0.6], 18);
  it.in(P.rubber).ball([x + look * size, y - size * 0.05, z + size * 0.4], [size * 0.55, size * 0.7, size * 0.32], 16);
  it.in(P.enamel).ball([x + look * size + size * 0.2, y + size * 0.3, z + size * 0.68], size * 0.16, 8);
};

/** Drifts. Its skirt is in three pieces, and each swings by itself. */
export function buildBob(hue: number): Mesh {
  const it = sculpt();
  it.on(0, P.slime).ball([0, 0.08, 0], [0.5, 0.44, 0.45], 28);
  eye(it, [-0.17, 0.12, 0.37], 0.125, 0.16);
  eye(it, [0.17, 0.12, 0.37], 0.125, 0.16);
  it.in(P.rubber).ball([0.02, -0.08, 0.425], [0.055, 0.035, 0.03], 12);
  for (let each = 0; each < 6; each += 1) {
    const turn = (each / 6) * Math.PI * 2 + 0.3;
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    it.on(1 + (each % 3), P.slime).limb([0.3 * s, -0.14, 0.28 * c], [0.34 * s, -0.42, 0.32 * c], 0.13, 0.07, 10);
  }
  return jelly(it.done(), hue);
}
/** Sits, thinks about it, and jumps. The feet are parts of their own. */
export function buildHop(hue: number): Mesh {
  const it = sculpt();
  it.on(0, P.slime).ball([0, 0, 0], [0.5, 0.36, 0.44], 28);
  for (const side of [-1, 1]) {
    it.in(P.slime).limb([side * 0.19, 0.2, 0.1], [side * 0.23, 0.46, 0.14], 0.1, 0.13, 12);
    eye(it, [side * 0.23, 0.5, 0.22], 0.125, 0.12);
  }
  // As wide as it'll go, and pleased.
  for (let each = 0; each < 7; each += 1) {
    const x = (each - 3) / 3;
    it.in(P.rubber).ball([x * 0.22, -0.06 + 0.06 * x * x, 0.43 - 0.05 * x * x], [0.045, 0.022, 0.02], 8);
  }
  for (const [part, side] of [[1, -1], [2, 1]] as const) it.on(part, P.slime).ball([side * 0.3, -0.34, 0.12], [0.19, 0.09, 0.26], 14).ball([side * 0.42, -0.18, -0.02], [0.12, 0.2, 0.18], 12);
  return jelly(it.done(), hue);
}
/** Flies, badly parked. What goes round it is a part of its own, and so is whoever's in it. */
export function buildDish(hue: number): Mesh {
  const it = sculpt();
  it.on(0, P.metal).lathe([[0, -0.2], [0.14, -0.2], [0.2, -0.14], [0.42, -0.06], [0.5, 0], [0.42, 0.05], [0.26, 0.1], [0.24, 0.14]], { sides: 40 });
  it.in(P.stripe).ring([0, 0.085, 0], 0.3, 0.026, 36);
  it.in(P.rubber).lathe([[0, -0.24], [0.1, -0.24], [0.14, -0.19]], { sides: 24 });
  it.on(1, P.lamp);
  for (let each = 0; each < 9; each += 1) {
    const turn = (each / 9) * Math.PI * 2;
    it.in(each % 3 ? P.lamp : P.red).ball([0.435 * Math.sin(turn), -0.015, 0.435 * Math.cos(turn)], [0.036, 0.03, 0.036], 10);
  }
  it.on(2, P.slime).ball([0, 0.2, 0], [0.2, 0.2, 0.19], 22);
  eye(it, [0, 0.24, 0.155], 0.1, 0.12);
  it.in(P.slime).limb([-0.08, 0.36, 0], [-0.14, 0.5, 0], 0.022, 0.018, 8).ball([-0.14, 0.52, 0], 0.042, 10).limb([0.08, 0.36, 0], [0.14, 0.5, 0], 0.022, 0.018, 8).ball([0.14, 0.52, 0], 0.042, 10);
  return jelly(it.done(), hue);
}
/** Holds its breath. There's more than one of them in there. */
export function buildPuff(hue: number): Mesh {
  const it = sculpt();
  it.on(0, P.slime).ball([0, 0, 0], [0.48, 0.45, 0.46], 32);
  for (let each = 0; each < 26; each += 1) {
    const high = 1 - (2 * (each + 0.5)) / 26;
    const [turn, wide] = [each * 2.4, Math.sqrt(1 - high * high)];
    const way: Vec = [wide * Math.sin(turn), high, wide * Math.cos(turn)];
    // None where it looks out.
    if (way[2] > 0.62 && Math.abs(way[1]) < 0.62) continue;
    it.in(P.slime).limb([way[0] * 0.44, way[1] * 0.42, way[2] * 0.43], [way[0] * 0.58, way[1] * 0.55, way[2] * 0.56], 0.05, 0.016, 8);
  }
  eye(it, [-0.2, 0.09, 0.38], 0.105, 0.1);
  eye(it, [0.2, 0.09, 0.38], 0.105, 0.1);
  it.in(P.cloth, turned(at(0, -0.11, 0.44), "x", Math.PI / 2)).ring([0, 0, 0], 0.055, 0.026, 16);
  for (const [part, side] of [[1, -1], [2, 1]] as const) it.on(part, P.slime).ball([side * 0.54, 0, 0], [0.13, 0.09, 0.05], 12);
  return jelly(it.done(), hue);
}
/** Very large, one eye, and a hat. Its arms, what it looks with and the hat are each a part. */
export function buildBig(hue: number): Mesh {
  const it = sculpt();
  it.on(0, P.slime).ball([0, -0.04, 0], [0.5, 0.45, 0.45], 40).ball([0, -0.3, 0.02], [0.45, 0.2, 0.41], 28);
  for (let each = 0; each < 7; each += 1) {
    const turn = (each / 7) * Math.PI * 2 + 0.2;
    it.in(P.slime).ball([0.36 * Math.sin(turn), -0.42, 0.32 * Math.cos(turn)], [0.13, 0.08, 0.13], 12);
  }
  it.in(P.enamel).ball([0, 0.1, 0.33], [0.19, 0.2, 0.14], 26);
  // Four teeth, none of them sharp.
  it.in(P.rubber).ball([0, -0.19, 0.4], [0.17, 0.065, 0.05], 18);
  for (const x of [-0.09, -0.03, 0.035, 0.095]) it.in(P.enamel).box([x, -0.165, 0.436], [0.042, 0.05, 0.03], 0.01);
  for (const [x, y, size] of [[-0.3, 0.22, 0.05], [0.33, 0.12, 0.04], [-0.38, 0.02, 0.035], [0.28, 0.27, 0.03]] as const) it.in(P.crystal).ball([x, y, Math.sqrt(Math.max(0, 0.19 - x * x * 0.8 - y * y)) + 0.01], [size, size, size * 0.4], 12);
  for (const [part, side] of [[1, -1], [2, 1]] as const) it.on(part, P.slime).limb([0, 0, 0], [side * 0.2, -0.12, 0.08], 0.075, 0.06, 12).ball([side * 0.24, -0.15, 0.1], 0.085, 14);
  it.on(3, P.rubber).ball([0, 0, 0], [0.09, 0.105, 0.05], 20).in(P.enamel).ball([0.032, 0.045, 0.04], 0.024, 10);
  it.on(4, P.rubber).lathe([[0, 0], [0.24, 0], [0.25, 0.012], [0.24, 0.024], [0.145, 0.03], [0.14, 0.19], [0.12, 0.215], [0, 0.22]], { sides: 32 });
  it.in(P.stripe).lathe([[0.147, 0.03], [0.15, 0.034], [0.149, 0.07], [0.146, 0.075]], { sides: 32 });
  return jelly(it.done(), hue);
}
/** Where each of its parts is fixed. */
export const BIG = { arm: { x: 0.44, y: 0, z: 0.1 }, look: { x: 0.03, y: 0.1, z: 0.435 }, hat: { x: -0.08, y: 0.37, z: 0 } };

/** Like something out of a very good toyshop. It points down, as the arm does that it hangs from. */
export function buildGun(): Mesh {
  const it = sculpt();
  it.on(0, P.enamel).box([0, -0.36, 0.05], [0.12, 0.3, 0.15], 0.045, 4);
  it.in(P.rubber).limb([0, -0.3, 0], [0, -0.27, -0.09], 0.04, 0.045, 10);
  it.in(P.stripe).box([0, -0.27, 0.075], [0.13, 0.05, 0.16], 0.022);
  it.in(P.teal).limb([0, -0.48, 0.05], [0, -0.62, 0.05], 0.05, 0.042, 16);
  for (const [high, wide] of [[-0.53, 0.085], [-0.585, 0.073], [-0.64, 0.062]] as const) it.in(P.metal).ring([0, high, 0.05], wide, 0.014, 20);
  it.in(P.brass).ball([0, -0.68, 0.05], 0.036, 14);
  it.in(P.crystal).ball([0, -0.38, 0.14], [0.034, 0.075, 0.034], 14);
  return it.done();
}
/** It flies along. What goes round over it is a part of its own. */
export function buildBot(): Mesh {
  const it = sculpt();
  it.on(0, P.enamel).ball([0, 0, 0], [0.17, 0.15, 0.16], 22);
  it.in(P.visor).ball([0.02, 0.015, 0.075], [0.12, 0.085, 0.1], 18);
  it.in(P.stripe).ring([0, -0.045, 0], 0.158, 0.014, 26);
  it.in(P.teal).limb([0, -0.1, 0.06], [0, -0.13, 0.17], 0.026, 0.02, 10);
  it.in(P.metal).limb([0, 0.14, 0], [0, 0.22, 0], 0.012, 0.012, 8);
  it.on(1, P.rubber).box([0, 0.225, 0], [0.42, 0.012, 0.045], 0.005, 2);
  return it.done();
}
export function buildHeart(): Mesh {
  const it = sculpt();
  it.on(0, P.red).limb([-0.012, -0.2, 0], [-0.115, 0.06, 0], 0.035, 0.135, 18).limb([0.012, -0.2, 0], [0.115, 0.06, 0], 0.035, 0.135, 18);
  it.in(P.enamel).ball([-0.15, 0.11, 0.105], [0.035, 0.022, 0.02], 10);
  return it.done();
}
/** Flat, with corners, and as thick as it's told: from the middle to each corner and round. */
function cutOut(it: Sculptor, corners: readonly (readonly [number, number])[], thick: number) {
  corners.forEach(([x, y], index) => {
    const [nx, ny] = corners[(index + 1) % corners.length];
    for (const side of [1, -1]) {
      const [a, b, c]: Vec[] = [[0, 0, side * thick], [x, y, 0], [nx, ny, 0]];
      const out = unit(cross(minus(b, a), minus(c, a)));
      const way: Vec = out[2] * side < 0 ? [-out[0], -out[1], -out[2]] : out;
      it.sheet(side > 0 ? [a, b, c, a] : [a, c, b, a], way);
    }
  });
}
export function buildStar(): Mesh {
  const it = sculpt();
  it.on(0, P.brass);
  cutOut(it, Array.from({ length: 10 }, (_, each) => {
    const [turn, far] = [(each / 10) * Math.PI * 2, each % 2 ? 0.12 : 0.29];
    return [far * Math.sin(turn), far * Math.cos(turn)] as const;
  }), 0.1);
  return it.done();
}
/** Quick: a flash of lightning. */
export function buildFlash(): Mesh {
  const it = sculpt();
  it.on(0, P.yellow).in(P.yellow, turned(at(0.05, 0.13, 0), "z", -0.42)).box([0, 0, 0], [0.13, 0.3, 0.1], 0.03);
  it.in(P.yellow).box([0, 0, 0], [0.24, 0.075, 0.1], 0.03);
  it.in(P.yellow, turned(at(-0.05, -0.13, 0), "z", -0.42)).box([0, 0, 0], [0.1, 0.3, 0.1], 0.03);
  return it.done();
}
/** Large: one of what the blaster shoots, as large as they'll be. */
export function buildLump(): Mesh {
  const it = sculpt();
  it.on(0, P.crystal).ball([0, 0, 0], 0.17, 20).in(P.metal).ring([0, 0, 0], 0.235, 0.022, 32);
  return it.done();
}
/** How many of what's been shot go in one shape. */
export const BOLTS = 12;
/** Drawn out the way it goes. Its colour's told as it's drawn. */
export function buildBolts(): Mesh {
  const it = sculpt();
  for (let each = 0; each < BOLTS; each += 1) it.on(each, P.bolt).ball([0, 0, 0], [0.5, 0.5, 0.5], 14);
  return it.done();
}
