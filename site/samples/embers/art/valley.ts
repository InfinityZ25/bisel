/*
 * Where the way comes out of the woods. It's printed twice from the same block:
 * by night, when all there is comes from the moon, and in the morning, when the
 * sun stands on the edge of the snow and everything in front of it throws its
 * shadow at you.
 */
import { flat, limb, oval, type Point } from "./cut.js";
import { cutLine, engrave, litBy, uneven, type Engraving } from "./engrave.js";
import type { Inks } from "./inks.js";
import { pine, spark } from "./pictures.js";
import { layRoom, type RoomLine } from "./room.js";
import { dish, keeper } from "./scenes.js";

const { atan2, cos, hypot, max, min, PI, round, sin } = Math;
type Pen = OffscreenCanvasRenderingContext2D;

export type Valley = {
  width: number;
  height: number;
  /** Where the snow meets the sky, and where on it the sun comes up. */
  edge: number;
  sun: number;
  /** Where the dish was put down, if it was. */
  dish: number;
  /** How large things are drawn: 1 on a desk. */
  size: number;
};
type Stand = { x: number; y: number; high: number };
export type Laid = Valley & { lines: RoomLine[]; far: Stand[]; near: Stand[]; walker: Stand };

/** Everything that stands there, further off the smaller. It takes a moment, so it's done once for a size. */
export function layValley(valley: Valley): Laid {
  const { width, height, edge, sun, size } = valley;
  const far: Stand[] = [];
  for (let x = -10, at = 0; x < width + 20; at++) {
    const high = (17 + uneven(at * 2.7) * 15 + min(26, (Math.abs(x - sun) / size) * 0.05)) * size;
    // The woods open where the sun is.
    if (Math.abs(x - sun) > (96 + uneven(at) * 34) * size) far.push({ x, y: edge + 1 + uneven(at * 1.3) * 3 * size, high });
    x += high * (0.34 + uneven(at * 3.9) * 0.34);
  }
  const deep = height - edge;
  const near: Stand[] = [];
  // Two rows and then two more, each further apart and closer to you.
  for (const [row, high, open, apart] of [[0.05, 84, 215, 62], [0.13, 150, 330, 112], [0.3, 270, 520, 210], [0.62, 520, 760, 400]] as const)
    for (const side of [-1, 1] as const)
      for (let at = 0; at < 14; at++) {
        const seed = row * 991 + at * 7.7 + side * 3.1;
        const x = sun + side * (open + at * apart + (uneven(seed) - 0.5) * apart * 0.6) * size;
        const tall = high * (0.78 + uneven(seed * 1.9) * 0.44) * size;
        if (x > -tall * 0.3 && x < width + tall * 0.3) near.push({ x, y: edge + deep * (row + (uneven(seed * 2.3) - 0.5) * row * 0.5), high: tall });
      }
  near.sort((a, b) => a.y - b.y);
  return { ...valley, lines: layRoom(width, height, sun, edge, edge, max(8, 9.5 * size)), far, near, walker: { x: sun + 5 * size, y: edge + deep * 0.075, high: 78 * size } };
}

let kinds: { path: Path2D; made: Engraving; high: number }[] | null = null;
/** One tree for the small ones and one for the large: the gouge is as wide on both. */
const trees = () => (kinds ??= [110, 420].map((high) => {
  const path = pine(high * 0.3, high + 2, high);
  return { path: new Path2D(path), made: engrave([{ path, puff: high * 0.13, grain: 80, bulge: 0.9, gap: high > 200 ? 8.5 : 5.5, long: high > 200 ? 40 : 20, takes: 1.1 }], high * 0.6, high + 6, high > 200 ? 3 : 1), high };
}));

/** Half as wide as this, this far up: whoever carries the coal, and a tree. */
type Outline = readonly (readonly [up: number, wide: number])[];
const cloak: Outline = [[0, 0.47], [0.32, 0.41], [0.58, 0.3], [0.74, 0.22], [0.86, 0.22], [0.95, 0.16], [1, 0.06]];
const needles: Outline = [[0, 0.27], [0.34, 0.13], [0.34, 0.2], [0.62, 0.08], [0.62, 0.13], [1, 0.005]];
/** Where the shadow of something falls when the sun is behind it: away from the sun, and wider as it comes. */
function shadowOf({ edge, sun }: Valley, { x, y, high }: Stand, outline: Outline, long: number): string {
  const side = (sign: 1 | -1) => outline.map(([up, wide]): Point => [sun + (x + wide * high * sign - sun) * (1 + long * up), edge + (y - edge) * (1 + long * up)]);
  return flat(...side(-1), ...side(1).reverse());
}
const at = (path: string) => new Path2D(path);

