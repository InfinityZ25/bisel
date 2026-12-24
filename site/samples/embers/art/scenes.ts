/* The larger prints: where you are when you aren't fighting. On sheets of 320 by 200. */
import type { Mark } from "./beasts.js";
import { flame, flat, limb, oval, type Point } from "./cut.js";
import type { Shape } from "./engrave.js";
import { black, curl, fire, hot, log, pale, pine, spark, type Picture } from "./pictures.js";

const all = "M-4 -4L324 -4L324 204L-4 204Z";
const rays = (x: number, y: number, takes = 0.6, gap = 7, ink = 1): Shape => ({ path: all, puff: 1, from: [x, y], bulge: 0, gap, long: 70, takes, ink });
const sky = (grain: number, takes = 0.4, ink = 0, gap = 7): Shape => ({ path: all, puff: 1, grain, bulge: 0, gap, long: 80, takes, ink });
/** Snow, from here down, with a rise in it. */
const snow = (y: number, rise = 6, takes = 0.9, ink = 0, grain = 2): Shape => ({ path: `M-4 ${y}C70 ${y - rise} 120 ${y + rise} 180 ${y}S290 ${y - rise} 324 ${y + 3}L324 204L-4 204Z`, puff: 40, grain, bulge: 0.5, gap: 6, long: 70, takes, ink });
const solid = (path: string, grain: number, more: Partial<Shape> = {}): Shape => ({ path, puff: 20, grain, bulge: 0.8, gap: 5.5, long: 44, takes: 1.1, ...more });
const stars = (...at: [number, number, number][]) => pale(...at.map(([x, y, size]) => spark(x, y, size)));

/** Whoever carries the coal: a cloak, a hood, and a light inside it. `y` is where the snow is. */
export function keeper(x: number, y: number, size: number, look = 0): { shape: Shape; marks: Mark[] } {
  const at = (across: number, up: number): string => `${(x + across * size).toFixed(1)} ${(y - up * size).toFixed(1)}`;
  return {
    shape: solid(`M${at(0, 126)}C${at(-20, 126)} ${at(-28, 110)} ${at(-28, 94)}C${at(-38, 74)} ${at(-54, 40)} ${at(-60, 0)}L${at(60, 0)}C${at(54, 40)} ${at(38, 74)} ${at(28, 94)}C${at(28, 110)} ${at(20, 126)} ${at(0, 126)}Z`, 88, { puff: 50 * size, gap: 4.6, long: 40, takes: 1.15 }),
    marks: [
      black(`M${at(look, 116)}C${at(look - 12, 116)} ${at(look - 18, 104)} ${at(look - 16, 90)}C${at(look - 14, 78)} ${at(look - 6, 72)} ${at(look, 70)}C${at(look + 6, 72)} ${at(look + 14, 78)} ${at(look + 16, 90)}C${at(look + 18, 104)} ${at(look + 12, 116)} ${at(look, 116)}Z`),
      black(limb([[x + look * size, y - 66 * size], [x + (look * 0.5 - 2) * size, y - 34 * size], [x, y]], 3.6 * size + 0.6, 6 * size)),
      hot(oval(x + look * 0.7 * size, y - 62 * size, 4.4 * size + 0.6)),
    ],
  };
}
/** The dish, and what's in it once it's out. Between 92 and 228 across, and 94 and 164 down. */
export const dish: { shape: Shape; marks: Mark[] } = {
  shape: solid("M96 122C102 164 218 164 224 122C194 136 126 136 96 122Z", 0, { puff: 18, takes: 1.6 }),
  marks: [black(flat([128, 122], [134, 104], [154, 94], [178, 98], [194, 112], [196, 126], [160, 136])), pale(limb([[136, 110], [156, 116], [168, 104], [186, 112]], 2, 1), limb([[156, 116], [152, 128]], 1.8, 1)), pale("M92 118C120 134 200 134 228 118C202 142 118 142 92 118Z")],
};
const pines = (...at: Point[]): Shape[] => at.map(([x, high], index) => solid(pine(x, 150 + (index % 3) * 5, high), 82, { puff: 16, gap: 5, long: 26, takes: 0.75 }));

const [byDoor, byFire, byDawn, byLake] = [keeper(232, 184, 0.92, -6), keeper(84, 176, 0.72, 10), keeper(160, 142, 0.42), keeper(56, 172, 0.5, 12)];
const [guest, host, seller] = [keeper(88, 178, 0.7, 10), keeper(236, 178, 0.66, -12), keeper(176, 184, 0.92, -8)];

