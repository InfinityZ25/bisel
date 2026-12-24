/* What's behind and beside the road: sky, hills, fields, the sea. Back to front, and nothing in it is a picture. */
import { sideAt, type Road } from "../model/road.js";
import type { Drive } from "../model/drive.js";
import { fade, type Palette } from "./palette.js";
import type { Sprites } from "./sprites.js";
import type { Sun } from "./sun.js";
import { sectionAt, spot, type Eye, type Point, type Section } from "./view.js";

export type Frame = {
  pen: CanvasRenderingContext2D;
  palette: Palette;
  sprites: Sprites;
  eye: Eye;
  road: Road;
  drive: Drive;
  sections: Section[];
  count: number;
  /** Seconds since it was first drawn. */
  time: number;
  /** How mountainous it is, and how much of it is sea or woods, from 0 to 1. */
  steep: number;
  sea: number;
  wood: number;
  sun: Sun;
  /** While it stands on the cable there's nobody else on the road, or they'd stand there as well. */
  alone: boolean;
};
const [one, two, three, four]: Point[] = [0, 0, 0, 0].map(() => ({ x: 0, y: 0, far: 0 }));
const [low, high]: Section[] = [0, 0].map(() => ({ at: 0, far: 0, aside: 0, sin: 0, cos: 1, z: 0, lanes: 1, seen: false, crest: 0 }));
/** More of the world than fits, for when it leans. */
const SPARE = 40;

/** Where they stand round the horizon, how high, and how large. They're a long way off, so they stay there. */
const clouds: [where: number, up: number, wide: number][] = [[-0.95, 0.17, 0.3], [-0.12, 0.13, 0.22], [0.42, 0.2, 0.36], [1.1, 0.14, 0.26], [1.55, 0.21, 0.34], [2.3, 0.15, 0.28], [3, 0.19, 0.36], [-1.7, 0.2, 0.33], [-2.4, 0.13, 0.24]];

export function sky({ pen, palette, eye, sun, sprites }: Frame) {
  const { width, horizon } = eye;
  const air = pen.createLinearGradient(0, -SPARE, 0, horizon);
  air.addColorStop(0, palette.skyHigh);
  air.addColorStop(0.6, palette.skyMid);
  air.addColorStop(1, palette.skyLow);
  pen.fillStyle = air;
  pen.fillRect(-SPARE, -SPARE, width + SPARE * 2, horizon + SPARE + eye.focal * 0.2);
  // The sun, or the moon, stays where it is while the road turns.
  if (Math.abs(sun.turned) < 1.25) {
    const { x, y } = sun;
    const size = eye.focal * (palette.night ? 0.017 : 0.04);
    const wide = size * (palette.night ? 12 : 17);
    const round = pen.createRadialGradient(x, y, size * 0.6, x, y, wide);
    round.addColorStop(0, fade(palette.sun, palette.night ? 0.2 : 1));
    round.addColorStop(palette.night ? 0.25 : 0.12, fade(palette.sun, palette.night ? 0.07 : 0.62));
    round.addColorStop(palette.night ? 0.6 : 0.45, fade(palette.sun, palette.night ? 0.02 : 0.2));
    round.addColorStop(1, fade(palette.sun, 0));
    pen.fillStyle = round;
    pen.fillRect(x - wide, y - wide, wide * 2, wide * 2);
    pen.fillStyle = palette.sun;
    pen.beginPath();
    pen.arc(x, y, size, 0, 7);
    pen.fill();
  }
  for (const [index, [where, up, wide]] of clouds.entries()) {
    const at = Math.atan2(Math.sin(where - eye.yaw), Math.cos(where - eye.yaw));
    if (Math.abs(at) > 1.15) continue;
    const { image } = sprites(`cloud-${index % 3}`, sun.sin * Math.cos(at) - sun.cos * Math.sin(at) < 0);
    const across = eye.focal * wide;
    pen.globalAlpha = palette.night ? 0.8 : 0.9;
    pen.drawImage(image, eye.cx + Math.tan(at) * eye.focal - across / 2, horizon - eye.focal * up - across * 0.36, across, across * 0.4);
  }
  pen.globalAlpha = 1;
  if (!palette.night) return;
  // Where the day went, and the lights of a town the other way.
  for (const [where, much, wide] of [[0.55, 0.62, 1.25], [-1.9, 0.3, 0.7], [2.9, 0.4, 0.9]]) {
    const at = Math.atan2(Math.sin(where - eye.yaw), Math.cos(where - eye.yaw));
    if (Math.abs(at) > 1.5) continue;
    const reach = eye.focal * wide;
    pen.save();
    pen.translate(eye.cx + at * eye.focal, horizon + 4);
    pen.scale(1, 0.3);
    const west = pen.createRadialGradient(0, 0, 0, 0, 0, reach);
    west.addColorStop(0, fade(palette.glow, much));
    west.addColorStop(0.35, fade(palette.glow, much * 0.42));
    west.addColorStop(1, fade(palette.glow, 0));
    pen.fillStyle = west;
    pen.fillRect(-reach, -reach, reach * 2, reach * 2);
    pen.restore();
  }
  pen.fillStyle = palette.sun;
  for (let star = 0; star < 46; star++) {
    const at = Math.atan2(Math.sin(star * 2.399 - eye.yaw), Math.cos(star * 2.399 - eye.yaw));
    if (Math.abs(at) > 1) continue;
    const up = ((star * 0.618) % 1) ** 0.8;
    pen.globalAlpha = 0.12 + 0.5 * ((star * 0.37) % 1) * up;
    pen.fillRect(eye.cx + Math.tan(at) * eye.focal, horizon - eye.focal * (0.12 + up * 0.5), 1.6, 1.6);
  }
  pen.globalAlpha = 1;
}

