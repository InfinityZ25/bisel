/* What the ball's machine is built of: a base with a box that does the sums, six legs, a plate and a ball. */
import { rad, type Point } from "../gl/matrix.js";
import { circle, line, marks, placed, rounded, solid, type Mesh, type Spot, STRIDE } from "../gl/shape.js";
import type { Reach, Thing } from "../gl/view.js";
import { BALL, FROM, PLATE, Z, feet, heads } from "./plate.js";

export const BASE = 114;
export const BOX = { r: 30, high: 13, slide: 16.5 };
export const reach: Reach = { x: 0, y: 0, r: 128, low: -17, high: 132 };
export const ends: readonly Point[] = [...circle(BASE, 12).map(([x, y]): Point => [x, y, -8]), ...circle(PLATE.r + 2, 12).map(([x, y]): Point => [x, y, Z.plate + 15])];
/** How many places behind the ball are drawn. */
export const TRAIL = 72;

const out = (r: number, angle: number): Spot => [Math.cos(angle) * r, Math.sin(angle) * r];
/** Each leg's cable, from its foot to the box, bent once and lying on the base. */
const cable = ([x, y]: Point, index: number): Point[] => {
  const angle = Math.atan2(y, x);
  const side = index % 2 ? 1 : -1;
  const [a, b, c, d] = [out(84, angle), out(60, angle - side * 0.12), out(50, angle + side * 0.3), out(BOX.r - 6, angle + side * 0.16)];
  return Array.from({ length: 21 }, (_, i): Point => {
    const t = i / 20;
    const mix = (n: 0 | 1) => (1 - t) ** 3 * a[n] + 3 * (1 - t) ** 2 * t * b[n] + 3 * (1 - t) * t * t * c[n] + t ** 3 * d[n];
    return [mix(0), mix(1), 1.7];
  });
};

/** The way the ball came, thinner the longer ago. */
export function trailOf(): Mesh & { write: (places: readonly Spot[]) => void } {
  const points = new Float32Array(TRAIL * 2 * STRIDE);
  for (let i = 0; i < TRAIL * 2; i++) points[i * STRIDE + 5] = 1;
  const faces = new Uint32Array(Array.from({ length: TRAIL - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2]).flat());
  return {
    points,
    faces,
    write(places) {
      const last = places.length - 1;
      for (let i = 0; i < TRAIL; i++) {
        const [here, before, after] = [i, i - 1, i + 1].map((at) => places[Math.min(last, Math.max(0, at))]);
        const [dx, dy] = [after[0] - before[0], after[1] - before[1]];
        const long = Math.hypot(dx, dy) || 1;
        const half = i > last ? 0 : 0.95 * (1 - i / Math.max(1, last));
        for (const side of [0, 1]) {
          const at = (i * 2 + side) * STRIDE;
          points[at] = here[0] - (dy / long) * half * (side ? 1 : -1);
          points[at + 1] = here[1] + (dx / long) * half * (side ? 1 : -1);
          points[at + 2] = 0.1;
        }
      }
    },
  };
}