function plant(pen: Pen, { x, y, high }: Stand, block: string, lines: CanvasGradient | string, lamp: Point, power: number, reach: number) {
  const kind = trees()[high > 210 ? 1 : 0];
  const scale = high / kind.high;
  pen.save();
  pen.translate(x - kind.high * 0.3 * scale, y - high);
  pen.scale(scale, scale);
  pen.fillStyle = block;
  pen.fill(kind.path);
  // The sun is behind them: they only catch it along the side.
  const [lampX, lampY] = [(lamp[0] - x) / scale + kind.high * 0.3, (lamp[1] - y + high) / scale];
  const lit = litBy({ x: lampX, y: lampY, z: 24 / scale, power, reach: reach / scale });
  const cut = new Path2D();
  for (const line of kind.made.lines) cutLine(cut, line, (px, py, nx, ny, nz) => lit(px, py, nx, ny, nz) - 0.1);
  pen.restore();
  pen.save();
  pen.fillStyle = lines;
  const moved = new Path2D();
  moved.addPath(cut, new DOMMatrix([scale, 0, 0, scale, x - kind.high * 0.3 * scale, y - high]));
  pen.fill(moved);
  pen.restore();
}

/** A row of steps from here to there, larger the nearer they are. */
function steps(from: Point, to: Point, edge: number, large: number): string {
  const path: string[] = [];
  const turn = (atan2(to[1] - from[1], to[0] - from[0]) * 180) / PI;
  // Each is a little further than the last: that's what distance is, on a sheet.
  for (let part = 0, step = 0; part < 1 && step < 60; step++) {
    const y = from[1] + (to[1] - from[1]) * part;
    const deep = (y - edge) * large;
    const x = from[0] + (to[0] - from[0]) * part ** 0.8 + sin(part * 4.4) * deep * 0.34;
    path.push(oval(x + (step % 2 ? 1 : -1) * deep * 0.062, y, deep * 0.034 + 0.7, deep * 0.019 + 0.5, turn > 90 || turn < -90 ? 6 : -6));
    part += max(0.012, (deep * 0.085) / Math.abs(to[1] - from[1]));
  }
  return path.join("");
}

function sheet({ width, height }: Valley, dots: number): [OffscreenCanvas, Pen] {
  const board = new OffscreenCanvas(round(width * dots), round(height * dots));
  const pen = board.getContext("2d")!;
  pen.setTransform(dots, 0, 0, dots, 0, 0);
  return [board, pen];
}