/** A line of hills all the way round, the same after a whole turn. */
const ridge = (at: number, seed: number) => 0.5 + 0.24 * Math.sin(3 * at + seed) + 0.17 * Math.sin(7 * at + seed * 2.3) + 0.09 * Math.sin(16 * at + seed * 4.1) + 0.035 * Math.sin(37 * at + seed);
const peak = (at: number, seed: number) => 0.24 + 0.62 * (1 - Math.abs(Math.sin(4 * at + seed))) ** 1.25 + 0.3 * (1 - Math.abs(Math.sin(9 * at + seed * 1.7))) + 0.12 * (1 - Math.abs(Math.sin(23 * at + seed * 3)));

export function hills({ pen, palette, eye, steep, sea }: Frame) {
  const { width, horizon, focal, cx, yaw } = eye;
  for (const [layer, tone] of (["hillFar", "hillMid", "hillNear"] as const).entries()) {
    const tall = focal * [0.135, 0.085, 0.045][layer] * (1 + steep * [1.1, 0.9, 0.5][layer]);
    // Nearer ones go by a little faster.
    const turn = yaw * (1 + layer * 0.06);
    const line = () => {
      for (let x = -SPARE; x <= width + SPARE; x += 13) {
        const at = turn + (x - cx) / focal;
        const shape = ridge(at, layer * 2.1 + 0.6) * (1 - steep) + peak(at, layer * 1.9 + 1.1) * steep;
        // Over the sea there are only islands.
        const shore = sea * Math.max(0, Math.min(1, (cx - x) / (focal * 0.3)));
        pen.lineTo(x, horizon - tall * shape * (1 - shore * (0.62 + layer * 0.2)) + layer);
      }
    };
    pen.beginPath();
    line();
    pen.lineTo(width + SPARE, horizon + focal * 0.25);
    pen.lineTo(-SPARE, horizon + focal * 0.25);
    pen.fillStyle = palette[tone];
    pen.fill();
    pen.beginPath();
    line();
    pen.strokeStyle = palette.ridge;
    pen.globalAlpha = [0.85, 0.6, 0.35][layer] * (palette.night ? 0.8 : 1);
    pen.lineWidth = 1.2;
    pen.stroke();
    pen.globalAlpha = 1;
  }
  // Between them and the ground lies some of the sky.
  const air = pen.createLinearGradient(0, horizon - focal * 0.075, 0, horizon + focal * 0.01);
  air.addColorStop(0, fade(palette.haze, 0));
  air.addColorStop(1, fade(palette.haze, palette.night ? 0.62 : 0.72));
  pen.fillStyle = air;
  pen.fillRect(-SPARE, horizon - focal * 0.075, width + SPARE * 2, focal * 0.13);
}

function patch(frame: Frame, from: number, to: number, inner: number, outer: number, up = 0) {
  const { pen, eye, sections, count } = frame;
  if (!sectionAt(sections, count, from, low) || !sectionAt(sections, count, to, high) || (!low.seen && !high.seen)) return;
  spot(eye, low, inner, up, one);
  spot(eye, low, outer, up, two);
  spot(eye, high, outer, up, three);
  spot(eye, high, inner, up, four);
  if (three.y > two.y + 1) return;
  pen.beginPath();
  pen.moveTo(one.x, one.y);
  pen.lineTo(two.x, two.y);
  pen.lineTo(three.x, three.y);
  pen.lineTo(four.x, four.y);
  pen.fill();
}

