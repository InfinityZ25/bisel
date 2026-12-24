import { askMove } from "../frame.js";

/*
 * A quarter of a million things in columns, and filters on any of them. What
 * passes is kept counted for every chart at once: when an edge of a filter
 * moves, only the things it has passed over are looked at, so it costs what
 * the hand has moved and not what there is.
 */

/** Kinds of something: for each thing, which of the names it has. */
export type Kinds = { values: ArrayLike<number>; names: readonly string[] };
/** The things by column, each as long as the others. NaN where it isn't known: that passes no filter. */
export type Table = Readonly<Record<string, ArrayLike<number> | Kinds>>;
/** What passes: a stretch, `to` not included; only these of the kinds, by their places among the names; or whichever things have a 1, under any name that's no column's. A list like that is made anew for every change. */
export type Filter = Plain | { these: Uint8Array };
type Plain = { from: number; to: number } | { only: readonly number[] };

export type CrossColumn = { values: ArrayLike<number>; names: readonly string[] | null; /** The least and the most there is of it. */ low: number; high: number };

export type TallySpec = {
  /** For each thing, which place it's counted in. What's at `size` or past it isn't counted. */
  places: Uint16Array;
  size: number;
  /** The filters it doesn't heed: a chart shows what its own leaves out as well. */
  ignoring?: readonly string[];
  /** A column that's added up in each place, for an average. What has no figure there isn't counted either. */
  sum?: string;
};
/** Counts that are kept as the filters change. */
export type Tally = {
  /** How many of those that pass are in each place. Only good until the next filter: ask again. */
  readonly counts: Int32Array;
  readonly sums: Float64Array;
  /** The same with no filter at all. */
  readonly whole: { counts: Int32Array; sums: Float64Array };
  /** Another number once there are other counts: the same one says that nothing has to be drawn again. */
  readonly edition: number;
  stop: () => void;
};

export type Crossfilter = {
  /** How many there are, and how many pass every filter. */
  readonly count: number;
  readonly left: number;
  /** What's filtered now, by the name of the column. */
  readonly filters: ReadonlyMap<string, Filter>;
  /** Sets a filter, or lifts it with null. However often it's asked in a frame, it's worked out once. */
  filter: (column: string, filter: Filter | null) => void;
  /** Lifts them all. */
  clear: () => void;
  /** The average of a column over what passes. */
  average: (column: string) => number;
  /** How much of what passes would pass this too, from 0 to 1. */
  share: (column: string, filter: { from: number; to: number } | { only: readonly number[] }) => number;
  column: (name: string) => CrossColumn;
  /** Counts for a chart of your own. */
  tally: (spec: TallySpec) => Tally;
  /** For each thing, a bit for every filter it fails: 0 passes all. `bit` says which is whose. */
  readonly failed: Uint16Array;
  bit: (column: string) => number;
  /** Whether a hand is on one of the filters. Then all follow at once, and glide when it's a button. */
  held: boolean;
  subscribe: (listener: () => void) => () => void;
};

/** Stretches of an order, one after the other: from, to, from, to. */
type Spans = number[];

/** As many steps as there are between the least and the most of a column. The last is for what has no figure. */
const STEPS = 0xfffffffe;

/** Things sorted by a column without comparing them, sixteen bits at a time. */
function sorted(keys: Uint32Array): Uint32Array {
  const count = keys.length;
  let from = new Uint32Array(count);
  for (let index = 0; index < count; index += 1) from[index] = index;
  let to = new Uint32Array(count);
  for (const shift of [0, 16]) {
    const starts = new Uint32Array(65537);
    for (let index = 0; index < count; index += 1) starts[((keys[index] >>> shift) & 0xffff) + 1] += 1;
    for (let digit = 0; digit < 65536; digit += 1) starts[digit + 1] += starts[digit];
    for (let index = 0; index < count; index += 1) {
      const thing = from[index];
      to[starts[(keys[thing] >>> shift) & 0xffff]++] = thing;
    }
    [from, to] = [to, from];
  }
  return from;
}

type Sorted = { order: Uint32Array; /** The first of them that isn't under a value. */ first: (value: number) => number };

