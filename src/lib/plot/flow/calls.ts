/*
 * Time spent inside time: what called what, and for how long. A profile of
 * tens of thousands of calls in columns of figures, so that going over all of
 * them is a fraction of a millisecond, and what they come to by name.
 */

/** A call with those it made in it. */
export type FlameCall = {
  name: string;
  length: number;
  /** When it began. Without it, when the one before it ended. */
  start?: number;
  /** What it's a part of: which file, which layer. It gives it its colour. */
  kind?: string;
  children?: readonly FlameCall[];
};
/** The same for a large profile, one figure for each call in each column. In any order. */
export type FlameColumns = {
  names: readonly string[];
  /** For each name, what it's a part of. */
  kinds?: readonly string[];
  /** Which of the names it is. */
  name: ArrayLike<number>;
  start: ArrayLike<number>;
  length: ArrayLike<number>;
  /** How many are around it. */
  depth: ArrayLike<number>;
};

export type Profile = {
  readonly names: readonly string[];
  /** The kinds there are, the one with most time of its own first. */
  readonly kinds: readonly string[];
  /** For each name, which of the kinds. -1 when nobody said. */
  readonly kindOf: Int16Array;
  readonly name: Uint32Array;
  readonly start: Float64Array;
  readonly end: Float64Array;
  readonly depth: Uint16Array;
  /** Who called it, or -1. */
  readonly parent: Int32Array;
  /** What's left of its time without those it called. */
  readonly self: Float64Array;
  /** How many calls it stands for. */
  readonly times: Uint32Array;
  /** 1 for one that isn't inside another of the same name: only those are added, or a function that calls itself would be counted twice. */
  readonly outer: Uint8Array;
  /** Those of each depth, in the order they were made. */
  readonly rows: readonly Uint32Array[];
  /** From the first to the last of it. */
  readonly from: number;
  readonly to: number;
};

function columnsOf(calls: readonly FlameCall[]): FlameColumns {
  const known = new Map<string, number>();
  const [names, kinds, name, start, length, depth]: [string[], string[], number[], number[], number[], number[]] = [[], [], [], [], [], []];
  const add = (call: FlameCall, at: number, level: number): number => {
    const key = `${call.kind ?? ""}\n${call.name}`;
    let index = known.get(key);
    if (index === undefined) {
      known.set(key, (index = names.length));
      names.push(call.name);
      kinds.push(call.kind ?? "");
    }
    const began = Number.isFinite(call.start) ? call.start! : at;
    name.push(index);
    start.push(began);
    length.push(call.length);
    depth.push(level);
    let next = began;
    for (const child of call.children ?? []) next = add(child, next, level + 1);
    return Number.isFinite(call.length) ? began + Math.max(0, call.length) : next;
  };
  let at = 0;
  for (const call of calls) at = add(call, at, 0);
  return { names, kinds, name, start, length, depth };
}

const isColumns = (calls: readonly FlameCall[] | FlameColumns): calls is FlameColumns => "depth" in calls;

/** What has no moment or no length that's a figure isn't a call, and one that's shorter than nothing has no length. Whatever was made in it is still there. */
export function profileOf(calls: readonly FlameCall[] | FlameColumns): Profile {
  const given = isColumns(calls) ? calls : columnsOf(calls);
  const whole = (index: number) => Number.isFinite(given.start[index]) && Number.isFinite(given.length[index]);
  let count = given.name.length;
  let order: Uint32Array | null = null;
  for (let index = 0; index < count; index += 1)
    if (!whole(index)) {
      order = Uint32Array.from({ length: count }, (_, at) => at).filter(whole);
      count = order.length;
      break;
    }
  // Whoever comes first, and of two that begin together whoever's around the other.
  const before = (one: number, other: number) => given.start[one] - given.start[other] || given.depth[one] - given.depth[other] || one - other;
  if (order) order.sort(before);
  else
    for (let index = 1; index < count; index += 1)
      if (before(index - 1, index) > 0) {
        order = Uint32Array.from({ length: count }, (_, at) => at).sort(before);
        break;
      }
  const pick = <List extends Uint32Array | Float64Array | Uint16Array>(list: List, from: ArrayLike<number>) => {
    for (let index = 0; index < count; index += 1) list[index] = from[order ? order[index] : index];
    return list;
  };
  const [name, start, end, depth] = [pick(new Uint32Array(count), given.name), pick(new Float64Array(count), given.start), pick(new Float64Array(count), given.length), pick(new Uint16Array(count), given.depth)];
  for (let index = 0; index < count; index += 1) end[index] = start[index] + Math.max(0, end[index]);
  return finished(given.names, given.kinds, { name, start, end, depth });
}

