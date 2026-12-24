/*
 * What the views are cut out with: a pen, and the houses, boats and trees that
 * stand in more than one of them.
 *
 * Every shape is drawn twice. Once as what the light needs to know: red says how
 * far off it is, green where there's a lamp behind a pane, and blue which way it
 * faces. And once in the paint it has, from one small box of colours, so that
 * the same roofs can be terracotta at noon, white with snow and black at night.
 *
 * Everything is measured in heights of the window, from the middle of the
 * horizon, with up as up.
 */
import { cos, dice, floor, max, min, PI, sin, wander } from "../model/maths.js";

/** How far to each side there's something to see. */
export const SIDE = 1.8;
/** How far up from the sill the horizon is. */
export const HORIZON = 0.27;

/** The box of colours. Lime wash and terracotta, slate, barley and moss, and one red. */
const pigments = {
  lime: "#f1e9da", ochre: "#dfbc86", rose: "#dba893", blue: "#a9bfca", tile: "#b9603f", slate: "#65717f", brick: "#a8614a",
  stone: "#b0a592", chalk: "#ddd3c0", rock: "#8f8b88", iron: "#5b646e", brass: "#c9a35c", timber: "#8a6a4a", tar: "#3b3a3d",
  grass: "#86a552", moss: "#6d8550", heath: "#8f8862", pine: "#48684c", leaf: "#77944a", barley: "#dcb75e", stubble: "#b8934c", earth: "#94724c", reed: "#ab9457",
  red: "#c23a2c", navy: "#2f5a7c", white: "#f8f5ee", hills: "#7f957c",
} as const;
export type Pigment = keyof typeof pigments;

let dyeing = false;
/** Draws with the colours themselves, and not with what the light needs to know. */
export function dyed(draw: () => void) {
  dyeing = true;
  draw();
  dyeing = false;
}

