/*
 * The rows between you and the picture. While the lights are down nothing in
 * there has a colour of its own: what can be seen of a seat, or of a head, is
 * the edge the film lights up.
 */
import type { Friend } from "./company.js";
import { letters, max, min, type Pen } from "./posters/press.js";
import { between, DARK, drawSitter, rimmed, say, type Ink, type Sitter } from "./sitters.js";

/** How many places across the picture its light is taken from. */
export const ACROSS_LIGHT = 24;
/** What the seats turn out to be, when somebody brings the lights up. */
const PLUSH: Ink = [142, 36, 50];
const BRASS: Ink = [226, 178, 88];

/** How wide the room is, how much of it is seats, and where the nearest row to the picture that anybody's sitting in ends. Under that there's only more of them. */
export type Rows = { width: number; height: number; floor: number };
/** On a phone, and wherever a page is taller than it's wide, there's only room for the three of them. */
const only = ({ width, floor }: Rows) => width < 600 || floor > width * 0.38;
/** How wide a seat of the nearest row is, on a wall this wide with this much room for them. */
export const seatOf = (rows: Rows) => (only(rows) ? rows.width / 3.5 : max(140, min(158, rows.width / 8.4)));
/** Where somebody's head is, for what they say and what they throw. */
export function headOf(friend: Friend, rows: Rows) {
  const seat = seatOf(rows);
  return { x: rows.width / 2 + (only(rows) ? friend.narrow : friend.seat) * seat, y: rows.floor - seat * 0.98 };
}
/** How far heads come up in front of a picture that ends this far down the rows: nothing that's to be read goes there. */
export const crownsOver = (rows: Rows, ends: number) => max(0, ends - rows.floor + seatOf(rows) * 1.34);
/** What's said is this much higher than the middle of a head, to the top of it. */
const SAID = 72;
/**
 * Where what somebody says hangs: over their head, unless that's in front of
 * the picture. It's beside it then, or, where there's no room for that, the
 * film's own words go up by `lifts` for as long as it's there.
 */
export function saysAt(friend: Friend, rows: Rows, ends: number) {
  const { x, y } = headOf(friend, rows);
  const left = x > rows.width - 190;
  const over = max(0, ends - y + SAID);
  if (!over || only(rows)) return { x, y, left, lifts: over };
  return { x: x + (left ? -0.36 : 0.36) * seatOf(rows), y: y + over + 6, left, lifts: 0 };
}

const seatShape = (x: number, top: number, wide: number, bottom: number) => {
  const [half, round] = [wide / 2, wide * 0.2];
  return new Path2D(`M${x - half} ${bottom}L${x - half * 0.95} ${top + round}Q${x - half * 0.93} ${top} ${x - half + round} ${top - 1}Q${x} ${top - wide * 0.05} ${x + half - round} ${top - 1}Q${x + half * 0.93} ${top} ${x + half * 0.95} ${top + round}L${x + half} ${bottom}Z`);
};

/** What the picture does in the room besides being bright: a light that goes along the rows, and where it comes from. */
export type Rim = { /** Where along the room, in pixels, how wide, how much of it there is, and its colour. */ x: number; wide: number; much: number; ink: Ink; /** It comes from one place, and heads throw a shadow in it. */ casts?: boolean };
export type Stalls = Rows & { pen: Pen; /** The colours along the picture, from left to right. */ light: Ink[]; rims: Rim[]; /** How far the house lights are up, from 0 to 1. */ house: number; sitters: Sitter[]; seconds: number };