function sortColumn(values: ArrayLike<number>, low: number, high: number): Sorted {
  const count = values.length;
  const keys = new Uint32Array(count);
  const per = STEPS / (high - low || 1);
  let known = 0;
  for (let index = 0; index < count; index += 1) {
    const value = values[index];
    if (value !== value) keys[index] = STEPS + 1;
    else {
      keys[index] = Math.max(0, Math.min(STEPS, (value - low) * per));
      known += 1;
    }
  }
  const order = sorted(keys);
  return {
    order,
    first(value) {
      if (value <= low) return 0;
      if (value > high) return known;
      const key = Math.floor((value - low) * per);
      let [from, to] = [0, known];
      while (from < to) {
        const middle = (from + to) >> 1;
        if (keys[order[middle]] < key) from = middle + 1;
        else to = middle;
      }
      return from;
    },
  };
}

/** Where one list of stretches passes and the other doesn't, `on` for what passes now and didn't. */
export function differ(old: Spans, next: Spans): { from: number; to: number; on: boolean }[] {
  const changes: { from: number; to: number; on: boolean }[] = [];
  let [i, j, was, is, at] = [0, 0, false, false, 0];
  while (i < old.length || j < next.length) {
    const edge = Math.min(old[i] ?? Infinity, next[j] ?? Infinity);
    if (was !== is && edge > at) changes.push({ from: at, to: edge, on: is });
    while (old[i] === edge) {
      was = !was;
      i += 1;
    }
    while (next[j] === edge) {
      is = !is;
      j += 1;
    }
    at = edge;
  }
  return changes;
}

/*
 * The five loops everything passes through. Each is given the same kinds of
 * lists every time, so the browser makes one quick program of it.
 */
function among(order: Uint32Array, from: number, to: number, failed: Uint16Array, heeds: number, found: Uint32Array): number {
  let last = 0;
  for (let index = from; index < to; index += 1) {
    const thing = order[index];
    // Written down either way, and gone over again when it isn't one: quicker than to guess which it will be.
    found[last] = thing;
    last += Number((failed[thing] & heeds) === 0);
  }
  return last;
}
function count(things: Uint32Array, from: number, to: number, places: Uint16Array, counts: Int32Array, by: number) {
  for (let index = from; index < to; index += 1) counts[places[things[index]]] += by;
}
function weigh(things: Uint32Array, from: number, to: number, places: Uint16Array, counts: Int32Array, sums: Float64Array, weights: Float32Array, by: number) {
  for (let index = from; index < to; index += 1) {
    const thing = things[index];
    const place = places[thing];
    counts[place] += by;
    sums[place] += by * weights[thing];
  }
}
function countAll(failed: Uint16Array, heeds: number, places: Uint16Array, counts: Int32Array) {
  counts.fill(0);
  for (let thing = 0; thing < places.length; thing += 1) if ((failed[thing] & heeds) === 0) counts[places[thing]] += 1;
}
function weighAll(failed: Uint16Array, heeds: number, places: Uint16Array, counts: Int32Array, sums: Float64Array, weights: Float32Array) {
  counts.fill(0);
  sums.fill(0);
  for (let thing = 0; thing < places.length; thing += 1) {
    if ((failed[thing] & heeds) !== 0) continue;
    const place = places[thing];
    counts[place] += 1;
    sums[place] += weights[thing];
  }
}

type Kept = { places: Uint16Array; counts: Int32Array; sums: Float64Array; weights: Float32Array | null; /** The bits it heeds. */ heeds: number; /** How often it has been brought up to date since anybody read it. */ unread: number; stale: boolean; edition: number };

