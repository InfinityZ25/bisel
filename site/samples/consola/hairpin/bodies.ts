/*
 * Everything else there is to drive, without its wheels: a motorbike with its
 * rider, a kart, a coupé and a monster truck. The two that are small are a little
 * larger here than they'd be, or nobody would see them between the others.
 */
import { racer } from "./car.js";
import { building, rib, ribs, type Cut } from "./parts.js";
import { rideOf, type RideId } from "./rides.js";
import type { Mesh, Point } from "./shapes.js";

const { cos, sin, PI } = Math;
const SIDES = [-1, 1] as const;

function bike(): Mesh {
  const { head, back } = rideOf("bike");
  const { box, bar, ball, loft, plate, limb, helmet, done } = building();
  // What cuts the wind, from its nose to the tank between the rider's knees.
  loft("coat", [rib(1.42, 1, 0, 0.02, 0.02), rib(1.37, 1.01, 0, 0.1, 0.07), rib(1.16, 1.06, 0, 0.19, 0.14), rib(0.88, 1.08, 0, 0.24, 0.17), rib(0.58, 1.06, 0, 0.25, 0.18), rib(0.4, 1.02, 0, 0.21, 0.16)]);
  loft("coat", [rib(0.5, 0.94, 0, 0.12, 0.12, 3), rib(0.4, 0.8, 0, 0.21, 0.28, 3), rib(0.12, 0.66, 0, 0.25, 0.34, 3), rib(-0.2, 0.58, 0, 0.23, 0.26, 3), rib(-0.44, 0.5, 0, 0.14, 0.14, 3), rib(-0.56, 0.46, 0, 0.05, 0.05, 3)]);
  loft("coat", [rib(0.46, 1.12, 0, 0.13, 0.08), rib(0.24, 1.18, 0, 0.2, 0.14), rib(-0.06, 1.13, 0, 0.19, 0.14), rib(-0.34, 1.02, 0, 0.11, 0.08)]);
  loft("coat", [rib(-0.5, 0.98, 0, 0.13, 0.08), rib(-0.86, 1.06, 0, 0.16, 0.1), rib(-1.18, 1.14, 0, 0.12, 0.08), rib(-1.4, 1.2, 0, 0.05, 0.035)]);
  loft("carbon", [rib(-0.2, 1.03, 0, 0.12, 0.05, 3), rib(-0.5, 1.03, 0, 0.17, 0.05, 3), rib(-0.78, 1.1, 0, 0.13, 0.07, 3), rib(-0.88, 1.14, 0, 0.08, 0.04, 3)]);
  // A pane in front of the rider's chin.
  loft("visor", [0, 0.33, 0.66, 1].map((up) => Array.from({ length: 7 }, (_, index): Point => {
    const angle = -1.25 + (index / 6) * 2.5;
    return [1.02 - up * 0.32 + cos(angle) * 0.16, 1.18 + up * 0.25, sin(angle) * (0.19 - up * 0.03)];
  })), false);
  for (const side of SIDES) {
    limb("metal", [[0.72, 1.12, 0.15 * side], [0.9, 0.74, 0.15 * side]], [0.035]);
    limb("carbon", [[0.87, 0.8, 0.15 * side], [1, 0.43, 0.15 * side]], [0.055, 0.045]);
    bar("carbon", [-0.12, 0.56, 0.17 * side], [-0.98, 0.43, 0.2 * side], 0.075);
    // A white field on each side of it, for a number nobody has given it.
    plate("second", [[0.3, 0.86, 0.253 * side], [-0.12, 0.74, 0.253 * side], [-0.2, 0.52, 0.243 * side], [0.18, 0.56, 0.253 * side]], [0, 0, 0.012]);
    limb("carbon", [[0.56, 1.2, 0.1 * side], [0.5, 1.22, 0.37 * side]], [0.024, 0.03]);
    // Whoever rides it lies on it: arms, and legs folded up.
    limb("second", [[0.16, 1.52, 0.19 * side], [0.24, 1.28, 0.39 * side], [0.5, 1.24, 0.33 * side]], [0.085, 0.075, 0.055]);
    ball("carbon", [0.52, 1.23, 0.33 * side], 0.07, 5, 8);
    limb("second", [[-0.44, 1.16, 0.13 * side], [0.06, 1.02, 0.31 * side], [-0.34, 0.62, 0.27 * side]], [0.13, 0.1, 0.065]);
    ball("coat", [0.09, 1.01, 0.33 * side], 0.075, 5, 8);
    limb("carbon", [[-0.32, 0.68, 0.27 * side], [-0.38, 0.52, 0.27 * side], [-0.12, 0.46, 0.28 * side]], [0.075, 0.08, 0.05]);
    limb("metal", [[0.1, 0.32, 0.16 * side], [-0.42, 0.34, 0.26 * side], [-0.62, 0.48, 0.29 * side], [-1.22, 0.7, 0.31 * side]], [0.045, 0.05, 0.09, 0.095]);
    limb("carbon", [[-1.2, 0.693, 0.31 * side], [-1.26, 0.715, 0.31 * side]], [0.07]);
  }
  bar("metal", [1, 0.43, -0.18], [1, 0.43, 0.18], 0.05);
  bar("metal", [-0.98, 0.43, -0.22], [-0.98, 0.43, 0.22], 0.05);
  // Over the front wheel, and over the one behind.
  for (const [x, wide, from, to] of [[1, 0.13, 0.7, 2.2], [-0.98, 0.15, 1.3, 2.5]] as const) loft("coat", Array.from({ length: 8 }, (_, index) => {
    const angle = from + ((to - from) * index) / 7;
    return [[-wide, 0.44], [-wide * 0.6, 0.475], [0, 0.485], [wide * 0.6, 0.475], [wide, 0.44]].map(([z, far]): Point => [x + cos(angle) * far, 0.43 + sin(angle) * far, z]);
  }), false);
  box("head", [head.x + 0.1, head.y + 0.02, 0], [0.14, 0.06, 0.2]);
  box("tail", [back.x - 0.03, back.y + 0.02, 0], [0.05, 0.07, 0.17]);
  // Their back, the hump that lets the wind past it, and their head.
  limb("second", [[-0.56, 1.12, 0], [-0.46, 1.2, 0], [-0.14, 1.42, 0], [0.12, 1.54, 0], [0.26, 1.56, 0]], [[0.13, 0.08], [0.2, 0.15], [0.21, 0.15], [0.23, 0.14], [0.1, 0.09]], 12);
  limb("coat", [[-0.26, 1.46, 0], [-0.02, 1.62, 0], [0.2, 1.68, 0]], [[0.04, 0.02], [0.11, 0.07], [0.08, 0.06]]);
  helmet(0.4, 1.64, 0.185);
  return done();
}

