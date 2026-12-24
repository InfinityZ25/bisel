/*
 * The creatures, each as a few cushions one in front of the other, on a sheet of
 * 400 by 400. All of them look straight at you, because it's your coal they came
 * for, and it's the only thing that lights them.
 */
import { flat, limb, oval, type Point } from "./cut.js";
import type { Shape } from "./engrave.js";

/** What's put on by hand once the lines are cut: an eye, a tooth. */
export type Mark = { path: string; ink: "glow" | "paper" | "ink"; both?: boolean; /** Seen before the rest of it, and after. What glows is, unless it says. */ eye?: boolean };
export type Beast = { shapes: Shape[]; marks: Mark[]; /** How tall it stands beside the others. */ tall: number; /** How much of the sheet is empty over its head. */ crown: number; /** How far its head reaches to either side of the middle, in parts of the sheet. */ brow: number; /** Where it's hit, in per cent of the sheet. */ heart: Point };

const tines = (path: Point[][], from: number) => path.map((points, index) => limb(points, index ? from * 0.72 : from, 2)).join("");

export const beasts = {
  hare: {
    tall: 0.92, crown: 0.01, brow: 0.19, heart: [50, 62],
    shapes: [
      { both: true, path: "M176 168C160 140 142 92 140 50C139 26 146 6 156 6C170 6 186 60 192 104C196 130 196 150 194 168Z", puff: 16, grain: 86, bulge: 0.7, gap: 5.5, long: 120 },
      { both: true, path: "M150 250C112 262 86 298 84 340C83 372 98 394 124 398L190 398L190 300Z", puff: 44, grain: 40, bulge: 1.2, gap: 7 },
      { path: "M200 216C166 216 146 246 142 288C138 330 146 372 162 396L238 396C254 372 262 330 258 288C254 246 234 216 200 216Z", puff: 54, grain: 80, bulge: 0.9, gap: 7, long: 60 },
      { both: true, path: oval(172, 384, 24, 14, -6), puff: 14, grain: 70, gap: 5 },
      { path: "M200 138C168 138 150 158 148 186C146 212 164 236 200 238C236 236 254 212 252 186C250 158 232 138 200 138Z", puff: 44, from: [200, 208], bulge: 0.5, gap: 6, long: 34 },
      { both: true, path: oval(186, 214, 16, 13, 12), puff: 12, from: [200, 206], gap: 4.5, long: 20 },
    ],
    marks: [
      { both: true, path: "M158 186C162 176 176 176 182 188C174 196 164 196 158 186Z", ink: "ink" },
      { both: true, path: "M162 186.500C166 180 174 180 178 187.500C172 192 166 192 162 186.500Z", ink: "glow" },
      { path: "M192 203L208 203L200 212Z", ink: "ink" },
      { both: true, path: limb([[180, 214], [150, 210], [122, 214]], 2.2, 0.4) + limb([[180, 219], [152, 222], [126, 232]], 2.2, 0.4), ink: "paper" },
    ],
  },
  crow: {
    tall: 0.8, crown: 0.15, brow: 0.4, heart: [50, 55],
    shapes: [
      { both: true, path: "M168 150C120 118 70 112 22 60C22 104 30 128 44 146C34 146 24 144 14 138C22 168 40 186 60 196C50 200 40 200 32 198C48 224 72 238 96 240C90 246 82 250 74 250C100 272 142 274 172 256Z", puff: 26, from: [178, 140], bulge: 0.5, gap: 7.5, long: 130 },
      { path: "M184 288L166 372L186 356L200 384L214 356L234 372L216 288Z", puff: 12, grain: 90, gap: 6 },
      { path: "M200 122C166 122 150 160 152 206C154 254 176 304 200 316C224 304 246 254 248 206C250 160 234 122 200 122Z", puff: 44, grain: 90, bulge: 1.1, gap: 7, long: 34 },
      { path: "M200 60C170 60 154 82 156 108C158 134 176 150 200 150C224 150 242 134 244 108C246 82 230 60 200 60Z", puff: 36, from: [200, 118], bulge: 0.4, gap: 6, long: 26 },
      { path: "M184 104C190 98 210 98 216 104C216 128 208 156 200 172C192 156 184 128 184 104Z", puff: 14, grain: 90, bulge: 0.5, gap: 5, long: 50 },
    ],
    marks: [
      { both: true, path: oval(177, 102, 8.5), ink: "ink" },
      { both: true, path: oval(177.5, 102, 5.2), ink: "glow" },
      { path: limb([[200, 104], [200, 150], [200, 168]], 1.6, 0.4), ink: "ink" },
      { both: true, path: limb([[188, 312], [182, 334], [170, 344]], 4, 2) + limb([[182, 334], [186, 346]], 3, 1.5), ink: "ink" },
    ],
  },
  drift: {
    tall: 1.12, crown: 0.42, brow: 0.36, heart: [50, 66],
    shapes: [
      { path: "M4 398C22 340 58 322 84 262C98 226 112 196 146 180C176 166 214 168 246 186C286 208 300 250 324 296C344 334 378 352 396 398Z", puff: 110, grain: 12, bulge: 0.85, gap: 8.5, long: 130, takes: 1.05 },
      { path: "M96 398C104 344 132 330 146 290C158 254 172 236 204 234C238 234 254 262 264 294C276 330 300 348 306 398Z", puff: 70, grain: -8, bulge: 0.9, gap: 8, long: 110, takes: 1.05 },
      { both: true, path: "M112 398C118 372 136 362 156 366C172 370 180 384 182 398Z", puff: 24, grain: 0, bulge: 1, gap: 7 },
    ],
    marks: [
      { path: "M150 262C156 246 178 246 188 264C190 282 178 292 166 290C152 288 146 276 150 262Z", ink: "ink" },
      { path: "M216 264C226 246 246 248 252 264C256 278 248 290 236 290C222 290 214 280 216 264Z", ink: "ink" },
      { path: oval(172, 274, 5.5) + oval(233, 274, 5.5), ink: "glow" },
      { path: "M176 322C188 314 216 314 228 324C222 344 180 344 176 322Z", ink: "ink" },
      { path: limb([[94, 262], [52, 226], [22, 222]], 7, 2) + limb([[58, 231], [44, 202]], 4, 1.5) + limb([[318, 284], [354, 240], [384, 232]], 7, 2) + limb([[348, 247], [352, 214]], 4, 1.5), ink: "ink" },
    ],
  },
  wolf: {
    tall: 1.04, crown: 0.21, brow: 0.23, heart: [50, 58],
    shapes: [
      { both: true, path: "M200 118C152 104 104 128 88 176C76 214 78 252 94 290L112 398L156 398L160 300L200 300Z", puff: 50, grain: 70, bulge: 0.9, gap: 8, long: 46 },
      { both: true, path: "M126 250C112 292 114 350 104 386C104 396 112 398 124 398L154 398C162 350 168 300 164 252Z", puff: 22, grain: 88, bulge: 0.7, gap: 6, long: 60 },
      { both: true, path: "M172 172C146 156 128 122 126 84C152 92 178 112 192 142Z", puff: 14, grain: 60, bulge: 0.5, gap: 5.5, long: 60 },
      { path: "M200 128C162 128 142 156 142 192C136 216 126 232 116 246C142 246 158 262 168 288C180 318 190 330 200 334C210 330 220 318 232 288C242 262 258 246 284 246C274 232 264 216 258 192C258 156 238 128 200 128Z", puff: 46, from: [200, 292], bulge: 0.45, gap: 6.5, long: 44 },
      { path: "M200 214C186 214 180 236 176 264C172 292 182 314 200 316C218 314 228 292 224 264C220 236 214 214 200 214Z", puff: 22, grain: 84, bulge: 0.9, gap: 5.5, long: 50, takes: 1.1 },
    ],
    marks: [
      { both: true, path: "M150 204C160 196 178 204 186 220C172 224 156 218 150 204Z", ink: "ink" },
      { both: true, path: "M158 207C166 203 176 209 181 217C172 219 163 215 158 207Z", ink: "glow" },
      { path: "M184 288C190 282 210 282 216 288C214 300 206 306 200 306C194 306 186 300 184 288Z", ink: "ink" },
      { path: "M176 316C186 324 194 322 200 314C206 322 214 324 224 316C220 336 210 344 200 344C190 344 180 336 176 316Z", ink: "ink" },
      { both: true, path: flat([182, 320], [189, 322], [186, 334]) + flat([191, 321], [197, 319], [194.500, 328]), ink: "paper" },
    ],
  },
  rime: {
    tall: 1.02, crown: 0.02, brow: 0.22, heart: [50, 52],
    shapes: [
      { path: flat([84, 398], [58, 262], [96, 170], [112, 300], [130, 398]), puff: 16, grain: 74, bulge: 0.35, gap: 7, long: 140 },
      { path: flat([316, 398], [348, 236], [306, 150], [286, 290], [270, 398]), puff: 16, grain: -76, bulge: 0.35, gap: 7, long: 140 },
      { path: flat([112, 398], [106, 210], [150, 92], [178, 200], [186, 398]), puff: 20, grain: 82, bulge: 0.35, gap: 7, long: 150 },
      { path: flat([286, 398], [300, 232], [262, 74], [228, 190], [214, 398]), puff: 20, grain: -82, bulge: 0.35, gap: 7, long: 150 },
      { path: flat([148, 398], [140, 226], [166, 120], [200, 8], [232, 112], [260, 220], [252, 398]), puff: 40, grain: 90, bulge: 0.5, gap: 7.5, long: 170 },
      { path: flat([170, 398], [160, 316], [182, 250], [204, 312], [208, 398]), puff: 14, grain: 78, bulge: 0.3, gap: 6 },
      { path: flat([204, 398], [212, 336], [236, 284], [246, 350], [244, 398]), puff: 14, grain: 98, bulge: 0.3, gap: 6 },
    ],
    marks: [
      { path: flat([200, 118], [208, 150], [202, 172], [214, 206], [198, 236], [203, 208], [190, 176], [197, 150]), ink: "ink" },
      { path: flat([176, 148], [190, 156], [180, 164]) + flat([226, 146], [211, 156], [221, 164]), ink: "ink" },
      { path: flat([179, 151.500], [188, 156], [181.500, 160.500]) + flat([223, 149.500], [213, 156], [220, 160.500]), ink: "glow" },
    ],
  },
  moth: {
    tall: 0.9, crown: 0.14, brow: 0.47, heart: [50, 50],
    shapes: [
      { both: true, path: "M186 220C150 236 104 262 92 306C84 340 104 372 134 366C166 358 188 300 194 250Z", puff: 24, from: [190, 214], bulge: 0.5, gap: 7, long: 100, takes: 0.95 },
      { both: true, path: "M188 176C160 130 104 74 24 72C6 74 8 92 16 108C26 134 22 158 34 186C48 220 92 246 188 230Z", puff: 26, from: [196, 196], bulge: 0.4, gap: 7.5, long: 130 },
      { path: "M200 142C182 142 176 160 176 184C174 236 184 300 200 326C216 300 226 236 224 184C224 160 218 142 200 142Z", puff: 24, grain: 0, bulge: 0.9, gap: 6, long: 40 },
      { path: oval(200, 142, 21, 19), puff: 18, from: [200, 150], gap: 5, long: 16 },
      { both: true, path: limb([[190, 130], [170, 96], [138, 74], [112, 70]], 5, 2) + [[176, 104, 158, 112], [166, 93, 146, 100], [154, 84, 136, 92], [142, 77, 126, 86], [180, 106, 176, 84], [168, 93, 166, 72], [156, 84, 150, 62], [142, 76, 134, 56]].map(([a, b, c, d]) => limb([[a, b], [c, d]], 3.4, 1.2)).join(""), puff: 4, grain: 40, gap: 3.5, long: 60, takes: 1.4 },
    ],
    marks: [
      { both: true, path: oval(90, 142, 25, 22, 20), ink: "ink" },
      { both: true, path: `${oval(91, 142, 17, 15, 20)}M91 134A8 8 0 1 0 91 150A8 8 0 1 0 91 134Z`, ink: "glow" },
      { both: true, path: oval(130, 314, 11, 13, 20), ink: "ink" },
      { both: true, path: oval(130, 314, 5, 6, 20), ink: "paper" },
      { both: true, path: oval(190, 142, 6.500, 7.500), ink: "ink" },
      { both: true, path: oval(190, 143, 2.600), ink: "glow" },
    ],
  },
  stag: {
    tall: 1.1, crown: 0.02, brow: 0.36, heart: [50, 66],
    shapes: [
      { both: true, path: tines([[[184, 132], [160, 104], [118, 92], [84, 58], [74, 12]], [[150, 100], [136, 66], [142, 28]], [[112, 86], [70, 88], [38, 66], [30, 38]], [[88, 62], [104, 36], [106, 8]], [[172, 116], [142, 126], [122, 118]]], 11), puff: 6, grain: 60, bulge: 0.6, gap: 4.4, long: 80, takes: 1.3 },
      { both: true, path: "M200 236C160 236 134 262 126 304C120 340 126 372 130 398L176 398L200 398Z", puff: 46, grain: 70, bulge: 0.9, gap: 7.5, long: 60 },
      { path: "M200 206C176 206 162 232 158 262C154 300 172 336 200 342C228 336 246 300 242 262C238 232 224 206 200 206Z", puff: 36, grain: 90, bulge: 0.8, gap: 7, long: 44, takes: 1.1 },
      { both: true, path: "M170 156C142 146 118 148 104 162C118 178 148 184 174 174Z", puff: 9, grain: 8, bulge: 0.5, gap: 5 },
      { path: "M200 122C174 122 164 142 166 166C168 196 180 228 186 246C192 258 208 258 214 246C220 228 232 196 234 166C236 142 226 122 200 122Z", puff: 30, from: [200, 246], bulge: 0.5, gap: 6, long: 44 },
    ],
    marks: [
      { path: "M200 268C176 270 162 296 166 326C170 352 186 372 200 376C214 372 230 352 234 326C238 296 224 270 200 268Z", ink: "ink" },
      { path: [[182, 360, 44], [200, 370, 66], [218, 360, 40], [192, 366, 30], [209, 368, 34]].map(([x, y, high]) => flat([x, y - high], [x + high * 0.2, y], [x - high * 0.2, y])).join(""), ink: "glow" },
      { both: true, path: "M170 172C176 164 186 168 189 180C182 184 174 182 170 172Z", ink: "ink" },
      { both: true, path: oval(180, 175.500, 3.600), ink: "glow" },
      { path: "M188 236C194 232 206 232 212 236C210 246 204 250 200 250C196 250 190 246 188 236Z", ink: "ink" },
    ],
  },
  bear: {
    tall: 1.14, crown: 0.46, brow: 0.38, heart: [50, 66],
    shapes: [
      { path: "M8 398C6 330 36 254 96 214C150 178 240 176 300 212C364 250 396 326 392 398Z", puff: 120, grain: 20, bulge: 1, gap: 8.5, long: 52 },
      { path: "M20 398C30 356 74 336 112 344C136 350 146 376 146 398Z", puff: 26, grain: 60, bulge: 1, gap: 7, long: 40 },
      { path: "M380 398C370 356 326 336 288 344C264 350 254 376 254 398Z", puff: 26, grain: -60, bulge: 1, gap: 7, long: 40 },
      { both: true, path: oval(140, 262, 22, 20), puff: 16, from: [150, 280], gap: 5.5, long: 24 },
      { path: "M200 246C152 246 124 278 122 318C120 360 150 392 200 394C250 392 280 360 278 318C276 278 248 246 200 246Z", puff: 56, from: [200, 356], bulge: 0.5, gap: 7, long: 40 },
      { path: oval(200, 352, 34, 28), puff: 24, from: [200, 336], bulge: 0.6, gap: 5.5, long: 30, takes: 1.1 },
    ],
    marks: [
      { both: true, path: limb([[150, 318], [164, 325], [178, 319]], 4.500, 2), ink: "ink" },
      { path: "M182 336C190 328 210 328 218 336C214 348 206 352 200 352C194 352 186 348 182 336Z", ink: "ink" },
      { path: limb([[200, 352], [200, 366], [186, 374]], 3, 1.500) + limb([[200, 366], [214, 374]], 3, 1.500), ink: "ink" },
    ],
  },
  awake: {
    tall: 1.14, crown: 0.1, brow: 0.3, heart: [50, 52],
    shapes: [
      { path: "M200 96C130 96 82 146 68 220C56 290 66 352 84 398L316 398C334 352 344 290 332 220C318 146 270 96 200 96Z", puff: 100, grain: 80, bulge: 1, gap: 8.5, long: 50 },
      { both: true, path: "M86 190C54 204 34 236 32 276C30 306 44 326 64 326C88 326 100 300 108 270C114 240 110 206 86 190Z", puff: 34, grain: 70, bulge: 0.9, gap: 7, long: 44 },
      { both: true, path: oval(144, 60, 22, 21), puff: 16, from: [152, 78], gap: 5.5, long: 22 },
      { path: "M200 46C158 46 130 74 128 112C126 154 158 184 200 186C242 184 274 154 272 112C270 74 242 46 200 46Z", puff: 52, from: [200, 138], bulge: 0.5, gap: 7, long: 36 },
      { path: oval(200, 142, 35, 30), puff: 24, from: [200, 120], bulge: 0.6, gap: 5.500, long: 30, takes: 1.1 },
    ],
    marks: [
      { both: true, path: "M152 104C160 96 174 100 180 112C170 118 158 116 152 104Z", ink: "ink" },
      { both: true, path: oval(166, 107.500, 4), ink: "glow" },
      { path: "M182 122C190 114 210 114 218 122C214 134 206 138 200 138C194 138 186 134 182 122Z", ink: "ink" },
      { path: "M176 150C188 156 212 156 224 150C222 176 212 184 200 184C188 184 178 176 176 150Z", ink: "ink" },
      { both: true, path: flat([181, 153], [189, 155], [186, 167]) + flat([186, 180], [191, 172], [194, 182]), ink: "paper" },
      { both: true, path: [0, 1, 2, 3].map((claw) => flat([40 + claw * 12, 318 + (claw % 3) * 3], [48 + claw * 12, 320 + (claw % 3) * 3], [42 + claw * 12, 344])).join(""), ink: "paper" },
    ],
  },
  night: {
    tall: 1.3, crown: 0, brow: 0.21, heart: [50, 44],
    shapes: [
      { path: "M200 0C146 0 116 44 108 100C96 180 40 250 12 398L388 398C360 250 304 180 292 100C284 44 254 0 200 0Z", puff: 90, grain: 90, bulge: 0.8, gap: 9.5, long: 150, takes: 0.72 },
      { both: true, path: "M128 178C96 220 64 268 46 330C60 338 76 336 88 326C108 286 136 250 158 226Z", puff: 24, grain: 60, bulge: 0.6, gap: 8, long: 110, takes: 0.85 },
      { path: "M200 22C158 22 136 60 138 104C140 150 166 186 200 190C234 186 260 150 262 104C264 60 242 22 200 22Z", puff: 16, grain: 0, bulge: 1.2, gap: 6, long: 90, takes: 0.9 },
    ],
    marks: [
      { path: "M200 42C168 42 152 72 154 106C156 142 174 170 200 172C226 170 244 142 246 106C248 72 232 42 200 42Z", ink: "ink" },
      { path: "M200 58A46 46 0 1 0 200 150A46 46 0 1 0 200 58Z", ink: "paper", eye: true },
      { path: "M172 100C178 92 190 94 194 103C187 108 177 108 172 100Z M206 103C210 94 222 92 228 100C223 108 213 108 206 103Z M190 132C196 129 204 129 210 132C204 135 196 135 190 132Z M214 70C222 70 227 77 222 82C214 84 208 74 214 70Z M184 66C189 65 192 70 189 73C184 75 180 69 184 66Z M170 118C175 116 179 121 176 126C171 128 166 122 170 118Z M222 122C226 121 228 125 226 128C222 129 219 124 222 122Z", ink: "ink", eye: true },
      { both: true, path: [0, 1, 2, 3].map((finger) => limb([[50 + finger * 10, 326], [40 + finger * 12, 352], [46 + finger * 12, 378 - finger * 4]], 7, 1.500)).join(""), ink: "paper" },
      { path: ([[96, 250, 7], [140, 300, 5], [256, 262, 6], [300, 300, 8], [320, 232, 4], [180, 250, 5], [222, 320, 7], [118, 200, 4], [284, 180, 5], [166, 350, 6], [272, 356, 4]] as const).map(([x, y, size]) => flat([x, y - size * 1.6], [x + size * 0.3, y - size * 0.3], [x + size * 1.6, y], [x + size * 0.3, y + size * 0.3], [x, y + size * 1.6], [x - size * 0.3, y + size * 0.3], [x - size * 1.6, y], [x - size * 0.3, y - size * 0.3])).join(""), ink: "paper" },
    ],
  },
} satisfies Record<string, Beast>;
export type BeastName = keyof typeof beasts;
export const beastOf = (name: BeastName): Beast => beasts[name];
