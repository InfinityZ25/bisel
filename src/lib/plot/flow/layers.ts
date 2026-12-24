import { between } from "../../steps.js";

import type { Network } from "./network.js";

/*
 * Where everything in a Sankey goes. Along the flow there are layers. Across it
 * each place stands in the order that crosses least, and as near to straight
 * across from what it's joined to as the others let it. A band that passes a
 * layer has a place of its own in it, so it goes between the others and not
 * over them.
 */

/** What stood where, by layer: the next plan keeps to it, so changing the figures moves nothing past anything else. What has gone keeps its place for when it's back. */
export type Memory = readonly (readonly string[])[];

export type PlanOptions = {
  network: Network;
  /** How large each band is drawn, when that isn't what goes along it now: the larger of two periods. */
  amounts?: ArrayLike<number>;
  /** Room across the flow, in pixels. */
  height: number;
  /** How much fills that room. Without it, all there is. */
  whole?: number;
  /** The layer somebody wants a place in. */
  layerOf?: (id: string) => number | undefined;
  /** Those that stay side by side, by number, or -1. */
  clusters?: ArrayLike<number>;
  /** The least there is from one place to the next. */
  gap?: number;
  /** From the middle of one to the middle of the next, so that each has room for its words. */
  pitch?: number;
  memory?: Memory | null;
  /** Whoever this one takes the place of: a group for its members, or the other way round. */
  kin?: (id: string) => readonly string[];
  /** Where a hand has put some of them, by their middle. */
  put?: ReadonlyMap<string, number>;
  /** How much room a place between the first layer and the last wants over it, for its name. The lightest go without where there isn't enough for all. */
  over?: (place: number) => number;
};

/** A band that goes back goes round the outside: over everything (-1) or under it (1). */
export type Loop = { band: number; side: -1 | 1; /** The middle of its lane, across. */ lane: number; /** How far past its place it turns, and how far before the one it goes to. */ out: number; into: number };

export type Plan = {
  network: Network;
  height: number;
  /** How many layers, and which each place is in. */
  layers: number;
  layer: Int32Array;
  /** Pixels for each one of the figures. */
  scale: number;
  /** For each place, where it begins across the flow and how large it is. */
  start: Float64Array;
  size: Float64Array;
  /** For each band, how wide it is, and its middle where it leaves, where it arrives and in the layers it passes. */
  width: Float64Array;
  leaves: Float64Array;
  arrives: Float64Array;
  ways: number[][];
  /** For each place, how far down it what goes no further begins, or on the other side what comes from nowhere: between what goes on and what goes back under everything. */
  gaps: Float64Array;
  /** How much room each has over it for its name. */
  over: Float64Array;
  loops: Loop[];
  /** What crosses what, by how wide both are: less is better, and 0 is nothing. */
  readonly crossed: number;
  memory: Memory;
  /**
   * The same with one place somewhere else across the flow. The others in its
   * layer make room, a band that only passes goes by on the side that bends it
   * least, and nothing else moves. In the hand it may be over a wide band that
   * hasn't made up its mind yet. Once it's `left` there, everything goes round it.
   */
  move: (place: number, middle: number, left?: boolean) => Plan;
};

/** A place is never drawn thinner, nor a band. */
const THIN = 1;
/** Between two bands passing a layer, and round the lane of a loop. */
const PASSING = 3;
const LANE = 7;
/** How much more a hand's wish weighs than all the others. */
const HELD = 1e6;

/** Which layer each place is in: as far along as what feeds it asks, and what goes nowhere else at the end. */
export function layersOf(network: Network, wanted?: (id: string) => number | undefined): Int32Array {
  const { order, out, into, to, from, back, ids } = network;
  const layer = new Int32Array(ids.length);
  for (const place of order) {
    let first = 0;
    for (const band of into[place]) if (!back[band]) first = Math.max(first, layer[from[band]] + 1);
    layer[place] = Math.max(first, wanted?.(ids[place]) ?? 0);
  }
  const last = Math.max(0, ...layer);
  for (const place of order) if (!out[place].some((band) => !back[band]) && into[place].some((band) => !back[band]) && wanted?.(ids[place]) === undefined) layer[place] = last;
  // Loops alone, going round and round, still go from left to right.
  for (const place of order) for (const band of out[place]) if (!back[band] && layer[to[band]] <= layer[place]) layer[to[band]] = layer[place] + 1;
  return layer;
}

