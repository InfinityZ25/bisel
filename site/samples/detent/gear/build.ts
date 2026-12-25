/* What the gear is built of. The cup, the bearing and the painted tooth give as the cam goes round in them: the card bends those. */
import { TURN, rad, type Point } from "../gl/matrix.js";
import { arc, circle, line, marks, placed, solid, rounded, type Ring, type Spot } from "../gl/shape.js";
import type { Thing, Way } from "../gl/view.js";
import { GEAR, HOME, ringTeeth, cupTeeth } from "./teeth.js";

export const Z = { scale: 3, seat: 14, flange: 20, cup: 24, ringFrom: 44, ring: 60, bearing: [50, 59.2], cam: [49, 59.6], hub: 67, arm: 71.5, knob: 91 } as const;
export const R = { ring: 86, step: 78, rim: 55.8, shell: 57.2, floor: 54, outer: 53.4, balls: 50.2, ball: 2.9, inner: 47, cam: 44.6, hub: 10, arm: 36 } as const;
export const BALLS = 23;
/** Half as wide as the bench is. */
export const HALF = 98;
/** How far each part is lifted, from the top down. */
export const APART = { cam: 206, bearing: 152, cup: 86 };

const hexagon = (r: number, x: number, y: number, z: number): [Spot[], [], number] => [circle(r, 6, x, y), [], z];
/** Bent all the way down, as the bearing is: it's as low as the cam reaches. */
const THROUGH: [number, number] = [-1000, -999];
const bent = (from: number, to: number): Way => ({ kind: 1, bend: [GEAR.push, HOME, from, to] });
/** One tooth as it's cut: a little of the rim, and the tooth. */
const toothOf = (tooth: Ring): Spot[] => {
  const middle = [(tooth[0][0] + tooth[3][0]) / 2, (tooth[0][1] + tooth[3][1]) / 2];
  return tooth.map(([x, y]) => [middle[0] + (x - middle[0]) * 0.9, middle[1] + (y - middle[1]) * 0.9]);
};

