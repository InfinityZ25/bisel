import { keepApart } from "../../curve.js";
import { between } from "../../steps.js";

/*
 * The prices at the side of a chart: the last one, orders, stops and alerts,
 * averages, others it's held against. Each wants to stand at its own height,
 * and when two of them do, neither can be read. The price as it stands keeps
 * its place and the rest make room, each as little as it can.
 */

export type Tag = { key: string; /** The height it's about. */ y: number; /** Half of how tall it is. */ half: number };
/** Where one has gone, and which way what it's about is when that's out of sight. */
export type Tagged = { y: number; way: "up" | "down" | null };

/** Puts them all between two heights. `first` stays at its own whatever the others want, and has so much more under its middle than over it. */
export function placeTags(first: Tag | null, rest: readonly Tag[], from: number, to: number, under = 0): Map<string, Tagged> {
  const all = [...rest].sort((one, other) => one.y - other.y);
  const tall = Math.max(0, ...all.map(({ half }) => half)) * 2;
  const placed = new Map<string, Tagged>();
  const put = ({ key, y }: Tag, at: number) => placed.set(key, { y: at, way: y < from ? "up" : y > to ? "down" : null });
  /** Those between two heights, in the order they're in. */
  const stack = (some: readonly Tag[], top: number, bottom: number) => {
    const spots = keepApart(some.map(({ y }) => between(y - top - tall / 2, 0, bottom - top - tall)), tall, bottom - top - tall);
    some.forEach((tag, index) => put(tag, spots[index] + top + tall / 2));
  };
  if (!first) stack(all, from, to);
  else {
    const middle = between(first.y, from + first.half, to - first.half - under);
    const [over, below] = [middle - first.half - from, to - middle - first.half - under];
    put(first, middle);
    // When there's no room for all of them on its side, those nearest to it go to the other.
    const room = { over: Math.floor(over / tall), below: Math.floor(below / tall) };
    let split = all.filter(({ y }) => y < first.y).length;
    split = Math.min(split, Math.max(room.over, all.length - room.below));
    split = Math.max(split, Math.min(all.length - room.below, room.over));
    stack(all.slice(0, split), from, middle - first.half);
    stack(all.slice(split), middle + first.half + under, to);
  }
  return placed;
}
