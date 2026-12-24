/* Chance that can be had again: the same seed deals the same sale. */

export type Chance = {
  /** From 0 up to 1. */
  next: () => number;
  within: (from: number, to: number) => number;
  pick: <T>(all: readonly T[]) => T;
};

/** `from` is where another one had got to, to go on from there. */
export function chance(seed: number, from?: number): Chance & { /** Where it has got to. */ at: () => number } {
  let state = (from ?? seed) >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
  // The first ones out of a small seed are all alike.
  if (from === undefined) (next(), next());
  return { at: () => state, next, within: (from, to) => from + (to - from) * next(), pick: (all) => all[Math.floor(next() * all.length)] };
}

/** A number of its own for a word, always the same one. */
export function numberOf(text: string): number {
  let sum = 2166136261;
  for (const letter of text) sum = Math.imul(sum ^ letter.charCodeAt(0), 16777619);
  return sum >>> 0;
}
