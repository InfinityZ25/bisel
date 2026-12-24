/*
 * An order in which what behaves alike stands together: rows whose ups and
 * downs come at the same places, however large they are. Those most alike are
 * joined first, then those groups, and so on; and each time two are joined
 * they're turned so that the ends that touch are the ones most alike.
 */

/** More than this are split into parts first. Every one is compared with every other, and that grows with the square. */
const MOST = 520;
/** So many figures of each are enough to tell whom it's like. */
const TRAITS = 200;
/** No more groups than people can tell apart. */
const GROUPS = 8;
/** How much further apart groups have to be than what's within them, before they're worth a gap: as a share of all the way, and as many times as far. The fewer there are the more, since a handful always falls into something. */
const CLEAR = { by: 0.12, times: (count: number) => 1.25 + 12 / count };

/** Each row as differences from its own average, all of the same size: then how alike two are is what they come to multiplied together. */
function profiles(rows: number, columns: number, value: (row: number, column: number) => number): { width: number; all: Float32Array } {
  const averages = new Float64Array(rows);
  for (let row = 0; row < rows; row += 1) {
    let [sum, count] = [0, 0];
    for (let column = 0; column < columns; column += 1) {
      const one = value(row, column);
      if (one === one) {
        sum += one;
        count += 1;
      }
    }
    averages[row] = count ? sum / count : 0;
  }
  let chosen = Array.from({ length: columns }, (_, column) => column);
  if (columns > TRAITS) {
    // Those that differ most between rows tell most.
    const tells = chosen.map((column) => {
      let sum = 0;
      for (let row = 0; row < rows; row += 1) {
        const one = value(row, column) - averages[row];
        if (one === one) sum += one * one;
      }
      return sum;
    });
    chosen = chosen.sort((one, other) => tells[other] - tells[one]).slice(0, TRAITS);
  }
  const width = chosen.length;
  const all = new Float32Array(rows * width);
  for (let row = 0; row < rows; row += 1) {
    let size = 0;
    for (let index = 0; index < width; index += 1) {
      const one = value(row, chosen[index]) - averages[row];
      if (one !== one) continue;
      all[row * width + index] = one;
      size += one * one;
    }
    if (size > 0) for (let index = 0; index < width; index += 1) all[row * width + index] /= Math.sqrt(size);
  }
  return { width, all };
}

/** An order, and after which of its places another group begins. */
export type Alike = { order: number[]; cuts: number[] };

/**
 * Where to cut a tree into groups: before the join that has to go the furthest
 * beyond the one before it. When none stands out there are no groups, and none
 * are made up.
 */
function cutsOf(order: readonly number[], joins: { at: number; one: number; other: number }[]): number[] {
  const count = order.length;
  const heights = joins.map(({ at }) => at).sort((one, other) => one - other);
  const top = heights[heights.length - 1];
  let [best, into] = [0, 1];
  for (let groups = 2; groups <= Math.min(GROUPS, count - 1); groups += 1) {
    const [under, over] = [heights[count - groups - 1], heights[count - groups]];
    if (over - under > best && over - under > top * CLEAR.by && over > under * CLEAR.times(count)) [best, into] = [over - under, groups];
  }
  if (into < 2) return [];
  const last = heights[count - into - 1];
  const of = order.map((_, index) => index);
  const root = (one: number): number => (of[one] === one ? one : (of[one] = root(of[one])));
  for (const { at, one, other } of joins) if (at <= last) of[root(one)] = root(other);
  return order.flatMap((row, place) => (place && root(row) !== root(order[place - 1]) ? [place] : []));
}

