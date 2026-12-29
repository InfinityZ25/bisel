/* What moves over the map: clouds, rain, wind and the lines of the same pressure. Two canvases, and one loop that rests when the map's out of sight. */
import { prefersReducedMotion } from "@bisel/react";

import { ceil, exp, hypot, max, min, ramp } from "../model/maths.js";
import { lowsAt } from "../model/systems.js";
import { airAt } from "../model/weather.js";
import { onShow, show } from "../show/clock.js";
import { halt, run, type Mover } from "../show/loop.js";
import { random } from "../sky/chance.js";
import { linesAt, trace } from "./contours.js";
import { lookAt, passingAt, prepare, pressures, sample, spreader, type Passing } from "./passing.js";

/** What part of the map is in sight: pixels to a kilometre, and the kilometres at the top left. */
export type Sight = { scale: number; left: number; top: number; width: number; height: number };
/** What's taken over the map and under it, in pixels: on a phone what's played is over it and what's read is under it. */
export const takenOf = (width: number, height: number) => (width < 748 && height > width * 0.9 ? ([78, 104] as const) : undefined);
/** All eight towns, and as much sea round them as there's room for. */
export function sightOf(width: number, height: number): Sight {
  const taken = takenOf(width, height);
  if (taken) {
    const [over, under] = taken;
    const scale = min((height - over - under) / 282, width / 408);
    return { scale, width, height, left: 296 - width / scale / 2, top: 170 - (over + height - under) / 2 / scale };
  }
  const scale = min(height / 316, width / 408);
  // On a wide one it stands to the right of the card.
  return { scale, width, height, left: 296 - (width / scale) * (width > height * 1.6 ? 0.55 : 0.5), top: 172 - height / scale / 2 };
}

type Speck = { x: number; y: number; age: number; life: number };
const SPACE = 12;
/** Pixels to a dot of cloud. */
const DOT = 9;

