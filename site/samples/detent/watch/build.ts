/* What the watch is built of. Every part is made round its own axis and put in its place, so that turning it costs nothing. */
import { TURN, move, rad, type Point } from "../gl/matrix.js";
import { arc, circle, line, marks, placed, rounded, solid, type Ring, type Spot } from "../gl/shape.js";
import type { Reach, Thing, Way } from "../gl/view.js";
import { BALANCE, PIN, PITCH, PIVOT, STONES, SWING, TEETH, tooth } from "./works.js";

/** The works lie on the bench with the wheel nearest and the balance furthest. */
const room = ([x, y]: Spot): Spot => [-x, 62 - y];
export const AT = { wheel: room([0, 0]), fork: room(PIVOT), balance: room(BALANCE), drive: [50, 76.3] as Spot };
export const Z = { drive: [5, 8.4], pinion: [5, 10.4], hand: 11.4, works: [14, 18], roller: [23, 26], rim: [62, 67], spring: 72.6, cock: [82, 87.5] } as const;
export const RIM = { in: 55, out: 62 };
export const reach: Reach = { x: 18, y: 3, r: 150, low: -17, high: 92 };
/** Eight teeth to a leaf's twelve would be another watch. These make the seconds hand go round once in 360 ticks. */
const DRIVE = { teeth: 96, leaves: 8, module: 1 };
export const GEARED = DRIVE.teeth / DRIVE.leaves;
/** Which way the driving wheel is from the escape wheel, and how it's turned for its teeth to miss the leaves. */
const toward = Math.atan2(AT.drive[1] - AT.wheel[1], AT.drive[0] - AT.wheel[0]);
export const MESH = { drive: toward + Math.PI + Math.PI / DRIVE.teeth, pinion: toward };
/** Which way the machine looks before it's turned. */
export const HOME = rad(40);

/** What's cut out of a wheel between its spokes. */
const windows = (count: number, r0: number, r1: number, half0: number, half1: number) =>
  Array.from({ length: count }, (_, i) => {
    const middle = (i / count) * TURN;
    const [w0, w1] = [TURN / count / 2 - half0 / r0, TURN / count / 2 - half1 / r1];
    return rounded([...arc(r1, middle - w1, middle + w1, 10), ...arc(r0, middle + w0, middle - w0, 5)].map(([x, y], i) => [x, y, i === 0 || i === 10 || i === 11 || i === 16 ? 1.6 : 0] as const), 3);
  });
const teeth = (count: number, r: number, shape: readonly (readonly [share: number, up: number])[]) =>
  Array.from({ length: count }, (_, i) => shape.map(([share, up]): Spot => {
    const angle = ((i + share / 2) / count) * TURN;
    return [Math.cos(angle) * (r + up), Math.sin(angle) * (r + up)];
  })).flat();
export const driveRing = () => teeth(DRIVE.teeth, (DRIVE.teeth * DRIVE.module) / 2, [[-0.66, -1.2], [-0.44, 0.2], [-0.16, 1], [0.16, 1], [0.44, 0.2], [0.66, -1.2]]);
export const pinionRing = () => teeth(DRIVE.leaves, 4, [[-0.53, -1.4], [-0.23, 0.8], [0.23, 0.8], [0.53, -1.4]]);
const wheelRing = (): Ring => Array.from({ length: TEETH }, (_, i) => [...tooth(-i * PITCH)].reverse()).flat();

/** The fork and its two arms, about its own pivot, as one outline. */
const forkRing = (): Ring => {
  const hold = (stone: Ring, sign: number) => {
    const [lock, leave, , end] = stone.map(([x, y]): Spot => [(x - PIVOT[0]) * sign, y - PIVOT[1]]);
    const long = Math.hypot(end[0] - lock[0], end[1] - lock[1]);
    const up: Spot = [(end[0] - lock[0]) / long, (end[1] - lock[1]) / long];
    // Across the stone, away from the pivot or toward it: whichever way it's wide.
    const over: Spot = [up[1], -up[0]];
    const across = (leave[0] - lock[0]) * over[0] + (leave[1] - lock[1]) * over[1];
    const [wide, from] = [Math.abs(across), Math.min(0, across)];
    const spot = (s: number, t: number): Spot => [lock[0] + up[0] * s + over[0] * (from + t), lock[1] + up[1] * s + over[1] * (from + t)];
    return [spot(4, -2.2), spot(4, wide + 2.2), spot(5.2, wide + 3), spot(8, wide + 3), spot(9, wide + 2), spot(9, -2.4)];
  };
  const half = (stone: Ring, sign: number) => ([[0, -3.3], [9, -3.6], ...hold(stone, sign), [10, 4.4], [4.4, 7.6], [2.3, 13], [1.8, 33], [3, 36.4], [6.4, 39.4], [7.4, 43], [5.8, 44.9], [1.45, 43.4], [1.45, 40.2]] as Spot[]).map(([x, y]): Spot => [x * sign, y]);
  return [...half(STONES[1], 1), ...half(STONES[0], -1).reverse().slice(0, -1)];
};
const stops = [-1, 1].map((sign) => room([sign * (26 * Math.sin(rad(SWING)) + 1.92 + 1.7), PIVOT[1] + 26]));

