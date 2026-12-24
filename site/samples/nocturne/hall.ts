/*
 * What's there when somebody turns the lights on: a wall with a good deal of
 * green in it, curtains, two brass lamps, a door with a sign over it. It's drawn
 * twice, once as it is with the lamps out and once as it is right beside one,
 * and each lamp uncovers its half of the second.
 */
import { bar, disc, draw, letters, line, max, min, seeded, sin, type Pen } from "./posters/press.js";

export type Box = { left: number; top: number; width: number; height: number };
type Place = { x: number; y: number; size: number };
export type Hall = { width: number; height: number; picture: Box; lamps: [Place, Place]; /** From its top to the floor. */ door: Place; /** How wide each strip of the curtain is. */ cloth: number; /** Where the panelling begins. */ dado: number };

/** Where everything goes round a picture that hangs here. With no wall beside it to speak of, what's on the wall is over it and under it. */
export function hallOf(width: number, height: number, picture: Box): Hall {
  const { left: side, top } = picture;
  const under = top + picture.height;
  if (side < 64) {
    const size = max(26, min(52, top * 0.24));
    return {
      width, height, picture, cloth: 0, dado: under + 64,
      lamps: [{ x: width * 0.15, y: top * 0.68, size }, { x: width * 0.85, y: top * 0.68, size }],
      door: { x: width * 0.13, y: under + 34, size: min(64, width * 0.15) },
    };
  }
  const cloth = max(18, min(58, side * 0.26));
  const middle = (side - cloth) / 2;
  const size = max(30, min(56, middle * 0.8));
  const y = top + picture.height * 0.2;
  return { width, height, picture, cloth, dado: top + picture.height * 0.78, lamps: [{ x: middle, y, size }, { x: width - middle, y, size }], door: { x: middle, y: top + picture.height * 0.5, size: max(48, min(92, (side - cloth) * 0.72)) } };
}

type Inks = { wall: string; stripe: string; leaf: string; wood: string; groove: string; edge: string; cloth: [string, string, string]; brass: string; shade: string; door: string; plaster: string };
const out: Inks = { wall: "#1f352f", stripe: "#1b2f2a", leaf: "#29443c", wood: "#271914", groove: "#1a0f0c", edge: "#3a261d", cloth: ["#3a0d16", "#571521", "#2a0810"], brass: "#5f4822", shade: "#6b5b45", door: "#23150f", plaster: "#3c4a42" };
const beside: Inks = { wall: "#5b8f7c", stripe: "#528472", leaf: "#7fb29b", wood: "#8a5a3f", groove: "#5c3725", edge: "#c08a62", cloth: ["#97202f", "#d2394a", "#6d1220"], brass: "#e7b252", shade: "#fff0cd", door: "#6f4229", plaster: "#c9d3bd" };

/** The wall as it is out of the light of the lamps, or, `near` one, in it. */
export function drawWall(pen: Pen, hall: Hall, near: boolean) {
  const inks = near ? beside : out;
  const { width, height, picture, lamps, door, cloth, dado } = hall;
  bar(pen, inks.wall, 0, 0, width, height);
  for (let x = 0; x < width; x += 44) bar(pen, inks.stripe, x, 0, 22, dado);
  // A leaf in every stripe, hung a little lower in every other one.
  for (let column = 0; column * 22 < width; column++) for (let y = (column % 2) * 27 + 6; y < dado; y += 54) {
    const x = column * 22 + 11;
    draw(pen, inks.leaf, `M${x} ${y + 14}C${x + 6} ${y + 8} ${x + 5} ${y + 2} ${x} ${y - 5}C${x - 5} ${y + 2} ${x - 6} ${y + 8} ${x} ${y + 14}Z`);
    line(pen, inks.wall, 1, `M${x} ${y + 17}V${y + 2}`);
  }
  // The rail at the top of it, and the panelling at the bottom.
  bar(pen, inks.plaster, 0, 0, width, 7);
  bar(pen, inks.groove, 0, 7, width, 1.5);
  bar(pen, inks.wood, 0, dado, width, height - dado);
  bar(pen, inks.edge, 0, dado, width, 5);
  bar(pen, inks.groove, 0, dado + 5, width, 2);
  const panel = 76;
  for (let x = (width / 2) % panel - panel; x < width; x += panel) {
    bar(pen, inks.groove, x + 9, dado + 20, panel - 18, height, 2);
    bar(pen, inks.wood, x + 11, dado + 22, panel - 20, height, 2);
  }

  // The door, and which way out it is.
  const [wide, tall] = [door.size, height - door.y];
  bar(pen, inks.edge, door.x - wide / 2 - 5, door.y - 5, wide + 10, tall, [3, 3, 0, 0]);
  bar(pen, inks.door, door.x - wide / 2, door.y, wide, tall);
  bar(pen, inks.groove, door.x - wide / 2 + 8, door.y + 9, wide - 16, wide * 0.9, 2);
  bar(pen, inks.door, door.x - wide / 2 + 10, door.y + 11, wide - 20, wide * 0.9 - 4, 1);
  bar(pen, inks.brass, door.x + wide / 2 - 14, door.y + wide * 1.15, 4, wide * 0.42, 2);
  const sign = max(34, wide * 0.68);
  bar(pen, near ? "#fff6dc" : "#f6d9a6", door.x - sign / 2, door.y - 12 - sign * 0.42, sign, sign * 0.42, 3);
  letters(pen, "#b3202c", "EXIT", door.x, door.y - 12 - sign * 0.105, sign * 0.33, { weight: 720, track: 0.04, align: "center" });

  if (cloth) for (const side of [-1, 1]) {
    const from = side < 0 ? picture.left - cloth : picture.left + picture.width;
    const folds = max(3, Math.round(cloth / 11));
    const each = cloth / folds;
    for (let index = 0; index < folds; index++) {
      const x = from + index * each;
      const fall = pen.createLinearGradient(x, 0, x + each, 0);
      fall.addColorStop(0, inks.cloth[2]);
      fall.addColorStop(0.42, inks.cloth[1]);
      fall.addColorStop(1, inks.cloth[0]);
      pen.fillStyle = fall;
      pen.fillRect(x, 0, each + 0.6, picture.top + picture.height + 16 + sin(index * 2.1) * 3);
    }
    // Held back with a cord.
    const y = picture.top + picture.height * 0.66;
    bar(pen, inks.brass, from - 1, y, cloth + 2, 5, 2.5);
    bar(pen, inks.brass, from + (side < 0 ? 2 : cloth - 8), y + 4, 6, 22, [1, 1, 3, 3]);
  }

  for (const [index, { x, y, size }] of lamps.entries()) lampOf(pen, inks, x, y, size, index);
}

