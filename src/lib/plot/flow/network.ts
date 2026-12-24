/*
 * What flows from where to where, and the one question asked of it: of all
 * that goes through here, how much goes through there? Nothing in it knows how
 * it's drawn.
 */

export type FlowLink = { from: string; to: string; value: number };

export type Network = {
  /** The places, and which number each is. */
  readonly ids: readonly string[];
  readonly at: ReadonlyMap<string, number>;
  /** For each band, the places it joins and how much goes along it. */
  readonly from: Uint32Array;
  readonly to: Uint32Array;
  readonly value: Float64Array;
  /** Whether it goes back to somewhere it had been, so that it closes a loop. */
  readonly back: Uint8Array;
  /** For each place, the bands that come in and those that go out. */
  readonly into: readonly (readonly number[])[];
  readonly out: readonly (readonly number[])[];
  /** What comes in, what goes out, and the larger of the two: what a place comes to. */
  readonly came: Float64Array;
  readonly went: Float64Array;
  readonly size: Float64Array;
  /** The places, each after all those that flow into it but for the loops. */
  readonly order: readonly number[];
  /** All that begins here: what a share of the whole is a share of. */
  readonly whole: number;
  /** Which band goes from one place to another. */
  band: (from: string, to: string) => number;
};

/**
 * The bands that go back. Without any, a flow only goes on, and there's an
 * order in which every place comes after those it's fed by. Those left out are
 * the ones that carry least, and once a band has been the one that goes back it
 * stays that while the figures change, or a loop would turn round.
 */
function backwards(count: number, from: ArrayLike<number>, to: ArrayLike<number>, value: ArrayLike<number>, was: (band: number) => boolean): Uint8Array {
  const back = new Uint8Array(from.length);
  const out: number[][] = Array.from({ length: count }, () => []);
  const into: number[][] = Array.from({ length: count }, () => []);
  for (let band = 0; band < from.length; band += 1) {
    if (from[band] === to[band]) back[band] = 1;
    else {
      out[from[band]].push(band);
      into[to[band]].push(band);
    }
  }
  // Whatever isn't in a loop falls away from one end or the other.
  const outs = out.map((bands) => bands.length);
  const ins = into.map((bands) => bands.length);
  const gone = new Uint8Array(count);
  const falling: number[] = [];
  for (let place = 0; place < count; place += 1) if (!outs[place] || !ins[place]) falling.push(place);
  const drop = (place: number) => {
    if (gone[place]) return;
    gone[place] = 1;
    for (const band of out[place]) if (!gone[to[band]] && !--ins[to[band]]) falling.push(to[band]);
    for (const band of into[place]) if (!gone[from[band]] && !--outs[from[band]]) falling.push(from[band]);
  };
  while (falling.length) drop(falling.pop()!);
  const left = Array.from({ length: count }, (_, place) => place).filter((place) => !gone[place]);
  if (!left.length) return back;

  // Of those that are, whoever gives most and takes least goes first (Eades, Lin and Smyth).
  const weight = (band: number) => (Math.max(0, value[band]) + 1e-9) * (was(band) ? 0.4 : 1);
  const rank = new Int32Array(count).fill(-1);
  const waiting = new Set(left);
  const row: number[] = [];
  while (waiting.size) {
    let best = -1;
    let most = Number.NEGATIVE_INFINITY;
    for (const place of waiting) {
      let sum = 0;
      for (const band of out[place]) if (waiting.has(to[band])) sum += weight(band);
      for (const band of into[place]) if (waiting.has(from[band])) sum -= weight(band);
      if (sum > most) [best, most] = [place, sum];
    }
    waiting.delete(best);
    row.push(best);
  }
  // Then each goes to where in the row it turns least round, until nobody gains by it.
  for (let turn = 0, better = true; better && turn < 8; turn += 1) {
    better = false;
    for (const place of left) {
      const at = row.indexOf(place);
      let [spot, gain] = [at, 1e-9];
      for (const way of [-1, 1]) {
        let sum = 0;
        for (let index = at + way; index >= 0 && index < row.length; index += way) {
          for (const band of out[place]) if (to[band] === row[index]) sum -= way * weight(band);
          for (const band of into[place]) if (from[band] === row[index]) sum += way * weight(band);
          if (sum > gain) [spot, gain] = [index, sum];
        }
      }
      if (spot === at) continue;
      row.splice(spot, 0, ...row.splice(at, 1));
      better = true;
    }
  }
  row.forEach((place, index) => (rank[place] = index));
  const suspects: number[] = [];
  for (const place of left) for (const band of out[place]) if (rank[to[band]] >= 0 && rank[to[band]] < rank[place]) suspects.push(band);
  for (const band of suspects) back[band] = 1;
  // Some of them close no loop once the others are out.
  const reaches = (start: number, end: number) => {
    const seen = new Set([start]);
    for (const place of seen) {
      if (place === end) return true;
      for (const band of out[place]) if (!back[band]) seen.add(to[band]);
    }
    return false;
  };
  for (const band of suspects.sort((one, other) => weight(other) - weight(one) || one - other)) if (!reaches(to[band], from[band])) back[band] = 0;
  return back;
}

