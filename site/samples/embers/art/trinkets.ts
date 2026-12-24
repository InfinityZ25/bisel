/* What hangs from the belt, on sheets of 100 by 100, and what's on the back of a card. */
import type { CharmName } from "../rules/charms.js";
import { flame, flat, limb, oval } from "./cut.js";
import type { Mark } from "./beasts.js";
import type { Shape } from "./engrave.js";
import type { Picture } from "./pictures.js";

const square = "M-4 -4L104 -4L104 104L-4 104Z";
const behind = (grain: number, takes = 0.42, ink = 1): Shape => ({ path: square, puff: 1, grain, bulge: 0, gap: 5.4, long: 34, takes, ink });
const rays = (x: number, y: number, takes = 0.6): Shape => ({ path: square, puff: 1, from: [x, y], bulge: 0, gap: 5.4, long: 34, takes, ink: 1 });
const hot = (...paths: string[]): Mark => ({ path: paths.join(""), ink: "glow" });
const pale = (...paths: string[]): Mark => ({ path: paths.join(""), ink: "paper" });
const black = (...paths: string[]): Mark => ({ path: paths.join(""), ink: "ink" });
/** What it hangs from. */
const cord = (x: number, y: number): Mark => hot(limb([[x - 3, -4], [x + 2, y * 0.4], [x, y]], 2.6, 2.6));
const solid = (path: string, grain: number, more: Partial<Shape> = {}): Shape => ({ path, puff: 18, grain, bulge: 0.8, gap: 4.6, long: 26, takes: 1.25, ...more });
const lit = { x: 30, y: 24, z: 60, power: 1.4, reach: 90 };