function kart(): Mesh {
  const { head, back } = rideOf("kart");
  const { box, bar, ball, loft, plate, limb, helmet, done } = building();
  plate("carbon", [[1.24, 0.11, 0.42], [1.24, 0.11, -0.42], [0.6, 0.11, -0.52], [-1.12, 0.11, -0.52], [-1.12, 0.11, 0.52], [0.6, 0.11, 0.52]], [0, 0.05, 0]);
  // Something soft in front of it, a shield behind that, and more of it down its sides.
  loft("coat", [rib(1.58, 0.23, 0, 0.5, 0.03, 4), rib(1.54, 0.24, 0, 0.72, 0.1, 5), rib(1.4, 0.27, 0, 0.84, 0.14, 5), rib(1.26, 0.27, 0, 0.8, 0.11, 5), rib(1.22, 0.27, 0, 0.6, 0.07, 5)]);
  loft("coat", [rib(1.36, 0.36, 0, 0.26, 0.05, 4), rib(1.14, 0.5, 0, 0.25, 0.09, 4), rib(0.9, 0.68, 0, 0.21, 0.08, 4), rib(0.76, 0.8, 0, 0.16, 0.04, 4)]);
  plate("second", [[1.28, 0.482, 0.17], [1.28, 0.482, -0.17], [0.9, 0.765, -0.14], [0.9, 0.765, 0.14]], [0.02, 0.02, 0]);
  for (const side of SIDES) {
    const z = 0.74 * side;
    loft("coat", [rib(0.56, 0.24, z, 0.1, 0.09, 4), rib(0.48, 0.26, z, 0.2, 0.14, 4), rib(-0.38, 0.27, z, 0.22, 0.15, 4), rib(-0.48, 0.26, z, 0.16, 0.1, 4)]);
    plate("second", [[0.4, 0.408, z - 0.07], [0.4, 0.408, z + 0.07], [-0.32, 0.424, z + 0.07], [-0.32, 0.424, z - 0.07]], [0, 0.01, 0]);
    limb("carbon", [[0.9, 0.27, 0.34 * side], [0.9, 0.27, 0.72 * side]], [0.04]);
    box("head", [head.x + 0.1, head.y - 0.04, head.z * side * 1.6], [0.1, 0.06, 0.16]);
    // Whoever drives it sits up in it, knees on either side of the wheel.
    limb("second", [[-0.46, 0.98, 0.2 * side], [-0.24, 0.72, 0.36 * side], [0.08, 0.76, 0.18 * side]], [0.09, 0.075, 0.055]);
    ball("carbon", [0.1, 0.77, 0.17 * side], 0.065, 5, 8);
    limb("second", [[-0.34, 0.34, 0.14 * side], [0.2, 0.56, 0.26 * side], [0.72, 0.26, 0.24 * side]], [0.125, 0.095, 0.07]);
    limb("carbon", [[0.66, 0.3, 0.24 * side], [0.8, 0.2, 0.24 * side], [0.88, 0.32, 0.24 * side]], [0.075, 0.075, 0.05]);
    plate("carbon", [[-0.1, 0.3, 0.27 * side], [-0.6, 0.24, 0.27 * side], [-0.84, 0.82, 0.24 * side], [-0.68, 0.84, 0.25 * side]], [0, 0, 0.035]);
  }
  plate("carbon", [[-0.58, 0.2, 0.26], [-0.58, 0.2, -0.26], [-0.84, 0.86, -0.23], [-0.84, 0.86, 0.23]], [0.05, 0.02, 0]);
  limb("metal", [[-0.86, 0.29, -0.7], [-0.86, 0.29, 0.7]], [0.04]);
  // The motor sits beside them, with its fins in the air, and what comes out of it goes out behind.
  box("metal", [-0.62, 0.4, 0.46], [0.34, 0.26, 0.24]);
  for (let fin = 0; fin < 4; fin++) box("carbon", [-0.62, 0.56 + fin * 0.05, 0.46], [0.3 - fin * 0.02, 0.022, 0.24]);
  limb("metal", [[-0.6, 0.38, -0.44], [-0.98, 0.5, -0.4], [-1.3, 0.52, -0.34]], [0.05, 0.095, 0.07]);
  limb("carbon", [[-1.12, 0.32, -1], [-1.28, 0.32, -0.86], [-1.3, 0.32, 0], [-1.28, 0.32, 0.86], [-1.12, 0.32, 1]], [0.07]);
  loft("coat", [rib(-1.2, 0.34, 0, 0.6, 0.12, 5), rib(-1.36, 0.36, 0, 0.62, 0.13, 5), rib(-1.4, 0.36, 0, 0.5, 0.08, 5)]);
  box("tail", [back.x - 0.15, back.y, 0], [0.03, 0.06, 0.6]);
  // A ring to hold on to.
  const round = Array.from({ length: 13 }, (_, index): Point => {
    const angle = (index / 12) * PI * 2;
    return [0.14 + sin(angle) * 0.09, 0.78 + sin(angle) * 0.15, cos(angle) * 0.18];
  });
  limb("carbon", round, [0.022], 6);
  bar("metal", [0.14, 0.78, 0], [0.66, 0.4, 0], 0.035);
  limb("second", [[-0.4, 0.26, 0], [-0.44, 0.42, 0], [-0.55, 0.78, 0], [-0.52, 1, 0], [-0.47, 1.12, 0]], [[0.18, 0.13], [0.21, 0.15], [0.25, 0.16], [0.21, 0.14], [0.08, 0.08]], 12);
  helmet(-0.42, 1.29, 0.205);
  return done();
}