function finished(names: readonly string[], kindNames: readonly string[] | undefined, { name, start, end, depth, times, self }: { name: Uint32Array; start: Float64Array; end: Float64Array; depth: Uint16Array; times?: Uint32Array; self?: Float64Array }): Profile {
  const count = name.length;
  const [parent, outer] = [new Int32Array(count).fill(-1), new Uint8Array(count)];
  const own = self ?? new Float64Array(count);
  const levels: number[] = [];
  const open = new Uint32Array(names.length);
  const stack: number[] = [];
  let [from, to] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
  for (let index = 0; index < count; index += 1) {
    // By how deep they are and not by how many: one between them may be missing.
    while (stack.length && depth[stack[stack.length - 1]] >= depth[index]) open[name[stack.pop()!]] -= 1;
    if (stack.length) parent[index] = stack[stack.length - 1];
    outer[index] = open[name[index]] ? 0 : 1;
    open[name[index]] += 1;
    stack.push(index);
    if (!self) {
      own[index] += end[index] - start[index];
      if (parent[index] >= 0) own[parent[index]] -= end[index] - start[index];
    }
    levels[depth[index]] = (levels[depth[index]] ?? 0) + 1;
    from = Math.min(from, start[index]);
    to = Math.max(to, end[index]);
  }
  const rows = Array.from(levels, (size) => new Uint32Array(size ?? 0));
  const filled = new Uint32Array(levels.length);
  for (let index = 0; index < count; index += 1) rows[depth[index]][filled[depth[index]]++] = index;
  // The kinds by how much of the time is their own, so the first colours go to those that matter.
  const sums = new Map<string, number>();
  if (kindNames) for (let index = 0; index < count; index += 1) if (kindNames[name[index]]) sums.set(kindNames[name[index]], (sums.get(kindNames[name[index]]) ?? 0) + own[index]);
  const kinds = [...sums].sort((one, other) => other[1] - one[1]).map(([kind]) => kind);
  const at = new Map(kinds.map((kind, index) => [kind, index]));
  return { names, kinds, kindOf: Int16Array.from(names, (_, index) => at.get(kindNames?.[index] ?? "") ?? -1), name, start, end, depth, parent, self: own, times: times ?? new Uint32Array(count).fill(1), outer, rows, from: count ? from : 0, to: count ? (to > from ? to : from + 1) : 1 };
}

export type Merged = {
  profile: Profile;
  /** For each call as it was made, which of those it has become a part of, or -1, and where in it. */
  into: Int32Array;
  slot: Float64Array;
};
/**
 * The same way down, however often it was gone, as one: who called what comes
 * to how much. The longest first. Every call has a place in it as wide as it
 * was, so each can be followed there. With `begins` only what's in some of the
 * calls, and those are the first row.
 */