/** Puts links together. Two between the same places are one. `was` is what it was before, so that loops stay the same way round. */
export function networkOf(links: readonly FlowLink[], places: readonly string[] = [], was?: Network | null): Network {
  const at = new Map<string, number>();
  const ids: string[] = [];
  const place = (id: string) => {
    let known = at.get(id);
    if (known === undefined) {
      at.set(id, (known = ids.length));
      ids.push(id);
    }
    return known;
  };
  const used = new Set(links.flatMap((link) => [link.from, link.to]));
  for (const id of places) if (used.has(id)) place(id);
  const bands = new Map<string, number>();
  const [starts, ends, sums]: [number[], number[], number[]] = [[], [], []];
  for (const { from, to, value } of links) {
    // One that's no amount at all is left out, or it would take all the others with it.
    if (!(value >= 0 && value < Number.POSITIVE_INFINITY)) continue;
    const key = `${from}\n${to}`;
    const known = bands.get(key);
    if (known !== undefined) {
      sums[known] += value;
      continue;
    }
    bands.set(key, starts.length);
    starts.push(place(from));
    ends.push(place(to));
    sums.push(value);
  }
  const count = ids.length;
  const [from, to, value] = [Uint32Array.from(starts), Uint32Array.from(ends), Float64Array.from(sums)];
  const back = backwards(count, from, to, value, (band) => {
    const before = was?.band(ids[from[band]], ids[to[band]]) ?? -1;
    return before >= 0 && was!.back[before] === 1;
  });
  const into: number[][] = Array.from({ length: count }, () => []);
  const out: number[][] = Array.from({ length: count }, () => []);
  const [came, went] = [new Float64Array(count), new Float64Array(count)];
  const waits = new Uint32Array(count);
  for (let band = 0; band < from.length; band += 1) {
    out[from[band]].push(band);
    into[to[band]].push(band);
    went[from[band]] += value[band];
    came[to[band]] += value[band];
    if (!back[band]) waits[to[band]] += 1;
  }
  const order: number[] = [];
  for (let index = 0; index < count; index += 1) if (!waits[index]) order.push(index);
  for (const each of order) for (const band of out[each]) if (!back[band] && !--waits[to[band]]) order.push(to[band]);
  const made = { ids, at, from, to, value, back, into, out, came, went, size: came.map((sum, index) => Math.max(sum, went[index])), order, whole: 0, band: (one: string, other: string) => bands.get(`${one}\n${other}`) ?? -1 };
  return Object.assign(made, { whole: beginnings(made, value).reduce((sum, each) => sum + each, 0) });
}

/** Figures that were rounded don't quite add up. Less of a place than this comes from nowhere, or goes there. */
const ROUNDING = 0.004;