/** In the morning. */
export function printMorning(laid: Laid, inks: Inks, dots: number): OffscreenCanvas {
  const [board, pen] = sheet(laid, dots);
  const { width, height, edge, sun, size, lines, far, near, walker } = laid;
  const reach = hypot(max(sun, width - sun), edge);
  const spread = (stops: [number, string][], long = reach, y = edge) => {
    const glow = pen.createRadialGradient(sun, y, 0, sun, y, long);
    for (const [part, colour] of stops) glow.addColorStop(part, colour);
    return glow;
  };
  pen.fillStyle = spread([[0, inks.paper], [0.1, inks.glow], [0.42, inks.dawn], [1, inks.sky]]);
  pen.fillRect(0, 0, width, edge + 2);
  pen.fillStyle = spread([[0, inks.dawn], [0.3, inks.field], [1, inks.field]], reach * 1.1);
  pen.fillRect(0, edge, width, height - edge);

  // Shadows first: what's cut in them is cut thinner.
  const shade: [Path2D, Stand][] = [...near.map((each): [Path2D, Stand] => [at(shadowOf(laid, each, needles, 2.2)), each]), [at(shadowOf(laid, walker, cloak, 5)), walker]];
  pen.save();
  pen.beginPath();
  pen.rect(0, edge, width, height - edge);
  pen.clip();
  pen.fillStyle = inks.shadow;
  pen.globalAlpha = 0.86;
  const all = new Path2D();
  for (const [path] of shade) all.addPath(path);
  pen.fill(all);
  pen.restore();

  // The sky is all beams, some of them broad and some of them hardly there.
  const [rays, snow, dull] = [new Path2D(), new Path2D(), new Path2D()];
  const flatPen = new OffscreenCanvas(1, 1).getContext("2d")!;
  for (const line of lines) {
    if (!line.flat) {
      const angle = atan2(line.points[1] - edge, line.points[0] - sun);
      const beam = 0.42 + 0.34 * sin(angle * 17 + 1.3) + 0.24 * sin(angle * 41);
      cutLine(rays, line, (x, y) => max(0.1, beam) * (0.42 + 0.5 / (1 + (hypot(x - sun, y - edge) / (reach * 0.5)) ** 2)));
      continue;
    }
    const middle = Math.floor(line.points.length / 10) * 5;
    const inShade = shade.some(([path]) => flatPen.isPointInPath(path, line.points[middle], line.points[middle + 1]));
    cutLine(inShade ? dull : snow, line, (x, y) => (inShade ? 0.16 : 0.3 + 0.45 / (1 + (hypot((x - sun) * 0.7, (y - edge) * 1.5) / (reach * 0.4)) ** 2)));
  }
  pen.fillStyle = spread([[0, inks.paper], [0.3, inks.paper], [0.75, inks.near], [1, inks.warm]]);
  pen.fill(rays);
  pen.fillStyle = spread([[0, inks.paper], [0.55, inks.paper], [1, inks.near]], reach * 1.1);
  pen.fill(snow);
  pen.fillStyle = inks.moon;
  pen.fill(dull);

  // The sun, half of it: a ring that burns, and a middle there's nothing left of.
  pen.save();
  pen.beginPath();
  pen.rect(0, 0, width, edge);
  pen.clip();
  for (const [wide, colour] of [[78, inks.glow], [66, inks.paper]] as const) {
    pen.fillStyle = colour;
    pen.fill(at(oval(sun, edge + 6 * size, wide * size)));
  }
  pen.restore();

  pen.fillStyle = inks.block;
  pen.fill(at(far.map(({ x, y, high }) => pine(x, y, high)).join("")));
  // One cut down the side of each that the sun is on.
  pen.fillStyle = inks.glow;
  pen.fill(at(far.map(({ x, y, high }) => {
    const side = x < sun ? 1 : -1;
    return flat([x + side * high * 0.02, y - high * 0.86], [x + side * high * 0.15, y - high * 0.36], [x + side * high * 0.05, y - high * 0.42]) + flat([x + side * high * 0.08, y - high * 0.32], [x + side * high * 0.22, y - high * 0.03], [x + side * high * 0.13, y - high * 0.04]);
  }).join("")));
  const gold = spread([[0, inks.paper], [0.25, inks.near], [0.7, inks.glow], [1, inks.warm]]);
  for (const each of near) plant(pen, each, inks.block, gold, [sun, edge - 10], 2.1, reach * 0.8);

  // Whoever carried it, and the way they came.
  pen.fillStyle = inks.shadow;
  pen.fill(at(steps([sun + 230 * size, height + 10], [walker.x + 6 * size, walker.y + 2], edge, 1)));
  const { shape, marks } = keeper(0, 0, walker.high / 126, 4);
  pen.save();
  pen.translate(walker.x, walker.y);
  pen.fillStyle = inks.glow;
  pen.save();
  pen.scale(1.09, 1.045);
  pen.fill(at(shape.path));
  pen.restore();
  pen.fillStyle = inks.block;
  pen.fill(at(shape.path));
  pen.fillStyle = inks.glow;
  pen.fill(at(marks.at(-1)!.path));
  pen.restore();
  return board;
}