function coupe(): Mesh {
  const { head, back, sides } = rideOf("coupe");
  const { box, bar, loft, plate, limb, over, wing, done } = building();
  const shell: Cut[] = [[2.3, 0.44, 0.6, 0.06, 3], [2.26, 0.45, 0.8, 0.15, 4], [2.08, 0.48, 0.9, 0.2, 4], [1.8, 0.51, 0.95, 0.24, 4], [1.4, 0.54, 0.97, 0.27, 4], [0.8, 0.55, 0.94, 0.29, 4], [0, 0.55, 0.92, 0.3, 4], [-0.8, 0.57, 0.95, 0.32, 4], [-1.36, 0.6, 0.98, 0.34, 4], [-1.9, 0.63, 0.94, 0.32, 4], [-2.18, 0.66, 0.88, 0.26, 4], [-2.24, 0.67, 0.78, 0.2, 4]];
  loft("coat", ribs(shell, 28));
  const glass: Cut[] = [[1, 0.8, 0.6, 0.05, 3], [0.72, 0.8, 0.72, 0.22, 3], [0.34, 0.8, 0.76, 0.4, 3.2], [0.02, 0.8, 0.77, 0.48, 3.4], [-0.4, 0.8, 0.77, 0.51, 3.4], [-0.8, 0.8, 0.76, 0.48, 3.4], [-1.2, 0.82, 0.73, 0.37, 3.2], [-1.6, 0.86, 0.68, 0.2, 3], [-1.86, 0.88, 0.6, 0.08, 3]];
  loft("visor", ribs(glass, 28));
  // The roof is the same as the rest of it, and what holds it up is thin.
  over("coat", glass.slice(3, 6), -0.66, 0.66, 0.014);
  for (const side of SIDES) {
    over("coat", glass.slice(5), 0.5 * side, 0.6 * side, 0.012);
    over("coat", glass.slice(0, 4), 0.52 * side, 0.585 * side, 0.012);
    bar("coat", [-0.34, 0.84, 0.79 * side], [-0.4, 1.2, 0.69 * side], 0.05);
    // Two stripes over all of it.
    const [from, to] = [0.1 * side, 0.3 * side];
    over("second", shell.slice(1, 6), from, to);
    over("second", glass.slice(3, 6), from, to, 0.022);
    over("second", shell.slice(9, 11), from, to);
    // Where the wheels are it's dark.
    for (const x of [-1.36, 1.4]) loft("carbon", [[0.44, 0.7], [0.44, 0.985], [0.02, 0.985]].map(([far, z]) => Array.from({ length: 22 }, (_, index): Point => [x + cos((index / 22) * PI * 2) * far, 0.38 + sin((index / 22) * PI * 2) * far, z * side])));
    box("head", [head.x + 0.08, head.y - 0.01, head.z * side], [0.16, 0.08, 0.32]);
    box("tail", [back.x - 0.01, back.y, sides!.z * side], [0.05, 0.075, 0.46]);
    box("coat", [0.56, 0.93, 0.88 * side], [0.12, 0.1, 0.2]);
    bar("carbon", [0.58, 0.88, 0.7 * side], [0.57, 0.92, 0.84 * side], 0.03);
    plate("carbon", [[0.92, 0.2, 0.93 * side], [-0.9, 0.2, 0.95 * side], [-0.9, 0.31, 0.96 * side], [0.92, 0.31, 0.95 * side]], [0, 0, 0.04]);
    limb("metal", [[-2.1, 0.36, 0.42 * side], [-2.33, 0.36, 0.42 * side]], [0.055]);
    bar("carbon", [-1.98, 0.92, 0.5 * side], [-2.06, 1.1, 0.5 * side], 0.05);
  }
  plate("carbon", [[2.36, 0.17, 0.7], [2.36, 0.17, -0.7], [1.9, 0.17, -0.93], [1.9, 0.17, 0.93]], [0, 0.03, 0]);
  box("carbon", [2.27, 0.41, 0], [0.09, 0.13, 1.05]);
  box("carbon", [-2.2, 0.42, 0], [0.12, 0.14, 1.36]);
  wing("coat", 0.86, [[-1.94, 1.09], [-2.08, 1.115], [-2.3, 1.19]], -0.03);
  return done();
}