export const trinkets: Record<CharmName, Picture> = {
  tooth: { light: lit, shapes: [behind(90), solid("M34 26C44 20 60 20 68 28C72 44 62 62 46 86C42 66 32 46 34 26Z", 70)], marks: [cord(51, 26), black(oval(51, 30, 4)), hot(limb([[44, 78], [48, 86], [46, 92]], 3, 1))] },
  sock: { light: lit, shapes: [behind(0), solid("M34 16L60 16L60 52C62 60 76 62 82 70C86 80 78 86 66 86C52 86 36 80 34 64Z", 88, { gap: 4.8 }), solid("M32 14L62 14L62 26L32 26Z", 90, { puff: 6, gap: 3.6, long: 10 })], marks: [hot("M34 38L60 38L60 43L34 43ZM34 49L60 49L60 54L34 54Z"), black("M34 43.5L60 43.5L60 45L34 45Z")] },
  nail: { light: { ...lit, x: 60, y: 50 }, shapes: [rays(50, 52, 0.5)], marks: [black(limb([[30, 20], [44, 46], [60, 58], [76, 88]], 20, 12), oval(30, 20, 20, 12, 30)), pale(oval(30, 19, 14, 6.5, 30), limb([[34, 26], [45, 47], [61, 58], [76, 86]], 8.5, 2.5)), black(limb([[38, 30], [48, 47], [63, 58]], 2, 1), oval(31, 17.5, 8, 2, 30))] },
  cup: { light: lit, shapes: [behind(90), solid("M26 32L70 32L66 80C58 86 38 86 30 80Z", 90, { puff: 24 }), solid(oval(48, 32, 22, 7), 0, { puff: 3, gap: 3.4, takes: 0.6 })], marks: [pale(limb([[69, 42], [84, 44], [82, 62], [67, 66]], 5, 5)), hot(limb([[42, 26], [46, 18], [41, 10]], 3, 1), limb([[54, 26], [58, 17], [53, 8]], 3, 1)), black("M30 50L67 50L67 52.5L30 52.5Z")] },
  hagstone: { light: { ...lit, x: 26 }, shapes: [behind(90, 0.35), solid("M28 40C34 24 62 22 74 38C84 54 74 80 54 84C32 86 20 62 28 40Z", 0, { puff: 26, takes: 1.6 })], marks: [cord(56, 42), black(oval(54, 54, 14, 15)), hot("M42 58C46 67 62 67 66 57C62 63 47 64 42 58Z", limb([[56, 40], [60, 48], [66, 51]], 2.6, 2.6))] },
  matchbox: { light: lit, shapes: [behind(0), solid(flat([14, 54], [66, 44], [70, 72], [18, 84]), -11, { puff: 10 }), solid(flat([18, 47], [62, 38], [66, 44], [14, 54]), -11, { puff: 4, gap: 3.6 })], marks: [hot(flat([26, 58], [58, 52], [60, 67], [29, 74])), black(flame(44, 70, 6, 15, 0)), pale(limb([[62, 48], [82, 26]], 4, 4)), hot(flame(84, 28, 7, 20, 2))] },
  thread: { light: lit, shapes: [behind(90, 0.3), solid("M34 24L66 24L66 78L34 78Z", 12, { puff: 26, gap: 5, takes: 0.7, ink: 0 }), solid("M26 14L74 14L74 25L26 25ZM26 77L74 77L74 88L26 88Z", 0, { puff: 6, gap: 3.6 })], marks: [hot(...[31, 39, 47, 55, 63, 71].map((y) => limb([[34, y + 3], [50, y + 1], [66, y - 3]], 4.4, 4.4)), limb([[66, 68], [80, 74], [84, 90], [96, 94]], 3, 2))] },
  bell: { light: lit, shapes: [behind(90, 0.4), solid("M50 20C34 20 32 40 30 58C28 68 24 70 20 76L80 76C76 70 72 68 70 58C68 40 66 20 50 20Z", 88, { puff: 26 })], marks: [cord(50, 20), pale(oval(50, 82, 6)), black(limb([[60, 76], [56, 62], [62, 52], [57, 38]], 4.6, 1.2))] },
  stub: { light: { x: 50, y: 24, z: 40, power: 1.7, reach: 60 }, shapes: [rays(50, 26, 0.85), solid("M36 48C40 44 60 44 64 48L66 80L34 80Z", 90, { puff: 14 }), solid(oval(50, 82, 28, 8), 0, { puff: 6, gap: 3.6 })], marks: [hot(flame(51, 46, 12, 34, 2)), black(flame(51, 46, 7, 21, 1)), pale(flame(51, 46, 4, 12, 1))] },
  cone: { light: lit, shapes: [behind(0, 0.35), solid("M50 18C36 24 28 44 32 62C36 78 44 86 50 88C56 86 64 78 68 62C72 44 64 24 50 18Z", 90, { puff: 24, takes: 0.5 })], marks: [cord(50, 20), ...[[50, 30, 9], [41, 40, 9], [59, 40, 9], [50, 49, 10], [37, 54, 9], [63, 54, 9], [50, 65, 10], [41, 73, 8], [59, 73, 8]].map(([x, y, size]) => pale(`M${x - size} ${y - 4}C${x - size * 0.6} ${y + size * 0.7} ${x + size * 0.6} ${y + size * 0.7} ${x + size} ${y - 4}C${x + size * 0.4} ${y + size * 0.3} ${x - size * 0.4} ${y + size * 0.3} ${x - size} ${y - 4}Z`)), black(oval(50, 86, 3))] },
  tongs: { light: { x: 50, y: 82, z: 40, power: 1.6, reach: 70 }, shapes: [rays(50, 80, 0.8)], marks: [black(limb([[24, 6], [38, 34], [62, 56], [58, 80]], 18, 14), limb([[76, 6], [62, 34], [38, 56], [42, 80]], 18, 14)), pale(limb([[24, 6], [38, 34], [62, 56], [58, 76]], 7.5, 5)), black(limb([[76, 6], [62, 34], [50, 45], [38, 56]], 12, 10)), pale(limb([[76, 6], [62, 34], [38, 56], [42, 76]], 7.5, 5)), black(oval(50, 45, 4.5)), hot(oval(50, 45, 2.2), flat([38, 80], [50, 73], [62, 80], [59, 93], [41, 93])), black(limb([[43, 83], [50, 86], [57, 82]], 2, 1.4), limb([[50, 86], [51, 92]], 1.6, 1.2))] },
  feather: { light: lit, shapes: [behind(90, 0.3), solid("M70 14C84 34 72 62 34 84C28 58 42 26 70 14Z", -20, { puff: 16, gap: 4.4, takes: 1.3 })], marks: [black(limb([[72, 16], [54, 48], [26, 94]], 2.4, 3)), hot(limb([[36, 80], [28, 94]], 3.4, 2.4)), black(flat([74, 40], [56, 46], [72, 45]), flat([36, 54], [48, 56], [37, 60]))] },
};

/** What's on the back of every card: a coal, and the rays it throws. */
export const backs: Picture = {
  light: { x: 100, y: 140, z: 30, power: 2.3, reach: 170 },
  shapes: [{ path: "M-4 -4L204 -4L204 284L-4 284Z", puff: 1, from: [100, 140], bulge: 0, gap: 8, long: 60, takes: 0.62, ink: 1 }],
  marks: [
    black(oval(100, 140, 40)),
    hot(flame(101, 158, 21, 58, 3)), black(flame(102, 158, 13, 38, 2)), hot(flame(102, 158, 9, 27, 2)), pale(flame(102, 158, 5, 15, 1)),
    black("M12 12H188V268H12ZM18 18V262H182V18Z"),
  ],
};
/** What each kind of picture is cut on. */
export const sheets = { card: [200, 150], charm: [100, 100], back: [200, 280], scene: [320, 200] } as const;
