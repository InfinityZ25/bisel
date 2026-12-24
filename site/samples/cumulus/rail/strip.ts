/* Two days of sky as one strip: the colour of every hour, what comes down in it, and how warm it is. */
import { AHEAD } from "../model/ahead.js";
import { midnight } from "../model/heavens.js";
import type { Town } from "../model/island.js";
import { dice, max, min, ramp, sqrt } from "../model/maths.js";
import { airAt } from "../model/weather.js";
import { lightOf, type Tint } from "../sky/light.js";

const COLUMNS = 288;
const small = (tint: Tint, by: number) => tint.map((part) => Math.round(min(1, part * by) ** (1 / 2.2) * 255));

/** Paints the strip. Everything in it is where it would be on the rail. */
export function drawStrip(canvas: HTMLCanvasElement, town: Town, from: number, width: number, height: number) {
  const fine = min(2, devicePixelRatio || 1);
  [canvas.width, canvas.height] = [Math.round(width * fine), Math.round(height * fine)];
  const pen = canvas.getContext("2d")!;
  // A few pixels high and stretched: a sky has no edges.
  const sky = document.createElement("canvas");
  [sky.width, sky.height] = [COLUMNS, 4];
  const thin = sky.getContext("2d")!;
  const dots = thin.createImageData(COLUMNS, 4);
  const line = Array.from({ length: COLUMNS }, (_, index) => {
    const at = from + (AHEAD * (index + 0.5)) / COLUMNS;
    const air = airAt(town, at);
    return { air, light: lightOf(at, air) };
  });
  line.forEach(({ light }, column) => {
    [light.top, light.middle, light.far, light.near].forEach((tint, row) => dots.data.set([...small(tint, 0.94), 255], (row * COLUMNS + column) * 4));
  });
  thin.putImageData(dots, 0, 0);
  pen.imageSmoothingQuality = "high";
  // Half a pixel in from its edges, or it's stretched together with nothing.
  pen.drawImage(sky, 0.5, 0.5, COLUMNS - 1, 3, 0, 0, canvas.width, canvas.height);
  pen.scale(fine, fine);

  const at = (x: number) => line[min(COLUMNS - 1, Math.floor((x / width) * COLUMNS))];
  // Stars where there are any.
  for (let star = 0; star < width / 5; star++) {
    const [x, y] = [dice(star, 71) * width, dice(star, 72) * height * 0.7];
    const { air, light } = at(x);
    pen.fillStyle = `rgb(255 255 255 / ${(light.night * (1 - air.cover) * (0.25 + 0.6 * dice(star, 73) ** 3)).toFixed(2)})`;
    pen.fillRect(x, y, 1.1, 1.1);
  }
  // What comes down stands up from the bottom, as strokes for rain and as flakes for snow.
  for (let x = 1.5; x < width; x += 4) {
    const { air } = at(x);
    if (air.rain < 0.05) continue;
    const high = min(0.86, 0.14 + 0.3 * sqrt(air.rain)) * height * (0.86 + 0.14 * dice(x, 74));
    if (air.white > 0.5) {
      for (let y = height - 3; y > height - high; y -= 5.5) {
        pen.fillStyle = "rgb(255 255 255 / 0.92)";
        pen.beginPath();
        pen.arc(x + (dice(x, y) - 0.5) * 2, y, 1.25, 0, 7);
        pen.fill();
      }
      continue;
    }
    const wet = pen.createLinearGradient(0, height - high, 0, height);
    wet.addColorStop(0, "rgb(255 255 255 / 0.35)");
    wet.addColorStop(1, "rgb(255 255 255 / 0.95)");
    pen.fillStyle = wet;
    pen.beginPath();
    pen.roundRect(x, height - high, 1.7, high, 1);
    pen.fill();
  }
}

export type Mark = { share: number; text: string };
/** The hours and days written under it. */
export function marksOf(from: number, every: number, dayOf: (at: number) => string): { hours: Mark[]; days: Mark[] } {
  const hours: Mark[] = [];
  const days: Mark[] = [];
  for (let at = Math.ceil(from / every) * every; at <= from + AHEAD; at += every) {
    const share = (at - from) / AHEAD;
    if (midnight(at) === at) days.push({ share, text: dayOf(at) });
    else hours.push({ share, text: String(at % 24).padStart(2, "0") });
  }
  return { hours, days };
}

export type Turn = Mark & { up: boolean; at: number };
/** The line of the warmth over it, as an SVG path in a box a thousand wide and a hundred high, and the figures worth writing on it: each day's ends. */
export function warmth(town: Town, from: number, write: (temp: number) => string): { path: string; turns: (Turn & { high: number })[] } {
  const temps = Array.from({ length: AHEAD * 2 + 1 }, (_, half) => airAt(town, from + half / 2).temp);
  const [low, high] = [min(...temps), max(...temps)];
  const span = max(7, high - low);
  const middle = (low + high) / 2;
  const height = (temp: number) => 50 - ((temp - middle) / span) * 32;
  const points = temps.map((temp, half) => `${((half / (AHEAD * 2)) * 1000).toFixed(1)} ${height(temp).toFixed(1)}`);
  const turns: (Turn & { high: number })[] = [];
  temps.forEach((temp, half) => {
    if (half < 3 || half > temps.length - 4) return;
    const near = temps.slice(max(0, half - 9), half + 10);
    const [top, bottom] = [temp === max(...near), temp === min(...near)];
    if (!top && !bottom) return;
    if (turns.length && half / (AHEAD * 2) - turns.at(-1)!.share < 0.1) return;
    turns.push({ share: half / (AHEAD * 2), text: write(temp), up: top, at: from + half / 2, high: height(temp) });
  });
  return { path: `M${points.join("L")}`, turns };
}
export const onStrip = (at: number, from: number) => ramp(at, from, from + AHEAD);