export function drawPassing({ clouds, rain, wind }: { clouds: HTMLCanvasElement; rain: HTMLCanvasElement; wind: HTMLCanvasElement }, sight: Sight): () => void {
  const { scale, left, top, width, height } = sight;
  const fine = min(2, devicePixelRatio || 1);
  for (const canvas of [rain, wind]) [canvas.width, canvas.height] = [Math.round(width * fine), Math.round(height * fine)];
  const [wide, high] = [ceil(width / DOT), ceil(height / DOT)];
  [clouds.width, clouds.height] = [wide, high];
  const [soft, wet, blown] = [clouds, rain, wind].map((canvas) => canvas.getContext("2d")!);
  wet.scale(fine, fine);
  blown.scale(fine, fine);
  const ink = getComputedStyle(rain);
  const place = ([x, y]: readonly [number, number]) => [(x - left) * scale, (y - top) * scale] as const;

  const drawClouds = (now: Passing) => {
    const dots = soft.createImageData(wide, high);
    const cover = spread(now.cover);
    dots.data.fill(255);
    for (let index = 0; index < wide * high; index++) dots.data[index * 4 + 3] = 150 * ramp(cover[index], 0.3, 1) ** 1.3;
    soft.putImageData(dots, 0, 0);
  };
  const drawRain = (now: Passing) => {
    wet.clearRect(0, 0, width, height);
    // Isobars, four apart.
    wet.lineWidth = 1;
    wet.strokeStyle = ink.getPropertyValue("--isobar");
    wet.beginPath();
    const grid = pressures(now);
    let [low, most] = [2000, 0];
    for (const value of grid.values) [low, most] = [min(low, value), max(most, value)];
    for (let level = ceil(low / 4) * 4; level < most; level += 4) for (const line of linesAt(grid, level)) trace(wet, line, place);
    wet.stroke();
    // Snow where it's cold enough for it, and that's told by the towns: they know.
    const cold = airAt(show.here.town, show.at).temp + 0.0063 * show.here.town.high < 1.4;
    const heavy = [0.12, 0.7, 2.6];
    const falls = spread(now.rain);
    heavy.forEach((least, size) => {
      wet.beginPath();
      wet.lineCap = "round";
      wet.lineWidth = cold ? 2.4 + size * 0.9 : 1.3 + size * 0.55;
      for (let row = 0; row * SPACE < height + SPACE; row++) {
        for (let column = 0; column * SPACE < width + SPACE; column++) {
          const [x, y] = [column * SPACE + (row % 2) * (SPACE / 2), row * SPACE];
          const much = falls[min(high - 1, Math.floor(y / DOT)) * wide + min(wide - 1, Math.floor(x / DOT))];
          if (much < least || (size < 2 && much >= heavy[size + 1])) continue;
          // It leans with the wind, and there's more of it where it's longer.
          const lean = cold ? 0 : min(4, max(-4, sample(now.u, left + x / scale, top + y / scale) / 14));
          wet.moveTo(x, y);
          wet.lineTo(x + (cold ? 0.01 : lean * (0.7 + size * 0.35)), y + (cold ? 0 : 2.5 + size * 2.4));
        }
      }
      wet.strokeStyle = ink.getPropertyValue(cold ? "--snow" : "--rain");
      wet.stroke();
    });
    for (const each of lowsAt(show.at)) {
      const [x, y] = place([each.x, each.y]);
      if (each.life < 0.35 || each.deep < 7 || x < 24 || y < 24 || x > width - 24 || y > height - 24) continue;
      wet.fillStyle = ink.getPropertyValue("--low");
      wet.strokeStyle = ink.getPropertyValue("--paper");
      wet.lineWidth = 4;
      wet.lineJoin = "round";
      wet.textAlign = "center";
      for (const [font, text, down] of [["600 30px", "L", 4], ["600 12px", String(Math.round(sample(now.pressure, each.x, each.y))), 21]] as const) {
        wet.font = `${font} ${ink.fontFamily}`;
        // Cut out of the rain, to be read.
        wet.strokeText(text, x, y + down);
        wet.fillText(text, x, y + down);
      }
    }
  };

  const specks: Speck[] = Array.from({ length: min(620, Math.round((width * height) / 900)) }, () => ({ x: random() * width, y: random() * height, age: random() * 2, life: 1.2 + random() * 2.4 }));
  const windy = (now: Passing, x: number, y: number) => [sample(now.u, left + x / scale, top + y / scale), sample(now.v, left + x / scale, top + y / scale)] as const;
  const blow = (now: Passing, seconds: number) => {
    // What was drawn fades a little each time, and that's the tail.
    blown.globalCompositeOperation = "destination-in";
    blown.fillStyle = `rgb(0 0 0 / ${exp(-seconds * 3.4)})`;
    blown.fillRect(0, 0, width, height);
    blown.globalCompositeOperation = "source-over";
    blown.strokeStyle = ink.getPropertyValue("--wind");
    blown.lineCap = "round";
    for (const strong of [false, true]) {
      blown.lineWidth = strong ? 2 : 1.3;
      blown.beginPath();
      for (const speck of specks) {
        const [u, v] = windy(now, speck.x, speck.y);
        if (hypot(u, v) > 46 !== strong) continue;
        const [x, y] = [speck.x + u * seconds * 1.7, speck.y + v * seconds * 1.7];
        blown.moveTo(speck.x, speck.y);
        blown.lineTo(x, y);
        [speck.x, speck.y] = [x, y];
        speck.age += seconds;
        if (speck.age > speck.life || x < -10 || y < -10 || x > width + 10 || y > height + 10) [speck.x, speck.y, speck.age] = [random() * width, random() * height, 0];
      }
      blown.stroke();
    }
  };
  /** The same as strokes that stand still. */
  const drawWind = (now: Passing) => {
    blown.clearRect(0, 0, width, height);
    blown.strokeStyle = ink.getPropertyValue("--wind");
    blown.lineWidth = 1.4;
    blown.lineCap = "round";
    blown.beginPath();
    for (let x = 20; x < width; x += 44) {
      for (let y = 20; y < height; y += 44) {
        let [px, py] = [x, y];
        blown.moveTo(px, py);
        for (let step = 0; step < 5; step++) {
          const [u, v] = windy(now, px, py);
          [px, py] = [px + u * 0.13, py + v * 0.13];
          blown.lineTo(px, py);
        }
      }
    }
    blown.stroke();
  };

  let [dirty, seen, since] = [true, true, 1];
  lookAt(sight);
  const spread = spreader(sight, DOT, wide, high);
  let now = passingAt(show.at);
  const mover: Mover = (seconds) => {
    if (!seen) return false;
    since += seconds;
    if (since < 1 / 31) return true;
    const step = min(0.05, since);
    since = 0;
    const calm = prefersReducedMotion();
    if (dirty) {
      dirty = false;
      now = passingAt(show.at);
      drawClouds(now);
      drawRain(now);
      if (calm) drawWind(now);
    } else if (!prepare(show.from) && calm) return false;
    if (!calm) blow(now, step);
    return true;
  };
  const sees = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    if (seen) run(mover);
  });
  sees.observe(rain);
  const stop = onShow(() => {
    dirty = true;
    run(mover);
  });
  return () => {
    stop();
    sees.disconnect();
    halt(mover);
  };
}
