/*
 * The island of Morrow and its eight towns. The ground is one function of where
 * you stand, in kilometres from the top left corner of the map: over the sea
 * it's below nothing, which is where the coast comes from.
 */
import type { Tides } from "./heavens.js";
import { exp, hypot, patches } from "./maths.js";

export const WIDE = 640;
export const DEEP = 440;

/** Across, down, how far it reaches each way, and how high, in metres. */
type Hill = [x: number, y: number, wide: number, deep: number, high: number];
const land: Hill[] = [
  [262, 206, 84, 92, 330], [386, 238, 104, 74, 320], [340, 152, 92, 44, 250], [452, 250, 74, 56, 250], [226, 292, 52, 40, 260], [470, 158, 44, 26, 210],
  // The far cape in the west, a hook of land in the south, and the isle to the north.
  [160, 208, 44, 13, 330], [398, 322, 44, 15, 250], [352, 40, 17, 12, 330],
];
const heights: Hill[] = [
  // The Hames, down the back of the island.
  [262, 150, 24, 36, 900], [276, 205, 22, 40, 1550], [298, 262, 26, 34, 900], [240, 190, 20, 30, 480], [396, 150, 36, 18, 260],
];
const sum = (hills: Hill[], x: number, y: number) => hills.reduce((all, [cx, cy, wide, deep, high]) => all + high * exp(-(((x - cx) / wide) ** 2 + ((y - cy) / deep) ** 2)), 0);

/** Metres over the sea, or under it. */
export function ground(x: number, y: number): number {
  const rough = (patches(x / 34, y / 34, 5) - 0.5) * 150 + (patches(x / 13, y / 13, 6) - 0.5) * 70;
  // The estuary in the east, and the bight the harbour lies in.
  const bays = 330 * exp(-(((x - 512) / 52) ** 2 + ((y - 200) / 13) ** 2)) + 260 * exp(-(((x - 326) / 24) ** 2 + ((y - 318) / 26) ** 2)) + 150 * exp(-(((x - 196) / 40) ** 2 + ((y - 252) / 18) ** 2));
  const shore = sum(land, x, y) - 150 + rough - bays;
  return shore > 0 ? shore * 0.9 + sum(heights, x, y) * Math.min(1, shore / 60) : shore;
}

/** How much more it rains here than at sea. Air that has to climb lets go of its water, and comes down the other side dry. */
export function wetness(x: number, y: number): number {
  const climb = (Math.max(0, ground(x + 22, y)) - Math.max(0, ground(x - 34, y))) / 1000;
  return Math.max(0.35, Math.min(2.1, 1 + climb * 0.95));
}

export type View = "cape" | "harbour" | "estuary" | "mountains" | "fen" | "city" | "isle" | "plain";
export type Town = {
  id: string;
  name: string;
  /** What you'd see from the window. */
  about: string;
  view: View;
  x: number;
  y: number;
  /** Metres over the sea. */
  high: number;
  /** How far the sea is from its mind: 0 is on the shore, and summers there are cool. */
  inland: number;
  /** How much of the wind gets to it. */
  open: number;
  /** How gladly fog lies there, from 0 to 1. */
  damp: number;
  tides?: Tides;
};

export const towns: Town[] = [
  { id: "lisk", name: "Lisk", about: "The lighthouse at the western end", view: "cape", x: 122, y: 208, high: 34, inland: 0, open: 1.34, damp: 0.25, tides: { range: 5.2, late: 4.1 } },
  { id: "ammerby", name: "Ammerby", about: "A harbour that faces south", view: "harbour", x: 330, y: 288, high: 8, inland: 0.12, open: 0.82, damp: 0.2, tides: { range: 3.4, late: 5.6 } },
  { id: "vellmouth", name: "Vellmouth", about: "The bridge over the estuary", view: "estuary", x: 458, y: 193, high: 6, inland: 0.2, open: 0.9, damp: 0.75, tides: { range: 4.4, late: 8.3 } },
  { id: "tamsel", name: "Tamsel", about: "Under the Hames, at 1,180 metres", view: "mountains", x: 258, y: 200, high: 1180, inland: 0.6, open: 0.8, damp: 0.15 },
  { id: "sallowfen", name: "Sallowfen", about: "Poplars, dykes and a mill", view: "fen", x: 414, y: 282, high: 3, inland: 0.55, open: 0.95, damp: 1 },
  { id: "dunmarrow", name: "Dunmarrow", about: "The city, from an attic", view: "city", x: 366, y: 206, high: 96, inland: 0.7, open: 0.66, damp: 0.3 },
  { id: "dow", name: "Skerry Dow", about: "Eleven people and a great many birds", view: "isle", x: 352, y: 40, high: 21, inland: 0, open: 1.42, damp: 0.35, tides: { range: 2.6, late: 1.2 } },
  { id: "hettle", name: "Hettle", about: "Barley as far as the silo", view: "plain", x: 470, y: 254, high: 74, inland: 1, open: 1, damp: 0.2 },
];
export const townOf = (id: string | null | undefined) => towns.find((town) => town.id === id);
export const apart = (one: Town, other: Town) => hypot(one.x - other.x, one.y - other.y);