export function mergedOf(profile: Profile, begins?: (call: number) => boolean): Merged {
  const { name, start, end, depth, parent, self, names, kinds, kindOf } = profile;
  const count = name.length;
  const into = new Int32Array(count).fill(-1);
  const known = new Map<number, number>();
  const nodes: { name: number; parent: number; total: number; self: number; times: number; depth: number; kids: number[] }[] = [];
  const roots: number[] = [];
  for (let index = 0; index < count; index += 1) {
    const above = parent[index] < 0 ? -1 : into[parent[index]];
    if (begins && above < 0 && !begins(index)) continue;
    const key = (above + 1) * names.length + name[index];
    let node = known.get(key);
    if (node === undefined) {
      known.set(key, (node = nodes.length));
      nodes.push({ name: name[index], parent: above, total: 0, self: 0, times: 0, depth: !begins ? depth[index] : above < 0 ? 0 : nodes[above].depth + 1, kids: [] });
      (above < 0 ? roots : nodes[above].kids).push(node);
    }
    nodes[node].total += end[index] - start[index];
    nodes[node].self += self[index];
    nodes[node].times += 1;
    into[index] = node;
  }
  const place = new Uint32Array(nodes.length);
  const size = nodes.length;
  const [ids, starts, ends, depths, times, own] = [new Uint32Array(size), new Float64Array(size), new Float64Array(size), new Uint16Array(size), new Uint32Array(size), new Float64Array(size)];
  let next = 0;
  // One after another, each before what's in it. A way down can be long, so it isn't walked by calling.
  const waiting: { node: number; at: number }[] = [];
  const line = (list: number[], at: number) => {
    const all = list.sort((one, other) => nodes[other].total - nodes[one].total || one - other).map((node) => {
      const mine = { node, at };
      at += nodes[node].total;
      return mine;
    });
    for (let index = all.length - 1; index >= 0; index -= 1) waiting.push(all[index]);
  };
  line(roots, profile.from);
  while (waiting.length) {
    const { node, at } = waiting.pop()!;
    const { name, total, self, times: often, depth, kids } = nodes[node];
    place[node] = next;
    ids[next] = name;
    starts[next] = at;
    ends[next] = at + total;
    depths[next] = depth;
    times[next] = often;
    own[next] = self;
    next += 1;
    line(kids, at);
  }
  const slot = new Float64Array(count);
  const taken = new Float64Array(size);
  for (let index = 0; index < count; index += 1) {
    if (into[index] < 0) continue;
    const mine = (into[index] = place[into[index]]);
    slot[index] = starts[mine] + taken[mine];
    taken[mine] += end[index] - start[index];
  }
  const made = finished(names, undefined, { name: ids, start: starts, end: ends, depth: depths, times, self: own });
  return { profile: { ...made, kinds, kindOf, from: profile.from, to: profile.to }, into, slot };
}

export type Sum = { name: number; /** Its own time, and with what it called. */ self: number; total: number; times: number };
/** What each name comes to between two moments, the one with most time of its own first. */
export function sumsOf({ names, name, start, end, parent, outer, times }: Profile, from: number, to: number): Sum[] {
  const all = names.map((_, name): Sum => ({ name, self: 0, total: 0, times: 0 }));
  for (let index = 0; index < name.length; index += 1) {
    const here = Math.min(end[index], to) - Math.max(start[index], from);
    if (!(here > 0) && !(start[index] === end[index] && start[index] >= from && start[index] <= to)) continue;
    const mine = all[name[index]];
    mine.self += here;
    mine.times += times[index];
    if (outer[index]) mine.total += here;
    if (parent[index] >= 0) all[name[parent[index]]].self -= here;
  }
  return all.filter((sum) => sum.times > 0).sort((one, other) => other.self - one.self || other.total - one.total);
}

/** What some of the names come to together: one inside another of them isn't counted again. */
export function foundOf({ name, start, end, parent, times }: Profile, match: ArrayLike<number>): { time: number; times: number } {
  const inside = new Uint8Array(name.length);
  let [time, all] = [0, 0];
  for (let index = 0; index < name.length; index += 1) {
    const around = parent[index] >= 0 && inside[parent[index]] === 1;
    if (match[name[index]]) {
      all += times[index];
      if (!around) time += end[index] - start[index];
    }
    inside[index] = around || match[name[index]] ? 1 : 0;
  }
  return { time, times: all };
}

/** Pieces of the calls as they were made, each with its place somewhere else. One that called what it's about in several ways is in several of them. */
export type Pieces = { call: Uint32Array; start: Float64Array; long: Float64Array; row: Uint16Array };
export type Callers = {
  name: number;
  /** All the time it took, with what it called, and how often it was made. */
  time: number;
  times: number;
  /** So much of its time is one of the time it's drawn in: as wide as everything was. */
  stretch: number;
  /** It stands in this row. Over it are those who called it, one step further away in each, and under it those it called. */
  row: number;
  /** The same as columns. `parent` is the one a step nearer to it. */
  profile: Profile;
  /** Itself and what it called, as if there were nothing else. */
  under: Profile;
  pieces: Pieces;
};
/**
 * Who calls a name, and who calls those, each as wide as the time it took on
 * their account, and what it calls itself under it. A call inside another of the
 * same name is that one's own doing and has no caller. null when it took no time.
 */