/** How far to the left of the middle line the land ends, and how far down the water is from there. */
const LIP = -9.5;
const DROP = -5;
/** Metres along for each field. */
const FIELD = 85;
export function land(frame: Frame) {
  const { pen, palette, eye, road, drive, sections, count, sea, time, sun } = frame;
  const { width, height, horizon, focal } = eye;
  let crest = horizon;
  for (let index = 0; index < count; index++) crest = Math.min(crest, sections[index].crest);
  const soil = pen.createLinearGradient(0, crest, 0, height);
  soil.addColorStop(0, palette.groundFar);
  soil.addColorStop(1, palette.groundNear);
  pen.fillStyle = soil;
  pen.fillRect(-SPARE, crest, width + SPARE * 2, height - crest + SPARE);

  const first = Math.floor((drive.at - 10) / FIELD);
  for (let field = first + 6; field >= first; field--) {
    const side = sideAt(road, field * FIELD);
    if (side !== "fields" && side !== "coast") continue;
    for (const way of [-1, 1]) {
      if (side === "coast" && way < 0) continue;
      const odd = (field * 7 + (way > 0 ? 3 : 0)) % 3;
      if (odd === 2) continue;
      pen.fillStyle = odd ? palette.field : palette.fieldDark;
      const edge = way > 0 ? 13 : -10;
      const [from, to, deep] = [Math.max(sections[0].at + 0.1, field * FIELD), (field + 1) * FIELD - 5, odd ? 74 : 110];
      patch(frame, from, to, edge, edge + way * deep);
      if (field % 2) continue;
      // Ploughed the way the road goes.
      pen.fillStyle = palette.furrow;
      pen.globalAlpha = 0.55;
      for (let row = 3; row < deep; row += 5 + row * 0.09) patch(frame, from, to, edge + way * row, edge + way * (row + 0.7 + row * 0.02));
      pen.globalAlpha = 1;
    }
  }

  if (sea < 0.01) return;
  // The road runs along a low cliff, and the water starts at its foot.
  pen.globalAlpha = sea;
  /** Along the lip of the cliff, or so far below it and out. */
  const shore = (out: number, up: number, back = false) => {
    for (let step = 0; step < count; step++) {
      const section = sections[back ? count - 1 - step : step];
      // Surf is only drawn as far as it can be made out: further on the bays would lie over each other.
      if (section.far < 1 || (up === 0 ? !section.seen : section.at - drive.at > 190)) continue;
      spot(eye, section, LIP - 2.4 * Math.sin(section.at / 47) - 1.2 * Math.sin(section.at / 13) - out, up, one);
      pen.lineTo(one.x, Math.min(one.y, height + SPARE));
    }
  };
  pen.beginPath();
  pen.moveTo(-SPARE, height + SPARE);
  shore(0, 0);
  pen.lineTo(Math.min(one.x, eye.cx - focal * 0.02), horizon + 1);
  pen.lineTo(-SPARE, horizon + 1);
  const wet = pen.createLinearGradient(0, horizon, 0, height);
  wet.addColorStop(0, palette.skyLow);
  wet.addColorStop(0.05, palette.water);
  wet.addColorStop(0.5, palette.waterNear);
  pen.fillStyle = wet;
  pen.fill();
  pen.save();
  pen.clip();
  // It's shallow near the shore, and there it breaks.
  const swell = 1.6 * Math.sin(time * 0.7);
  for (const [out, wide, tone, much] of [[-3, 17, palette.shallow, 0.55], [2.5 + swell, 1.5, palette.glitter, palette.night ? 0.28 : 0.85], [9.5 - swell * 1.4, 0.8, palette.glitter, palette.night ? 0.16 : 0.5]] as const) {
    pen.fillStyle = tone;
    pen.globalAlpha = sea * much;
    pen.beginPath();
    shore(out, DROP);
    shore(out + wide, DROP, true);
    pen.fill();
  }
  // Waves further out: they lie where they are, and the road goes past them.
  pen.fillStyle = palette.glitter;
  for (let wave = Math.ceil((drive.at + 4) / 11); wave * 11 < drive.at + 420; wave++) {
    if (!sectionAt(sections, count, wave * 11, low)) continue;
    const some = Math.abs(Math.sin(wave * 12.9898) * 43758.5453) % 1;
    spot(eye, low, LIP - 22 - 190 * some ** 1.4, DROP, one);
    const long = (focal * (3 + some * 7)) / one.far;
    pen.globalAlpha = sea * (palette.night ? 0.2 : 0.5) * (0.55 + 0.45 * Math.sin(time * 0.9 + wave));
    pen.fillRect(one.x - long / 2, one.y, long, Math.max(0.8, (focal * 0.14) / one.far));
  }
  // The sun in it, a path of broken pieces from under itself to us.
  for (let glint = 0; glint < 64 && sun.ahead > 0.05; glint++) {
    const down = ((glint * 0.618) % 1) ** 1.5;
    const long = 3 + 30 * down;
    pen.globalAlpha = Math.min(1, sun.ahead * 1.6) * sea * (0.25 + 0.7 * Math.abs(Math.sin(glint * 5.1 + time * (0.6 + (glint % 5) * 0.22)))) * (1 - down * 0.5);
    pen.fillRect(sun.x + (((glint * 0.381) % 1) - 0.5) * focal * (0.08 + down * 0.42) - long / 2, horizon + 2 + down * focal * 0.34, long, 1 + down * 2);
  }
  pen.restore();
  // The lip itself has the light on it.
  pen.fillStyle = palette.rock;
  pen.globalAlpha = sea;
  pen.beginPath();
  shore(0, 0);
  shore(-0.5, 0, true);
  pen.fill();
  pen.globalAlpha = 1;
}