/** What begins at each place: as much more goes out of it as ever comes to it. */
export function beginnings({ into, out, back }: Pick<Network, "into" | "out" | "back">, amounts: ArrayLike<number>): Float64Array {
  const sum = (list: readonly number[]) => list.reduce((all, band) => all + amounts[band], 0);
  const begins = Float64Array.from(into, (list, place) => {
    const went = sum(out[place]);
    const more = went - sum(list);
    return more > went * ROUNDING ? more : 0;
  });
  // Where all of it only goes round, it has to begin somewhere.
  if (begins.every((each) => !each)) into.forEach((list, place) => list.every((band) => back[band]) && (begins[place] = sum(out[place])));
  return begins;
}

/** What's asked about: a place, one band, or whatever ends at a place it might have gone on from. */
export type Part = { place: number } | { band: number } | { end: number };

/** What comes to a place and goes no further. Nothing for where everything ends anyway. */
export function endAt(network: Network, amounts: ArrayLike<number>, place: number): number {
  if (!network.out[place].length) return 0;
  let [came, went] = [0, 0];
  for (const band of network.into[place]) came += amounts[band];
  for (const band of network.out[place]) went += amounts[band];
  return came - went > came * ROUNDING ? came - went : 0;
}
/** How much of these amounts a part has. */
export const amountIn = (network: Network, amounts: ArrayLike<number>, part: Part) => ("place" in part ? sizeAt(network, amounts, part.place) : "end" in part ? endAt(network, amounts, part.end) : amounts[part.band]);

/** With loops, what goes round comes by again, a little less each time. After this many it's past telling. */
const ROUNDS = 60;

/**
 * Of what each place has, the share that has been through a part of the
 * network, or with `ahead` the share that will go. A place gives out what it
 * has in the proportions it got it in, which is all anybody can know from the
 * bands alone.
 */
function shares(network: Network, amounts: ArrayLike<number>, part: Part, ahead: boolean): Float64Array {
  const { from, to, into, out, order, back } = network;
  const share = new Float64Array(network.ids.length);
  const [mine, theirs] = ahead ? [out, to] : [into, from];
  const [chosen, alone, end] = ["place" in part ? part.place : -1, "band" in part ? part.band : -1, "end" in part ? part.end : -1];
  // Nothing comes after an end.
  if (end >= 0 && !ahead) return share;
  if (chosen >= 0) share[chosen] = 1;
  const loops = back.includes(1);
  for (let round = 0; round < ROUNDS; round += 1) {
    let most = 0;
    for (let step = 0; step < order.length; step += 1) {
      const place = order[ahead ? order.length - 1 - step : step];
      if (place === chosen) continue;
      // Of all it has, and not only of what goes on: whoever stops here isn't going anywhere.
      const all = sizeAt(network, amounts, place);
      let some = place === end ? endAt(network, amounts, place) : 0;
      for (const band of mine[place]) some += amounts[band] * (band === alone ? 1 : share[theirs[band]]);
      const next = all > 0 ? some / all : 0;
      most = Math.max(most, Math.abs(next - share[place]));
      share[place] = next;
    }
    if (!loops || most < 1e-9) break;
  }
  return share;
}

/**
 * How much of each band goes through one part of the network: all the way back
 * to where it came from, and all the way on to where it ends up. Give it back
 * what it gave as the `amounts`, and it says what of that goes through another
 * part as well.
 */
export function through(network: Network, amounts: ArrayLike<number>, part: Part): Float64Array {
  const been = shares(network, amounts, part, false);
  const going = shares(network, amounts, part, true);
  const { from, to } = network;
  return Float64Array.from({ length: from.length }, (_, band) => ("band" in part && band === part.band ? amounts[band] : amounts[band] * (1 - (1 - been[from[band]]) * (1 - going[to[band]]))));
}

/** The same for several, one after another: what has gone through one isn't counted for the next. And what they come to together. */
export function throughEach(network: Network, amounts: ArrayLike<number>, parts: readonly Part[]): { each: Float64Array[]; sum: Float64Array; rest: Float64Array } {
  let rest = Float64Array.from(amounts);
  const sum = new Float64Array(rest.length);
  const each = parts.map((part) => {
    const mine = through(network, rest, part);
    rest = rest.map((value, band) => Math.max(0, value - mine[band]));
    mine.forEach((value, band) => (sum[band] += value));
    return mine;
  });
  return { each, sum, rest };
}