export function callersOf(profile: Profile, about: number): Callers | null {
  const { names, kinds, kindOf, name, start, end, parent, outer, from, to } = profile;
  const mine: number[] = [];
  let time = 0;
  for (let call = 0; call < name.length; call += 1)
    if (name[call] === about && outer[call]) {
      mine.push(call);
      time += end[call] - start[call];
    }
  if (!(time > 0)) return null;
  const stretch = time / (to - from);

  type Node = { name: number; below: number; total: number; times: number; level: number; outer: boolean; kids: number[]; start: number; /** The last call that's in it, and the piece of that. */ call: number; piece: number };
  const nodes: Node[] = [];
  const [known, first] = [new Map<number, number>(), [] as number[]];
  const made: { call: number; node: number; at: number; long: number }[] = [];
  let row = 0;
  for (const call of mine) {
    const long = end[call] - start[call];
    let [below, level] = [-1, 1];
    for (let at = parent[call]; at >= 0; at = parent[at], level += 1) {
      const key = (below + 1) * names.length + name[at];
      let node = known.get(key);
      if (node === undefined) {
        known.set(key, (node = nodes.length));
        let twin = false;
        for (let other = below; other >= 0 && !twin; other = nodes[other].below) twin = nodes[other].name === name[at];
        nodes.push({ name: name[at], below, total: 0, times: 0, level, outer: !twin, kids: [], start: 0, call: -1, piece: -1 });
        (below < 0 ? first : nodes[below].kids).push(node);
        row = Math.max(row, level);
      }
      const it = nodes[node];
      if (it.call !== at) {
        [it.call, it.piece] = [at, made.length];
        made.push({ call: at, node, at: it.total, long: 0 });
      }
      made[it.piece].long += long;
      it.total += long;
      it.times += 1;
      below = node;
    }
  }
  // Whoever it was done for most comes first, and before whatever is over them.
  const order: number[] = [];
  const line = (list: number[], at: number) => {
    for (const node of list.sort((one, other) => nodes[other].total - nodes[one].total || one - other)) {
      nodes[node].start = at;
      at += nodes[node].total;
    }
    for (let index = list.length - 1; index >= 0; index -= 1) waiting.push(list[index]);
  };
  const waiting: number[] = [];
  line(first, 0);
  while (waiting.length) {
    const node = waiting.pop()!;
    order.push(node);
    line(nodes[node].kids, nodes[node].start);
  }

  const { profile: below, slot, into } = mergedOf(profile, (call) => name[call] === about);
  const scaled = (list: Float64Array) => list.map((at) => from + (at - from) / stretch);
  const under: Profile = { ...below, kinds, kindOf, start: scaled(below.start), end: scaled(below.end), self: below.self.map((own) => own / stretch), from, to };
  const [above, count] = [order.length, order.length + below.name.length];
  const columns = { name: new Uint32Array(count), start: new Float64Array(count), end: new Float64Array(count), depth: new Uint16Array(count), parent: new Int32Array(count), self: new Float64Array(count), times: new Uint32Array(count), outer: new Uint8Array(count) };
  const at = new Uint32Array(nodes.length);
  order.forEach((node, index) => (at[node] = index));
  order.forEach((node, index) => {
    const { name, below, total, times, level, outer, start } = nodes[node];
    columns.name[index] = name;
    columns.start[index] = from + start / stretch;
    columns.end[index] = from + (start + total) / stretch;
    columns.depth[index] = row - level;
    columns.parent[index] = below < 0 ? above : at[below];
    columns.times[index] = times;
    columns.outer[index] = outer ? 1 : 0;
  });
  for (const key of ["name", "start", "end", "self", "times", "outer"] as const) columns[key].set(under[key], above);
  under.depth.forEach((depth, index) => (columns.depth[above + index] = row + depth));
  under.parent.forEach((parent, index) => (columns.parent[above + index] = parent < 0 ? -1 : above + parent));
  const levels: number[][] = [];
  columns.depth.forEach((depth, index) => (levels[depth] ??= []).push(index));

  const inIt: number[] = [];
  for (let call = 0; call < name.length; call += 1) if (into[call] >= 0) inIt.push(call);
  const many = made.length + inIt.length;
  const pieces: Pieces = { call: new Uint32Array(many), start: new Float64Array(many), long: new Float64Array(many), row: new Uint16Array(many) };
  made.forEach(({ call, node, at, long }, index) => {
    pieces.call[index] = call;
    pieces.start[index] = from + (nodes[node].start + at) / stretch;
    pieces.long[index] = long / stretch;
    pieces.row[index] = row - nodes[node].level;
  });
  inIt.forEach((call, order) => {
    const index = made.length + order;
    pieces.call[index] = call;
    pieces.start[index] = from + (slot[call] - from) / stretch;
    pieces.long[index] = (end[call] - start[call]) / stretch;
    pieces.row[index] = row + below.depth[into[call]];
  });
  return { name: about, time, times: mine.length, stretch, row, profile: { names, kinds, kindOf, ...columns, rows: Array.from(levels, (list) => Uint32Array.from(list ?? [])), from, to }, under, pieces };
}

