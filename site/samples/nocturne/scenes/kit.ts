/*
 * What the moving pictures are made with. A picture is 400 wide and 200 tall,
 * whatever size it's shown at, and it's a function of the second it's at and of
 * nothing else: so it can be stopped, sent back, looked at from the middle, or
 * drawn the size of a stamp over the place you're pointing at.
 */
import { blend, ease, mix, seeded, type Pen } from "../posters/press.js";
import type { Rim } from "../stalls.js";

export const [ACROSS, DOWN] = [400, 200];

/** Behind the title, in front of it, or all of it. */
export type Part = "back" | "front";
export type Scene = (pen: Pen, seconds: number, part?: Part) => void;
/** Gets its paper ready for one size, in pixels to a unit, and gives the picture. */
export type MakeScene = (scale: number) => Scene;

/**
 * What a film does to the room it's in, besides being bright. In the room's own
 * pixels, where the picture hangs at `picture` and the seats begin at `rows`.
 */
export type Room = { width: number; height: number; picture: { left: number; top: number; width: number; height: number }; rows: number };
export type Reach = {
  /** A light that goes along the seats, and catches their edges on its way. */
  rims?: (seconds: number, room: Room) => Rim[];
  /** On the wall round the picture. Small and put down large, so nothing there has an edge. */
  wall?: (pen: Pen, seconds: number, room: Room) => void;
  /** Over the seats and whoever's in them. */
  over?: (pen: Pen, seconds: number, room: Room) => void;
};

/** Something drawn once, to be put down many times. */
export type Plate = { image: HTMLCanvasElement; x: number; y: number; width: number; height: number };
export function plate(scale: number, [x, y, width, height]: [number, number, number, number], paint: (pen: Pen) => void): Plate {
  const image = document.createElement("canvas");
  image.width = Math.max(1, Math.ceil(width * scale));
  image.height = Math.max(1, Math.ceil(height * scale));
  const pen = image.getContext("2d")!;
  pen.scale(image.width / width, image.height / height);
  pen.translate(-x, -y);
  paint(pen);
  return { image, x, y, width, height };
}
export function lay(pen: Pen, { image, x, y, width, height }: Plate, across = 0, down = 0, much = 1) {
  if (much <= 0) return;
  const before = pen.globalAlpha;
  pen.globalAlpha = before * Math.min(1, much);
  pen.drawImage(image, x + across, y + down, width, height);
  pen.globalAlpha = before;
}
/** The same plate over and over along the picture, wherever it has got to. */
export function along(pen: Pen, one: Plate, moved: number, down = 0, much = 1) {
  const from = -(((moved % one.width) + one.width) % one.width);
  for (let x = from; x < ACROSS + 40; x += one.width) lay(pen, one, x, down, much);
}

/** A light with no edge: what a lamp does to the air round it. */
export const glow = (scale: number, ink: string, radius: number, middle = 0) =>
  plate(Math.min(scale, 1.2), [-radius, -radius, radius * 2, radius * 2], (pen) => {
    const fade = pen.createRadialGradient(0, 0, middle, 0, 0, radius);
    const [red, green, blue] = [1, 3, 5].map((at) => parseInt(ink.slice(at, at + 2), 16));
    // Falls the way light does, and not in a straight line, which looks like a ball.
    for (let step = 0; step <= 10; step++) fade.addColorStop(step / 10, `rgb(${red} ${green} ${blue} / ${((1 - step / 10) ** 2.4).toFixed(3)})`);
    pen.fillStyle = fade;
    pen.fillRect(-radius, -radius, radius * 2, radius * 2);
  });
/** A beam from a point at its start, 460 long and 120 across at the end. Worked out dot by dot: put together from shapes it has stripes. */
export function beamOf([red, green, blue]: [number, number, number]): Plate {
  const image = document.createElement("canvas");
  [image.width, image.height] = [230, 90];
  const pen = image.getContext("2d")!;
  const dots = pen.createImageData(image.width, image.height);
  for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) {
    const far = x / image.width;
    const off = Math.abs((y + 0.5) / image.height - 0.5) / (0.026 + 0.47 * far);
    const much = off >= 1 ? 0 : (1 - off * off) ** 1.5 * (1 - far) ** 1.25 * 0.95;
    dots.data.set([red, green, blue, much * 255], (y * image.width + x) * 4);
  }
  pen.putImageData(dots, 0, 0);
  return { image, x: 0, y: -60, width: 460, height: 120 };
}
/** Light on light. */
export function lit(pen: Pen, what: () => void) {
  pen.globalCompositeOperation = "lighter";
  what();
  pen.globalCompositeOperation = "source-over";
}
export function fade(pen: Pen, much: number, what: () => void) {
  if (much <= 0.004) return;
  const before = pen.globalAlpha;
  pen.globalAlpha = before * Math.min(1, much);
  what();
  pen.globalAlpha = before;
}
/** From the top of the picture to the bottom of it, unless you say. */
export function wash(pen: Pen, inks: [number, string][], from = 0, to = DOWN) {
  const down = pen.createLinearGradient(0, from, 0, to);
  inks.forEach(([at, ink]) => down.addColorStop(at, ink));
  pen.fillStyle = down;
  pen.fillRect(-20, from, ACROSS + 40, to - from);
}

type Key<Value> = readonly [seconds: number, value: Value];
const between = <Value>(keys: readonly Key<Value>[], seconds: number): [Value, Value, number] => {
  let next = keys.findIndex(([at]) => at > seconds);
  if (next === 0) return [keys[0][1], keys[0][1], 0];
  if (next < 0) next = keys.length;
  const [from, to] = [keys[next - 1], keys[Math.min(next, keys.length - 1)]];
  return [from[1], to[1], from === to ? 0 : ease(from[0], to[0], seconds)];
};
/** A figure that changes through the film. */
export const track = (...keys: Key<number>[]) => (seconds: number) => {
  const [from, to, at] = between(keys, seconds);
  return mix(from, to, at);
};
/** A colour that does. */
export const inks = (...keys: Key<string>[]) => (seconds: number) => {
  const [from, to, at] = between(keys, seconds);
  return blend(from, to, at);
};
/** There between two moments, coming and going over a few seconds. */
export const during = (seconds: number, from: number, to: number, soft = 2) => ease(from, from + soft, seconds) * (1 - ease(to - soft, to, seconds));

/** The same number for the same place, wherever it's asked from. */
export const chance = (place: number, seed = 1) => {
  const mixed = Math.sin(place * 127.1 + seed * 311.7) * 43758.5453;
  return mixed - Math.floor(mixed);
};
/** A band of soft round clouds that meets itself at both ends. */
export function clouds(scale: number, ink: string, [width, height]: [number, number], count: number, seed: number, size = 34) {
  const next = seeded(seed);
  const puff = glow(scale, ink, 50);
  return plate(Math.min(scale, 1), [0, 0, width, height], (pen) => {
    for (let index = 0; index < count; index++) {
      const [x, y, wide] = [next() * width, height * (0.3 + next() * 0.4), size * (0.7 + next())];
      for (const off of [-width, 0, width]) pen.drawImage(puff.image, x + off - wide, y - wide * 0.4, wide * 2, wide * 0.8);
    }
  });
}
