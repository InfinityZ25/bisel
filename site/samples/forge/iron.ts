/* What there is to lift: plates, by what they weigh, and the sums that go with them. No page, no pictures. */

export type Plate = {
  kg: number;
  /** From the middle to the rim, and through, in metres: what the bar is drawn from. */
  radius: number;
  thick: number;
};

/** One rack, heaviest first. */
export const plates: readonly Plate[] = [
  { kg: 25, radius: 0.225, thick: 0.05 },
  { kg: 20, radius: 0.21, thick: 0.044 },
  { kg: 15, radius: 0.186, thick: 0.039 },
  { kg: 10, radius: 0.158, thick: 0.034 },
  { kg: 5, radius: 0.124, thick: 0.028 },
  { kg: 2.5, radius: 0.1, thick: 0.022 },
  { kg: 1.25, radius: 0.08, thick: 0.018 },
];
export const plateOf = (kg: number): Plate => plates.find((plate) => plate.kg === kg) ?? plates[plates.length - 1];
export const allPlates = plates.map((plate) => plate.kg);

/** How wide it is in the rack, where the small ones are larger than they'd be: a finger has to find them. */
export const across = (kg: number) => 25 + (plateOf(kg).radius / 0.225) * 37;

/** How long the end of a bar is, in metres. What doesn't fit on it doesn't go on. */
export const SLEEVE = 0.415;
/** What's on one side, from the inside out. The other side is always the same. */
export type Stack = readonly number[];

export const thickness = (stack: Stack) => stack.reduce((sum, kg) => sum + plateOf(kg).thick, 0);
/** A bit of sleeve has to show, for the collar. */
export const fits = (stack: Stack, kg: number) => thickness(stack) + plateOf(kg).thick <= SLEEVE - 0.03;
export const totalOf = (stack: Stack, bar: number) => bar + 2 * stack.reduce((sum, kg) => sum + kg, 0);

/** The plates for a weight, heaviest first, out of those there are. What's left over couldn't be made. */
export function stackFor(total: number, bar: number, own: readonly number[] = allPlates): { stack: number[]; over: number } {
  const stack: number[] = [];
  let side = (total - bar) / 2;
  for (const kg of [...own].sort((a, b) => b - a)) {
    while (side >= kg - 1e-6 && fits(stack, kg)) {
      stack.push(kg);
      side -= kg;
    }
  }
  return { stack, over: Math.max(0, Math.round(side * 200) / 100) };
}

/** The nearest weight that can be made, for one that can't. */
export function nearest(total: number, bar: number, own: readonly number[] = allPlates) {
  const least = 2 * Math.min(...own);
  return Math.max(bar, bar + Math.round((total - bar) / least) * least);
}

/** What to take off and what to put on to get from one to the other. Only the outside can be reached, so it goes back to where they part. */
export function changes(from: Stack, to: Stack): { off: number[]; on: number[] } {
  let same = 0;
  while (same < from.length && same < to.length && from[same] === to[same]) same++;
  return { off: from.slice(same).reverse(), on: to.slice(same) };
}

/**
 * The fewest things to do to a loaded bar to make it weigh so much. Often that's
 * one small plate at the end, and not the tidy order a sum would give.
 */
export function wayTo(from: Stack, total: number, bar: number, own: readonly number[] = allPlates): { off: number[]; on: number[]; stack: number[] } | null {
  let best: { off: number[]; on: number[]; stack: number[] } | null = null;
  for (let keep = from.length; keep >= 0; keep--) {
    const kept = from.slice(0, keep);
    const rest = totalOf(kept, bar);
    if (rest > total + 1e-6) continue;
    const on: number[] = [];
    let side = (total - rest) / 2;
    for (const kg of [...own].sort((a, b) => b - a))
      while (side >= kg - 1e-6 && fits([...kept, ...on], kg)) {
        on.push(kg);
        side -= kg;
      }
    if (side > 1e-6) continue;
    const way = { off: from.slice(keep).reverse(), on, stack: [...kept, ...on] };
    if (!best || way.off.length + way.on.length < best.off.length + best.on.length) best = way;
  }
  return best;
}

/** 122.5, 100, 1.25: never more figures than it takes. */
export const kilos = (weight: number) => String(Math.round(weight * 100) / 100);
/** "25, 20 and 2.5", or "25, 20, and two 5s" would be too clever. */
export function listed(items: readonly (string | number)[]): string {
  const words = items.map(String);
  return words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}