function truck(): Mesh {
  const { head, back, sides } = rideOf("truck");
  const { flat, box, bar, ball, loft, plate, limb, over, done } = building();
  // What it stands on: two rails, two axles, and a spring at every corner that anybody can see.
  bar("metal", [-1.6, 0.92, -1], [-1.6, 0.92, 1], 0.17);
  bar("metal", [1.6, 0.92, -1], [1.6, 0.92, 1], 0.17);
  for (const x of [-1.6, 1.6]) ball("carbon", [x, 0.92, 0], 0.27, 6, 10);
  bar("carbon", [-1.4, 1, 0], [1.4, 1, 0], 0.12);
  box("carbon", [0, 1.3, 0], [1.5, 0.4, 0.6]);
  for (const side of SIDES) {
    bar("carbon", [-2.2, 1.52, 0.42 * side], [2.2, 1.52, 0.42 * side], 0.16);
    for (const end of SIDES) {
      bar("metal", [1.5 * end, 0.86, 0.5 * side], [0.2 * end, 1.36, 0.36 * side], 0.09);
      for (const [far, of, thick] of [[1.44, "band", 0.085], [1.76, "band", 0.085]] as const) {
        limb(of, [[far * end, 1.02, 0.66 * side], [(far - 0.14) * end, 1.42, 0.62 * side]], [thick]);
        limb("metal", [[(far - 0.12) * end, 1.36, 0.625 * side], [(far - 0.26) * end, 1.8, 0.58 * side]], [0.05]);
      }
    }
  }
  const shell: Cut[] = [[2.5, 2.06, 0.8, 0.2, 6], [2.46, 2.07, 0.88, 0.3, 7], [2.34, 2.09, 0.92, 0.34, 8], [1.4, 2.12, 0.93, 0.36, 8], [0.7, 2.14, 0.93, 0.36, 8], [-2.36, 2.14, 0.93, 0.36, 8], [-2.46, 2.13, 0.9, 0.33, 7]];
  loft("coat", ribs(shell, 32));
  const glass: Cut[] = [[0.98, 2.4, 0.78, 0.06, 5], [0.72, 2.4, 0.81, 0.34, 5], [0.42, 2.4, 0.82, 0.62, 5], [0.2, 2.4, 0.82, 0.7, 5], [-0.6, 2.4, 0.82, 0.71, 5], [-0.76, 2.4, 0.81, 0.62, 5], [-0.8, 2.4, 0.78, 0.45, 5]];
  loft("visor", ribs(glass, 32));
  over("coat", [[0.32, 2.4, 0.84, 0.7, 5], ...glass.slice(3, 5), [-0.72, 2.4, 0.82, 0.68, 5]], -0.76, 0.76, 0.02);
  for (const side of SIDES) {
    over("coat", glass.slice(0, 4), 0.66 * side, 0.75 * side, 0.016);
    bar("coat", [-0.02, 2.44, 0.83 * side], [-0.06, 3.06, 0.76 * side], 0.09);
    bar("coat", [-0.72, 2.44, 0.83 * side], [-0.7, 3.02, 0.76 * side], 0.13);
    // The sides of what it could carry, if it ever carried anything.
    box("coat", [-1.6, 2.52, 0.85 * side], [1.6, 0.13, 0.13]);
    // Over each wheel a little of it stands out.
    for (const x of [-1.6, 1.6]) loft("carbon", Array.from({ length: 9 }, (_, index) => {
      const angle = 0.55 + (index / 8) * (PI - 1.1);
      return [[0.88, 1.06], [1.14, 1.1], [1.18, 1.05]].map(([z, far]): Point => [x + cos(angle) * far, 1.02 + sin(angle) * far, z * side]);
    }), false);
    // Flames, from the front wheels backwards.
    const lick = (of: "band" | "second", from: number, low: number, high: number, tip: Point, out: number) => flat(of, [from, low, out * side], [from, high, out * side], [(from + tip[0]) / 2, (high + tip[1]) / 2 + 0.05, out * side], [tip[0], tip[1], out * side], [(from + tip[0]) / 2, (low + tip[1]) / 2 - 0.02, out * side]);
    for (const [low, high, x, y] of [[2.2, 2.36, 0.1, 2.33], [2.08, 2.24, -0.7, 2.2], [1.95, 2.12, -0.1, 2.05], [1.86, 1.98, 0.62, 1.92]] as const) {
      lick("band", 2.2, low, high, [x, y, 0], 0.938);
      lick("second", 2.2, low + 0.05, high - 0.05, [x + 0.75, y - 0.01, 0], 0.943);
    }
    box("carbon", [2.5, 2.1, head.z * side], [0.06, 0.28, 0.36]);
    box("head", [head.x + 0.11, 2.1, head.z * side], [0.06, 0.2, 0.28]);
    box("tail", [back.x - 0.03, 2.12, sides!.z * side], [0.06, 0.3, 0.15]);
    limb("metal", [[-0.98, 2.4, 0.66 * side], [-0.98, 3.28, 0.66 * side], [-1.06, 3.42, 0.66 * side]], [0.07, 0.07, 0.075]);
    limb("carbon", [[-1.2, 3.02, 0.6 * side], [-2.1, 2.5, 0.76 * side]], [0.045]);
    // Lamps on its roof, all four of them lit.
    for (const z of [0.18, 0.52]) {
      limb("carbon", [[0.02, 3.24, z * side], [0.16, 3.24, z * side]], [0.12]);
      limb("head", [[0.15, 3.24, z * side], [0.175, 3.24, z * side]], [0.095]);
    }
  }
  limb("carbon", [[-1.2, 2.46, -0.8], [-1.2, 2.96, -0.7], [-1.2, 3.06, -0.58], [-1.2, 3.06, 0.58], [-1.2, 2.96, 0.7], [-1.2, 2.46, 0.8]], [0.05]);
  plate("carbon", [[-0.86, 2.505, 0.78], [-0.86, 2.505, -0.78], [-2.36, 2.505, -0.78], [-2.36, 2.505, 0.78]], [0, 0.01, 0]);
  box("coat", [-2.38, 2.52, 0], [0.12, 0.13, 1.8]);
  loft("carbon", [rib(1.96, 2.46, 0, 0.18, 0.05, 5), rib(1.78, 2.5, 0, 0.26, 0.13, 5), rib(1.24, 2.54, 0, 0.28, 0.15, 5), rib(1.12, 2.5, 0, 0.22, 0.1, 5)]);
  box("carbon", [2.5, 2.1, 0], [0.07, 0.28, 0.98]);
  for (const up of [-0.07, 0.07]) box("metal", [2.54, 2.1 + up, 0], [0.03, 0.035, 0.94]);
  limb("metal", [[2.42, 1.78, -0.92], [2.66, 1.78, -0.7], [2.68, 1.78, 0.7], [2.42, 1.78, 0.92]], [0.09]);
  limb("metal", [[-2.44, 1.76, -0.88], [-2.6, 1.76, -0.7], [-2.6, 1.76, 0.7], [-2.44, 1.76, 0.88]], [0.075]);
  return done();
}

/** Each of them, once somebody drives it. */
export const bodies: Record<RideId, () => Mesh> = { racer, bike, kart, coupe, truck };