export function createCrossfilter(table: Table, ask: (work: () => void) => unknown = askMove): Crossfilter {
  const columns = new Map<string, CrossColumn>();
  const length = Math.min(...Object.values(table).map((column) => ("names" in column ? column.values.length : column.length)));
  const many = Number.isFinite(length) ? length : 0;
  const failed = new Uint16Array(many);
  const bits = new Map<string, number>();
  const sorts = new Map<string, Sorted>();
  const spans = new Map<string, Spans>();
  const lists = new Map<string, Uint8Array>();
  let list: Uint32Array | undefined;
  let found: Uint32Array | undefined;
  const filters = new Map<string, Filter>();
  /** What has been asked for and isn't worked out yet. */
  const waiting = new Set<string>();
  const tallies = new Set<Kept>();
  const listeners = new Set<() => void>();
  const averages = new Map<string, Tally>();
  const shares = new Map<string, { filter: string; tally: Tally }>();
  let left = many;
  let asked = false;

  const column = (name: string): CrossColumn => {
    const known = columns.get(name);
    if (known) return known;
    if (!(name in table)) throw new Error(`There's no column called "${name}". There are ${Object.keys(table).join(", ")}.`);
    const given = table[name];
    const [values, names] = "names" in given ? [given.values, given.names] : [given, null];
    let [low, high] = names ? [0, Math.max(0, names.length - 1)] : [Infinity, -Infinity];
    if (!names)
      for (let index = 0; index < many; index += 1) {
        const value = values[index];
        if (value < low) low = value;
        if (value > high) high = value;
      }
    const made = { values, names, low: low <= high ? low : 0, high: low <= high ? high : 1 };
    columns.set(name, made);
    return made;
  };
  const bit = (name: string, isList = false) => {
    let one = bits.get(name);
    if (one === undefined) {
      if (!isList) column(name);
      if (bits.size === 16) throw new Error("Sixteen columns can be filtered at once, and no more.");
      bits.set(name, (one = 1 << bits.size));
    }
    return one;
  };
  const sortOf = (name: string) => {
    let one = sorts.get(name);
    if (!one) {
      const { values, low, high } = column(name);
      sorts.set(name, (one = sortColumn(values, low, high)));
    }
    return one;
  };
  const spansOf = (name: string, filter: Plain | null): Spans => {
    if (!filter) return many ? [0, many] : [];
    const { first } = sortOf(name);
    if (!("only" in filter)) {
      const [from, to] = [first(filter.from), first(filter.to)];
      return from < to ? [from, to] : [];
    }
    const found: Spans = [];
    for (const kind of [...new Set(filter.only)].sort((one, other) => one - other)) {
      const [from, to] = [first(kind), first(kind + 1)];
      if (from >= to) continue;
      // Next to each other, they're one stretch.
      if (found.at(-1) === from) found[found.length - 1] = to;
      else found.push(from, to);
    }
    return found;
  };
  const recount = (kept: Kept) => {
    kept.stale = false;
    if (kept.weights) weighAll(failed, kept.heeds, kept.places, kept.counts, kept.sums, kept.weights);
    else countAll(failed, kept.heeds, kept.places, kept.counts);
  };

  /** The things that a filter lets through and didn't, and the other way round: stretches of an order. */
  const changesOf = (name: string): { order: Uint32Array; changes: ReturnType<typeof differ> } => {
    const filter = filters.get(name) ?? null;
    if (filter ? "these" in filter : lists.has(name)) {
      const next = filter ? (filter as { these: Uint8Array }).these : null;
      const old = lists.get(name) ?? null;
      if (next) lists.set(name, next);
      else lists.delete(name);
      // Those that come from the front, and those that go from the back.
      list ??= new Uint32Array(many);
      let [on, off] = [0, many];
      for (let thing = 0; thing < many; thing += 1) {
        const was = old ? old[thing] : 1;
        const is = next ? next[thing] : 1;
        if (was === is) continue;
        if (is) list[on++] = thing;
        else list[--off] = thing;
      }
      return { order: list, changes: [{ from: 0, to: on, on: true }, { from: off, to: many, on: false }].filter(({ from, to }) => to > from) };
    }
    const next = spansOf(name, filter as Plain | null);
    const changes = differ(spans.get(name) ?? (many ? [0, many] : []), next);
    spans.set(name, next);
    return { order: changes.length ? sortOf(name).order : new Uint32Array(0), changes };
  };

  /** Brings everything up to date with what has been asked for. */
  const settle = () => {
    if (!waiting.size) return false;
    // Only what's set keeps anything back, and what's being lifted just now.
    const set = [...filters.keys(), ...waiting].reduce((all, name) => all | bit(name), 0);
    for (const name of waiting) {
      const own = bit(name);
      const { order, changes } = changesOf(name);
      if (!changes.length) continue;
      const moved = changes.reduce((sum, { from, to }) => sum + to - from, 0);
      const alike = new Map<number, Kept[]>();
      for (const kept of tallies) {
        if ((kept.heeds & own) === 0) continue;
        kept.edition += 1;
        if (kept.stale) continue;
        // Nobody has looked for a while: a chart that's out of view. It's counted when someone does. And past a half it's quicker from the start.
        if (kept.unread > 4 || moved * 2 > many) {
          kept.stale = true;
          continue;
        }
        const heeds = kept.heeds & set & ~own;
        if (!alike.get(heeds)?.push(kept)) alike.set(heeds, [kept]);
      }
      const others = set & ~own;
      for (const { from, to, on } of changes) {
        // Most charts heed the same, so who's still in for them is looked up once.
        for (const [heeds, all] of alike) {
          const [things, first, last] = heeds ? [(found ??= new Uint32Array(many)), 0, among(order, from, to, failed, heeds, found)] : [order, from, to];
          for (const { places, counts, sums, weights } of all)
            if (weights) weigh(things, first, last, places, counts, sums, weights, on ? 1 : -1);
            else count(things, first, last, places, counts, on ? 1 : -1);
        }
        for (let index = from; index < to; index += 1) {
          const thing = order[index];
          if ((failed[thing] & others) === 0) left += on ? 1 : -1;
          failed[thing] ^= own;
        }
      }
    }
    waiting.clear();
    for (const kept of tallies) kept.unread += 1;
    return true;
  };
  const apply = () => {
    asked = false;
    settle();
    listeners.forEach((listener) => listener());
  };
  const change = () => {
    if (asked) return;
    asked = true;
    ask(apply);
  };

  let held = false;
  const self: Crossfilter = {
    count: many,
    get held() { return held; },
    set held(next) {
      if (next === held) return;
      held = next;
      // What waits for the hand to let go hears of it, though the filter was there already.
      change();
    },
    get left() {
      settle();
      return left;
    },
    filters,
    get failed() {
      settle();
      return failed;
    },
    column,
    bit: (name) => bit(name),
    filter(name, filter) {
      if (filter) {
        bit(name, "these" in filter);
        filters.set(name, filter);
      } else if (!filters.delete(name)) {
        if (!bits.has(name)) column(name);
        return;
      }
      waiting.add(name);
      change();
    },
    clear() {
      if (!filters.size) return;
      for (const name of filters.keys()) waiting.add(name);
      filters.clear();
      change();
    },
    average(name) {
      let tally = averages.get(name);
      if (!tally) averages.set(name, (tally = self.tally({ places: new Uint16Array(many), size: 1, sum: name })));
      return tally.sums[0] / tally.counts[0];
    },
    share(name, filter) {
      const key = JSON.stringify(filter);
      let known = shares.get(`${name} ${key}`);
      if (!known) {
        const { values } = column(name);
        const only = "only" in filter ? new Set(filter.only) : null;
        const passes = (value: number) => (only ? only.has(value) : value >= (filter as { from: number }).from && value < (filter as { to: number }).to);
        const places = new Uint16Array(many);
        for (let index = 0; index < many; index += 1) places[index] = passes(values[index]) ? 1 : 0;
        shares.set(`${name} ${key}`, (known = { filter: key, tally: self.tally({ places, size: 2 }) }));
      }
      const { counts } = known.tally;
      return counts[1] / (counts[0] + counts[1]);
    },
    tally({ places, size, ignoring = [], sum }) {
      let weights: Float32Array | null = null;
      let inPlaces = places;
      if (sum !== undefined) {
        const { values } = column(sum);
        weights = values instanceof Float32Array ? values : Float32Array.from(values);
        for (let index = 0; index < many; index += 1)
          if (weights[index] !== weights[index]) {
            if (inPlaces === places) inPlaces = places.slice();
            if (weights === values) weights = weights.slice();
            inPlaces[index] = size;
            weights[index] = 0;
          }
      }
      if (inPlaces.some((place) => place > size)) inPlaces = inPlaces.map((place) => Math.min(place, size));
      const made = (): Pick<Kept, "counts" | "sums"> => ({ counts: new Int32Array(size + 1), sums: new Float64Array(weights ? size + 1 : 0) });
      const kept: Kept = { places: inPlaces, weights, heeds: 0xffff & ~ignoring.reduce((all, name) => all | bit(name), 0), unread: 0, stale: true, edition: 0, ...made() };
      tallies.add(kept);
      const upToDate = () => {
        settle();
        if (kept.stale) recount(kept);
        kept.unread = 0;
      };
      let whole: { counts: Int32Array; sums: Float64Array } | undefined;
      return {
        get counts() {
          upToDate();
          return kept.counts;
        },
        get sums() {
          upToDate();
          return kept.sums;
        },
        get whole() {
          if (!whole) {
            const all: Kept = { ...kept, ...made(), heeds: 0 };
            recount(all);
            whole = { counts: all.counts, sums: all.sums };
          }
          return whole;
        },
        get edition() {
          settle();
          return kept.edition;
        },
        stop: () => void tallies.delete(kept),
      };
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
  return self;
}