/** Joins the most alike of some rows until they're one, by nearest neighbours in a chain, and gives the order they end up in. */
function join(rows: number[], { width, all }: { width: number; all: Float32Array }): Alike {
  const count = rows.length;
  if (count < 3) return { order: rows, cuts: [] };
  const apart = new Float32Array(count * count);
  for (let one = 0; one < count; one += 1)
    for (let other = 0; other < one; other += 1) {
      let alike = 0;
      const [a, b] = [rows[one] * width, rows[other] * width];
      for (let index = 0; index < width; index += 1) alike += all[a + index] * all[b + index];
      apart[one * count + other] = apart[other * count + one] = 1 - alike;
    }
  const between = apart.slice();
  const groups: (number[] | null)[] = rows.map((_, index) => [index]);
  const chain: number[] = [];
  const joined: Parameters<typeof cutsOf>[1] = [];
  for (let joins = 0; joins < count - 1; joins += 1) {
    if (!chain.length) chain.push(groups.findIndex(Boolean));
    let pair: [number, number];
    for (;;) {
      const last = chain[chain.length - 1];
      let [best, near] = [chain[chain.length - 2] ?? -1, Infinity];
      if (best >= 0) near = between[last * count + best];
      for (let other = 0; other < count; other += 1) if (other !== last && groups[other] && between[last * count + other] < near) [best, near] = [other, between[last * count + other]];
      if (best === chain[chain.length - 2]) {
        chain.length -= 2;
        pair = [last, best];
        break;
      }
      chain.push(best);
    }
    let [one, other] = [groups[pair[0]]!, groups[pair[1]]!];
    joined.push({ at: between[pair[0] * count + pair[1]], one: one[0], other: other[0] });
    const ends = (a: number[], b: number[]) => apart[a[a.length - 1] * count + b[0]];
    const [backwards, turned] = [[...one].reverse(), [...other].reverse()];
    [one, other] = ([[one, other], [backwards, other], [one, turned], [backwards, turned]] as [number[], number[]][]).sort((a, b) => ends(...a) - ends(...b))[0];
    // As far from the others as its members are, on average.
    const [a, b] = [one.length, other.length];
    for (let each = 0; each < count; each += 1) if (groups[each] && each !== pair[0] && each !== pair[1]) between[pair[0] * count + each] = between[each * count + pair[0]] = (between[pair[0] * count + each] * groups[pair[0]]!.length + between[pair[1] * count + each] * groups[pair[1]]!.length) / (a + b);
    groups[pair[0]] = [...one, ...other];
    groups[pair[1]] = null;
  }
  const order = groups.find(Boolean)!;
  return { order: order.map((index) => rows[index]), cuts: cutsOf(order, joined) };
}

/** Cuts rows in two across the direction in which they differ most, until there are few enough of them to compare. */
function split(rows: number[], known: { width: number; all: Float32Array }): number[][] {
  if (rows.length <= MOST) return [rows];
  const { width, all } = known;
  let way = Float64Array.from({ length: width }, (_, index) => Math.sin(index + 1));
  for (let round = 0; round < 12; round += 1) {
    const next = new Float64Array(width);
    for (const row of rows) {
      let along = 0;
      for (let index = 0; index < width; index += 1) along += all[row * width + index] * way[index];
      for (let index = 0; index < width; index += 1) next[index] += along * all[row * width + index];
    }
    const size = Math.hypot(...next) || 1;
    way = next.map((value) => value / size);
  }
  const along = new Map(rows.map((row) => {
    let sum = 0;
    for (let index = 0; index < width; index += 1) sum += all[row * width + index] * way[index];
    return [row, sum];
  }));
  const ordered = [...rows].sort((one, other) => along.get(one)! - along.get(other)!);
  const middle = ordered.length >> 1;
  return [...split(ordered.slice(0, middle), known), ...split(ordered.slice(middle), known)];
}

/** The order of so many rows by who is like whom, and where one group ends and the next begins, when there are groups. `value` gives the figure of a row in a column, NaN where there's none. */
export function byLikeness(rows: number, columns: number, value: (row: number, column: number) => number): Alike {
  const known = profiles(rows, columns, value);
  const parts = split(Array.from({ length: rows }, (_, row) => row), known).map((part) => join(part, known));
  // Those that were split to be compared at all say nothing of groups.
  return parts.length === 1 ? parts[0] : { order: parts.flatMap(({ order }) => order), cuts: [] };
}