/** Straight lines through points that may not pass each other: the nearest to where each wants to be, pooling those that would (Best and others). `middle` says where a pool of them wants to be. */
export function pooled<Want>(count: number, offsets: ArrayLike<number>, want: (index: number) => Want, join: (one: Want, other: Want) => Want, middle: (want: Want) => number, low: number, high: number): Float64Array {
  const pools: { want: Want; at: number; count: number }[] = [];
  for (let index = 0; index < count; index += 1) {
    const mine = want(index);
    pools.push({ want: mine, at: middle(mine), count: 1 });
    while (pools.length > 1 && pools[pools.length - 2].at > pools[pools.length - 1].at) {
      const last = pools.pop()!;
      const before = pools[pools.length - 1];
      before.want = join(before.want, last.want);
      before.at = middle(before.want);
      before.count += last.count;
    }
  }
  const places = new Float64Array(count);
  let index = 0;
  for (const pool of pools) for (let each = 0; each < pool.count; each += 1, index += 1) places[index] = between(pool.at, low, Math.max(low, high)) + offsets[index];
  return places;
}

type Wish = { at: number; weight: number };
/** Where half of them want less and half want more: it leaves as many as it can exactly straight, which an average never does. */
const median = (wishes: readonly Wish[]) => {
  let all = 0;
  for (const wish of wishes) all += wish.weight;
  let sum = 0;
  for (const wish of wishes) {
    sum += wish.weight;
    if (sum >= all / 2) return wish.at;
  }
  return 0;
};
const merged = (one: readonly Wish[], other: readonly Wish[]) => {
  const all: Wish[] = [];
  let [a, b] = [0, 0];
  while (a < one.length || b < other.length) all.push(b >= other.length || (a < one.length && one[a].at <= other[b].at) ? one[a++] : other[b++]);
  return all;
};