export function buildGear() {
  const [bed, print, steel, polished, blued, dark, paint] = [solid(), solid(), solid(), solid(), solid(), solid(), solid()];
  bed.cut(rounded([[-HALF, -HALF, 20], [HALF, -HALF, 20], [HALF, HALF, 20], [-HALF, HALF, 20]], 12), [], -12, 0, { bevel: 1.8 });
  for (const [x, y] of circle(108, 4, 0, 0, Math.PI / 4)) dark.turn([[7, -17], [7.6, -16], [7.6, -12]], { at: [x, y, 0] });
  for (const [x, y] of circle(118, 4, 0, 0, Math.PI / 4)) {
    polished.turn([[4.1, 0], [3.9, 0.25], [3.2, 0.25]], { at: [x, y, 0], count: 32 });
    blued.pin(3, 0, 1, { at: [x, y, 0], bevel: 0.35, count: 32 });
    dark.sheet(placed([[-2.4, -0.42], [2.4, -0.42], [2.4, 0.42], [-2.4, 0.42]], x * 3 + y, x, y), [], 1.04);
  }
  // The scale what comes out is read on: five degrees to a line.
  bed.cut(circle(82, 140), [], 0, Z.scale, { bevel: 0.7 });
  marks(print, 72, { r: 79, long: 2.6, wide: 0.42, z: Z.scale + 0.06, major: 6, longer: 6, from: HOME });
  line(print, 79.5, 0.35, Z.scale + 0.06, [0, 0], 140);
  paint.sheet(placed([[71.6, 0], [66, 2.4], [66, -2.4]], HOME), [], Z.scale + 0.07);
  steel.pin(38, Z.scale, Z.scale + 2.4, { count: 72 }).pin(27, Z.scale + 2.4, Z.seat, { count: 64, bevel: 0.3 });
  const bolt = (x: number, y: number, z: number, r: number) => {
    polished.pin(r, z, z + r * 0.68, { at: [x, y, 0], bevel: r * 0.18, count: 24 });
    dark.sheet(...hexagon(r * 0.5, x, y, z + r * 0.68 + 0.05));
  };
  for (const [x, y] of circle(33.5, 8, 0, 0, 0.2)) bolt(x, y, Z.scale + 2.4, 2);
  for (const [x, y] of circle(79.5, 4)) {
    polished.turn([[7, Z.scale], [7, Z.scale + 1.6], [6.4, Z.scale + 2.2], [4.2, Z.scale + 2.2], [4.2, Z.ringFrom]], { at: [x, y, 0] });
  }
  // The ring: a step for the bolts, and a rim that's cut as deep as the teeth are.
  const ring = solid().cut(circle(R.ring, 160), [circle(R.step - 0.4, 160)], Z.ringFrom, Z.ring - 4, { bevel: 0.9 }).cut(circle(R.step, 160), [ringTeeth()], Z.ringFrom, Z.ring, { bevel: 0.3 }).done();
  for (const [x, y] of circle(72.6, 12, 0, 0, HOME + Math.PI / 12)) bolt(x, y, Z.ring, 2.7);
  paint.sheet(placed([[64.8, 0], [69, 2.1], [69, -2.1]], HOME), [], Z.ring + 0.05);

  // What turns with the cup: its foot, and the hand on the scale.
  const foot = solid().pin(34, Z.seat, Z.flange, { count: 64 }).pin(22, Z.flange, Z.cup + 0.4, { count: 48 }).done();
  const hand = solid().cut([[74, 0], [70, 0.7], [52, 2.4], [33, 4], [33, -4], [52, -2.4], [70, -0.7]], [], Z.seat + 1.2, Z.flange - 1.6, { bevel: 0.35 }).done();
  const teeth = cupTeeth(0, 0, 0, 0);
  const shell: Spot[] = [[22, Z.cup], ...Array.from({ length: 7 }, (_, i): Spot => [R.shell - (R.shell - R.floor) * (1 - i / 6) ** 2, Z.cup + i]), [R.shell, Z.ringFrom + 2]];
  const cup = solid()
    .cut(teeth, [circle(R.rim, 144)], Z.ringFrom + 2, Z.ring, { bevel: 0.25 })
    .turn(shell, { count: 144 })
    .turn([[R.rim, Z.ringFrom + 2], [R.rim, Z.cup + 4.4], [R.rim - 0.7, Z.cup + 3], [R.rim - 2.2, Z.cup + 2.4], [0, Z.cup + 2.4]], { count: 144 })
    .pin(22, Z.cup + 2.4, Z.cup + 5.4, { count: 48 }).done();
  const cupBolts = solid();
  const cupHoles = solid();
  for (const [x, y] of circle(16.4, 8)) {
    cupBolts.pin(2.1, Z.cup + 5.4, Z.cup + 6.8, { at: [x, y, 0], bevel: 0.35, count: 24 });
    cupHoles.sheet(...hexagon(1.05, x, y, Z.cup + 6.85));
  }
  cupHoles.sheet(circle(8, 40), [], Z.cup + 5.45);
  const painted = solid().cut(toothOf(teeth.slice(0, 4)), [], Z.ring - 0.6, Z.ring + 0.1, { bevel: 0.1 }).done();

  const races = solid().cut(circle(R.outer + 1.7, 144), [circle(R.outer - 0.2, 144)], ...Z.bearing, { bevel: 0.3 }).cut(circle(R.inner + 0.2, 144), [circle(R.cam + 0.4, 144)], ...Z.bearing, { bevel: 0.3 }).done();
  const cage = solid().cut(circle(R.balls + 0.9, 144), [circle(R.balls - 0.9, 144)], Z.bearing[0] + 1.5, Z.bearing[1] - 1.7, { bevel: 0.2 }).done();
  const ball = solid().ball(R.ball, { count: 20 }).done();

  // The cam: stiff, always an oval, and lightened by four slots.
  const oval = (angle: number) => R.cam + GEAR.push * Math.cos(2 * angle);
  const slots = [[0, 0.62, 38], [Math.PI, 0.62, 38], [Math.PI / 2, 0.5, 35], [-Math.PI / 2, 0.5, 35]].map(([middle, wide, far]) => {
    const [outer, inner] = [arc(far, middle - wide, middle + wide, 12), arc(19.5, middle + wide * 0.86, middle - wide * 0.86, 8)];
    return rounded([...outer, ...inner].map(([x, y], i) => [x, y, i === 0 || i === 12 || i === 13 || i === 21 ? 2.2 : 0] as const), 4);
  });
  const cam = solid().cut(circle(oval, 160), slots, ...Z.cam, { bevel: 0.6 }).done();
  const hub = solid().pin(15, Z.cam[1], Z.cam[1] + 2, { count: 48 }).pin(R.hub, Z.cam[1] + 2, Z.hub, { count: 40 }).done();
  const arm = solid().cut([...arc(8, Math.PI / 2, Math.PI * 1.5, 16), ...arc(5.6, -Math.PI / 2, Math.PI / 2, 14).map(([x, y]): Spot => [x + R.arm, y])], [], Z.hub, Z.arm, { bevel: 0.7 }).done();
  const cap = solid().pin(4.4, Z.arm, Z.arm + 1.6).done();
  const socket = solid().sheet(...hexagon(2.2, 0, 0, Z.arm + 1.65)).done();
  const stem = solid().pin(3.4, Z.arm, Z.arm + 2.6, { at: [R.arm, 0, 0] }).done();
  const knob = solid().turn([[4.4, Z.arm + 2.4], [5.2, Z.arm + 3.2], [4.6, Z.arm + 8], [5.4, Z.knob - 4], [5.2, Z.knob - 1.6], [3.8, Z.knob - 0.3], [0, Z.knob]], { at: [R.arm, 0, 0], count: 36 }).done();

  const flex = (mesh: Thing["mesh"], stuff: Thing["stuff"], part: string, way: Way, flat?: boolean) => ({ mesh, stuff, part, way, flat });
  const moving = {
    foot: [{ mesh: foot, stuff: "steel" as const, part: "cup" }, { mesh: hand, stuff: "blued" as const, part: "hand" }] as Thing[],
    cup: [flex(cup, "brass", "cup", bent(Z.cup, Z.ring)), flex(cupBolts.done(), "polished", "cup", bent(Z.cup, Z.ring)), flex(cupHoles.done(), "dark", "cup", bent(Z.cup, Z.ring), true), flex(painted, "paint", "cup", bent(Z.cup, Z.ring), true)],
    bearing: [flex(races, "steel", "bearing", bent(...THROUGH)), flex(cage, "brass", "bearing", bent(...THROUGH))],
    balls: [flex(ball, "polished", "bearing", { kind: 3, bend: [GEAR.push, HOME, 0, 0], more: [HOME, TURN / BALLS, R.balls, 0], count: BALLS })],
    cam: [{ mesh: cam, stuff: "cast" as const, part: "cam" }, { mesh: hub, stuff: "steel" as const, part: "cam" }, { mesh: arm, stuff: "planed" as const, part: "cam" }, { mesh: cap, stuff: "polished" as const, part: "cam" }, { mesh: socket, stuff: "dark" as const, part: "cam", flat: true }, { mesh: stem, stuff: "polished" as const, part: "cam" }, { mesh: knob, stuff: "ruby" as const, part: "cam" }] as Thing[],
  };
  const fixed: Thing[] = [
    { mesh: bed.done(), stuff: "bed" },
    { mesh: print.done(), stuff: "print", flat: true },
    { mesh: steel.done(), stuff: "steel" },
    { mesh: ring, stuff: "steel", part: "ring" },
    { mesh: polished.done(), stuff: "polished" },
    { mesh: blued.done(), stuff: "blued" },
    { mesh: dark.done(), stuff: "dark" },
    { mesh: paint.done(), stuff: "paint", flat: true },
  ];
  return { moving, things: [...fixed, ...Object.values(moving).flat()] };
}
/** The corners of the bench and the top of it all, for the camera. */
export const endsOf = (top: number): readonly Point[] => [...circle(HALF * 1.33, 4, 0, 0, rad(45)).map(([x, y]): Point => [x, y, -10]), ...circle(R.ring, 8).map(([x, y]): Point => [x, y, Z.ring]), [0, 0, top], [30, 0, top], [0, 30, top], [-30, 0, top], [0, -30, top]];
