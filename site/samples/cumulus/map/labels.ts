/* Where each town's name goes on the map: beside its pin, on whichever side it covers nothing that matters. */
import type { Town } from "../model/island.js";
import { abs, max, min } from "../model/maths.js";
import { takenOf, type Sight } from "./draw.js";

export type Side = "right" | "left" | "above" | "below";
type Box = { left: number; top: number; right: number; bottom: number };
const shared = (one: Box, other: Box) => max(0, min(one.right, other.right) - max(one.left, other.left)) * max(0, min(one.bottom, other.bottom) - max(one.top, other.top));

const [HIGH, AWAY] = [26, 12];
/** Over its pin or under it, a name moves along so as not to go off the map or over a neighbour, and beside it up or down: so many pixels. */
export type Spot = { side: Side; along: number };
/** `short` is a map with room for the figures only. The town that's chosen always has its name. */
export function sidesOf(towns: readonly Town[], chosen: string, sight: Sight, short: boolean): Record<string, Spot> {
  const at = (town: Town) => [(town.x - sight.left) * sight.scale, (town.y - sight.top) * sight.scale] as const;
  const pins = towns.map((town) => ({ id: town.id, box: { left: at(town)[0] - 9, right: at(town)[0] + 9, top: at(town)[1] - 9, bottom: at(town)[1] + 9 } }));
  // Nothing goes under what's played or what's read: over the map and under it on a phone, and otherwise in its lower corners.
  const [over, under] = takenOf(sight.width, sight.height) ?? [0, 0];
  const low = sight.height < 300;
  const taken: Box[] = under
    ? [{ left: sight.width - 176, right: sight.width, top: 0, bottom: over }, { left: 0, right: sight.width, top: sight.height - under, bottom: sight.height }]
    : [{ left: sight.width - (low ? 68 : 200), right: sight.width, top: sight.height - 70, bottom: sight.height }, { left: 0, right: low ? 184 : 260, top: sight.height - (low ? 150 : 190), bottom: sight.height }];
  const spots: Record<string, Spot> = {};
  // The one that's chosen has first pick.
  for (const town of [...towns].sort((one, other) => Number(other.id === chosen) - Number(one.id === chosen))) {
    const [x, y] = at(town);
    const wide = (short && town.id !== chosen ? 0 : town.name.length * 7.2) + 44;
    const middle = (at: number) => at + max(0, 6 - (at - wide / 2)) - max(0, at + wide / 2 + 6 - sight.width);
    // Straight beside its pin, over it or under it if it can be, and otherwise a little off it.
    const lying = [0, 0.32, -0.32].map((share) => middle(x + wide * share) - x);
    const boxes: [Spot, Box][] = [
      ...[0, -8, 8].flatMap((along): [Spot, Box][] => {
        const [top, bottom] = [y + along - HIGH / 2, y + along + HIGH / 2];
        return [[{ side: "right", along }, { left: x + AWAY, right: x + AWAY + wide, top, bottom }], [{ side: "left", along }, { left: x - AWAY - wide, right: x - AWAY, top, bottom }]];
      }),
      ...lying.flatMap((along): [Spot, Box][] => {
        const [left, right] = [x + along - wide / 2, x + along + wide / 2];
        return [[{ side: "below", along }, { left, right, top: y + AWAY, bottom: y + AWAY + HIGH }], [{ side: "above", along }, { left, right, top: y - AWAY - HIGH, bottom: y - AWAY }]];
      }),
    ];
    const cost = ([{ along }, box]: [Spot, Box]) => {
      const off = max(0, 6 - box.left) + max(0, box.right + 6 - sight.width) + max(0, 6 - box.top) + max(0, box.bottom + 6 - sight.height);
      return abs(along) * 0.2 + off * HIGH * 4 + taken.reduce((sum, each) => sum + shared(box, each) * 2, 0) + pins.reduce((sum, pin) => sum + (pin.id === town.id ? 0 : shared(box, pin.box) * 3), 0);
    };
    const [spot, box] = boxes.reduce((best, each) => (cost(each) < cost(best) ? each : best));
    spots[town.id] = spot;
    taken.push(box);
  }
  return spots;
}