/** Brass: a plate, an arm that comes out and up, and a shade that has been there since it opened. */
function lampOf(pen: Pen, inks: Inks, x: number, y: number, size: number, index: number) {
  const at = (path: string) => path.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, across, down) => `${x + Number(across) * size} ${y + Number(down) * size}`);
  disc(pen, inks.groove, x + 1, y + size * 0.93, size * 0.17, size * 0.3);
  disc(pen, inks.brass, x, y + size * 0.9, size * 0.16, size * 0.29);
  line(pen, inks.brass, size * 0.075, at("M0,0.9C0.34,0.96 0.3,0.62 0,0.56"));
  line(pen, inks.brass, size * 0.09, at("M0,0.62L0,0.4"));
  disc(pen, inks.brass, x, y + size * 0.6, size * 0.11, size * 0.06);
  draw(pen, inks.shade, at("M-0.3,-0.36L0.3,-0.36L0.54,0.4L-0.54,0.4Z"));
  line(pen, inks.brass, size * 0.04, at("M-0.3,-0.36L0.3,-0.36M-0.54,0.4L0.54,0.4"));
  // It has been dusted. Not often.
  const next = seeded(index + 3);
  for (let mark = 0; mark < 5; mark++) line(pen, "rgb(80 50 20 / 0.12)", 0.8, at(`M${(-0.24 + mark * 0.12).toFixed(2)},-0.34L${(-0.43 + mark * 0.215 + next() * 0.01).toFixed(3)},0.38`));
}

/** What a lamp uncovers: a pool on the wall round it, and a fan of light out of each end of its shade. What's drawn is where it's light, and how much. */
export function drawPool(pen: Pen, { x, y, size }: Place, far: number) {
  const pool = pen.createRadialGradient(x, y, size * 0.2, x, y, far);
  // It falls away as light does, and there's something left of it at the far end.
  for (let step = 0; step <= 12; step++) pool.addColorStop(step / 12, `rgb(0 0 0 / ${((1 - step / 12) ** 1.7 * 0.62).toFixed(3)})`);
  pen.fillStyle = pool;
  pen.fillRect(x - far, y - far, far * 2, far * 2);
  for (const [way, from, open, long] of [[-1, 0.36, 0.3, 4.6], [1, 0.4, 0.54, 6.4]] as const) {
    const [start, end] = [y + way * size * from, y + way * size * long];
    const fan = pen.createLinearGradient(0, start, 0, end);
    for (let step = 0; step <= 8; step++) fan.addColorStop(step / 8, `rgb(0 0 0 / ${((1 - step / 8) ** 1.5 * 0.85).toFixed(3)})`);
    pen.fillStyle = fan;
    // Three of them, each a little wider, so that it has no edge.
    for (const [spread, much] of [[0.3, 0.5], [0.42, 0.34], [0.55, 0.26]]) {
      pen.globalAlpha = much;
      const out = size * (open + long * spread);
      pen.beginPath();
      pen.moveTo(x - size * open, start);
      pen.lineTo(x + size * open, start);
      pen.quadraticCurveTo(x + out * 0.6, (start + end) / 2, x + out, end);
      pen.lineTo(x - out, end);
      pen.quadraticCurveTo(x - out * 0.6, (start + end) / 2, x - size * open, start);
      pen.fill();
    }
    pen.globalAlpha = 1;
  }
  // The shade itself has it all.
  pen.fillStyle = "#000";
  pen.fill(new Path2D(`M${x - size * 0.32} ${y - size * 0.38}H${x + size * 0.32}L${x + size * 0.56} ${y + size * 0.42}H${x - size * 0.56}Z`));
}
