import { at, moved, turned, type Vec } from "./maths.js";
import { sculpt, type Mesh } from "./mesh.js";
import { PAINT as P, type Paint } from "./paints.js";

/* The small things: what floats about in the cabin, what came up with the rocket, and what there is to find on the Moon. */

/** The rocket that got here, or what's left of it: its second stage, with its nose open. A metre and a third across, and five long. */
export function buildVisitor(): Mesh {
  const it = sculpt();
  it.on(0, P.enamel).lathe([[0.6, 0], [0.675, 0.06], [0.675, 5]], { sides: 48 });
  it.in(P.rubber).lathe([[0.676, 0.02], [0.68, 0.06], [0.68, 0.5], [0.676, 0.54]], { sides: 48 });
  it.in(P.stripe).lathe([[0.676, 3.1], [0.682, 3.12], [0.682, 3.6], [0.676, 3.62]], { sides: 48 });
  it.in(P.metal).lathe([[0.675, 4.98], [0.69, 5], [0.62, 5.02], [0.6, 4.6]], { sides: 48 }).lid(4.6, 0.62, 32);
  it.in(P.bell);
  const bell = [[0.46, -0.95], [0.4, -0.6], [0.28, -0.25], [0.14, 0]] as const;
  it.lathe(bell, { sides: 32 }).lathe(bell, { sides: 32, inside: true });
  // Its nose, in two halves, swung out of the way.
  for (const side of [-1, 1]) {
    it.in(P.enamel, turned(at(side * 0.69, 5, 0), "z", -side * 1.9));
    const half = [[0.675, 0], [0.66, 0.5], [0.58, 1], [0.42, 1.4], [0.2, 1.66], [0, 1.72]] as const;
    const from = side > 0 ? 0 : Math.PI;
    it.in(P.enamel, moved(turned(at(side * 0.69, 5, 0), "z", -side * 1.9), -side * 0.675, 0, 0));
    it.lathe(half, { sides: 24, from, to: from + Math.PI });
    it.in(P.foil, moved(turned(at(side * 0.69, 5, 0), "z", -side * 1.9), -side * 0.675, 0, 0));
    it.lathe(half.map(([wide, high]) => [Math.max(0, wide - 0.02), high] as const), { sides: 24, from, to: from + Math.PI, inside: true });
  }
  return it.done();
}
/** What it brought. */
export function buildParcel(): Mesh {
  const it = sculpt();
  it.on(0, P.crate).box([0, 0, 0], [0.74, 0.62, 0.62], 0.035);
  it.in(P.enamel).box([0.2, 0.08, 0.31], [0.2, 0.14, 0.012], 0.005);
  it.in(P.stripe).box([0.2, 0.1, 0.315], [0.13, 0.03, 0.012], 0.005);
  it.in(P.yellow).limb([-0.1, 0.34, 0], [0.1, 0.34, 0], 0.022, 0.022, 10).limb([-0.1, 0.34, 0], [-0.12, 0.3, 0], 0.022, 0.022, 10).limb([0.1, 0.34, 0], [0.12, 0.3, 0], 0.022, 0.022, 10);
  return it.done();
}
export function buildBall(): Mesh {
  const it = sculpt();
  it.on(0, P.teal).ball([0, 0, 0], 0.17, 32);
  it.in(P.enamel).lathe([[0.17, -0.034], [0.174, -0.028], [0.176, 0], [0.174, 0.028], [0.17, 0.034]], { sides: 36 });
  return it.done();
}
export function buildDuck(): Mesh {
  const it = sculpt();
  it.on(0, P.yellow).ball([0, -0.03, 0], [0.14, 0.105, 0.115], 24).ball([0.075, 0.115, 0], 0.082, 22).limb([-0.1, 0, 0], [-0.17, 0.06, 0], 0.05, 0.012, 12).ball([-0.01, 0.005, 0.095], [0.08, 0.05, 0.03], 16).ball([-0.01, 0.005, -0.095], [0.08, 0.05, 0.03], 16);
  it.in(P.red).ball([0.165, 0.1, 0], [0.045, 0.016, 0.036], 14);
  it.in(P.rubber).ball([0.12, 0.145, 0.057], 0.014, 10).ball([0.12, 0.145, -0.057], 0.014, 10);
  return it.done();
}
/** It hangs from its own middle, so that it swings. */
export function buildBell(long: number): Mesh {
  const it = sculpt();
  it.on(0, P.cloth).limb([0, 0, 0], [0, -long + 0.24, 0], 0.012, 0.012, 8);
  const shape = [[0.155, 0], [0.15, 0.012], [0.115, 0.07], [0.098, 0.15], [0.075, 0.2], [0.02, 0.225], [0, 0.226]] as const;
  it.in(P.brass, at(0, -long, 0)).lathe(shape, { sides: 36 }).lathe(shape, { sides: 36, inside: true }).ring([0, 0.004, 0], 0.153, 0.008, 36).ball([0, 0.24, 0], 0.02, 10).limb([0, 0.19, 0], [0, 0, 0], 0.008, 0.008, 6).ball([0, -0.012, 0], 0.03, 12);
  return it.done();
}
export const buildDrop = (): Mesh => sculpt().on(0, P.water).ball([0, 0, 0], 1, 24).done();

