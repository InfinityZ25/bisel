import type { Model } from "./model.js";
import { amountIn, everThrough, through, throughEach, type Network, type Part } from "./network.js";

/*
 * What's lit when somebody points at a part of a flow, or has kept some: how
 * much of every band, of every place and of what ends at one, and in which
 * colour. Where it's drawn is somebody else's business.
 */

/** One colour's part of everything, as stretches of what each comes to: from `0` at one edge to `1` at the other. */
export type Mark = {
  token: string;
  alpha: number;
  hatch?: boolean;
  /** Of each band. */
  from: Float64Array;
  to: Float64Array;
  /** Of each place. */
  over: Float64Array;
  under: Float64Array;
  /** Of what ends at each. */
  above: Float64Array;
  below: Float64Array;
};
export type Trace = {
  marks: Mark[];
  /** How much of what goes along each band is traced, and how much was the time before. */
  amounts: Float64Array;
  then: Float64Array | null;
  /** What that comes to where it's asked about, and what it came to. */
  of: number;
  was: number;
  /** And the share of all there is. */
  share: number;
  /** What it's about. */
  parts: readonly Part[];
  /** Where each has a colour of its own, how much of what's traced is whose. */
  mix?: readonly Float64Array[];
};
/** One of the colours that bands have when they're coloured by where they begin or end, and those who have it. */
export type Hue = { token: string; places: readonly number[] };

/** What's been kept, and the colour it has. */
export type Kept = { id: string; token: string; part: Part };

/** The side of each place that its size was taken from: how much there is on it, and which bands. */
function sidesOf({ into, out, ids }: Network, drawn: ArrayLike<number>) {
  const sum = (list: readonly number[]) => list.reduce((all, band) => all + drawn[band], 0);
  return ids.map((_, place) => {
    const [came, went] = [sum(into[place]), sum(out[place])];
    return came >= went ? { list: into[place], size: came, out: out[place], ends: out[place].length ? came - went : 0 } : { list: out[place], size: went, out: out[place], ends: 0 };
  });
}

/** What's traced when `here` is pointed at and `kept` are kept, or null when it's nothing. With `hues`, one thing alone is traced in the colours of what it's made of. */
export function traceOf(model: Pick<Model, "network" | "now" | "then" | "drawn" | "whole">, here: Part | null, hereId: string | null, kept: readonly Kept[], hues?: readonly Hue[]): Trace | null {
  if (!here && !kept.length) return null;
  const { network, now, then, drawn, whole } = model;
  const count = now.length;
  const sides = sidesOf(network, drawn);
  const [filled, full, told] = [new Float64Array(count), new Float64Array(sides.length), new Float64Array(sides.length)];
  const marks: Mark[] = [];
  /** How much of a place, or of what ends there, some amounts come to: always on the same side of it, so that all of them together are never more than it is. */
  const inPlace = (some: ArrayLike<number>, place: number) => sides[place].list.reduce((sum, band) => sum + some[band], 0);
  const atEnd = (some: ArrayLike<number>, place: number) => {
    const left = inPlace(some, place) - sides[place].out.reduce((sum, band) => sum + some[band], 0);
    return left > sides[place].size * 1e-6 ? left : 0;
  };
  /** One piece after another across each, from its edge. `gap` leaves out what's between. */
  const mark = (token: string, alpha: number, some: Float64Array, hatch = false, gap = false) => {
    const next = { from: new Float64Array(count), to: new Float64Array(count), over: new Float64Array(sides.length), under: new Float64Array(sides.length), above: new Float64Array(sides.length), below: new Float64Array(sides.length) };
    const add = (from: Float64Array, to: Float64Array, sum: Float64Array, index: number, much: number, all: number) => {
      from[index] = sum[index];
      to[index] = sum[index] = all > 0 ? Math.min(1, sum[index] + much / all) : 0;
    };
    for (let band = 0; band < count; band += 1) add(next.from, next.to, filled, band, some[band], drawn[band]);
    sides.forEach(({ size, ends }, place) => {
      add(next.over, next.under, full, place, inPlace(some, place), size);
      if (ends > size * 0.004) add(next.above, next.below, told, place, atEnd(some, place), ends);
    });
    if (!gap) marks.push({ token, alpha, hatch, ...next });
  };
  const all = (parts: readonly Part[], some: ArrayLike<number>) => (whole ? parts.reduce((sum, part) => sum + everThrough(network, some, part), 0) / whole : 0);
  const alone = here ? (kept.length ? null : here) : kept.length === 1 ? kept[0].part : null;
  if (alone && hues?.length && !then) {
    const amounts = through(network, now, alone);
    let left: Float64Array = amounts;
    const mix = hues.map(({ token, places }) => {
      const { sum, rest } = throughEach(network, left, places.map((place) => ({ place })));
      left = rest;
      mark(token, 0.86, sum);
      return sum;
    });
    return { marks, amounts, then: null, of: amountIn(network, now, alone), was: 0, share: all([alone], now), parts: [alone], mix };
  }
  if (!kept.length) {
    const amounts = through(network, now, here!);
    const before = then && through(network, then, here!);
    if (!then) mark("kind-1", 0.82, amounts);
    else {
      // What was there both times, and what has come or gone. The rest of what stayed is between them.
      const low = amounts.map((value, band) => Math.min(value, before![band]));
      mark("ink", 0.42, low);
      mark("", 0, now.map((value, band) => Math.min(value, then[band]) - low[band]), false, true);
      mark("split-6", 0.95, amounts.map((value, band) => Math.max(0, value - before![band])));
      mark("split-2", 0.95, amounts.map((value, band) => Math.max(0, before![band] - value)), true);
    }
    return { marks, amounts, then: before, of: amountIn(network, now, here!), was: then ? amountIn(network, then, here!) : 0, share: all([here!], now), parts: [here!] };
  }
  const { each, sum, rest } = throughEach(network, now, kept.map(({ part }) => part));
  const mine = kept.findIndex(({ id }) => id === hereId);
  kept.forEach(({ token }, index) => {
    if (here && mine < 0) {
      const common = through(network, each[index], here);
      mark(token, 0.88, common);
      mark(token, 0.26, each[index].map((value, band) => Math.max(0, value - common[band])));
    } else mark(token, !here || mine === index ? 0.82 : 0.26, each[index]);
  });
  // Whatever else goes through what's pointed at is there too, in grey: it's what one is a part of.
  if (here && mine < 0) mark("ink", 0.24, through(network, rest, here));
  // The figures are of what's pointed at, or of all that's kept.
  if (here) return { marks, amounts: through(network, now, here), then: then && through(network, then, here), of: amountIn(network, now, here), was: then ? amountIn(network, then, here) : 0, share: all([here], now), parts: [here] };
  let [left, share, of] = [Float64Array.from(now), 0, 0];
  kept.forEach(({ part }, index) => {
    share += all([part], left);
    of += amountIn(network, each[index], part);
    left = left.map((value, band) => Math.max(0, value - each[index][band]));
  });
  const parts = kept.map(({ part }) => part);
  const before = then && throughEach(network, then, parts);
  return { marks, amounts: sum, then: before && before.sum, of, was: before ? parts.reduce((sum, part, index) => sum + amountIn(network, before.each[index], part), 0) : 0, share, parts };
}
