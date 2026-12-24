/*
 * Prints a creature, as much of it as there is to see: the block it's cut from,
 * the light on it, and what was put on by hand. It's never half transparent. It
 * comes when the light finds it, line by line from its feet up, and it goes the
 * way a print would: it burns.
 */
import { beastOf, type Beast, type BeastName } from "./beasts.js";
import { flame } from "./cut.js";
import { cutLine, engrave, litBy, uneven, type Engraving } from "./engrave.js";
import type { Inks } from "./inks.js";

const { hypot, max, min } = Math;
export const SHEET = 400;

const engravings = new Map<BeastName, Engraving>();
/** Laid once, however often it's met. */
export const engravingOf = (name: BeastName) => {
  if (!engravings.has(name)) engravings.set(name, engrave(beastOf(name).shapes, SHEET, SHEET));
  return engravings.get(name)!;
};
type Pen = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
/** Fills a path, and its reflection if it has one. One after the other: together they'd leave a hole where they overlap. */
export function fillBoth(pen: Pen, { path, both }: { path: string; both?: boolean }, width = SHEET) {
  const shape = new Path2D(path);
  pen.fill(shape);
  if (!both) return;
  pen.save();
  pen.transform(-1, 0, 0, 1, width, 0);
  pen.fill(shape);
  pen.restore();
}
/** Its shadow, in one piece, to be drawn at any size. */
export function shadowOf({ shapes }: Beast, color: string) {
  const board = new OffscreenCanvas(SHEET, SHEET);
  const pen = board.getContext("2d")!;
  pen.fillStyle = color;
  shapes.forEach((shape) => fillBoth(pen, shape));
  return board;
}

/** Everything here is measured on its sheet. */
export type Look = {
  /** Where the coal is. */
  x: number;
  y: number;
  strength: number;
  /** How white it goes, from 0 to 1. */
  flash?: number;
  /** Nothing is cut this near the coal, so that the fire stands out from what it lights. */
  clear?: { wide: number; high: number };
  /** How much of it the light has found, from its feet up. At 0 there are only its eyes. */
  found?: number;
  /** How much of it has burnt away, from 0 to 1. Its eyes go last. */
  gone?: number;
};

export function drawBeast(pen: CanvasRenderingContext2D, { shapes, marks }: Beast, made: Engraving, inks: Inks, { x, y, strength, flash = 0, clear, found = 1, gone = 0 }: Look) {
  pen.fillStyle = inks.block;
  shapes.forEach((shape) => fillBoth(pen, shape));
  // The lines go out first, and what's left of the block after them.
  const [from, dark] = [found >= 1 ? -1e4 : SHEET * (1 - found * 1.12), gone > 0 ? SHEET * (1 - min(1, gone / 0.6) * 1.08) : 1e4];
  if (found > 0) {
    const near = litBy({ x, y: y + 14, z: 120, power: 0.5 + strength * 1.15 + flash * 1.6, reach: 105 + strength * 190 + flash * 260 });
    const moon = litBy({ x: 60, y: -200, z: 60, power: 0.34, reach: 2000 });
    const [warm, cold] = [new Path2D(), new Path2D()];
    for (const line of made.lines) {
      const { takes, seed } = line;
      // They don't all catch at the same height.
      const late = uneven(seed * 1.9) * 26;
      const shown = (px: number, py: number) => {
        let much = min(1, max(0, (py - from - late) / 26)) * min(1, max(0, (dark - py - late) / 14));
        if (clear && much) much *= min(1, max(0, (hypot((px - x) / clear.wide, (py - y) / clear.high) - 1) * clear.wide * 0.05));
        return much;
      };
      const plain = found >= 1 && !gone && (!clear || !close(line.points, x, y, clear));
      cutLine(warm, line, plain ? (px, py, nx, ny, nz) => near(px, py, nx, ny, nz) * takes - 0.1 : (px, py, nx, ny, nz) => (near(px, py, nx, ny, nz) * takes - 0.1) * shown(px, py));
      cutLine(cold, line, (px, py, nx, ny, nz) => (near(px, py, nx, ny, nz) * takes > 0.2 ? 0 : moon(px, py, nx, ny, nz) * takes * (plain ? 1 : shown(px, py))));
    }
    pen.fillStyle = inks.moon;
    pen.fill(cold);
    const light = pen.createRadialGradient(x, y, 20, x, y, 460);
    light.addColorStop(0, inks.near);
    light.addColorStop(0.45, inks.mid);
    light.addColorStop(1, inks.far);
    pen.fillStyle = flash > 0.5 ? inks.flash : light;
    pen.fill(warm);
  }
  const put = (eyes: boolean) => {
    pen.save();
    if (clear && !eyes) {
      // What was put on by hand keeps clear of the fire as well.
      const outside = new Path2D();
      outside.rect(-SHEET, -SHEET, SHEET * 3, SHEET * 3);
      outside.ellipse(x, y, clear.wide * 1.25, clear.high * 1.25, 0, 0, 7);
      pen.clip(outside, "evenodd");
    }
    for (const mark of marks) {
      if ((mark.eye ?? mark.ink === "glow") !== eyes) continue;
      pen.fillStyle = mark.ink === "ink" ? inks.block : mark.ink === "glow" ? inks.glow : inks.paper;
      fillBoth(pen, mark);
    }
    pen.restore();
  };
  if (found > 0.55 && gone < 0.35) put(false);
  const burnt = gone > 0.26 ? SHEET * (1 - ((gone - 0.26) / 0.66) * 1.1) : 1e4;
  if (burnt < SHEET) burnAway(pen, burnt, inks);
  if (gone < 0.96) put(true);
}

/** Whether any of a line comes near the coal. */
function close(points: Float32Array, x: number, y: number, { wide, high }: { wide: number; high: number }) {
  for (let at = 0; at < points.length; at += 5) if (Math.abs(points[at] - x) < wide * 1.4 + 20 && Math.abs(points[at + 1] - y) < high * 1.4 + 20) return true;
  return false;
}

/** Whatever is under this height isn't there any more, and along it is the last of the fire. */
function burnAway(pen: CanvasRenderingContext2D, height: number, inks: Inks) {
  const tongues = Array.from({ length: 17 }, (_, at) => ({ at: at * 25, high: 16 + uneven(at * 3.7 + Math.floor(height / 34)) * 40, lean: (uneven(at * 5.3) - 0.5) * 16 }));
  // Only on what's left of it.
  pen.globalCompositeOperation = "source-atop";
  for (const [part, ink] of [[1, inks.glow], [0.55, inks.flash]] as const) {
    pen.fillStyle = ink;
    for (const { at, high, lean } of tongues) pen.fill(new Path2D(flame(at, height + 6, 17 * part, high * part, lean * part)));
  }
  pen.globalCompositeOperation = "destination-out";
  pen.beginPath();
  pen.moveTo(-10, SHEET + 10);
  tongues.forEach(({ at, high }, index) => pen.lineTo(at, height + (index % 2 ? 9 : -4) - high * 0.08));
  pen.lineTo(SHEET + 20, height);
  pen.lineTo(SHEET + 20, SHEET + 10);
  pen.fill();
  pen.globalCompositeOperation = "source-over";
}