/** By night. If nobody comes any more, there's what they left. */
export function printNight(laid: Laid, inks: Inks, dots: number, left: boolean): OffscreenCanvas {
  const [board, pen] = sheet(laid, dots);
  const { width, height, edge, sun, size, lines, far, near } = laid;
  // Clear of what's along the top of the screen.
  const moon: Point = [min(width - 40 * size, sun + 190 * size), max(edge * 0.3, 84)];
  pen.fillStyle = inks.dusk ? inks.ground : inks.block;
  pen.fillRect(0, 0, width, height);
  if (left) {
    const glow = pen.createRadialGradient(...moon, 0, ...moon, width * 0.6);
    glow.addColorStop(0, inks.shadow);
    glow.addColorStop(1, inks.glowFar);
    pen.fillStyle = glow;
    pen.fillRect(0, 0, width, height);
  }
  const [sky, snow] = [new Path2D(), new Path2D()];
  for (const line of lines) {
    if (line.flat) cutLine(snow, line, (x, y) => (left ? 0.13 + 0.34 / (1 + (hypot((x - sun) * 0.8, (y - edge) * 0.9) / (260 * size)) ** 2) : 0.14));
    else cutLine(sky, line, (x, y) => (left ? 0.07 + 0.2 / (1 + (hypot(x - moon[0], y - moon[1]) / (170 * size)) ** 2) : 0.1));
  }
  pen.fillStyle = inks.cold;
  pen.globalAlpha = left ? 0.75 : 0.5;
  pen.fill(sky);
  pen.fillStyle = inks.moon;
  pen.globalAlpha = 1;
  pen.fill(snow);
  pen.fillStyle = inks.block;
  pen.fill(at(far.map(({ x, y, high }) => pine(x, y, high)).join("")));
  for (const each of near) plant(pen, each, inks.block, inks.moon, moon, left ? 1 : 0.5, width);
  if (!left) return board;

  pen.fillStyle = inks.paper;
  pen.fill(at(moonAt(...moon, 21 * size)));
  pen.fill(at(Array.from({ length: 26 }, (_, star) => spark(uneven(star * 3.7) * width, uneven(star * 5.3) * edge * 0.72, (1.6 + uneven(star) * 3) * size)).join("")));

  // The steps come as far as the dish.
  const [x, y] = [sun, laid.dish];
  const came = at(steps([sun + 250 * size, height + 20], [x + 74 * size, y + 6 * size], edge, 0.9));
  // The moon gets as far as the edge of each.
  pen.save();
  pen.translate(-1.5 * size, 1.5 * size);
  pen.fillStyle = inks.paper;
  pen.globalAlpha = 0.7;
  pen.fill(came);
  pen.restore();
  pen.fillStyle = inks.dusk ? inks.shadow : inks.block;
  pen.fill(came);
  pen.fillStyle = inks.block;
  const wide = 1.05 * size;
  pen.save();
  pen.translate(x - 160 * wide, y - 150 * wide);
  pen.scale(wide, wide);
  // It has melted itself a hole, and that's frozen again.
  pen.fill(at(oval(160, 158, 96, 15)));
  pen.fill(at(dish.shape.path));
  const cut = new Path2D();
  const lamp = litBy({ x: (moon[0] - x) / wide + 160, y: (moon[1] - y) / wide + 150, z: 170, power: 1.05, reach: 420 });
  for (const line of engrave([dish.shape], 320, 180, 1).lines) cutLine(cut, line, (px, py, nx, ny, nz) => lamp(px, py, nx, ny, nz));
  pen.fillStyle = inks.moon;
  pen.fill(cut);
  for (const mark of dish.marks) {
    pen.fillStyle = mark.ink === "ink" ? inks.block : inks.paper;
    pen.fill(at(mark.path));
  }
  // The last of it, going straight up: there isn't any wind.
  pen.fillStyle = inks.dusk ? inks.paper : inks.moon;
  pen.fill(at(limb([[160, 90], [168, 72], [152, 48], [170, 14], [156, -26], [165, -70]], 7, 0.5)));
  pen.restore();
  return board;
}
/** The moon, with the most of it gone. */
const moonAt = (x: number, y: number, size: number) => `M${x + size * 0.25} ${y - size}A${size} ${size} 0 1 0 ${x + size} ${y + size * 0.45} ${size * 0.82} ${size * 0.82} 0 0 1 ${x + size * 0.25} ${y - size}Z`;

/** The front of the light when it has come this far: spikes, as a gouge would leave them. */
export function frontAt({ width, edge, sun, height }: Valley, part: number, ahead = 1): Path2D {
  const path = new Path2D();
  const reach = hypot(max(sun, width - sun), max(edge, height - edge)) * 1.9;
  // Along the edge of the snow first, and then up.
  const tall = min(1, 0.05 + part * 1.7);
  const many = 72;
  for (let at = 0; at <= many * 2; at++) {
    const angle = (at / many) * PI;
    const long = at % 2 ? 0.56 + 0.1 * sin(at * 1.7) : 0.76 + uneven((at % (many * 2)) * 1.31) * 0.34;
    const far = reach * part ** 1.6 * long * ahead + 2 * part;
    path[at ? "lineTo" : "moveTo"](sun + cos(angle) * far, edge + sin(angle) * far * tall);
  }
  path.closePath();
  return path;
}