export function drawStalls({ pen, light, rims, house, sitters, seconds, ...rows }: Stalls) {
  const { width, height, floor } = rows;
  pen.clearRect(0, 0, width, height);
  const seat = seatOf(rows);
  const near = (rim: Rim, x: number) => rim.much * Math.exp(-(((x - rim.x) / rim.wide) ** 2));
  const lit = (x: number) => {
    const at = max(0, min(ACROSS_LIGHT - 1.001, (x / width) * (ACROSS_LIGHT - 1)));
    const here = between(light[Math.floor(at)], light[Math.floor(at) + 1], at % 1);
    // An eye that's used to the dark sees more than there is.
    const most = max(...here, 1);
    const up = max(1.1, min(3.2, 150 / (most + 14)));
    let ink = here.map((value) => min(255, value * up + 14)) as Ink;
    for (const rim of rims) ink = between(ink, rim.ink, min(0.9, near(rim, x)));
    return between(ink, [255, 226, 186], house * 0.7);
  };
  const base = (much: number) => between(DARK, PLUSH, house * much);

  const row = (wide: number, top: number, shift: number, depth: 0 | 1 | 2) => {
    const many = Math.ceil(width / wide / 2) + 1;
    for (let index = -many; index <= many; index++) {
      const x = width / 2 + (index + shift) * wide;
      if (x < -wide || x > width + wide) continue;
      // The nearest row to you is the furthest from the light.
      const dim = depth === 2 ? 0.5 : 1;
      const glow = lit(x);
      const shape = seatShape(x, top, wide * 0.9, height + 4);
      rimmed(pen, shape, say(base([0.62, 0.95, 0.8][depth])), say(glow, (depth ? 0.8 : 0.92) * dim), depth ? 1.9 : 1.4);
      pen.save();
      pen.clip(shape);
      // The light runs a little way down the back of it.
      const down = pen.createLinearGradient(0, top - 4, 0, top + wide * 0.42);
      down.addColorStop(0, say(glow, 0.34 * dim));
      down.addColorStop(0.35, say(glow, 0.12 * dim));
      down.addColorStop(1, say(glow, 0));
      pen.fillStyle = down;
      pen.fillRect(x - wide / 2, top - 8, wide, wide * 0.5);
      if (house > 0.02) {
        // Lit from the wall, it's dark on the side that's away from it.
        const from = x < width / 2 ? -1 : 1;
        const side = pen.createLinearGradient(x + (from * wide) / 2, 0, x - (from * wide) / 2, 0);
        side.addColorStop(0, say([255, 190, 130], 0.16 * house));
        side.addColorStop(0.45, say(DARK, 0));
        side.addColorStop(1, say(DARK, 0.5 * house));
        pen.fillStyle = side;
        pen.fillRect(x - wide / 2, top - 8, wide, height - top + 8);
      }
      if (depth) {
        // A seam, and what it says on the back.
        pen.strokeStyle = say(DARK, 0.5);
        pen.lineWidth = 1.2;
        pen.beginPath();
        for (const side of [-0.2, 0.2]) {
          pen.moveTo(x + side * wide, top + 3);
          pen.quadraticCurveTo(x + side * wide * 1.12, top + wide * 0.4, x + side * wide * 1.06, height);
        }
        pen.stroke();
        if (house > 0.02) {
          pen.fillStyle = say(BRASS, house);
          pen.beginPath();
          pen.ellipse(x, top + wide * 0.16, wide * 0.075, wide * 0.05, 0, 0, 7);
          pen.fill();
          letters(pen, say([70, 40, 16], house), String(index + 12), x, top + wide * 0.183, wide * 0.066, { weight: 700, track: 0, align: "center" });
        }
      }
      pen.restore();
    }
  };
  /** It's darker between the rows. */
  const gap = (from: number, to: number, much: number) => {
    const dark = pen.createLinearGradient(0, from, 0, to);
    dark.addColorStop(0, say(DARK, 0));
    dark.addColorStop(1, say(DARK, much * (1 - house * 0.7)));
    pen.fillStyle = dark;
    pen.fillRect(0, from, width, height - from);
  };

  row(seat * 0.72, floor - seat * 1.02, 0.5, 0);
  gap(floor - seat * 0.9, floor - seat * 0.4, 0.75);
  const heads = sitters.map((sitter) => ({ sitter, ...headOf(sitter.friend, rows) }));
  for (const [index, { sitter, x, y }] of heads.entries()) if (sitter.here > 0) drawSitter(pen, sitter, { x, y, size: seat * 0.36, index, glow: lit(x), house, seconds });
  row(seat, floor - seat * 0.62, 0, 1);
  // What a head keeps the light from is a stripe over the seat behind it, that swings round as the light goes by.
  for (const rim of rims) if (rim.casts) for (const { sitter, x, y } of heads) {
    const much = near({ ...rim, wide: rim.wide * 1.5 }, x) * sitter.here * 0.8;
    if (much < 0.02) continue;
    const [half, out] = [seat * 0.2, (x - rim.x) * 0.9];
    const dark = pen.createLinearGradient(0, y + seat * 0.36, 0, height);
    dark.addColorStop(0, say(DARK, 0));
    dark.addColorStop(0.2, say(DARK, much));
    dark.addColorStop(1, say(DARK, 0));
    pen.fillStyle = dark;
    pen.beginPath();
    pen.moveTo(x - half, y + seat * 0.36);
    pen.lineTo(x + half, y + seat * 0.36);
    pen.lineTo(x + out + half * 2.4, height);
    pen.lineTo(x + out - half * 2.4, height);
    pen.fill();
  }
  // Where the seats go on under where anybody's sitting, there's another row, nearer to you.
  if (height - floor > seat * 0.3) {
    gap(floor - seat * 0.36, floor + seat * 0.2, 0.7);
    row(seat * 1.5, floor + seat * 0.12, 0.5, 2);
    if (height - floor > seat * 1.4) {
      gap(floor + seat * 0.5, floor + seat * 1.2, 0.8);
      row(seat * 2.2, floor + seat * 1.12, 0, 2);
    }
  }
}