/** Of all that begins somewhere, how much ever comes through a part. Once each: what goes round and comes through again is still the same. */
export function everThrough(network: Network, amounts: ArrayLike<number>, part: Part): number {
  const going = shares(network, amounts, part, true);
  return beginnings(network, amounts).reduce((sum, begins, place) => sum + begins * going[place], 0);
}

/** What a place has when the bands carry so much: the larger of what comes and what goes. */
export function sizeAt(network: Network, amounts: ArrayLike<number>, place: number): number {
  let [came, went] = [0, 0];
  for (const band of network.into[place]) came += amounts[band];
  for (const band of network.out[place]) went += amounts[band];
  return Math.max(came, went);
}

/**
 * What each band is made of, by where it began, or with `ahead` by where it
 * will end. `kinds` says which kind each beginning is, up to `count` of them.
 * Gives `count` shares for each band, one after another.
 */
export function blendOf(network: Network, amounts: ArrayLike<number>, kinds: ArrayLike<number>, count: number, ahead = false): Float32Array {
  const { from, to, into, out, order, back } = network;
  const [mine, theirs] = ahead ? [out, to] : [into, from];
  const made = new Float32Array(network.ids.length * count);
  const loops = back.includes(1);
  for (let round = 0; round < (loops ? ROUNDS / 3 : 1); round += 1) {
    for (let step = 0; step < order.length; step += 1) {
      const place = order[ahead ? order.length - 1 - step : step];
      const [start, sums] = [place * count, new Float64Array(count)];
      let [all, told] = [sizeAt(network, amounts, place), 0];
      for (const band of mine[place]) {
        if (!(amounts[band] > 0)) continue;
        const other = theirs[band] * count;
        let known = 0;
        for (let kind = 0; kind < count; kind += 1) known += made[other + kind];
        // Round a loop for the first time, nobody knows yet what's coming back.
        if (!known) {
          all -= amounts[band];
          continue;
        }
        told += amounts[band];
        for (let kind = 0; kind < count; kind += 1) sums[kind] += amounts[band] * made[other + kind];
      }
      // What begins here, or goes no further, is its own.
      sums[kinds[place]] += told ? Math.max(0, all - told) : 1;
      for (let kind = 0; kind < count; kind += 1) made[start + kind] = sums[kind] / (told ? Math.max(all, told) : 1);
    }
  }
  const blend = new Float32Array(from.length * count);
  const near = ahead ? to : from;
  for (let band = 0; band < from.length; band += 1) for (let kind = 0; kind < count; kind += 1) blend[band * count + kind] = made[near[band] * count + kind];
  return blend;
}

export type Group = { id: string; members: string[] };
/**
 * Puts places together as one: links between two of the same group vanish into
 * it, and those to the same place outside add up.
 */
export function gathered(links: readonly FlowLink[], groups: readonly Group[]): FlowLink[] {
  if (!groups.length) return [...links];
  const into = new Map(groups.flatMap(({ id, members }) => members.map((member) => [member, id] as const)));
  const sums = new Map<string, FlowLink>();
  for (const { from, to, value } of links) {
    const [a, b] = [into.get(from) ?? from, into.get(to) ?? to];
    if (a === b && from !== to) continue;
    const key = `${a}\n${b}`;
    const known = sums.get(key);
    if (known) known.value += value;
    else sums.set(key, { from: a, to: b, value });
  }
  return [...sums.values()];
}

/**
 * Those too small to be read one by one, together: in each layer and of each
 * sort (where things begin, end or pass), if there are at least three of them.
 */
export function smallOnes(network: Network, layers: ArrayLike<number>, least: number, never: (id: string) => boolean): Group[] {
  const found = new Map<string, string[]>();
  network.ids.forEach((id, place) => {
    if (network.size[place] >= least * network.whole || never(id)) return;
    const sort = !network.into[place].length ? "begin" : !network.out[place].length ? "end" : "pass";
    const key = `other ${sort} ${layers[place]}`;
    found.set(key, [...(found.get(key) ?? []), id]);
  });
  return [...found].filter(([, members]) => members.length > 2).map(([id, members]) => ({ id, members }));
}