/** Stood up from where it goes into the ground. */
export function buildFlag(): Mesh {
  const it = sculpt();
  it.on(0, P.metal).limb([0, -0.1, 0], [0, 2.15, 0], 0.018, 0.014, 10).limb([0, 2.1, 0], [1.08, 2.1, 0], 0.011, 0.011, 8).ball([0, 2.17, 0], 0.03, 12);
  const [fine, wide, tall] = [26, 1.05, 0.7];
  for (const out of [1, -1]) {
    it.on(1, P.flag);
    let before = [-1, -1];
    for (let step = 0; step <= fine; step += 1) {
      const x = (step / fine) * wide;
      const now = [it.point([x, -tall / 2, out * 0.003], [0, 0, out]), it.point([x, tall / 2, out * 0.003], [0, 0, out])];
      if (step) (out > 0 ? it.four(before[0], now[0], now[1], before[1]) : it.four(now[0], before[0], before[1], now[1]));
      before = now;
    }
  }
  return it.done();
}

/** Lumps of rock.  */
export function buildRock(seed: number, paint: Paint = P.rock, sides = 26): Mesh {
  const mesh = sculpt().on(0, paint).ball([0, 0, 0], 1, sides).done();
  const { points } = mesh;
  const dents: [Vec, number, number][] = Array.from({ length: 13 }, (_, index) => {
    const [round, up] = [(index * 2.4 + seed * 1.7) % 6.28, Math.sin(index * 12.9 + seed * 7.3) * 0.95];
    const flat = Math.sqrt(1 - up * up);
    return [[flat * Math.cos(round), up, flat * Math.sin(round)], 0.55 + 0.3 * Math.abs(Math.sin(index * 5.1 + seed)), 0.8 + 0.16 * Math.sin(index * 3.7 + seed * 2)];
  });
  for (let row = 0; row < points.length; row += 6) {
    const n: Vec = [points[row], points[row + 1], points[row + 2]];
    // Flat faces, as if it had been knocked off something larger.
    let far = 1;
    for (const [way, , off] of dents) {
      const along = n[0] * way[0] + n[1] * way[1] + n[2] * way[2];
      if (along > 0.02) far = Math.min(far, off / along);
    }
    far = 0.35 * far + 0.65 * Math.min(far, 1.02) - 0.02;
    for (let axis = 0; axis < 3; axis += 1) points[row + axis] = n[axis] * far;
  }
  smooth(mesh);
  return mesh;
}
/** Works out afresh which way every point faces, from the faces round it. */
export function smooth({ points, index }: Mesh) {
  for (let row = 0; row < points.length; row += 6) points.fill(0, row + 3, row + 6);
  for (let each = 0; each < index.length; each += 3) {
    const [a, b, c] = [index[each] * 6, index[each + 1] * 6, index[each + 2] * 6];
    const [ux, uy, uz] = [points[b] - points[a], points[b + 1] - points[a + 1], points[b + 2] - points[a + 2]];
    const [vx, vy, vz] = [points[c] - points[a], points[c + 1] - points[a + 1], points[c + 2] - points[a + 2]];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (let corner = 0; corner < 3; corner += 1) {
      const at = index[each + corner] * 6;
      points[at + 3] += nx;
      points[at + 4] += ny;
      points[at + 5] += nz;
    }
  }
  for (let row = 0; row < points.length; row += 6) {
    const long = Math.sqrt(points[row + 3] ** 2 + points[row + 4] ** 2 + points[row + 5] ** 2) || 1;
    for (let axis = 3; axis < 6; axis += 1) points[row + axis] /= long;
  }
}