export function planOf({ network, amounts = network.value, height, whole, layerOf, clusters, gap = 14, pitch = 0, memory, kin, put, over: titled }: PlanOptions): Plan {
  const { ids, from, to, back } = network;
  const places = ids.length;
  const bands = from.length;
  const layer = layersOf(network, layerOf);
  const layers = places ? Math.max(...layer) + 1 : 0;

  // Everything that has a place in a layer: the places, and after them each band in each layer it passes.
  const layerAt: number[] = [...layer];
  const names: string[] = [...ids];
  const amount: number[] = [];
  const pieces: { a: number; b: number; band: number; weight: number }[] = [];
  const next: number[][] = Array.from({ length: places }, () => []);
  const before: number[][] = Array.from({ length: places }, () => []);
  const passes: number[][] = Array.from({ length: bands }, () => []);
  for (let place = 0; place < places; place += 1) {
    let [came, went] = [0, 0];
    for (const band of network.into[place]) came += amounts[band];
    for (const band of network.out[place]) went += amounts[band];
    amount.push(Math.max(came, went));
  }
  const join = (a: number, b: number, band: number, weight: number) => {
    next[a].push(pieces.length);
    before[b].push(pieces.length);
    pieces.push({ a, b, band, weight });
  };
  for (let band = 0; band < bands; band += 1) {
    if (back[band]) continue;
    let last = from[band];
    for (let at = layer[from[band]] + 1; at < layer[to[band]]; at += 1) {
      const item = layerAt.length;
      layerAt.push(at);
      names.push(`${ids[from[band]]}\n${ids[to[band]]}`);
      amount.push(amounts[band]);
      next.push([]);
      before.push([]);
      passes[band].push(item);
      join(last, item, band, last < places ? 2 : 8);
      last = item;
    }
    join(last, to[band], band, last < places ? 1 : 2);
  }
  const items = layerAt.length;

  /* ---- The order in each layer ---- */
  const most = Math.max(1e-12, ...amount);
  // By how wide, and a little for each: thin ones that cross are seen too.
  const heft = pieces.map(({ band }) => amounts[band] / most + 0.02);
  const cluster = (item: number) => (item < places && clusters ? clusters[item] : -1);
  let rows: number[][] = Array.from({ length: layers }, () => []);
  /** With hundreds of them it goes over them less often: it's there in the time of a few frames, and crosses a hundredth more. */
  const many = pieces.length > 400;
  const rank = new Int32Array(items);
  const number = (row: readonly number[]) => row.forEach((item, index) => (rank[item] = index));
  /** What crosses between a layer and the next. */
  const crossing = (at: number) => {
    if (at < 0 || at >= layers - 1) return 0;
    const size = rows[at + 1].length;
    const tree = new Float64Array(size + 1);
    let [sum, all] = [0, 0];
    for (const item of rows[at]) {
      for (const piece of next[item]) {
        let under = 0;
        for (let index = rank[pieces[piece].b] + 1; index > 0; index -= index & -index) under += tree[index];
        sum += heft[piece] * (all - under);
      }
      for (const piece of next[item]) {
        all += heft[piece];
        for (let index = rank[pieces[piece].b] + 1; index <= size; index += index & -index) tree[index] += heft[piece];
      }
    }
    return sum;
  };
  const crossings = () => rows.reduce((sum, _, at) => sum + crossing(at), 0);
  /** What each of a row is joined to, on both sides and in order: while the row is being sorted, nobody in the rows beside it moves. */
  const near: { at: number[]; heft: number[]; all: number }[][] = Array.from({ length: items }, () => []);
  const gauge = (row: readonly number[]) => {
    for (const item of row)
      near[item] = ([[next, "b"], [before, "a"]] as const).map(([beside, end]) => {
        const list = beside[item].map((piece) => ({ at: rank[pieces[piece][end]], heft: heft[piece] })).sort((one, other) => one.at - other.at);
        return { at: list.map(({ at }) => at), heft: list.map((each) => each.heft), all: list.reduce((sum, each) => sum + each.heft, 0) };
      });
  };
  /** What two in the same layer cross when the first is over the second, less what they do the other way round. */
  const turning = (over: number, under: number) => {
    let sum = 0;
    for (let side = 0; side < 2; side += 1) {
      const [one, other] = [near[over][side], near[under][side]];
      let [less, same, to] = [0, 0, 0];
      for (let index = 0; index < one.at.length; index += 1) {
        const at = one.at[index];
        if (index && at !== one.at[index - 1]) [less, same] = [less + same, 0];
        for (; to < other.at.length && other.at[to] <= at; to += 1) {
          if (other.at[to] < at) less += other.heft[to];
          else same += other.heft[to];
        }
        sum += one.heft[index] * (2 * less + same - other.all);
      }
    }
    return sum;
  };
  const swapped = (only?: ReadonlySet<number>) => {
    for (let round = 0; round < (many ? 2 : 6); round += 1) {
      let better = false;
      for (const row of rows) {
        gauge(row);
        for (let index = 0; index + 1 < row.length; index += 1) {
          const [over, under] = [row[index], row[index + 1]];
          if (cluster(over) !== cluster(under) || (only && !only.has(over) && !only.has(under))) continue;
          if (turning(over, under) <= 1e-9) continue;
          [row[index], row[index + 1]] = [under, over];
          [rank[under], rank[over]] = [index, index + 1];
          better = true;
        }
      }
      if (!better) break;
    }
  };
  /** Takes each out in turn and puts it where it crosses least, however far that is: what neighbours trading places can't get to. */
  const sifted = () => {
    for (const row of rows) {
      gauge(row);
      for (const item of [...row]) {
        const at = rank[item];
        let [sum, best, to] = [0, -1e-9, at];
        for (let index = at - 1; index >= 0 && cluster(row[index]) === cluster(item); index -= 1) if ((sum -= turning(row[index], item)) < best) [best, to] = [sum, index];
        sum = 0;
        for (let index = at + 1; index < row.length && cluster(row[index]) === cluster(item); index += 1) if ((sum -= turning(item, row[index])) < best) [best, to] = [sum, index];
        if (to === at) continue;
        row.splice(at, 1);
        row.splice(to, 0, item);
        number(row);
      }
    }
  };
  /** Each to where what it's joined to stands, on average. */
  const settle = (row: number[], beside: readonly (readonly number[])[], end: "a" | "b") => {
    const wants = new Map<number, number>();
    const crowds = new Map<number, { sum: number; weight: number }>();
    for (const item of row) {
      let [sum, weight] = [0, 0];
      for (const piece of beside[item]) {
        const other = pieces[piece][end];
        sum += ((rank[other] + 0.5) / rows[layerAt[other]].length) * heft[piece];
        weight += heft[piece];
      }
      wants.set(item, weight ? sum / weight : (rank[item] + 0.5) / row.length);
      const mine = cluster(item);
      if (mine < 0) continue;
      const crowd = crowds.get(mine) ?? { sum: 0, weight: 0 };
      crowds.set(mine, { sum: crowd.sum + wants.get(item)! * (weight || 0.1), weight: crowd.weight + (weight || 0.1) });
    }
    const main = (item: number) => {
      const crowd = crowds.get(cluster(item));
      return crowd ? crowd.sum / crowd.weight : wants.get(item)!;
    };
    row.sort((one, other) => main(one) - main(other) || cluster(one) - cluster(other) || wants.get(one)! - wants.get(other)! || rank[one] - rank[other]);
    number(row);
  };
  /** From one start, back and forth until it gets no better. */
  const sorted = (start: number[][]) => {
    rows = start;
    rows.forEach(number);
    let best = { crossed: Number.POSITIVE_INFINITY, rows };
    let idle = 0;
    for (let round = 0; round < 24 && idle < (many ? 3 : 5); round += 1) {
      for (let step = 1; step < layers; step += 1) {
        if (round % 2) settle(rows[layers - 1 - step], next, "b");
        else settle(rows[step], before, "a");
      }
      swapped();
      const crossed = crossings();
      idle += 1;
      if (crossed < best.crossed - 1e-9) {
        best = { crossed, rows: rows.map((row) => [...row]) };
        idle = 0;
      }
      if (!crossed) break;
    }
    return best;
  };
  const finished = (from: { crossed: number; rows: number[][] }) => {
    let best = from;
    rows = best.rows.map((row) => [...row]);
    rows.forEach(number);
    for (let round = 0; round < 6; round += 1) {
      sifted();
      const crossed = crossings();
      if (crossed >= best.crossed - 1e-9) break;
      best = { crossed, rows: rows.map((row) => [...row]) };
    }
    return best;
  };
  const known = new Map<string, number>(memory?.flatMap((row, at) => row.map((name, index) => [`${at} ${name}`, index] as const)));
  const key = (item: number) => `${layerAt[item]} ${names[item]}`;
  const kinOf = (item: number) => (item < places ? (kin?.(names[item]) ?? []) : names[item].split("\n").flatMap((name, end, both) => (kin?.(name) ?? []).map((other) => (end ? `${both[0]}\n${other}` : `${other}\n${both[1]}`))));
  let remembered = 0;
  const seats = new Float64Array(items).fill(-1);
  for (let item = 0; item < items; item += 1) {
    const seat = known.get(key(item));
    if (seat !== undefined) seats[item] = seat;
    else {
      // In the place of whoever it comes out of, or goes into.
      const found = kinOf(item).map((name) => known.get(`${layerAt[item]} ${name}`)).filter((each) => each !== undefined);
      if (found.length) seats[item] = Math.min(...found) + 0.001 * (item / items);
    }
    if (item < places && seats[item] >= 0) remembered += 1;
  }
  const everyone = Array.from({ length: items }, (_, item) => item);
  const byLayer = (order: readonly number[]) => {
    const made: number[][] = Array.from({ length: layers }, () => []);
    for (const item of order) made[layerAt[item]].push(item);
    return made;
  };
  if (memory && remembered >= places / 2) {
    const fresh = new Set(everyone.filter((item) => seats[item] < 0 || !known.has(key(item))));
    rows = byLayer([...everyone].sort((one, other) => seats[one] - seats[other]));
    rows.forEach(number);
    if (fresh.size) {
      // Those who weren't there find a place among those who were, and nobody else moves.
      for (const row of rows) {
        const strangers = row.filter((item) => seats[item] < 0);
        if (!strangers.length) continue;
        const rest = row.filter((item) => seats[item] >= 0);
        for (const item of strangers) {
          let [sum, weight] = [0, 0];
          for (const [beside, end] of [[next, "b"], [before, "a"]] as const) for (const piece of beside[item]) {
            const other = pieces[piece][end];
            if (seats[other] < 0) continue;
            sum += (rank[other] / Math.max(1, rows[layerAt[other]].length)) * heft[piece];
            weight += heft[piece];
          }
          rest.splice(Math.round((weight ? sum / weight : 1) * rest.length), 0, item);
        }
        row.splice(0, row.length, ...rest);
        number(row);
      }
      swapped(fresh);
    }
  } else {
    // From a few beginnings, each of them a fair guess. The best stays.
    const deep: number[] = [];
    const seen = new Uint8Array(items);
    const dive = (item: number) => {
      const stack = [item];
      while (stack.length) {
        const top = stack.pop()!;
        if (seen[top]) continue;
        seen[top] = 1;
        deep.push(top);
        for (const piece of [...next[top]].sort((one, other) => heft[one] - heft[other])) stack.push(pieces[piece].b);
        for (const piece of before[top]) stack.push(pieces[piece].a);
      }
    };
    const heavy = [...everyone].sort((one, other) => layerAt[one] - layerAt[other] || amount[other] - amount[one] || one - other);
    heavy.forEach(dive);
    const starts = [byLayer(everyone), byLayer(deep), byLayer(heavy)];
    // With few of them there's time for some that are no guess at all, always the same ones.
    let state = 1;
    for (let more = Math.min(16, Math.floor(2400 / (pieces.length + 1))); more > 0; more -= 1) starts.push(byLayer(everyone.map((item) => ({ item, at: (state = (state * 16_807) % 2_147_483_647) })).sort((one, other) => one.at - other.at).map(({ item }) => item)));
    // Members of a group begin beside each other, whichever way it starts.
    const tries = starts.map((start) => {
      for (const row of start) if (clusters) row.sort((one, other) => (cluster(one) >= 0 && cluster(other) >= 0 ? cluster(one) - cluster(other) : 0));
      return sorted(start);
    });
    const best = (all: { crossed: number; rows: number[][] }[]) => all.reduce((one, each) => (each.crossed < one.crossed - 1e-9 ? each : one));
    rows = (many ? finished(best(tries)) : best(tries.map(finished))).rows;
    rows.forEach(number);
  }
  // Side by side means side by side, wherever each of them came from.
  if (clusters)
    for (const row of rows) {
      const first = new Map<number, number>();
      row.forEach((item, index) => cluster(item) >= 0 && !first.has(cluster(item)) && first.set(cluster(item), index));
      row.sort((one, other) => (first.get(cluster(one)) ?? rank[one]) - (first.get(cluster(other)) ?? rank[other]) || rank[one] - rank[other]);
      number(row);
    }

  /* ---- Loops, and how large everything is ---- */
  const loops: Loop[] = [];
  const middleOf = (place: number) => (rank[place] + 0.5) / Math.max(1, rows[layer[place]].length);
  for (let band = 0; band < bands; band += 1) if (back[band]) loops.push({ band, side: middleOf(from[band]) + middleOf(to[band]) < 0.9 ? -1 : 1, lane: 0, out: 0, into: 0 });
  // The short ones inside the long ones.
  loops.sort((one, other) => layer[from[one.band]] - layer[to[one.band]] - (layer[from[other.band]] - layer[to[other.band]]) || amounts[other.band] - amounts[one.band] || one.band - other.band);
  const drawn = (value: number, scale: number) => (value > 0 ? Math.max(THIN, value * scale) : 0);
  const loopRoom = (scale: number) => loops.reduce((sum, { band }) => sum + drawn(amounts[band], scale) + LANE, 0) + (loops.length ? LANE : 0);
  let [apart, step] = [gap, pitch];
  const sizeOf = (item: number, scale: number) => (item < places ? Math.max(THIN, amount[item] * scale) : drawn(amount[item], scale));
  const over = new Float64Array(items);
  /** From the end of one to the beginning of the next. */
  const airBetween = (one: number, other: number, scale: number) => {
    if (one >= places && other >= places) return PASSING;
    const both = one < places && other < places;
    // Those with their names over them need no more room for them than that.
    const words = both && !(titled && inner(layerAt[one])) ? step - (sizeOf(one, scale) + sizeOf(other, scale)) / 2 : 0;
    // An open group has an edge of its own round it.
    return Math.max(both ? apart : Math.min(apart, 8), words, over[other] && over[other] + PASSING) + (cluster(one) === cluster(other) ? 0 : 6);
  };
  const inner = (at: number) => at > 0 && at < layers - 1;
  const tall = (row: readonly number[], scale: number) => row.reduce((sum, item, index) => sum + sizeOf(item, scale) + (index ? airBetween(row[index - 1], item, scale) : over[item]), 0);
  if (titled)
    for (const row of rows.slice(1, -1)) {
      const mine = row.filter((item) => item < places).sort((one, other) => amount[one] - amount[other]);
      for (const place of mine) over[place] = titled(place);
      const most = height * 0.62 - loopRoom(0);
      for (const place of mine) {
        if (tall(row, 0) <= most) break;
        over[place] = 0;
      }
    }
  const need = (scale: number) => Math.max(0, ...rows.map((row) => tall(row, scale))) + loopRoom(scale);
  // With no room for the words of them all, some will go without. With none for the air either, they stand closer.
  for (let tries = 0; tries < 12 && need(0) > height * (tries < 6 ? 0.62 : 0.85); tries += 1) {
    if (step > apart + 2) step *= 0.8;
    else apart *= 0.72;
  }
  let scale = 0;
  const fits = Math.max(1e-12, ...rows.map((row) => row.reduce((sum, item) => sum + amount[item], 0)));
  for (let [low, high, tries] = [0, height / fits, 0]; tries < 40; tries += 1) {
    const middle = (low + high) / 2;
    if (need(middle) <= height) scale = low = middle;
    else high = middle;
  }
  // The flow is never all there is to see: a third of it is air.
  scale = Math.min(scale, (height * 0.74) / Math.max(1e-12, whole ?? fits));

  const size = Float64Array.from({ length: items }, (_, item) => sizeOf(item, scale));
  const width = Float64Array.from({ length: bands }, (_, band) => drawn(amounts[band], scale));
  let [above, under] = [0, 0];
  for (const loop of loops) {
    const wide = width[loop.band];
    loop.lane = (loop.side < 0 ? above : under) + LANE + wide / 2;
    if (loop.side < 0) above += wide + LANE;
    else under += wide + LANE;
  }
  above += above ? LANE : 0;
  under += under ? LANE : 0;
  const [low, high] = [above, height - under];
  for (const loop of loops) loop.lane = loop.side < 0 ? low - loop.lane : high + loop.lane;
  // Turning in the same gap, each further out is further on.
  const turns = new Map<string, number>();
  for (const loop of loops) {
    const wide = width[loop.band];
    for (const [end, place] of [["out", from[loop.band]], ["into", to[loop.band]]] as const) {
      const where = `${end} ${layer[place]} ${loop.side}`;
      const sum = turns.get(where) ?? 6;
      loop[end] = sum + wide / 2 + 4;
      turns.set(where, sum + wide + 5);
    }
  }

  /* ---- Where each band leaves and arrives, from the edge of its place ---- */
  const loopOf = new Map(loops.map((loop, index) => [loop.band, index]));
  const endsOf = (rank: ArrayLike<number>) => {
    const [outAt, inAt, leaves, arrives, gaps] = [new Float64Array(pieces.length), new Float64Array(pieces.length), new Float64Array(bands), new Float64Array(bands), new Float64Array(places)];
    for (let place = 0; place < places; place += 1)
      for (const [list, beside, end, spots, ends] of [[network.out[place], next[place], "b", outAt, leaves], [network.into[place], before[place], "a", inAt, arrives]] as const) {
        let at = 0;
        const round = list.filter((band) => loopOf.has(band)).map((band) => ({ band, order: loopOf.get(band)!, side: loops[loopOf.get(band)!].side }));
        const set = (band: number) => {
          const wide = amounts[band] * scale;
          ends[band] = at + wide / 2;
          at += wide;
        };
        // Those that go round over everything leave at the top, the innermost first; and those that go under, at the bottom.
        round.filter(({ side }) => side < 0).sort((one, other) => one.order - other.order).forEach(({ band }) => set(band));
        for (const piece of [...beside].sort((one, other) => rank[pieces[one][end]] - rank[pieces[other][end]] || one - other)) {
          set(pieces[piece].band);
          spots[piece] = ends[pieces[piece].band];
        }
        // What goes no further fades out before those that turn down and back, or they'd go over it.
        const last = round.filter(({ side }) => side > 0).sort((one, other) => other.order - one.order);
        const least = size[place] - last.reduce((sum, { band }) => sum + amounts[band] * scale, 0);
        if (least - at > 1e-6) [gaps[place], at] = [at, least];
        last.forEach(({ band }) => set(band));
      }
    for (let item = places; item < items; item += 1) {
      for (const piece of next[item]) outAt[piece] = size[item] / 2;
      for (const piece of before[item]) inAt[piece] = size[item] / 2;
    }
    return { outAt, inAt, leaves, arrives, gaps };
  };
  const ends = endsOf(rank);
  const { outAt, inAt } = ends;

  /* ---- As straight across as they can be ---- */
  const start = new Float64Array(items);
  const offsetsOf = (row: readonly number[]) => {
    let at = over[row[0]] ?? 0;
    return row.map((item, index) => {
      if (index) at += size[row[index - 1]] + airBetween(row[index - 1], item, scale);
      return at;
    });
  };
  const offsets = rows.map(offsetsOf);
  const spare = rows.map((row, at) => high - low - (row.length ? offsets[at][row.length - 1] + size[row[row.length - 1]] : 0));
  rows.forEach((row, at) => row.forEach((item, index) => (start[item] = low + offsets[at][index] + (spare[at] * (index + 0.5)) / row.length)));
  const wishes = (item: number, ways: number): Wish[] => {
    const all: Wish[] = [];
    // Where a hand has put it is where it is.
    const held = item < places ? put?.get(names[item]) : undefined;
    if (held !== undefined) return [{ at: held - size[item] / 2, weight: HELD }];
    if (ways & 1) for (const piece of before[item]) all.push({ at: start[pieces[piece].a] + outAt[piece] - inAt[piece], weight: (width[pieces[piece].band] + 0.2) * pieces[piece].weight });
    if (ways & 2) for (const piece of next[item]) all.push({ at: start[pieces[piece].b] + inAt[piece] - outAt[piece], weight: (width[pieces[piece].band] + 0.2) * pieces[piece].weight });
    return all;
  };
  const place = (at: number, ways: number, exact: boolean) => {
    const row = rows[at];
    const offset = offsets[at];
    const lost = (low + high) / 2;
    if (exact) {
      const places = pooled(row.length, offset, (index) => {
        const all = wishes(row[index], ways);
        if (!all.length) all.push({ at: start[row[index]], weight: 1e-3 });
        return all.map((wish) => ({ at: wish.at - offset[index], weight: wish.weight })).sort((one, other) => one.at - other.at);
      }, merged, median, low, low + spare[at]);
      row.forEach((item, index) => (start[item] = places[index]));
      return;
    }
    const places = pooled(row.length, offset, (index) => {
      // A breath towards the middle, so that nothing drifts.
      let [sum, weight] = [(lost - size[row[index]] / 2) * 0.05, 0.05];
      for (const wish of wishes(row[index], ways)) {
        sum += wish.at * wish.weight;
        weight += wish.weight;
      }
      return { sum: sum - offset[index] * weight, weight };
    }, (one, other) => ({ sum: one.sum + other.sum, weight: one.weight + other.weight }), ({ sum, weight }) => sum / weight, low, low + spare[at]);
    row.forEach((item, index) => (start[item] = places[index]));
  };
  for (let round = 0; round < 28; round += 1) {
    const exact = round > 17;
    // At first each only looks back, or only ahead, so that a wish goes all the way through. Then both.
    const both = round > 9;
    for (let at = 0; at < layers; at += 1) place(at, both || !at ? 3 : 1, exact);
    for (let at = layers - 1; at >= 0; at -= 1) place(at, both || at === layers - 1 ? 3 : 2, exact);
  }

  const made = (rows: readonly (readonly number[])[], start: Float64Array, { leaves, arrives, gaps }: ReturnType<typeof endsOf>): Plan => ({
    network, height, layers, layer, scale, width, loops, gaps,
    over: over.slice(0, places),
    start: start.slice(0, places),
    size: size.slice(0, places),
    leaves: leaves.map((at, band) => at + start[from[band]]),
    arrives: arrives.map((at, band) => at + start[to[band]]),
    ways: passes.map((through) => through.map((item) => start[item] + size[item] / 2)),
    // What has gone keeps its place beside those it stood with.
    memory: Array.from({ length: Math.max(layers, memory?.length ?? 0) }, (_, at) => {
      const now = (rows[at] ?? []).map((item) => names[item]);
      const here = new Set(now);
      let last = -1;
      for (const name of memory?.[at] ?? []) {
        if (here.has(name)) last = now.indexOf(name);
        else now.splice((last += 1), 0, name);
      }
      return now;
    }),
    get crossed() { return crossings(); },
    move(place, wanted, left = false) {
      const at = layer[place];
      // A hand past the edge asks for no more than one at it.
      const middle = between(wanted, low + over[place] + size[place] / 2, Math.max(low + over[place], high - size[place]) + size[place] / 2);
      const others = rows[at].filter((item) => item !== place);
      /** Where each of them would be by itself: a place where it is, and a band on a straight line between what's before it and after it. */
      const alone = others.map((item) => {
        if (item < places) return start[item] + size[item] / 2;
        const [from, to] = [pieces[before[item][0]], pieces[next[item][0]]];
        return (start[from.a] + outAt[before[item][0]] + start[to.b] + inAt[next[item][0]]) / 2;
      });
      let [spot, least, sum] = [0, 0, 0];
      others.forEach((item, index) => {
        sum += (alone[index] - middle) * (size[item] + 1);
        if (sum < least - 1e-9) [least, spot] = [sum, index + 1];
      });
      /** Everybody's place with it between two of them, and how far out of their way that has them all go: a wide band goes on straight until most of the place is past it. */
      const settle = (spot: number) => {
        const row = [...others.slice(0, spot), place, ...others.slice(spot)];
        const offset = offsetsOf(row);
        const spare = Math.max(0, high - low - offset[row.length - 1] - size[row[row.length - 1]]);
        const wants = row.map((item, index) => (item === place ? middle : alone[index > spot ? index - 1 : index]) - size[item] / 2);
        const at = pooled(row.length, offset, (index) => {
          const weight = row[index] === place ? HELD : 1 + size[row[index]];
          return { sum: (wants[index] - offset[index]) * weight, weight };
        }, (one, other) => ({ sum: one.sum + other.sum, weight: one.weight + other.weight }), ({ sum, weight }) => sum / weight, low, low + spare);
        // A band that's turned aside is turned back again as well. The places beside it make room and think nothing of it.
        return { row, at, cost: row.reduce((sum, item, index) => sum + Math.abs(at[index] - wants[index]) * (size[item] + 1) * (item >= places ? 2 : item === place ? (left ? HELD : 1) : 0.2), 0) };
      };
      let best = settle(spot);
      for (let other = Math.max(0, spot - 5); other <= Math.min(others.length, spot + 5); other += 1) {
        const next = other === spot ? best : settle(other);
        if (next.cost < best.cost - 1e-6) best = next;
      }
      const { row, at: settled } = best;
      const after = start.slice();
      row.forEach((item, index) => (after[item] = settled[index]));
      const all = rows.map((each, index) => (index === at ? row : each));
      const turned = new Int32Array(items);
      for (const each of all) each.forEach((item, index) => (turned[item] = index));
      return made(all, after, endsOf(turned));
    },
  });
  return made(rows, start, ends);
}
