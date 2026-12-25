/*
 * Things that belong to several sets at once, counted by exactly which. Each
 * combination is a number with a bit for every set, so a million things are
 * gone through once and come down to a few thousand counts.
 */

/** With more than this there are more combinations than anybody can look at. */
export const SETS = 12;

export type Combo = {
  /** A bit for each set it has: 0b101 is the first and the third. */
  mask: number;
  count: number;
  /** How many there would be if having one set said nothing about having another. */
  due: number;
  /** How far that is from what there is, in spreads of what chance does. */
  surprise: number;
};
export type Combos = {
  combos: Combo[];
  /** How many have each set, whatever else they have. */
  totals: number[];
  all: number;
};
export type ComboOrder = "size" | "surprise" | "sets";

export const bitsIn = (mask: number) => {
  let count = 0;
  for (let left = mask; left; left &= left - 1) count += 1;
  return count;
};
/** The sets of a combination, by their places. */
export const setsIn = (mask: number, sets: number) => Array.from({ length: sets }, (_, set) => set).filter((set) => mask & (1 << set));

/** What each combination comes to, and what it would by chance, from how many there are of each. The one that has no set at all is counted among them all and isn't in the list. */
export function combosOf(counts: ArrayLike<number>, sets: number): Combos {
  const size = 1 << sets;
  const totals = new Array<number>(sets).fill(0);
  let all = 0;
  for (let mask = 0; mask < size; mask += 1) {
    const count = counts[mask];
    if (!count) continue;
    all += count;
    for (let set = 0; set < sets; set += 1) if (mask & (1 << set)) totals[set] += count;
  }
  const combos: Combo[] = [];
  for (let mask = 1; mask < size; mask += 1) {
    const count = counts[mask];
    if (!count) continue;
    let due = all;
    for (let set = 0; set < sets; set += 1) due *= mask & (1 << set) ? totals[set] / all : 1 - totals[set] / all;
    // Of what's hardly ever due, one more is no news: chance is never counted as less than one.
    combos.push({ mask, count, due, surprise: (count - due) / Math.sqrt(Math.max(1, due)) });
  }
  return { combos, totals, all };
}

const ways: Record<ComboOrder, (one: Combo, other: Combo) => number> = {
  size: (one, other) => other.count - one.count,
  surprise: (one, other) => other.surprise - one.surprise,
  sets: (one, other) => bitsIn(one.mask) - bitsIn(other.mask) || other.count - one.count,
};
/** The ones worth a column, in an order. Those that are `kept` have one however few they are, or a filter would be on something nobody can see. */
export function ordered(combos: readonly Combo[], order: ComboOrder, most: number, least: number, kept: ReadonlySet<number>): Combo[] {
  const worth = combos.filter(({ count, mask }) => count >= least || kept.has(mask)).sort((one, other) => ways[order](one, other) || one.mask - other.mask);
  if (worth.length <= most) return worth;
  const first = worth.slice(0, most);
  const left = worth.slice(most).filter(({ mask }) => kept.has(mask));
  // They take the places of the last that nobody has kept, one for each.
  for (let at = first.length - 1, over = left.length; at >= 0 && over; at -= 1) {
    if (kept.has(first[at].mask)) continue;
    first.splice(at, 1);
    over -= 1;
  }
  return [...first, ...left].sort((one, other) => ways[order](one, other) || one.mask - other.mask);
}

/** Every combination that has a set, for asking of all that have it. */
export const allWith = (combos: readonly Combo[], set: number) => combos.filter(({ mask }) => mask & (1 << set)).map(({ mask }) => mask);