/** The line you hang on, a piece at a time, each a metre long until it's told otherwise. */
export function buildLine(many: number): Mesh {
  const it = sculpt();
  for (let each = 0; each < many; each += 1) it.on(each, P.enamel).limb([0, 0, 0], [0, 1, 0], 0.022, 0.022, 7);
  return it.done();
}
/** What a boot leaves. As many at once as there are pieces to a shape. */
export function buildPrints(many: number): Mesh {
  const it = sculpt();
  for (let each = 0; each < many; each += 1) {
    it.on(each, P.print);
    // The sole and the heel, with a gap between them.
    for (const [x, long, wide] of [[0.05, 0.115, 0.075], [-0.115, 0.055, 0.058]] as const) {
      const middle = it.point([x, 0, 0], [0, 1, 0]);
      const rim = Array.from({ length: 14 }, (_, step) => {
        const turn = (step / 14) * Math.PI * 2;
        return it.point([x + Math.cos(turn) * long, 0, Math.sin(turn) * wide], [0, 1, 0]);
      });
      rim.forEach((from, step) => it.four(middle, rim[(step + 1) % 14], from, middle));
    }
  }
  return it.done();
}

/** Somebody sent this a long time ago, and it's still here. Its dish is a part of its own. */
export function buildProbe(): Mesh {
  const it = sculpt();
  it.on(0, P.foil).box([0, 0.62, 0], [0.86, 0.46, 0.7], 0.07);
  it.in(P.metal).box([0, 0.88, 0], [0.92, 0.06, 0.76], 0.02).box([0, 0.38, 0], [0.92, 0.06, 0.76], 0.02);
  for (const x of [-1, 1]) for (const z of [-1, 1]) it.in(P.metal).limb([x * 0.36, 0.44, z * 0.28], [x * 0.78, 0.02, z * 0.62], 0.028, 0.028, 10).ball([x * 0.78, 0.01, z * 0.62], [0.11, 0.03, 0.11], 14);
  it.in(P.enamel).box([0.2, 0.66, 0.36], [0.26, 0.2, 0.04], 0.015);
  it.in(P.rubber).ball([0.2, 0.66, 0.385], 0.055, 14);
  it.in(P.metal).limb([-0.3, 0.9, 0], [-0.3, 1.3, 0], 0.03, 0.03, 10).limb([0.36, 0.9, -0.2], [0.42, 1.75, -0.2], 0.01, 0.007, 6);
  const bowl = [[0.02, 0], [0.18, 0.03], [0.32, 0.1], [0.42, 0.2]] as const;
  it.on(1, P.enamel).lathe(bowl, { sides: 32 }).lathe(bowl, { sides: 32, inside: true });
  it.in(P.metal).limb([0, 0, 0], [0, 0.28, 0], 0.012, 0.012, 6).ball([0, 0.29, 0], 0.03, 10);
  return it.done();
}

/** One parachute, from where its lines meet. */
export function buildChute(): Mesh {
  const it = sculpt();
  const canopy = Array.from({ length: 13 }, (_, row) => {
    const turn = 0.12 + (row / 12) * (Math.PI / 2 - 0.12);
    return [3.6 * Math.cos(turn), 8.6 + 2.5 * Math.sin(turn)] as const;
  });
  it.on(0, P.chute).lathe(canopy, { sides: 64 }).lathe(canopy, { sides: 64, inside: true });
  it.in(P.enamel);
  for (let line = 0; line < 16; line += 1) {
    const turn = (line / 16) * Math.PI * 2;
    it.limb([0, 0, 0], [canopy[0][0] * Math.sin(turn), canopy[0][1], canopy[0][0] * Math.cos(turn)], 0.012, 0.012, 5);
  }
  return it.done();
}

/** The sea near enough to float on. */
export function buildWater(): Mesh {
  const it = sculpt();
  it.on(0, P.sea);
  const [many, far] = [72, 90];
  const line = Array.from({ length: many + 1 }, (_, step) => {
    const share = (step / many) * 2 - 1;
    return Math.sign(share) * Math.abs(share) ** 1.7 * far;
  });
  const rows = line.map((z) => line.map((x) => it.point([x, 0, z], [0, 1, 0])));
  for (let row = 0; row < many; row += 1) for (let side = 0; side < many; side += 1) it.four(rows[row + 1][side], rows[row + 1][side + 1], rows[row][side + 1], rows[row][side]);
  return it.done();
}