const at = ([x, y]: Spot, z = 0): Point => [x, y, z];
const SPRING = { from: 5.5, to: 37, turns: 8 };
/** The hairspring is always as long as it is: wound up it draws in, and unwound it swells. */
export function coil(phi: number): [all: number, swell: number, from: number, to: number] {
  const all = SPRING.turns * TURN - rad(phi);
  const middle = (SPRING.from + SPRING.to) / 2;
  return [all, 1.5 * ((middle * SPRING.turns * TURN) / all - middle), SPRING.from, SPRING.to];
}
/** A flat wire on its edge. Along it is a share of its length, and the card winds it. */
const springWire = () => {
  const [steps, thick, high] = [SPRING.turns * 40, 0.36, 1.15];
  const [points, faces]: [number[], number[]] = [[], []];
  const sides = [[1, -1, 1, 1, 1, 0], [1, 1, -1, 1, 0, 1], [-1, 1, -1, -1, -1, 0]];
  for (let i = 0; i <= steps; i++) for (const [a, b, c, d, nr, nz] of sides) points.push(i / steps, a * thick, b * high, 0, nr, nz, i / steps, c * thick, d * high, 0, nr, nz);
  const row = sides.length * 2;
  // The normal of a point goes out from the middle, and up: its first figure isn't used.
  for (let i = 0; i < steps; i++) for (let side = 0; side < sides.length; side++) {
    const first = i * row + side * 2;
    faces.push(first, first + 1, first + row + 1, first, first + row + 1, first + row);
  }
  return solid().raw(points, faces).done();
};

const PLATE = [[-72, -132, 20], [42, -132, 20], [42, 4, 22], [112, 4, 20], [112, 138, 20], [-72, 138, 20]] as const;
const within = (by: number) => PLATE.map(([x, y, r], i) => {
  const [px, py] = PLATE[(i + 5) % 6];
  const [nx, ny] = PLATE[(i + 1) % 6];
  const [ax, ay, bx, by_] = [Math.sign(x - px), Math.sign(y - py), Math.sign(nx - x), Math.sign(ny - y)];
  return [x - (ay + by_) * by, y + (ax + bx) * by, i === 2 ? r + by : r - by] as const;
});
export const ends: readonly Point[] = [...PLATE.map(([x, y]): Point => [x * 0.97, y * 0.98, -10]), [0, -110, 90], [-14, -118, 88], [14, -118, 88]];

/** Three spokes and the hub they grow out of, as one outline. */
const armsRing = (): Ring => [0, 1, 2].flatMap((i) => {
  const middle = (i / 3) * TURN + Math.PI / 2;
  return [...placed([[11, -4.2], [16, -2.6], [RIM.in + 1, -2.1], [RIM.in + 1, 2.1], [16, 2.6], [11, 4.2]], middle), ...arc(9.6, middle + 0.62, middle + TURN / 3 - 0.62, 6)];
});

