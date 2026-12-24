/*
 * What stands outside each window. It's cut out once, twice over (see
 * cutting.ts), and the window lights it. Each view has one red thing in it.
 */
import { abs, dice, floor, max, min, PI } from "../model/maths.js";
import type { View } from "../model/island.js";
import { boat, box, dyed, hills, HORIZON, house, lantern, paint, peak, type Pen, pine, poplar, reeds, ridge, roofs, round, shape, SIDE, steeple, stroke, tree } from "./cutting.js";

const UNIT = 570;
/** How much of it there is: more than the widest window shows. */
export const ACROSS = SIDE * 2;
export const UP = 0.8;
export const LAND = { width: 2052, height: 456 };

/** Where the lighthouse has its lamp, for the beam. */
export const LAMPS: Partial<Record<View, [x: number, y: number]>> = { cape: [0.06, 0.413], isle: [0.72, 0.193] };
/** The views with water in them. */
export const WATER: Record<View, boolean> = { cape: true, harbour: true, estuary: true, isle: true, fen: true, mountains: false, city: false, plain: false };

const views: Record<View, (pen: Pen) => void> = {
  cape(pen) {
    ridge(pen, 0.9, 11, 0, 0.055, 2.2, { from: -1.8, to: -0.7, shoulders: true, foot: -0.003 });
    // Stacks the sea has left standing.
    for (const [x, wide, high, far] of [[-0.31, 0.05, 0.135, 0.56], [-0.2, 0.032, 0.085, 0.5], [-0.47, 0.03, 0.05, 0.62]] as const) {
      shape(pen, paint(far, 0.22, 0, "chalk"), [[x - wide, -0.012], [x - wide * 0.72, high * 0.7], [x - wide * 0.3, high], [x + wide * 0.42, high * 0.94], [x + wide * 0.66, high * 0.4], [x + wide, -0.012]]);
      shape(pen, paint(far, 0.85, 0, "chalk"), [[x + wide * 0.1, -0.012], [x + wide * 0.02, high * 0.6], [x - wide * 0.3, high], [x + wide * 0.42, high * 0.94], [x + wide * 0.66, high * 0.4], [x + wide, -0.012]]);
      shape(pen, paint(far, 0.8, 0, "grass"), [[x - wide * 0.32, high], [x + wide * 0.44, high * 0.94], [x + wide * 0.4, high * 0.87], [x - wide * 0.2, high * 0.93]]);
    }
    const top = (x: number) => 0.128 + 0.05 * min(1, max(0, x - 0.02) * 1.2) + 0.03 * hills(x, 31, 3);
    const cliff: [number, number][] = [[-0.075, -0.02], [-0.06, 0.03], [-0.045, 0.05], [-0.035, 0.1]];
    for (let x = -0.02; x <= SIDE; x += 0.02) cliff.push([x, top(x)]);
    shape(pen, paint(0.36, 0.5, 0, "chalk"), [...cliff, [SIDE, -HORIZON], [0.5, -0.16], [0.16, -0.05]]);
    // The face of it, in slabs.
    for (let index = 0; index < 26; index++) {
      const x = -0.03 + index * 0.068 + dice(index, 5) * 0.02;
      const y = top(x) - 0.018;
      shape(pen, paint(0.36, index % 2 ? 0.1 : 0.24, 0, index % 3 ? "chalk" : "stone"), [[x, y], [x + 0.04, y + 0.006], [x + 0.055, -0.04 - x * 0.11], [x - 0.004, -0.035 - x * 0.11]]);
    }
    // And the grass on top, hanging over it a little.
    const turf: [number, number][] = [];
    for (let x = -0.03; x <= SIDE; x += 0.02) turf.push([x, top(x) + 0.003]);
    shape(pen, paint(0.35, 0.82, 0, "grass"), [...turf, ...turf.toReversed().map(([x, y], index) => [x, y - 0.014 - 0.014 * dice(index, 6)] as const)]);
    house(pen, { x: 0.135, y: top(0.14) - 0.01, wide: 0.13, high: 0.05, roof: 0.034, far: 0.3, salt: 3, lamps: 0.7, wall: "white", tiles: "slate" });
    house(pen, { x: 0.262, y: top(0.27) - 0.012, wide: 0.06, high: 0.04, roof: 0.026, far: 0.3, salt: 9, lamps: 0.6, chimney: false, wall: "white", tiles: "slate" });
    // The light itself.
    const foot = top(0.06) - 0.012;
    shape(pen, paint(0.24, 0.42, 0, "white"), [[0.031, foot], [0.041, 0.385], [0.079, 0.385], [0.089, foot]]);
    shape(pen, paint(0.24, 1, 0, "white"), [[0.062, foot], [0.062, 0.385], [0.079, 0.385], [0.089, foot]]);
    for (const y of [0.2, 0.285]) {
      shape(pen, paint(0.2, 0.2, 0, "red"), [[0.034, y], [0.0365, y + 0.042], [0.0835, y + 0.042], [0.086, y]]);
      shape(pen, paint(0.2, 0.6, 0, "red"), [[0.062, y], [0.062, y + 0.042], [0.0835, y + 0.042], [0.086, y]]);
    }
    box(pen, paint(0.2, 0.8, 0, "iron"), 0.034, 0.385, 0.052, 0.007);
    box(pen, paint(0.24, 0.1, 1, "blue"), 0.046, 0.392, 0.028, 0.034);
    for (const x of [0.045, 0.0585, 0.0725]) box(pen, paint(0.2, 0, 0, "tar"), x, 0.392, 0.0025, 0.034);
    shape(pen, paint(0.2, 0.7, 0, "red"), [[0.041, 0.426], [0.06, 0.452], [0.079, 0.426]]);
    round(pen, paint(0.2, 0.7, 0, "tar"), 0.06, 0.455, 0.004);
    ridge(pen, 0.05, 71, -0.33, -0.17, 3.1, { from: -1.8, to: -0.3, face: 0.5, shoulders: true, pigment: "moss" });
    ridge(pen, 0.08, 75, -0.3, -0.13, 2.4, { from: 0.45, to: 1.85, face: 0.55, shoulders: true, pigment: "grass" });
    reeds(pen, 0.05, 80, 0.7, 1.6, -0.19, 0.07, 90, "grass");
  },
  harbour(pen) {
    ridge(pen, 0.84, 21, 0, 0.17, 1.3, { foot: -0.006 });
    const slope = ridge(pen, 0.6, 25, -0.02, 0.24, 1.1, { from: 0, to: 2.1, shoulders: true, face: 0.35, foot: -0.03, pigment: "moss" });
    steeple(pen, 0.52, 0.62, slope(0.62) - 0.06, 0.036, 0.19);
    roofs(pen, 0.52, 100, 0.3, 1.8, (x) => slope(x) - 0.055, 0.038);
    roofs(pen, 0.42, 140, 0.22, 1.8, (x) => slope(x) * 0.52 - 0.02, 0.046);
    roofs(pen, 0.33, 180, 0.16, 1.8, () => 0.012, 0.055, 0.55);
    // The quay: its edge, its wall with the weed on it, and a lamp every so often.
    box(pen, paint(0.3, 0.7, 0, "stone"), 0.1, -0.052, 1.8, 0.03);
    box(pen, paint(0.3, 0.16, 0, "stone"), 0.1, -0.1, 1.8, 0.05);
    box(pen, paint(0.3, 0.06, 0, "moss"), 0.1, -0.1, 1.8, 0.014);
    for (const x of [0.13, 0.4, 0.68, 0.97, 1.27, 1.58]) lantern(pen, 0.28, x, -0.03, 0.066);
    for (let x = 0.2; x < 1.8; x += 0.105) box(pen, paint(0.28, 0.3, 0, "tar"), x, -0.024, 0.009, 0.011);
    // The mole, and the small light at the end of it.
    shape(pen, paint(0.4, 0.2, 0, "stone"), [[-0.62, -0.03], [-0.6, 0.008], [-1.8, 0.02], [-1.8, -0.045]]);
    shape(pen, paint(0.4, 0.85, 0, "stone"), [[-0.6, 0.002], [-0.6, 0.008], [-1.8, 0.02], [-1.8, 0.013]]);
    box(pen, paint(0.38, 0.5, 0, "white"), -0.642, 0, 0.022, 0.062);
    box(pen, paint(0.38, 0.5, 0, "red"), -0.642, 0.022, 0.022, 0.016);
    box(pen, paint(0.38, 0.1, 1, "lime"), -0.638, 0.062, 0.014, 0.012);
    for (const [x, y, long, mast, hull] of [[-0.45, -0.028, 0.1, 0.2, "navy"], [-0.02, -0.036, 0.1, 0.2, "white"], [-0.19, -0.052, 0.13, 0.26, "white"], [-0.86, -0.058, 0.14, 0.26, "ochre"], [0.47, -0.108, 0.13, 0.26, "navy"], [0.86, -0.112, 0.15, 0.29, "white"], [1.32, -0.108, 0.13, 0.25, "pine"]] as const) boat(pen, 0.17 - y * 0.6, x, y, long, mast, hull);
    boat(pen, 0.1, -0.3, -0.145, 0.17, 0, "red");
    // The roofs you look over.
    house(pen, { x: -1.5, y: -0.4, wide: 0.62, high: 0.2, roof: 0.09, far: 0.04, salt: 5, lamps: 0, wall: "lime", tiles: "tile" });
    house(pen, { x: 0.72, y: -0.42, wide: 0.7, high: 0.19, roof: 0.1, far: 0.04, salt: 8, lamps: 0, wall: "rose", tiles: "tile" });
  },
  estuary(pen) {
    ridge(pen, 0.9, 41, 0, 0.1, 1.2, { foot: -0.004 });
    ridge(pen, 0.76, 44, 0, 0.055, 2.6, { from: -1.8, to: 1.9, foot: -0.012, pigment: "moss" });
    for (const [x, high] of [[-0.95, 0.15], [-0.82, 0.17], [0.92, 0.14]] as const) {
      stroke(pen, paint(0.7, 0.3, 0, "navy"), 0.005, () => { pen.moveTo(x, 0); pen.lineTo(x, high); pen.moveTo(x - 0.035, high); pen.lineTo(x + 0.09, high * 1.12); });
      stroke(pen, paint(0.7, 0.3, 0, "navy"), 0.002, () => { pen.moveTo(x, high * 1.22); pen.lineTo(x + 0.09, high * 1.12); pen.moveTo(x, high); pen.lineTo(x, high * 1.22); pen.lineTo(x - 0.035, high); pen.moveTo(x + 0.075, high * 1.1); pen.lineTo(x + 0.075, high * 0.55); });
    }
    roofs(pen, 0.7, 300, 0.5, 1.8, () => 0.03, 0.035, 0.5);
    steeple(pen, 0.68, 0.76, 0, 0.03, 0.16);
    // The bridge: two towers, and the road hung from them.
    const [left, right, top, road] = [-0.36, 0.52, 0.36, 0.082];
    const cable = (x: number) => (x < left ? top - (left - x) * 0.36 : x > right ? top - (x - right) * 0.36 : 0.112 + (top - 0.112) * ((x - (left + right) / 2) / ((right - left) / 2)) ** 2);
    for (let x = -1.1; x < 1.3; x += 0.034) if (cable(x) > road) stroke(pen, paint(0.44, 0.3, 0, "blue"), 0.0016, () => { pen.moveTo(x, road); pen.lineTo(x, cable(x)); });
    for (const lift of [0, 0.007]) stroke(pen, paint(0.42, lift ? 0.8 : 0.3, 0, "blue"), 0.0045, () => { for (let x = -1.14; x <= 1.31; x += 0.02) if (x <= -1.13) pen.moveTo(x, cable(x) + lift); else pen.lineTo(x, cable(x) + lift); });
    for (const x of [left, right]) {
      for (const side of [-0.018, 0.018]) {
        box(pen, paint(0.4, 0.26, 0, "blue"), x + side - 0.006, -0.045, 0.012, top + 0.06);
        box(pen, paint(0.4, 0.9, 0, "lime"), x + side + 0.002, -0.045, 0.004, top + 0.06);
      }
      for (const y of [0.12, 0.2, 0.28, top - 0.004]) box(pen, paint(0.4, 0.5, 0, "blue"), x - 0.018, y, 0.036, 0.008);
      box(pen, paint(0.36, 0.5, 0, "stone"), x - 0.038, -0.06, 0.076, 0.03);
      round(pen, paint(0.4, 0, 1, "red"), x, top + 0.022, 0.0045);
    }
    box(pen, paint(0.4, 0.75, 0, "lime"), -1.8, road, 3.6, 0.006);
    box(pen, paint(0.4, 0.14, 0, "iron"), -1.8, road - 0.012, 3.6, 0.012);
    for (let x = -1.7; x < 1.8; x += 0.11) { box(pen, paint(0.4, 0.3, 0, "iron"), x, road, 0.002, 0.024); round(pen, paint(0.4, 0.1, 1, "lime"), x + 0.001, road + 0.026, 0.0034); }
    for (const x of [-1.24, -1.46, 1.42, 1.62]) box(pen, paint(0.4, 0.3, 0, "stone"), x, -0.04, 0.03, 0.12);
    boat(pen, 0.2, 0.12, -0.075, 0.13, 0.19, "red");
    // A jetty nobody has mended.
    for (let index = 0; index < 9; index++) { const x = -0.72 + index * 0.062; const y = -0.2 + index * 0.0095; box(pen, paint(0.1, 0.2, 0, "timber"), x, y - 0.09, 0.0085, 0.115 - index * 0.002); }
    shape(pen, paint(0.1, 0.6, 0, "timber"), [[-0.78, -0.192], [-0.2, -0.108], [-0.2, -0.118], [-0.78, -0.206]]);
    ridge(pen, 0.05, 51, -0.32, -0.17, 2.2, { from: -1.9, to: -0.5, shoulders: true, pigment: "moss" });
    reeds(pen, 0.04, 55, -1.7, -0.52, -0.23, 0.13, 210);
    reeds(pen, 0.05, 58, 0.8, 1.7, -0.26, 0.11, 130);
  },
  mountains(pen) {
    for (const [x, top, wide] of [[-1.5, 0.27, 0.5], [-0.75, 0.33, 0.52], [0.98, 0.31, 0.5], [1.6, 0.36, 0.5]] as const) peak(pen, 0.8, floor(x * 40) + 90, x, 0, top, wide);
    peak(pen, 0.62, 7, -0.2, -0.05, 0.4, 0.62);
    peak(pen, 0.56, 23, 0.3, -0.06, 0.47, 0.66);
    peak(pen, 0.5, 33, 1.12, -0.06, 0.34, 0.6);
    peak(pen, 0.52, 43, -1.1, -0.08, 0.32, 0.6);
    const wood = ridge(pen, 0.36, 61, -0.06, 0.1, 1.5, { face: 0.25, pigment: "pine" });
    for (let index = 0; index < 150; index++) { const x = -SIDE + (index / 150) * ACROSS + dice(index, 62) * 0.02; pine(pen, 0.36, x, wood(x) - 0.02, 0.05 + 0.035 * dice(index, 63)); }
    ridge(pen, 0.2, 66, -0.2, -0.05, 1.1, { face: 0.7, pigment: "grass" });
    // The railway that brings up the bread, on its bank.
    box(pen, paint(0.19, 0.3, 0, "stone"), -SIDE, -0.13, ACROSS, 0.008);
    for (let car = 0; car < 3; car++) {
      box(pen, paint(0.17, 0.4, 0, "red"), 0.62 + car * 0.082, -0.122, 0.078, 0.034);
      box(pen, paint(0.17, 0.9, 0, "lime"), 0.62 + car * 0.082, -0.088, 0.078, 0.004);
      for (let pane = 0; pane < 5; pane++) box(pen, paint(0.17, 0.1, 0.9, "slate"), 0.626 + car * 0.082 + pane * 0.0145, -0.107, 0.0095, 0.012);
    }
    for (const [x, y, wide] of [[-0.02, -0.12, 0.16], [0.26, -0.105, 0.13], [0.46, -0.135, 0.15], [-0.7, -0.115, 0.15], [1.0, -0.12, 0.16], [-1.25, -0.13, 0.17]] as const) house(pen, { x, y, wide, high: wide * 0.42, roof: wide * 0.36, far: 0.17, salt: floor(x * 50) + 90, lamps: 0.75, gable: true, wall: x > 0.2 ? "timber" : "lime", tiles: "slate" });
    for (let index = 0; index < 34; index++) { const x = -SIDE + dice(index, 71) * ACROSS; if (abs(x - 0.25) > 0.36) pine(pen, 0.1, x, -0.25 + dice(index, 72) * 0.05, 0.16 + 0.14 * dice(index, 73)); }
    ridge(pen, 0.04, 76, -0.34, -0.19, 0.9, { face: 0.85, pigment: "grass" });
    pine(pen, 0.03, -0.42, -0.28, 0.4);
    pine(pen, 0.03, 1.32, -0.3, 0.44);
    pine(pen, 0.05, 1.5, -0.28, 0.32);
  },
  fen(pen) {
    ridge(pen, 0.92, 81, 0, 0.03, 4, { foot: -0.01 });
    for (let index = 0; index < 70; index++) { const x = -SIDE + dice(index, 82) * ACROSS; round(pen, paint(0.86, 0.3, 0, "moss"), x, 0.012, 0.02 + 0.03 * dice(index, 83), 0.012 + 0.016 * dice(index, 84)); }
    box(pen, paint(0.7, 0.4, 0, "barley"), -SIDE, -0.03, ACROSS, 0.034);
    steeple(pen, 0.76, -0.62, 0, 0.026, 0.12);
    roofs(pen, 0.72, 400, -0.8, -0.42, () => 0.02, 0.03, 0.4);
    // The poplars go away down the dyke, each smaller than the last.
    for (let index = 13; index >= 0; index--) { const near = 1 / (1 + index * 0.34); poplar(pen, 0.72 - near * 0.42, 0.42 + near * 0.98, -0.012 - near * 0.05, near * 0.42 * (0.9 + 0.2 * dice(index, 85))); }
    // The dyke lies open to the sky, and the land on both sides of it doesn't.
    shape(pen, paint(0.42, 0.55, 0, "grass"), [[-SIDE, -0.025], [-0.012, -0.018], [-0.36, -HORIZON], [-SIDE, -HORIZON]]);
    shape(pen, paint(0.42, 0.5, 0, "grass"), [[SIDE, -0.025], [0.02, -0.018], [0.62, -HORIZON], [SIDE, -HORIZON]]);
    for (let index = 0; index < 9; index++) for (const side of [-1, 1]) shape(pen, paint(0.3 - index * 0.02, 0.24, 0, index % 2 ? "moss" : "earth"), [[side * 0.02, -0.02], [side * (0.5 + index * 0.2), -HORIZON], [side * (0.55 + index * 0.21), -HORIZON]]);
    // The mill.
    const [x, foot] = [0.2, -0.045];
    shape(pen, paint(0.27, 0.3, 0, "white"), [[x - 0.062, foot], [x - 0.04, 0.235], [x + 0.04, 0.235], [x + 0.062, foot]]);
    shape(pen, paint(0.27, 0.92, 0, "white"), [[x + 0.012, foot], [x + 0.01, 0.235], [x + 0.04, 0.235], [x + 0.062, foot]]);
    shape(pen, paint(0.25, 0.6, 0, "tar"), [[x - 0.047, 0.235], [x - 0.03, 0.276], [x, 0.292], [x + 0.03, 0.276], [x + 0.047, 0.235]]);
    box(pen, paint(0.25, 0.5, 0, "timber"), x - 0.066, 0.052, 0.132, 0.007);
    for (const [wx, wy] of [[-0.02, 0.1], [-0.012, 0.17]]) box(pen, paint(0.27, 0.1, 0.9, "slate"), x + wx, wy, 0.014, 0.022);
    box(pen, paint(0.27, 0.3, 0.3, "red"), x - 0.02, foot, 0.022, 0.052);
    for (let sail = 0; sail < 4; sail++) {
      pen.save();
      pen.translate(x - 0.006, 0.246);
      pen.rotate((sail * PI) / 2 + 0.42);
      box(pen, paint(0.2, 0.3, 0, "timber"), -0.0025, 0, 0.005, 0.2);
      box(pen, paint(0.24, 0.85, 0, "lime"), 0.0025, 0.03, 0.036, 0.165);
      for (let rung = 0; rung < 7; rung++) box(pen, paint(0.2, 0.1, 0, "timber"), 0.0025, 0.03 + rung * 0.0272, 0.036, 0.0022);
      box(pen, paint(0.2, 0.1, 0, "timber"), 0.019, 0.03, 0.002, 0.165);
      pen.restore();
    }
    reeds(pen, 0.06, 91, -0.72, -0.2, -0.235, 0.13, 130);
    reeds(pen, 0.06, 94, 0.46, 1.15, -0.245, 0.14, 150);
    reeds(pen, 0.03, 97, -1.8, -0.9, -0.27, 0.17, 170);
  },
  city(pen) {
    ridge(pen, 0.9, 121, 0.02, 0.15, 1.1);
    roofs(pen, 0.78, 500, -1.8, 1.8, (x) => 0.05 + 0.04 * hills(x, 122, 1.4), 0.03, 0.4, { chimney: false });
    steeple(pen, 0.72, -0.3, 0.02, 0.036, 0.25);
    steeple(pen, 0.74, 1.24, 0.03, 0.03, 0.2);
    // The dome of the old exchange, in copper that has been out in the rain for three hundred years.
    const x = 0.27;
    box(pen, paint(0.62, 0.3, 0, "lime"), x - 0.12, 0, 0.24, 0.15);
    for (let index = 0; index < 8; index++) box(pen, paint(0.62, 0.85, 0, "lime"), x - 0.108 + index * 0.0295, 0.05, 0.009, 0.092);
    box(pen, paint(0.62, 0.8, 0, "lime"), x - 0.13, 0.15, 0.26, 0.012);
    box(pen, paint(0.6, 0.35, 0, "lime"), x - 0.075, 0.16, 0.15, 0.045);
    round(pen, paint(0.6, 0.32, 0, "blue"), x, 0.205, 0.075, 0.088);
    pen.save();
    pen.beginPath();
    pen.ellipse(x, 0.205, 0.075, 0.088, 0, 0, PI * 2);
    pen.clip();
    round(pen, paint(0.6, 0.95, 0, "blue"), x + 0.046, 0.222, 0.056, 0.08);
    pen.restore();
    box(pen, paint(0.6, 0.5, 0, "lime"), x - 0.012, 0.29, 0.024, 0.028);
    shape(pen, paint(0.6, 0.8, 0, "brass"), [[x - 0.015, 0.318], [x, 0.37], [x + 0.015, 0.318]]);
    roofs(pen, 0.58, 540, -1.8, 1.8, (at) => 0.03 + 0.05 * hills(at, 124, 1.9), 0.048, 0.5);
    steeple(pen, 0.44, 0.78, -0.05, 0.062, 0.37);
    roofs(pen, 0.42, 580, -1.8, 1.8, (at) => -0.02 + 0.04 * hills(at, 126, 1.6), 0.07, 0.55);
    // Between the houses in front there are other houses, and under them a street with a tram in it.
    box(pen, paint(0.34, 0.1, 0, "brick"), -SIDE, -HORIZON, ACROSS, HORIZON + 0.004);
    box(pen, paint(0.26, 0.42, 0, "stone"), -SIDE, -HORIZON, ACROSS, 0.115);
    roofs(pen, 0.27, 620, -1.75, 1.8, () => -0.06, 0.1, 0.5);
    box(pen, paint(0.25, 0.75, 0, "stone"), -SIDE, -0.168, ACROSS, 0.01);
    box(pen, paint(0.25, 0.14, 0, "iron"), -SIDE, -0.174, ACROSS, 0.006);
    for (const y of [-0.212, -0.224]) box(pen, paint(0.22, 0.5, 0, "iron"), -SIDE, y, ACROSS, 0.0018);
    for (const at of [-1.32, -0.94, -0.56, -0.16, 0.22, 0.6, 0.98, 1.36, 1.72]) lantern(pen, 0.24, at, -0.17, 0.088);
    stroke(pen, paint(0.24, 0.2, 0, "iron"), 0.0016, () => { pen.moveTo(-SIDE, -0.112); pen.lineTo(SIDE, -0.112); });
    const tram = -0.11;
    box(pen, paint(0.2, 0.3, 0, "red"), tram, -0.21, 0.23, 0.064);
    box(pen, paint(0.2, 0.75, 0, "lime"), tram, -0.178, 0.23, 0.005);
    box(pen, paint(0.2, 0.7, 0, "lime"), tram - 0.003, -0.148, 0.236, 0.007);
    for (let pane = 0; pane < 9; pane++) box(pen, paint(0.2, 0.15, 1, "slate"), tram + 0.0085 + pane * 0.0242, -0.172, 0.0185, 0.021);
    for (const wheel of [0.04, 0.066, 0.162, 0.188]) round(pen, paint(0.2, 0.05, 0, "tar"), tram + wheel, -0.21, 0.0072);
    stroke(pen, paint(0.2, 0.2, 0, "tar"), 0.0024, () => { pen.moveTo(tram + 0.1, -0.141); pen.lineTo(tram + 0.124, -0.126); pen.lineTo(tram + 0.1, -0.112); });
    // Your own roof, with its pots and an aerial for a set that's long gone.
    house(pen, { x: -1.36, y: -0.42, wide: 0.86, high: 0.22, roof: 0.11, far: 0.04, salt: 4, lamps: 0, chimney: false, wall: "brick", tiles: "slate" });
    house(pen, { x: 0.5, y: -0.44, wide: 0.98, high: 0.21, roof: 0.13, far: 0.03, salt: 7, lamps: 0, chimney: false, wall: "brick", tiles: "slate" });
    for (const [at, foot] of [[0.72, -0.13], [1.24, -0.12], [-1.12, -0.12], [-0.68, -0.12]] as const) {
      box(pen, paint(0.05, 0.26, 0, "brick"), at, foot, 0.082, 0.12);
      box(pen, paint(0.05, 0.6, 0, "brick"), at + 0.056, foot, 0.026, 0.12);
      box(pen, paint(0.04, 0.8, 0, "stone"), at - 0.006, foot + 0.12, 0.094, 0.01);
      for (const pot of [0.008, 0.034, 0.06]) box(pen, paint(0.05, 0.5, 0, "tile"), at + pot, foot + 0.13, 0.015, 0.03);
    }
    stroke(pen, paint(0.03, 0.2, 0, "tar"), 0.004, () => { pen.moveTo(1.02, -0.12); pen.lineTo(1.02, 0.12); });
    for (const [y, half] of [[0.112, 0.05], [0.088, 0.042], [0.064, 0.034]] as const) stroke(pen, paint(0.03, 0.2, 0, "tar"), 0.0028, () => { pen.moveTo(1.02 - half, y); pen.lineTo(1.02 + half, y); });
  },
  isle(pen) {
    ridge(pen, 0.93, 151, 0, 0.05, 2, { from: -1.8, to: -0.2, shoulders: true, foot: -0.004 });
    const top = ridge(pen, 0.6, 153, -0.02, 0.21, 2.1, { from: 0.5, to: 1.5, shoulders: true, face: 0.5, foot: -0.02, pigment: "moss" });
    box(pen, paint(0.55, 0.9, 0, "white"), 0.712, top(0.72) - 0.02, 0.016, 0.193 - top(0.72) + 0.02);
    round(pen, paint(0.55, 0.1, 1, "lime"), 0.72, 0.193, 0.007);
    // The stack where the birds are, with the birds.
    shape(pen, paint(0.52, 0.2, 0, "stone"), [[-0.5, -0.02], [-0.475, 0.1], [-0.44, 0.165], [-0.385, 0.172], [-0.355, 0.09], [-0.32, -0.02]]);
    shape(pen, paint(0.52, 0.9, 0, "chalk"), [[-0.41, -0.02], [-0.415, 0.09], [-0.44, 0.165], [-0.385, 0.172], [-0.355, 0.09], [-0.32, -0.02]]);
    shape(pen, paint(0.52, 0.8, 0, "white"), [[-0.462, 0.128], [-0.44, 0.165], [-0.385, 0.172], [-0.368, 0.126], [-0.394, 0.142], [-0.42, 0.13]]);
    for (let index = 0; index < 26; index++) {
      const [x, y, wing] = [-0.42 + (dice(index, 161) - 0.4) * 0.5, 0.15 + dice(index, 162) * 0.2, 0.0055 + 0.006 * dice(index, 163)];
      stroke(pen, paint(0.4, 0.5, 0, "tar"), 0.0019, () => { pen.moveTo(x - wing, y + wing * 0.5); pen.quadraticCurveTo(x - wing * 0.4, y + wing * 0.7, x, y); pen.quadraticCurveTo(x + wing * 0.4, y + wing * 0.7, x + wing, y + wing * 0.4); });
    }
    const grass = ridge(pen, 0.22, 171, -0.22, -0.03, 1.25, { from: -0.32, to: 1.9, shoulders: true, face: 0.75, pigment: "grass" });
    for (let index = 0; index < 34; index++) { const x = -0.18 + index * 0.05; round(pen, paint(0.2, 0.3 + 0.4 * dice(index, 172), 0, index % 3 ? "moss" : "stone"), x, grass(x) - 0.012, 0.028, 0.012); }
    house(pen, { x: 0.13, y: grass(0.2) - 0.02, wide: 0.19, high: 0.062, roof: 0.046, far: 0.17, salt: 2, lamps: 0.8, wall: "white", tiles: "slate" });
    house(pen, { x: 0.36, y: grass(0.4) - 0.022, wide: 0.1, high: 0.046, roof: 0.032, far: 0.18, salt: 6, lamps: 0.4, chimney: false, wall: "red", tiles: "tar" });
    // Washing. Somebody believes the forecast.
    stroke(pen, paint(0.16, 0.2, 0, "timber"), 0.0022, () => { pen.moveTo(-0.06, grass(-0.06)); pen.lineTo(-0.06, grass(-0.06) + 0.06); pen.quadraticCurveTo(0.02, grass(0) + 0.045, 0.095, grass(0.1) + 0.056); pen.lineTo(0.095, grass(0.1)); });
    for (const [x, wide, long, cloth] of [[-0.036, 0.024, 0.03, "white"], [-0.004, 0.03, 0.036, "navy"], [0.034, 0.018, 0.026, "white"], [0.06, 0.02, 0.03, "ochre"]] as const) box(pen, paint(0.14, 0.95, 0, cloth), x, grass(0.02) + 0.05 - long, wide, long);
    boat(pen, 0.24, -0.62, -0.09, 0.12, 0, "navy");
    ridge(pen, 0.04, 181, -0.34, -0.2, 2.6, { from: -1.9, to: 0.1, face: 0.5, shoulders: true, pigment: "heath" });
    reeds(pen, 0.04, 184, -1.5, -0.2, -0.24, 0.06, 120, "grass");
  },
  plain(pen) {
    ridge(pen, 0.92, 191, 0, 0.075, 0.9);
    for (let index = 0; index < 60; index++) { const x = -SIDE + dice(index, 192) * ACROSS; round(pen, paint(0.8, 0.3, 0, "moss"), x, 0.004, 0.02 + 0.03 * dice(index, 193), 0.012 + 0.012 * dice(index, 194)); }
    box(pen, paint(0.66, 0.6, 0, "barley"), -SIDE, -HORIZON, ACROSS, HORIZON + 0.004);
    box(pen, paint(0.6, 0.5, 0, "grass"), -SIDE, -0.034, ACROSS, 0.012);
    shape(pen, paint(0.4, 0.72, 0, "barley"), [[-SIDE, -0.045], [SIDE, -0.03], [SIDE, -HORIZON], [-SIDE, -HORIZON]]);
    // The rows all run to one place.
    for (let index = -26; index < 27; index++) shape(pen, paint(0.28, 0.34, 0, "stubble"), [[-0.25 + index * 0.012, -0.03], [-0.25 + index * 0.115, -HORIZON], [-0.25 + index * 0.115 + 0.044, -HORIZON]]);
    const at = 0.2;
    house(pen, { x: at + 0.12, y: -0.045, wide: 0.27, high: 0.085, roof: 0.085, far: 0.26, salt: 12, lamps: 0.12, chimney: false, wall: "red", tiles: "slate" });
    house(pen, { x: at + 0.44, y: -0.042, wide: 0.12, high: 0.056, roof: 0.04, far: 0.29, salt: 15, lamps: 0.7, wall: "white", tiles: "tile" });
    for (const [x, wide, high] of [[at - 0.1, 0.078, 0.29], [at - 0.005, 0.078, 0.29], [at + 0.082, 0.05, 0.21]] as const) {
      box(pen, paint(0.24, 0.32, 0, "blue"), x, -0.045, wide, high);
      box(pen, paint(0.24, 0.62, 0, "blue"), x + wide * 0.56, -0.045, wide * 0.28, high);
      box(pen, paint(0.24, 1, 0, "white"), x + wide * 0.66, -0.045, wide * 0.12, high);
      pen.fillStyle = paint(0.23, 0.9, 0, "white");
      pen.beginPath();
      pen.ellipse(x + wide / 2, high - 0.045, wide / 2, wide * 0.36, 0, 0, PI);
      pen.fill();
      for (let band = 1; band < 6; band++) box(pen, paint(0.24, 0.1, 0, "iron"), x, -0.045 + (high * band) / 6, wide, 0.0022);
    }
    for (let index = 7; index >= 0; index--) {
      const near = 1 / (1 + index * 0.42);
      const [x, y, high] = [-0.28 - near * 0.98, -0.02 - near * 0.1, near * 0.42];
      box(pen, paint(0.55 - near * 0.42, 0.3, 0, "timber"), x - near * 0.005, y, near * 0.01, high);
      box(pen, paint(0.55 - near * 0.42, 0.5, 0, "timber"), x - near * 0.05, y + high * 0.9, near * 0.1, near * 0.008);
    }
    for (const lift of [-0.05, 0.05]) stroke(pen, paint(0.34, 0.2, 0, "tar"), 0.0014, () => { pen.moveTo(-1.8, 0.4); pen.quadraticCurveTo(-1.3 + lift, 0.22, -1.26 + lift, 0.268); pen.quadraticCurveTo(-1.02 + lift, 0.13, -0.97 + lift * 0.7, 0.166); pen.quadraticCurveTo(-0.84, 0.08, -0.81 + lift * 0.5, 0.115); pen.lineTo(-0.45, 0.03); });
    tree(pen, 0.24, 201, -0.42, -0.07, 0.24);
    tree(pen, 0.4, 206, 1.05, -0.04, 0.15);
    for (let x = -1.8; x < 1.8; x += 0.21) { box(pen, paint(0.05, 0.3, 0, "timber"), x, -0.28, 0.012, 0.12); box(pen, paint(0.05, 0.8, 0, "timber"), x, -0.162, 0.012, 0.005); }
    for (const y of [-0.182, -0.218]) stroke(pen, paint(0.05, 0.5, 0, "iron"), 0.0028, () => { for (let x = -1.8; x < 1.8; x += 0.21) { pen.moveTo(x, y); pen.quadraticCurveTo(x + 0.105, y - 0.008, x + 0.21, y); } });
    reeds(pen, 0.04, 211, -1.8, 1.8, -0.28, 0.09, 260, "barley");
  },
};

export type Vista = { /** What the light needs to know. */ land: HTMLCanvasElement; /** What it's painted with, half as fine. */ dye: HTMLCanvasElement };
const made = new Map<View, Vista>();
const cut = (view: View, share: number) => {
  const canvas = Object.assign(document.createElement("canvas"), { width: LAND.width * share, height: LAND.height * share });
  const pen = canvas.getContext("2d")!;
  pen.setTransform(UNIT * share, 0, 0, -UNIT * share, (LAND.width * share) / 2, (UP - HORIZON) * UNIT * share);
  views[view](pen);
  return canvas;
};
/** A view, cut out. Drawn the first time it's looked at. */
export function vistaOf(view: View): Vista {
  let vista = made.get(view);
  if (!vista) {
    const land = cut(view, 1);
    let dye = land;
    dyed(() => (dye = cut(view, 0.5)));
    made.set(view, (vista = { land, dye }));
  }
  return vista;
}
