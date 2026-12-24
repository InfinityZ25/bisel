import { between } from "../../steps.js";
import { bar } from "../draw.js";
import { crisp } from "../scale.js";
import type { Layer } from "../stage.js";

/*
 * A stretch or a box that's drawn over a chart, and taken in hand again: by an
 * edge to make it longer, by its middle to take it along, or begun anew beside it.
 */

/** From one pixel to another, the lower first. */
export type Band = readonly [from: number, to: number];
type Way = "from" | "to" | "both" | "new";

export type Hold = {
  ways: readonly Way[];
  /** Where the bands are now, for where the hand is. */
  to: (...at: number[]) => Band[];
};

const wayOf = (at: number, [from, to]: Band, reach: number): Way => {
  const [before, after] = [Math.abs(at - from), Math.abs(at - to)];
  // Something narrow is taken by its middle from inside, and by its edges from just outside.
  const near = at > from && at < to ? Math.min(reach, (to - from) / 4) : reach;
  if (Math.min(before, after) <= near) return before <= after ? "from" : "to";
  return at > from && at < to ? "both" : "new";
};

/** What a hand takes hold of there: one band for a stretch, two for a box. `reach` is how near to an edge is on it. */
export function waysAt(at: readonly number[], bands: readonly Band[] | null, reach: number): Way[] {
  const ways = bands ? at.map((one, index) => wayOf(one, bands[index], reach)) : at.map((): Way => "new");
  return ways.includes("new") ? ways.map(() => "new") : ways;
}
/** The cursor that says so. */
export function cursorOf(ways: readonly Way[], free: string): string {
  if (ways[0] === "new") return free;
  const [x, y = "both"] = ways;
  if (x === "both") return y === "both" ? "grab" : "ns-resize";
  return y === "both" ? "ew-resize" : x === y ? "nesw-resize" : "nwse-resize";
}

/** Takes hold of it. `limits` is how far each goes. */
export function takeHold(at: readonly number[], bands: readonly Band[] | null, limits: readonly Band[], reach: number): Hold {
  const ways = waysAt(at, bands, reach);
  return {
    ways,
    to: (...now) => now.map((one, index): Band => {
      const [low, high] = limits[index];
      const way = ways[index];
      if (way === "new") return order(between(at[index], low, high), between(one, low, high));
      const [from, to] = bands![index];
      const by = one - at[index];
      // Taken along it keeps its length, and stops at the end instead of being squeezed.
      if (way === "both") {
        const moved = between(by, low - from, Math.max(low - from, high - to));
        return [from + moved, to + moved];
      }
      // Past its other end it turns over, and goes on from there.
      return way === "from" ? order(between(from + by, low, high), to) : order(from, between(to + by, low, high));
    }),
  };
}
const order = (one: number, other: number): Band => (one <= other ? [one, other] : [other, one]);

/** The grip on an edge of what's picked, as the strip under a chart over time has. */
export function grip(layer: Layer, x: number, y: number, upright = true) {
  const { context, ratio, ink } = layer;
  const [wide, tall] = upright ? [9, 22] : [22, 9];
  const [left, top] = [crisp(x - wide / 2, ratio), crisp(y - tall / 2, ratio)];
  context.beginPath();
  context.roundRect(left, top, wide, tall, 3);
  context.fillStyle = ink("control");
  context.fill();
  context.lineWidth = 1 / Math.min(ratio, 2);
  context.strokeStyle = ink("line-field");
  context.stroke();
  context.fillStyle = ink("ink-3");
  if (upright) bar(layer, left + wide / 2 - 0.5, top + 7, left + wide / 2 + 0.5, top + tall - 7);
  else bar(layer, left + 7, top + tall / 2 - 0.5, left + wide - 7, top + tall / 2 + 0.5);
}

/** Takes away a share of what's drawn there already, whatever it stands on. Washed with a colour it would be a plate on any other ground. */
export function fade({ context, ink }: Layer, share: number, fill: () => void) {
  const before = context.globalAlpha;
  context.globalCompositeOperation = "destination-out";
  context.globalAlpha = share;
  context.fillStyle = ink("ink");
  fill();
  context.globalAlpha = before;
  context.globalCompositeOperation = "source-over";
}
