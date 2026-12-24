/*
 * What's beside the road for as long as it goes that way, and says where this
 * is before any tree does: a wall of woods, a bank above the coast and the
 * water below it, the rock on one side of a pass and the air on the other.
 */
import { LANE } from "../model/road.js";
import type { Side } from "../model/routes.js";
import type { Frame } from "./land.js";
import { LEFT_EDGE } from "./lane.js";
import type { Tone } from "./palette.js";
import { sectionAt, spot, type Point, type Section } from "./view.js";

const [low]: Section[] = [{ at: 0, far: 0, aside: 0, sin: 0, cos: 1, z: 0, lanes: 1, seen: false, crest: 0 }];
const here: Point = { x: 0, y: 0, far: 0 };

/** One of them: how far from the road's edge, how high, and what it's cut from. The height changes along the way by what `jag` says. */
type Bank = { way: 1 | -1; aside: number; high: number; tone: Tone; jag: (at: number) => number; step: number };
const wave = (at: number) => 0.5 + 0.27 * Math.sin(at / 41) + 0.23 * Math.sin(at / 17 + 2);
const teeth = (at: number) => 0.74 + 0.16 * wave(at) + (Math.round(at / 6) % 2 ? 0.14 : -0.1);
const banks: Partial<Record<Side, Bank[]>> = {
  woods: [
    { way: -1, aside: 58, high: 17, tone: "woodFar", jag: teeth, step: 6 },
    { way: 1, aside: 58, high: 17, tone: "woodFar", jag: teeth, step: 6 },
    { way: -1, aside: 40, high: 12, tone: "wood", jag: (at) => teeth(at + 90), step: 6 },
    { way: 1, aside: 40, high: 12, tone: "wood", jag: (at) => teeth(at + 37), step: 6 },
  ],
  coast: [{ way: 1, aside: 52, high: 13, tone: "bankFar", jag: (at) => 0.35 + 0.65 * wave(at * 0.5 + 40), step: 14 }, { way: 1, aside: 30, high: 6.5, tone: "bank", jag: wave, step: 14 }],
  pass: [{ way: 1, aside: 26, high: 30, tone: "rockFar", jag: (at) => 0.4 + 0.6 * wave(at * 1.6), step: 10 }, { way: 1, aside: 9, high: 11, tone: "rock", jag: (at) => 0.25 + 0.75 * wave(at * 2.3 + 9), step: 9 }],
};

/** How far each kind of land is seen along the road: from where it begins to where it's something else. */
export function verges(frame: Frame) {
  const { pen, palette, eye, road, drive, sections, count } = frame;
  const end = Math.min(sections[Math.max(0, count - 1)].at, drive.at + 330);
  for (const { from, to, leg } of road.legs) {
    if (to < drive.at - 6 || from > end) continue;
    for (const { way, aside, high, tone, jag, step } of banks[leg.side] ?? []) {
      const [begin, stop] = [Math.max(from + 30, drive.at - 6.5), Math.min(to - 30, end)];
      if (stop <= begin) continue;
      pen.beginPath();
      let first = true;
      /** Its top, there, and its foot, back. */
      const trace = (at: number, up: number) => {
        if (!sectionAt(sections, count, at, low) || low.far < 0.9) return;
        // It comes out of the ground where it begins, and goes back into it.
        const grown = Math.min(1, (at - from - 30) / 40, (to - 30 - at) / 40);
        const edge = way > 0 ? LANE * low.lanes + 0.45 : -LEFT_EDGE;
        spot(eye, low, way * (edge + aside), up ? high * jag(at) * Math.max(0, grown) : -1.5, here);
        if (first) pen.moveTo(here.x, here.y);
        else pen.lineTo(here.x, here.y);
        first = false;
      };
      trace(begin, 1);
      for (let at = Math.ceil(begin / step) * step; at < stop; at += at - drive.at > 150 ? step * 2 : step) trace(at, 1);
      trace(stop, 1);
      trace(stop, 0);
      for (let at = stop - 60; at > begin; at -= 60) trace(at, 0);
      trace(begin, 0);
      pen.fillStyle = palette[tone];
      pen.fill();
    }
  }
}