type Moving = Record<"wheel" | "pinion" | "drive" | "hand" | "fork" | "balance", Thing[]> & { spring: [Thing & { way: Way }] };
export function buildWatch() {
  // Fixed things, one of each stuff: they're drawn in one go.
  const [bed, print, steel, dark, brass, ruby, blued] = [solid(), solid(), solid(), solid(), solid(), solid(), solid()];
  bed.cut(rounded(PLATE, 12), [], -12, 0, { bevel: 1.8 });
  for (const [x, y] of [[-50, -110], [20, -110], [90, 26], [90, 116], [-50, 116]]) dark.turn([[7, -17], [7.6, -16], [7.6, -12]], { at: [x, y, 0] });
  print.sheet(rounded(within(5.2), 12), [rounded(within(5.6), 12)], 0.05);
  const screw = (x: number, y: number, z: number, r: number) => {
    steel.turn([[r + 1.1, z], [r + 0.9, z + 0.25], [r + 0.2, z + 0.25]], { at: [x, y, 0], count: 32 });
    blued.pin(r, z, z + 1, { at: [x, y, 0], bevel: 0.35, count: 32 });
    const turned = x * 3.1 + y;
    dark.sheet(placed([[-r * 0.8, -r * 0.14], [r * 0.8, -r * 0.14], [r * 0.8, r * 0.14], [-r * 0.8, r * 0.14]], turned, x, y), [], z + 1.04);
  };
  for (const [x, y] of [[-59, -119], [29, -119], [99, 17], [99, 125], [-59, 125]]) screw(x, y, 0, 3);
  for (const spot of [AT.drive, AT.wheel, AT.fork, AT.balance]) {
    brass.turn([[8, 0], [8, 0.5], [7.6, 0.9], [5.4, 0.9], [4.9, 0.4]], { at: at(spot) });
    ruby.turn([[5, 0.3], [4.6, 0.75], [2.4, 0.95], [1.6, 0.4]], { at: at(spot) });
  }
  // The seconds: sixty of them round the wheel that takes a minute.
  marks(print, 60, { r: 56, long: 2.2, wide: 0.42, z: 0.06, major: 5, longer: 4.2, at: AT.drive, from: HOME });
  line(print, 56.4, 0.35, 0.06, AT.drive, 120);
  for (const spot of stops) steel.pin(3.1, 0, 1.4, { at: at(spot) }).pin(1.7, 1.4, 17.2, { at: at(spot) });
  steel.pin(2.6, 0, Z.drive[0], { at: at(AT.drive) }).pin(2.2, 0, Z.works[0], { at: at(AT.wheel) }).pin(2.2, 0, Z.works[0], { at: at(AT.fork) });
  // The block that carries the bridge, and the bridge the balance turns in.
  const [bx, by] = AT.balance;
  bed.cut(rounded([[-19, -126, 7], [19, -126, 7], [19, -98, 7], [-19, -98, 7]]), [], 0, 4, { bevel: 1 });
  bed.cut(rounded([[-15, -122, 4], [15, -122, 4], [15, -102, 4], [-15, -102, 4]]), [], 4, Z.cock[0], { bevel: 0 });
  const bridge = rounded([[bx - 10, by + 10, 9.9], [bx - 11, by - 26, 30], [bx - 15, by - 58, 30], [bx - 15, -122, 4], [bx + 15, -122, 4], [bx + 15, by - 58, 30], [bx + 11, by - 26, 30], [bx + 10, by + 10, 9.9]], 10);
  const cock = solid().cut(bridge, [], Z.cock[0], Z.cock[1], { bevel: 1.1 }).done();
  for (const x of [-7.5, 7.5]) screw(bx + x, -112, Z.cock[1], 3.2);
  brass.turn([[7.4, Z.cock[1]], [7.4, Z.cock[1] + 0.9], [6.8, Z.cock[1] + 1.4], [4.8, Z.cock[1] + 1.4], [4.4, Z.cock[1] + 1]], { at: at(AT.balance) });
  ruby.turn([[4.5, Z.cock[1] + 0.8], [4.1, Z.cock[1] + 1.4], [2, Z.cock[1] + 1.7], [0, Z.cock[1] + 1.75]], { at: at(AT.balance) });
  steel.pin(2, Z.spring - 4, Z.cock[0], { at: [bx, by - 37, 0] });

  const wheel = solid().cut(wheelRing(), windows(5, 9.6, 23.5, 1.9, 1.5), Z.works[0], Z.works[1], { bevel: 0.45 }).done();
  const wheelHub = solid().pin(6.4, Z.works[1], Z.works[1] + 1.4).pin(2.6, Z.works[1], Z.works[1] + 7).pin(1.2, Z.works[1] + 6, Z.works[1] + 10).done();
  const pinion = solid().cut(pinionRing(), [], Z.pinion[0], Z.pinion[1], { bevel: 0.2 }).done();
  const drive = solid().cut(driveRing(), windows(5, 12, 39, 2.6, 2), Z.drive[0], Z.drive[1], { bevel: 0.32 }).done();
  const driveHub = solid().pin(9, Z.drive[1], Z.drive[1] + 1.4).pin(3, Z.drive[1], Z.hand).done();
  const hand = solid().cut([[48.6, 0], [46, 0.55], [6, 1.5], [3.4, 3.4], [-6, 1.5], [-15, 2.6], [-15, -2.6], [-6, -1.5], [3.4, -3.4], [6, -1.5], [46, -0.55]], [], Z.hand, Z.hand + 1.1, { bevel: 0.3 }).pin(4, Z.hand + 1, Z.hand + 2).done();
  const fork = solid().cut(forkRing(), [], Z.works[0], Z.works[1], { bevel: 0.5 }).done();
  const forkHub = solid().pin(3.4, Z.works[1], Z.works[1] + 1.4).pin(1.9, Z.works[1], Z.works[1] + 6).pin(1, Z.works[1] + 5, Z.works[1] + 8.4).done();
  const stones = solid();
  for (const stone of STONES) stones.cut(stone.map(([x, y]): Spot => [x - PIVOT[0], y - PIVOT[1]]), [], Z.works[0] - 0.4, Z.works[1] + 0.5, { bevel: 0.35 });
  const rim = solid().cut(circle(RIM.out, 140), [circle(RIM.in, 140)], Z.rim[0], Z.rim[1], { bevel: 0.9 }).done();
  const arms = solid().cut(armsRing(), [], Z.rim[0] + 1, Z.rim[1] - 1, { bevel: 0.5 }).done();
  const weights = solid();
  const slots = solid();
  for (let i = 0; i < 12; i++) {
    const angle = Math.PI / 2 + ((i + 0.5) / 12) * TURN;
    const [x, y] = [Math.cos(angle) * 58.5, Math.sin(angle) * 58.5];
    weights.pin(2.1, Z.rim[1], Z.rim[1] + 1.9, { at: [x, y, 0], bevel: 0.45, count: 24 });
    slots.sheet(placed([[-1.7, -0.26], [1.7, -0.26], [1.7, 0.26], [-1.7, 0.26]], angle, x, y), [], Z.rim[1] + 1.94);
  }
  const mark = solid().sheet(placed([[55.8, 0], [61, -2.4], [61, 2.4]], Math.PI / 2), [], Z.rim[1] + 0.06).done();
  const staff = solid()
    .pin(1.6, 0, 4).pin(2.6, 4, Z.roller[0]).pin(11.5, Z.roller[0], Z.roller[1], { count: 64 }).pin(5, Z.roller[1], Z.roller[1] + 5).pin(3, Z.roller[1] + 5, Z.rim[0] + 1)
    .pin(6.4, Z.rim[1] - 1, Z.rim[1] + 1.6).pin(4.4, Z.rim[1] + 1.4, Z.spring + 1.8).pin(1.8, Z.spring + 1, Z.cock[0]).done();
  const pin = solid().pin(1.35, Z.works[0] - 0.6, Z.roller[0], { at: [0, PIN, 0], bevel: 0.3 }).done();

  const moving = {
    wheel: [{ mesh: wheel, stuff: "steel", part: "wheel" }, { mesh: wheelHub, stuff: "steel", part: "wheel" }],
    pinion: [{ mesh: pinion, stuff: "steel", part: "wheel" }],
    drive: [{ mesh: drive, stuff: "brass", part: "train" }, { mesh: driveHub, stuff: "brass", part: "train" }],
    hand: [{ mesh: hand, stuff: "blued", part: "train" }],
    fork: [{ mesh: fork, stuff: "planed", part: "fork" }, { mesh: forkHub, stuff: "steel", part: "fork" }, { mesh: stones.done(), stuff: "ruby", part: "fork" }],
    balance: [{ mesh: rim, stuff: "brass", part: "balance" }, { mesh: arms, stuff: "brass", part: "balance" }, { mesh: weights.done(), stuff: "steel", part: "balance" }, { mesh: slots.done(), stuff: "dark", part: "balance", flat: true }, { mesh: mark, stuff: "paint", part: "balance", flat: true }, { mesh: staff, stuff: "steel", part: "balance" }, { mesh: pin, stuff: "ruby", part: "balance" }],
    spring: [{ mesh: springWire(), stuff: "blued", part: "spring", place: move(bx, by, Z.spring), way: { kind: 2, bend: coil(0), more: [-Math.PI / 2, 0, 0, 0] } }],
  } satisfies Record<string, Thing[]> as Moving;
  const fixed: Thing[] = [
    { mesh: bed.done(), stuff: "bed" },
    { mesh: print.done(), stuff: "print", flat: true },
    { mesh: brass.done(), stuff: "brass" },
    { mesh: ruby.done(), stuff: "ruby" },
    { mesh: steel.done(), stuff: "polished" },
    { mesh: blued.done(), stuff: "blued" },
    { mesh: cock, stuff: "planed" },
    { mesh: dark.done(), stuff: "dark" },
  ];
  return { moving, things: [...fixed, ...Object.values(moving).flat()] as Thing[] };
}
