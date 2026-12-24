/*
 * What the lamp does to the room. The wall and the table are lit point by
 * point: how far each is from the bulb, how much it faces it, and whether the
 * shade is in the way. That's what makes the two curves on the wall. It's
 * worked out small and drawn large, which is also what makes it soft.
 */
import { BULB, CM, lightOf, rimAt, type Pose } from "./shape.js";

type Rgb = [number, number, number];
export const WARMTH = { min: 2200, max: 4000 };

/** From candle to noon, as the eye sees it once it has settled. */
const tones: [number, Rgb][] = [[2200, [255, 178, 104]], [2700, [255, 203, 143]], [3200, [255, 219, 172]], [4000, [255, 236, 210]]];
export function toneOf(kelvin: number): Rgb {
  const next = Math.max(1, tones.findIndex(([at]) => at >= kelvin));
  const [[low, from], [high, to]] = [tones[next - 1], tones[next]];
  const share = Math.max(0, Math.min((kelvin - low) / (high - low), 1));
  return from.map((value, index) => value + (to[index] - value) * share) as Rgb;
}
export const css = ([r, g, b]: Rgb) => `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})`;
export const rgbOf = (hex: string): Rgb => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as Rgb;

/** From the bulb to the wall. */
const AWAY = 22 * CM;
/** From the wall to the front of the table, and how much of the picture that takes. */
const DEPTH = 48 * CM;
export const TABLE = 92;
/** The lamp stands this far in front of where the table meets the wall. */
const FOOT = 42;

const smooth = (from: number, to: number, value: number) => {
  const at = Math.max(0, Math.min((value - from) / (to - from), 1));
  return at * at * (3 - 2 * at);
};

export type Glow = { pose: Pose; tone: Rgb; tint: Rgb; dark: boolean };
/** One unit in pixels, and where the middle of the lamp is. */
type Place = { unit: number; middle: number };

function paint(canvas: HTMLCanvasElement, step: number, light: (x: number, y: number) => readonly [number, number], { tone, tint, dark }: Glow) {
  const [width, height] = [Math.max(1, Math.ceil(canvas.clientWidth / step)), Math.max(1, Math.ceil(canvas.clientHeight / step))];
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return;
  const picture = context.createImageData(width, height);
  const { data } = picture;
  const [most, gain] = dark ? [0.62, 1.7] : [0.97, 3.1];
  // By day the eye is used to white, and the same bulb looks paler.
  const pale = dark ? 0 : 0.38;
  let at = 0;
  let noise = 7;
  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      const [straight, through] = light((column + 0.5) * step, (row + 0.5) * step);
      const all = straight + through;
      const strength = most * (1 - Math.exp(-gain * all));
      // Where it's brightest it burns out towards white.
      const burn = strength * strength * (dark ? 0.12 : 0.62);
      const own = all ? straight / all : 1;
      for (let part = 0; part < 3; part += 1) {
        const colour = tone[part] * own + tint[part] * (1 - own);
        // A little unevenness in each, or the eye finds rings where one step of colour becomes the next.
        noise = (noise * 16807) % 2147483647;
        data[at + part] = colour + (255 - colour) * (pale + (1 - pale) * burn) + (noise / 2147483647 - 0.5) / Math.max(strength, 0.02);
      }
      noise = (noise * 16807) % 2147483647;
      data[at + 3] = strength * 255 + noise / 2147483647 - 0.5;
      at += 4;
    }
  }
  context.putImageData(picture, 0, 0);
}

export function lightWall(canvas: HTMLCanvasElement, { unit, middle }: Place, glow: Glow) {
  const { up, open, down, cloth, glass } = lightOf(glow.pose);
  const bulb = rimAt(glow.pose) + BULB;
  // What's behind the lamp looks a little smaller than what's beside it.
  const far = bulb / (bulb - FOOT);
  const tall = canvas.clientHeight;
  paint(canvas, Math.max(2, unit * 3.2), (x, y) => {
    const across = ((x - middle) / unit) * far;
    const over = ((tall - y) / unit) * far - bulb;
    const flat = across * across + AWAY * AWAY;
    const slope = Math.abs(over) / Math.sqrt(flat);
    const seen = over > 0 ? smooth(up - 0.09, up + 0.14, slope) * open : smooth(down - 0.09, down + 0.14, slope);
    const gone = flat + over * over;
    const strength = AWAY ** 3 / (gone * Math.sqrt(gone));
    const soft = gone + 9000;
    return [strength * (seen * (1 - glass) + glass * 0.72), (cloth * 0.17 + glass * 0.1) * (AWAY ** 3 / (soft * Math.sqrt(soft))) * 1.6];
  }, glow);
}

export function lightTable(canvas: HTMLCanvasElement, { unit, middle }: Place, glow: Glow) {
  const { down, glass } = lightOf(glow.pose);
  const bulb = rimAt(glow.pose) + BULB;
  const far = bulb / (bulb - FOOT);
  paint(canvas, Math.max(1.5, unit * 2.4), (x, y) => {
    const front = y / unit;
    const across = ((x - middle) / unit) * (1 + (far - 1) * (1 - front / FOOT));
    const deep = ((front - FOOT) / TABLE) * DEPTH;
    const flat = across * across + deep * deep;
    const gone = flat + bulb * bulb;
    const seen = smooth(down - 0.05, down + 0.18, bulb / Math.sqrt(flat + 1));
    return [((AWAY * AWAY * bulb) / (gone * Math.sqrt(gone))) * 2.1 * (seen * (1 - glass) + glass * 0.8), 0];
  }, glow);
}