export function buildBall() {
  const [bed, print, steel, polished, brass, blued, dark, cables] = [solid(), solid(), solid(), solid(), solid(), solid(), solid(), solid()];
  bed.cut(circle(BASE, 180), [], -12, 0, { bevel: 1.8 });
  for (const [x, y] of circle(BASE - 20, 6, 0, 0, 0.5)) dark.turn([[8, -17], [8.6, -16], [8.6, -12]], { at: [x, y, 0] });
  marks(print, 120, { r: BASE - 6, long: 2, wide: 0.42, z: 0.06, major: 10, longer: 4.4, from: rad(FROM) });
  line(print, BASE - 5.6, 0.35, 0.06, [0, 0], 160);
  for (const [x, y] of circle(98, 6, 0, 0, rad(40))) {
    polished.turn([[4.1, 0], [3.9, 0.25], [3.2, 0.25]], { at: [x, y, 0], count: 32 });
    blued.pin(3, 0, 1, { at: [x, y, 0], bevel: 0.35, count: 32 });
    dark.sheet(placed([[-2.4, -0.42], [2.4, -0.42], [2.4, 0.42], [-2.4, 0.42]], x * 3 + y, x, y), [], 1.04);
  }
  // The pads the legs stand on, one to a pair.
  for (let i = 0; i < 3; i++) {
    const angle = rad(FROM + i * 120);
    const at = out(90, angle);
    steel.cut(placed(rounded([[-11.5, -26, 5], [11.5, -26, 5], [11.5, 26, 5], [-11.5, 26, 5]]), angle, ...at), [], 0, 3.4, { bevel: 0.7 });
    for (const w of [-22, 22]) for (const d of [-7.4, 7.4]) {
      const [[x, y]] = placed([[d, w]], angle, ...at);
      polished.pin(1.6, 3.4, 4.5, { at: [x, y, 0], count: 20 });
      dark.sheet(circle(0.85, 6, x, y), [], 4.55);
    }
  }
  feet.forEach((foot, i) => {
    cables.wire(cable(foot, i), 1.7);
    // A joint is a ball in a socket.
    brass.turn([[7.4, 3.4], [7.4, 5.4], [6.8, 6], [5.2, 6], [5.4, 9.2], [4.8, 9.6]], { at: [foot[0], foot[1], 0], count: 36 });
    polished.ball(5, { at: foot, count: 28 });
  });
  // The box that does the sums: six slides on it say how long each leg is.
  bed.cut(rounded([0, 1, 2, 3, 4, 5].map((i) => [...out(BOX.r, rad(40 + i * 60)), 4.5] as const)), [], 0, BOX.high, { bevel: 1.2 });
  brass.pin(5.2, BOX.high, BOX.high + 1.6, { count: 36 });
  for (const [x, y] of feet) dark.sheet(placed(rounded([[9.4, -1.2, 1.19], [23.6, -1.2, 1.19], [23.6, 1.2, 1.19], [9.4, 1.2, 1.19]], 6), Math.atan2(y, x)), [], BOX.high + 0.05);

  const barrel = solid().pin(5, 9, 58, { count: 32 }).done();
  const collars = solid().pin(5.8, 4.4, 9.4, { count: 32 }).pin(5.9, 57.6, 62.5, { count: 32, bevel: 0.7 }).done();
  const rod = solid().pin(2.5, -54, -8.6, { count: 24, bevel: 0 }).ball(4.2, { count: 24 }).done();
  const neck = solid().turn([[2.5, -9.6], [3.7, -8.8], [3.7, -3.6], [3, -3]], { count: 24 }).done();
  const slide = solid().pin(2.5, BOX.high, BOX.high + 1.8, { count: 24 }).done();
  const all = feet.map((_, i) => ({
    lower: [{ mesh: barrel, stuff: "cast", part: "legs" }, { mesh: collars, stuff: "brass", part: "legs" }] as Thing[],
    upper: [{ mesh: rod, stuff: "polished", part: "legs" }, { mesh: neck, stuff: "steel", part: "legs" }] as Thing[],
    slide: { mesh: slide, stuff: i ? "polished" : "polished", part: "box" } as Thing,
  }));

  const tray = solid()
    .turn([[PLATE.under - 2, -8], [PLATE.under, -7.4], [PLATE.under, -5.4], [PLATE.r - 1, -PLATE.thick], [PLATE.r, -PLATE.thick + 1], [PLATE.r, PLATE.deep - 0.9], [PLATE.r - 0.9, PLATE.deep], [PLATE.lip + 0.7, PLATE.deep], [PLATE.lip, PLATE.deep - 0.7], [PLATE.lip, 0]], { count: 144 });
  for (const [x, y, z] of heads) tray.pin(3.4, z + 2.6, -7, { at: [x, y, 0], count: 24 });
  const floor = solid().sheet(circle(PLATE.lip + 0.2, 144), [], 0).done();
  const lines = solid();
  for (const r of [15, 30, 45, 60]) line(lines, r, 0.4, 0.05, [0, 0], 120);
  for (let i = 0; i < 3; i++) lines.sheet(placed([[-PLATE.lip, -0.2], [PLATE.lip, -0.2], [PLATE.lip, 0.2], [-PLATE.lip, 0.2]], rad(FROM + i * 60)), [], 0.04);
  const aim = solid().sheet(circle(BALL + 3.6, 56), [circle(BALL + 2.5, 56)], 0.12).sheet(circle(1.1, 20), [], 0.12).done();
  const trail = trailOf();

  const ball = solid().ball(BALL, { count: 56 }).done();
  // A band round it and a spot at either end, or nobody could see it roll.
  const shell = (from: number, to: number, steps: number): Spot[] => Array.from({ length: steps + 1 }, (_, i) => out(BALL + 0.03, rad(from + ((to - from) * i) / steps)));
  const paint = solid().turn(shell(-10, 10, 4), { count: 56 }).turn(shell(62, 90, 6), { count: 40 }).turn(shell(-90, -62, 6), { count: 40 }).done();

  const moving = {
    legs: all,
    plate: [{ mesh: tray.done(), stuff: "steel", part: "plate" }, { mesh: floor, stuff: "bed", part: "plate" }, { mesh: lines.done(), stuff: "print", part: "plate", flat: true }, { mesh: trail, stuff: "print", part: "ball", flat: true }] as Thing[],
    aim: { mesh: aim, stuff: "paint", part: "ball", flat: true } as Thing,
    ball: [{ mesh: ball, stuff: "polished", part: "ball" }, { mesh: paint, stuff: "paint", part: "ball", flat: true }] as Thing[],
    trail,
  };
  const fixed: Thing[] = [
    { mesh: bed.done(), stuff: "bed", part: "box" },
    { mesh: print.done(), stuff: "print", flat: true },
    { mesh: steel.done(), stuff: "planed" },
    { mesh: polished.done(), stuff: "polished" },
    { mesh: brass.done(), stuff: "brass" },
    { mesh: blued.done(), stuff: "blued" },
    { mesh: dark.done(), stuff: "dark", part: "box" },
    { mesh: cables.done(), stuff: "dark" },
  ];
  return { moving, things: [...fixed, ...all.flatMap(({ lower, upper, slide }) => [...lower, ...upper, slide]), ...moving.plate, moving.aim, ...moving.ball] };
}
