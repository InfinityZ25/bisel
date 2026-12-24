/* The way through the winter: nine nights, several ways to spend each, and one that everybody comes to. */
import { below, shuffled, weighed, type Dice } from "./dice.js";

export type StopKind = "fight" | "hard" | "fire" | "trader" | "find" | "last";
export type Stop = { night: number; lane: number; kind: StopKind; /** The lanes it goes on to. */ to: number[] };
/** By night, and in each by lane. */
export type Way = Stop[][];

export const LANES = 4;
export const NIGHTS = 9;

type Weights = readonly (readonly [StopKind, number])[];
/** What there can be on each night. You have to be able to get ready before you're asked for much. */
const nights: Weights[] = [
  [["fight", 1]],
  [["fight", 5], ["find", 4]],
  [["fight", 5], ["find", 2], ["trader", 3]],
  [["fight", 3], ["fire", 4], ["hard", 3]],
  [["fight", 5], ["find", 4], ["trader", 2]],
  [["fire", 3], ["hard", 5], ["fight", 2]],
  [["fight", 6], ["trader", 3], ["find", 3]],
  [["fire", 1]],
  [["last", 1]],
];

export function makeWay(dice: Dice): Way {
  const starts = shuffled(dice, "way", [0, 1, 2, 3]).slice(0, 3);
  // The fourth walks behind the first, so that there's always somewhere it forks.
  const walkers = [...starts, starts[0]].sort((a, b) => a - b);
  const steps = Array.from({ length: NIGHTS - 1 }, () => new Map<number, Set<number>>());
  for (const start of walkers) {
    let lane = start;
    for (let night = 0; night < NIGHTS - 1; night++) {
      const from = steps[night];
      if (!from.has(lane)) from.set(lane, new Set());
      if (night === NIGHTS - 2) break;
      // No two ways cross: going past what a neighbour already goes to would.
      const free = [-1, 0, 1].map((by) => lane + by).filter((to) => to >= 0 && to < LANES && ![...from].some(([other, tos]) => [...tos].some((there) => (other < lane && there > to) || (other > lane && there < to))));
      const to = free[below(dice, "way", free.length)];
      from.get(lane)!.add(to);
      lane = to;
    }
  }
  const way: Way = steps.map((stops, night) => [...stops].sort(([a], [b]) => a - b).map(([lane, to]) => ({ night, lane, kind: "fight", to: night === NIGHTS - 2 ? [1] : [...to].sort((a, b) => a - b) })));
  way.push([{ night: NIGHTS - 1, lane: 1, kind: "last", to: [] }]);
  for (const stops of way)
    for (const stop of stops) {
      const before = way[stop.night - 1]?.filter((each) => each.to.includes(stop.lane)) ?? [];
      // Never the same twice running, except a fight, and what a fork offers is a choice.
      const same = new Set<StopKind>(before.flatMap((each) => [each.kind, ...way[stop.night].filter((other) => other.lane < stop.lane && each.to.includes(other.lane)).map((other) => other.kind)]));
      const all = nights[stop.night];
      const left = all.filter(([kind]) => !same.has(kind) || (kind === "fight" && !before.some((each) => each.to.length > 1)));
      stop.kind = weighed(dice, "way", left.length ? left : all);
    }
  return way;
}

export const stopAt = (way: Way, night: number, lane: number) => way[night]?.find((stop) => stop.lane === lane);

/** Every stop on a road from one of these to that one, itself among them, and every stop it leads on to. There's nothing on either if it can't be reached. */
export function roadsTo(way: Way, starts: Stop[], to: Stop): { there: Set<Stop>; after: Set<Stop> } {
  const onward = (from: Stop[]) => {
    const seen = new Set(from);
    for (const stop of seen) for (const lane of stop.to) seen.add(stopAt(way, stop.night + 1, lane)!);
    return seen;
  };
  const open = onward(starts);
  if (!open.has(to)) return { there: new Set(), after: new Set() };
  const there = new Set([to]);
  for (const stop of there) for (const before of way[stop.night - 1] ?? []) if (open.has(before) && before.to.includes(stop.lane)) there.add(before);
  const after = onward([to]);
  after.delete(to);
  return { there, after };
}