export const scenes = {
  door: {
    light: { x: 176, y: 110, z: 80, power: 1.7, reach: 150 },
    shapes: [sky(90, 0.5, 1, 9), solid("M192 -4L300 -4L300 188L192 188Z", 0, { puff: 1, bulge: 0, takes: 0.01 }), solid("M196 112C230 104 262 116 298 108L298 188L196 188Z", 3, { puff: 20, takes: 1, gap: 5 }), byDoor.shape, solid("M-4 187H324V204H-4Z", 0, { puff: 6, bulge: 0.2, takes: 0.9 })],
    marks: [stars([210, 24, 4], [284, 40, 5], [276, 90, 3], [208, 76, 3], [268, 16, 3]), pale("M276 58A15 15 0 1 0 288 82 12 12 0 0 1 276 58Z"),
      ...[40, 88, 136].flatMap((x) => [pale(limb([[x, 58], [x, 74], [x + 8, 80], [x + 13, 72]], 4, 3)), hot(limb([[x + 6, 80], [x + 7, 96]], 2, 2))]), pale("M18 50H168V57H18Z"), hot(oval(47, 104, 8), flat([88, 96], [102, 96], [98, 114], [92, 114]), oval(143, 105, 9)), black(oval(47, 104, 3.4), oval(143, 105, 4)), ...byDoor.marks],
  },
  fire: {
    light: { x: 176, y: 130, z: 60, power: 1.75, reach: 130 },
    shapes: [rays(176, 126, 0.55), ...pines([22, 120], [286, 132], [318, 104], [250, 92]), byFire.shape, snow(172, 5), ...log(168, 172, 74, 14, 9), ...log(186, 172, 74, 14, -10)],
    marks: [...fire(150, 164, 13, 46, -5), ...fire(204, 164, 13, 50, 6), ...fire(176, 168, 22, 92, 3), ...byFire.marks, hot(spark(186, 50, 5), spark(158, 62, 4), spark(202, 74, 4), spark(172, 28, 3))],
  },
  trader: {
    light: { x: 96, y: 74, z: 70, power: 1.7, reach: 130 },
    shapes: [rays(96, 74, 0.55), ...pines([24, 96], [300, 124]), solid("M190 60C214 44 262 52 272 84C280 116 268 158 238 168C210 172 190 150 186 120Z", 20, { puff: 40, takes: 1.1 }), seller.shape, snow(180, 4)],
    marks: [black(limb([[118, 26], [122, 100], [120, 186]], 9, 9)), pale(limb([[118, 26], [122, 100], [120, 186]], 4, 5), limb([[118, 30], [106, 28], [96, 40]], 4, 3)), hot("M84 46H108L112 88H80Z"), black("M88 52H104L107 82H85Z"), hot(flame(97, 80, 7, 24, 1)), pale("M82 42H110V47H82ZM78 88H114V93H78Z"), ...seller.marks, hot(limb([[196, 74], [232, 82], [272, 78]], 4, 4), limb([[192, 128], [230, 138], [270, 126]], 4, 4)), ...[[212, 102], [236, 108], [256, 100], [246, 66]].map(([x, y]) => pale(oval(x, y, 5.5))), black(...[[212, 102], [236, 108], [256, 100], [246, 66]].flatMap(([x, y]) => [oval(x - 1.8, y, 1), oval(x + 1.8, y, 1)]))],
  },
  sledge: {
    light: { x: 74, y: 40, z: 110, power: 1.5, reach: 210 },
    shapes: [sky(78, 0.42), ...pines([30, 110], [288, 128]), solid(flat([116, 72], [238, 54], [250, 118], [122, 132]), -8, { puff: 14 }), solid(flat([134, 40], [208, 28], [214, 60], [138, 74]), -9, { puff: 12 }), snow(136, -10)],
    marks: [black(limb([[60, 92], [70, 128], [110, 140], [262, 126]], 13, 13)), pale(limb([[60, 92], [70, 128], [110, 140], [262, 126]], 5.5, 5.5)), hot(limb([[62, 96], [40, 118], [44, 146], [18, 158]], 4, 2), limb([[176, 34], [182, 60], [188, 126]], 5, 5), limb([[126, 100], [180, 92], [246, 86]], 5, 5)), stars([106, 22, 4], [250, 20, 5], [66, 50, 3])],
  },
  hut: {
    light: { x: 160, y: 140, z: 90, power: 1.35, reach: 150 },
    shapes: [sky(90, 0.3), ...pines([22, 130], [54, 96], [300, 138]), solid(flat([96, 102], [224, 102], [224, 168], [96, 168]), 0, { puff: 10, gap: 6.5, long: 60, takes: 0.9 }), solid("M70 104L158 40L250 104L236 110L158 58L84 110Z", -36, { puff: 12, takes: 1.3 }), solid("M190 44H210V76L190 62Z", 0, { puff: 6, gap: 4 }), snow(166, 5)],
    marks: [black("M140 118H176V170H140Z"), hot("M146 124H170V168H146Z"), black(limb([[158, 124], [158, 168]], 2.4, 2.4), limb([[146, 146], [170, 146]], 2.4, 2.4)), pale("M186 40H214V46H186Z"), black("M196 118H214V138H196ZM110 118H128V138H110Z"), stars([90, 28, 5], [250, 26, 4], [128, 20, 3], [276, 60, 3])],
  },
  guest: {
    light: { x: 162, y: 150, z: 46, power: 1.6, reach: 84 },
    shapes: [rays(162, 146, 0.5), guest.shape, host.shape, snow(174, 4), ...log(162, 174, 60, 12, 6)],
    marks: [...guest.marks, black(oval(236 - 8, 178 - 62 * 0.66, 5)), ...host.marks.slice(0, 2), ...fire(162, 168, 10, 34, 2), pale(curl(158, 120, 0.7)), pale(limb([[262, 116], [270, 150], [268, 184]], 4, 4))],
  },
  ice: {
    light: { x: 236, y: 46, z: 90, power: 1.6, reach: 210 },
    shapes: [sky(4, 0.3), ...[[24, 60], [54, 44], [90, 52], [204, 48], [252, 62], [292, 54]].map(([x, high]) => solid(pine(x, 92, high), 84, { gap: 4.4, puff: 9, long: 16, takes: 0.7 })), solid("M-4 92L324 92L324 204L-4 204Z", 1, { puff: 2, bulge: 0, gap: 6.4, long: 90, takes: 1 }), byLake.shape],
    marks: [pale("M238 18A24 24 0 1 0 260 56 19 19 0 0 1 238 18Z"), black("M176 138C196 124 238 126 252 142C262 156 236 170 206 168C180 166 164 150 176 138Z"), hot(limb([[188, 150], [212, 144], [238, 150]], 5, 3), limb([[212, 144], [214, 158]], 4, 2)), black(limb([[176, 146], [140, 138], [118, 152], [92, 146]], 4, 1), limb([[250, 150], [282, 160], [316, 154]], 4, 1), limb([[204, 168], [196, 188], [204, 204]], 4, 2), limb([[228, 128], [240, 112], [232, 96]], 3, 1)), ...byLake.marks],
  },
  post: {
    light: { x: 100, y: 60, z: 100, power: 1.5, reach: 170 },
    shapes: [sky(84, 0.36), ...pines([30, 110], [62, 78], [288, 118]), solid(flat([146, 18], [178, 14], [184, 190], [144, 190]), 90, { puff: 18, long: 60 }), snow(172, 6)],
    marks: [...[[150, 44], [174, 60], [152, 92], [172, 112], [154, 134]].map(([x, y]) => black(oval(x, y, 4.5))), hot(limb([[150, 44], [126, 52], [122, 72]], 2.4, 2.4), "M108 70L134 66L140 104L114 108Z"), black("M113 75L130 72L134 99L118 102Z"), hot(flame(125, 98, 5, 18, 0)), pale(limb([[174, 60], [198, 64], [202, 84]], 2.4, 2.4), "M196 82C194 96 192 104 196 112C202 118 216 116 218 108L222 92L216 90L214 98L212 80Z"), pale(limb([[152, 92], [128, 118], [126, 130]], 2.2, 2.2), oval(126, 138, 8)), black(oval(126, 138, 4)), pale("M124 144H129V166H124ZM129 158H136V162H129Z"), hot(limb([[172, 112], [200, 122], [206, 134]], 2.4, 2.4), oval(207, 144, 10)), black(oval(207, 144, 4.6)), pale(...[[150, 44], [174, 60], [152, 92], [172, 112], [154, 134]].map(([x, y]) => oval(x, y, 2.2)))],
  },
  dawn: {
    light: { x: 160, y: 116, z: 60, power: 2.3, reach: 210 },
    shapes: [rays(160, 118, 0.95, 7.5), ...[[20, 74], [52, 50], [268, 54], [302, 80]].map(([x, high]) => solid(pine(x, 142, high), 84, { gap: 4.6, puff: 10, long: 18, takes: 0.9 })), byDawn.shape, { ...snow(136, 12, 0.95), path: "M-4 142C60 138 110 130 160 130S260 138 324 144L324 204L-4 204Z" }],
    marks: [hot("M104 130A56 56 0 0 1 216 130C190 128 130 128 104 130Z"), pale("M118 130A42 42 0 0 1 202 130C184 128 136 128 118 130Z"), black("M160 81C152 81 147 88 147 96C143 106 137 118 133 132L187 132C183 118 177 106 173 96C173 88 168 81 160 81Z"), hot(oval(160, 105, 4), limb([[160, 108], [158, 132]], 2.4, 3.4)), hot(limb([[152, 142], [140, 160], [158, 178], [132, 204]], 3, 8))],
  },
  out: {
    light: { x: 160, y: 20, z: 60, power: 0.8, reach: 130 },
    shapes: [sky(90, 0.42), snow(152, 4, 0.55), dish.shape],
    marks: [...dish.marks, pale(limb([[120, 150], [108, 172], [112, 182]], 6, 4), limb([[200, 150], [212, 172], [208, 182]], 6, 4), limb([[160, 156], [160, 186]], 6, 4)), pale(curl(160, 88, 0.95))],
  },
} satisfies Record<string, Picture>;
export type SceneName = keyof typeof scenes;