export type Pen = CanvasRenderingContext2D;
/** How far away, from 0 to 1, how much light falls on it, whether it's a lamp, and what it's painted with. */
export const paint = (far: number, face = 0, lamp = 0, pigment: Pigment = "stone") => (dyeing ? pigments[pigment] : `rgb(${Math.round(far * 255)} ${Math.round(lamp * 255)} ${Math.round(face * 255)})`);
export const shape = (pen: Pen, fill: string, points: readonly (readonly [number, number])[]) => {
  pen.fillStyle = fill;
  pen.beginPath();
  points.forEach(([x, y], index) => (index ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  pen.closePath();
  pen.fill();
};
export const box = (pen: Pen, fill: string, x: number, y: number, wide: number, high: number) => {
  pen.fillStyle = fill;
  pen.fillRect(x, y, wide, high);
};
export const stroke = (pen: Pen, colour: string, thick: number, draw: () => void) => {
  pen.strokeStyle = colour;
  pen.lineWidth = thick;
  pen.lineCap = "round";
  pen.beginPath();
  draw();
  pen.stroke();
};
export const round = (pen: Pen, fill: string, x: number, y: number, wide: number, high = wide) => {
  pen.fillStyle = fill;
  pen.beginPath();
  pen.ellipse(x, y, wide, high, 0, 0, PI * 2);
  pen.fill();
};

/** The height of a line of hills, which is a line that wanders at three sizes. */
export const hills = (x: number, salt: number, often: number) => wander(x * often + 90, salt) * 0.62 + wander(x * often * 2.7 + 40, salt + 1) * 0.26 + wander(x * often * 7.3 + 10, salt + 2) * 0.12;
export function ridge(pen: Pen, far: number, salt: number, low: number, high: number, often: number, { from = -SIDE, to = SIDE, face = 0.45, shoulders = false, foot = -HORIZON, pigment = "hills" as Pigment } = {}) {
  const at = (x: number) => {
    const share = (x - from) / (to - from);
    return low + (high - low) * hills(x, salt, often) * (shoulders ? sin(PI * max(0, min(1, share))) ** 0.6 : 1);
  };
  const line: [number, number][] = [];
  for (let x = from; x <= to + 0.001; x += 0.012) line.push([x, at(x)]);
  // Light along the top, fading down the slope.
  const slope = pen.createLinearGradient(0, high, 0, low - 0.05);
  slope.addColorStop(0, paint(far, face, 0, pigment));
  slope.addColorStop(1, paint(far, face * 0.25, 0, pigment));
  pen.fillStyle = slope;
  pen.beginPath();
  pen.moveTo(from, foot);
  line.forEach(([x, y]) => pen.lineTo(x, y));
  pen.lineTo(to, foot);
  pen.fill();
  return at;
}

/** A mountain: a dark side and a bright one, cut by gullies. */
export function peak(pen: Pen, far: number, salt: number, x: number, foot: number, top: number, wide: number) {
  const jag = (share: number, side: number) => (dice(floor(share * 9), salt + side) - 0.5) * 0.045 * (1 - share) * (share > 0 ? 1 : 0);
  const flank = (side: number) => Array.from({ length: 10 }, (_, index) => { const share = index / 9; return [x + side * wide * share ** 1.12 + jag(share, side), top - (top - foot) * share + jag(share, side + 5)] as [number, number]; });
  const [left, right] = [flank(-1), flank(1)];
  shape(pen, paint(far, 0.2, 0, "rock"), [...left.toReversed(), ...right.slice(1)]);
  // The spine wanders down from the top, and everything to its right is in the light.
  const spine = Array.from({ length: 10 }, (_, index) => { const share = index / 9; return [x - wide * 0.1 * share + (dice(index, salt + 9) - 0.5) * wide * 0.16 * min(1, share * 3), top - (top - foot) * share] as [number, number]; });
  shape(pen, paint(far, 0.98, 0, "rock"), [...spine, ...right.toReversed()]);
  for (let gully = 0; gully < 5; gully++) {
    const share = 0.16 + gully * 0.16 + dice(gully, salt + 21) * 0.08;
    const [ax, ay] = [x + wide * share * 0.36, top - (top - foot) * share * 0.86];
    shape(pen, paint(far, 0.3, 0, "rock"), [[ax, ay], [ax + wide * 0.05, ay - 0.06 - share * 0.05], [ax + wide * (0.16 + 0.2 * dice(gully, salt + 22)), ay - 0.13 - share * 0.09], [ax - wide * 0.02, ay - 0.1]]);
  }
}

export function pine(pen: Pen, far: number, x: number, y: number, high: number) {
  box(pen, paint(far, 0.1, 0, "timber"), x - high * 0.02, y, high * 0.04, high * 0.2);
  for (let tier = 0; tier < 4; tier++) {
    const [low, wide] = [y + high * (0.12 + tier * 0.2), high * (0.23 - tier * 0.045)];
    shape(pen, paint(far, 0.1 + tier * 0.05, 0, "pine"), [[x - wide, low], [x, low + high * 0.36], [x + wide, low]]);
    shape(pen, paint(far, 0.6, 0, "pine"), [[x + wide * 0.1, low + high * 0.1], [x, low + high * 0.36], [x + wide * 0.72, low + high * 0.05]]);
  }
}
export const poplar = (pen: Pen, far: number, x: number, y: number, high: number) => {
  round(pen, paint(far, 0.12, 0, "pine"), x, y + high * 0.5, high * 0.085, high * 0.5);
  round(pen, paint(far, 0.42, 0, "leaf"), x + high * 0.022, y + high * 0.56, high * 0.05, high * 0.4);
};
export function tree(pen: Pen, far: number, salt: number, x: number, y: number, high: number) {
  box(pen, paint(far, 0.05, 0, "timber"), x - high * 0.03, y, high * 0.06, high * 0.5);
  for (let index = 0; index < 11; index++) {
    const [turn, out] = [dice(index, salt) * PI * 2, dice(index, salt + 1) * high * 0.24];
    round(pen, paint(far, index > 6 ? 0.5 : 0.14, 0, index > 6 ? "leaf" : "moss"), x + cos(turn) * out * 1.25 + (index > 6 ? high * 0.05 : 0), y + high * 0.66 + sin(turn) * out + (index > 6 ? high * 0.06 : 0), high * (index > 6 ? 0.1 : 0.17));
  }
}

const walls: readonly Pigment[] = ["lime", "ochre", "lime", "rose", "white", "blue", "lime", "brick"];
export type House = { x: number; y: number; wide: number; high: number; roof?: number; far: number; salt: number; lamps?: number; gable?: boolean; chimney?: boolean; wall?: Pigment; tiles?: Pigment };
/** A house, with its lights on in the rooms somebody's in. */
export function house(pen: Pen, { x, y, wide, high, roof = wide * 0.42, far, salt, lamps = 0.5, gable = false, chimney = true, wall = walls[floor(dice(salt, 7) * walls.length)], tiles = dice(salt, 8) > 0.36 ? "tile" : "slate" }: House) {
  box(pen, paint(far, 0.24, 0, wall), x, y, wide, high);
  box(pen, paint(far, 0.44, 0, wall), x + wide * 0.72, y, wide * 0.28, high);
  if (chimney) {
    const at = x + wide * (dice(salt, 3) > 0.5 ? 0.74 : 0.16);
    box(pen, paint(far, 0.2, 0, "brick"), at, y + high, wide * 0.1, roof * (gable ? 0.8 : 1.35));
    box(pen, paint(far, 0.85, 0, "stone"), at - wide * 0.015, y + high + roof * (gable ? 0.8 : 1.35), wide * 0.13, 0.004);
  }
  const over = wide * 0.05;
  if (gable) {
    shape(pen, paint(far, 0.24, 0, wall), [[x, y + high], [x + wide / 2, y + high + roof], [x + wide, y + high]]);
    for (const side of [0, 1]) shape(pen, paint(far, side ? 0.95 : 0.7, 0, tiles), [[x + wide / 2, y + high + roof + 0.006], [x + wide / 2, y + high + roof - 0.008], [side ? x + wide + over : x - over, y + high - 0.012], [side ? x + wide + over : x - over, y + high + 0.002]]);
  } else shape(pen, paint(far, 0.78, 0, tiles), [[x - over, y + high], [x + wide * 0.09, y + high + roof], [x + wide * 0.91, y + high + roof], [x + wide + over, y + high]]);
  const size = max(0.0075, min(0.02, wide * 0.13));
  const [across, down] = [max(1, floor(wide / (size * 2.5))), max(1, floor(high / (size * 2.6)))];
  for (let row = 0; row < down; row++)
    for (let column = 0; column < across; column++) {
      const on = dice(row * 17 + column, salt) < lamps;
      const [wx, wy] = [x + (wide * (column + 0.5)) / across - size * 0.42, y + (high * (row + 0.52)) / down - size * 0.55];
      box(pen, paint(far, on ? 0.3 : 0.02, on ? 0.62 + 0.38 * dice(row + column * 31, salt + 1) : 0, "slate"), wx, wy, size * 0.84, size * 1.2);
    }
}
export function boat(pen: Pen, far: number, x: number, y: number, long: number, mast: number, hull: Pigment = "white") {
  shape(pen, paint(far, 0.36, 0, hull), [[x - long / 2, y + long * 0.17], [x - long * 0.36, y - long * 0.02], [x + long * 0.34, y - long * 0.02], [x + long * 0.56, y + long * 0.21]]);
  shape(pen, paint(far, 0.9, 0, "white"), [[x - long / 2, y + long * 0.17], [x - long / 2, y + long * 0.135], [x + long * 0.54, y + long * 0.17], [x + long * 0.56, y + long * 0.21]]);
  // What it's painted with below the water, where the weed can't get hold.
  shape(pen, paint(far, 0.12, 0, "red"), [[x - long * 0.385, y + long * 0.012], [x - long * 0.36, y - long * 0.02], [x + long * 0.34, y - long * 0.02], [x + long * 0.37, y + long * 0.012]]);
  if (!mast) return;
  box(pen, paint(far, 0.5, 0, "timber"), x - long * 0.2, y + long * 0.18, long * 0.34, long * 0.075);
  stroke(pen, paint(far, 0.35, 0, "timber"), 0.0035, () => { pen.moveTo(x, y + long * 0.1); pen.lineTo(x, y + mast); });
  stroke(pen, paint(far, 0.3, 0, "iron"), 0.0012, () => { pen.moveTo(x - long * 0.46, y + long * 0.17); pen.lineTo(x, y + mast); pen.lineTo(x + long * 0.54, y + long * 0.2); });
  // The sail, rolled up along its boom.
  stroke(pen, paint(far, 0.7, 0, "lime"), 0.0085, () => { pen.moveTo(x - long * 0.01, y + long * 0.345); pen.lineTo(x - long * 0.4, y + long * 0.315); });
}
export function reeds(pen: Pen, far: number, salt: number, from: number, to: number, y: number, high: number, many: number, pigment: Pigment = "reed") {
  for (let index = 0; index < many; index++) {
    const x = from + (to - from) * dice(index, salt);
    const [tall, leans] = [high * (0.45 + 0.6 * dice(index, salt + 1)), (dice(index, salt + 2) - 0.35) * 0.05];
    stroke(pen, paint(far, 0.12 + 0.3 * dice(index, salt + 3), 0, dice(index, salt + 4) > 0.6 ? "moss" : pigment), 0.0028, () => { pen.moveTo(x, y - 0.03); pen.quadraticCurveTo(x, y + tall * 0.6, x + leans, y + tall); });
    if (index % 5 === 0) round(pen, paint(far, 0.3, 0, "timber"), x + leans, y + tall, 0.0035, 0.013);
  }
}

export const roofs = (pen: Pen, far: number, salt: number, from: number, to: number, y: (x: number) => number, size: number, lamps = 0.45, more: Partial<House> = {}) => {
  for (let x = from, index = 0; x < to; index++) {
    const wide = size * (0.72 + 0.7 * dice(index, salt));
    house(pen, { x, y: y(x) - size, wide, high: size * (1.5 + 0.7 * dice(index, salt + 1)), roof: size * (0.34 + 0.3 * dice(index, salt + 2)), far, salt: salt + index * 7, lamps, gable: dice(index, salt + 4) > 0.58, ...more });
    x += wide * (0.96 + 0.14 * dice(index, salt + 5));
  }
};
export const steeple = (pen: Pen, far: number, x: number, y: number, wide: number, high: number, spire: Pigment = "slate") => {
  box(pen, paint(far, 0.22, 0, "stone"), x - wide / 2, y, wide, high * 0.56);
  box(pen, paint(far, 0.5, 0, "stone"), x + wide * 0.16, y, wide * 0.34, high * 0.56);
  shape(pen, paint(far, 0.3, 0, spire), [[x - wide * 0.58, y + high * 0.56], [x, y + high], [x + wide * 0.58, y + high * 0.56]]);
  shape(pen, paint(far, 0.9, 0, spire), [[x + wide * 0.08, y + high * 0.56], [x, y + high], [x + wide * 0.58, y + high * 0.56]]);
  box(pen, paint(far, 0, 0.8, "slate"), x - wide * 0.13, y + high * 0.4, wide * 0.24, high * 0.075);
};
/** A lamp on a post, for a street or a quay. */
export const lantern = (pen: Pen, far: number, x: number, y: number, high: number) => {
  box(pen, paint(far, 0.3, 0, "iron"), x - 0.0014, y, 0.0028, high);
  round(pen, paint(far, 0.2, 1, "lime"), x, y + high, 0.0062);
};