/** What each name has to do with one of them between two moments of its picture: whether it calls it or is called by it, for how much of its time, and in how many of its calls. The most first. */
export function aroundOf({ profile, row, stretch }: Callers, from: number, to: number): { name: number; calls: boolean; time: number; times: number }[] {
  const all = new Map<number, { name: number; calls: boolean; time: number; times: number }>();
  const { name, start, end, depth, outer, times, names } = profile;
  for (let index = 0; index < name.length; index += 1) {
    const here = Math.min(end[index], to) - Math.max(start[index], from);
    if (depth[index] === row || !(here > 0)) continue;
    const calls = depth[index] < row;
    const key = name[index] + (calls ? 0 : names.length);
    let sum = all.get(key);
    if (!sum) all.set(key, (sum = { name: name[index], calls, time: 0, times: 0 }));
    if (outer[index]) sum.time += here * stretch;
    if (outer[index] || !calls) sum.times += times[index];
  }
  return [...all.values()].sort((one, other) => other.time - one.time);
}

/** The first in a row that ends after a moment. */
export function firstAfter(row: Uint32Array, end: Float64Array, moment: number): number {
  let [low, high] = [0, row.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (end[row[middle]] > moment) high = middle;
    else low = middle + 1;
  }
  return low;
}

/**
 * What there is to draw in a row between two moments, when so much time is a
 * pixel: each call that's at least that wide, and those that aren't in heaps of
 * a pixel or more, with how much of it they fill. A heap is known by its longest.
 */
export function inRow({ start, end }: Profile, row: Uint32Array, from: number, to: number, pixel: number, put: (call: number, from: number, to: number, full: number) => void) {
  for (let index = firstAfter(row, end, from); index < row.length; ) {
    const call = row[index];
    if (start[call] >= to) return;
    if (end[call] - start[call] >= pixel) {
      put(call, start[call], end[call], 1);
      index += 1;
      continue;
    }
    const [began, until] = [start[call], start[call] + pixel];
    let [last, longest, sum] = [end[call], call, 0];
    for (; index < row.length && start[row[index]] < until && end[row[index]] - start[row[index]] < pixel; index += 1) {
      const long = end[row[index]] - start[row[index]];
      sum += long;
      last = end[row[index]];
      if (long > end[longest] - start[longest]) longest = row[index];
    }
    put(longest, began, Math.max(last, until), Math.min(1, sum / Math.max(last - began, pixel)));
  }
}

/** Which of a row is at a moment, or as near to it as `slack`. -1 when there's nothing. */
export function callAt({ start, end }: Profile, row: Uint32Array | undefined, moment: number, slack: number): number {
  if (!row) return -1;
  const index = firstAfter(row, end, moment);
  if (index < row.length && start[row[index]] <= moment) return row[index];
  const [after, before] = [index < row.length ? start[row[index]] - moment : Number.POSITIVE_INFINITY, index > 0 ? moment - end[row[index - 1]] : Number.POSITIVE_INFINITY];
  if (Math.min(after, before) > slack) return -1;
  return after <= before ? row[index] : row[index - 1];
}

/** From which row to which it goes in each of so many columns, for a strip that shows the whole of it small. Where there's nothing it ends before it begins. */
export function outlineOf({ start, end, depth }: Profile, from: number, to: number, columns: number, only?: (call: number) => boolean): { top: Uint16Array; deep: Uint16Array } {
  const [top, deep] = [new Uint16Array(columns).fill(0xffff), new Uint16Array(columns)];
  const scale = columns / Math.max(1e-12, to - from);
  for (let index = 0; index < start.length; index += 1) {
    if (only && !only(index)) continue;
    const last = Math.min(columns - 1, Math.floor((end[index] - from) * scale));
    for (let at = Math.max(0, Math.floor((start[index] - from) * scale)); at <= last; at += 1) {
      if (deep[at] <= depth[index]) deep[at] = depth[index] + 1;
      if (top[at] > depth[index]) top[at] = depth[index];
    }
  }
  return { top, deep };
}
