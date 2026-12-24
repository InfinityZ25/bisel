/*
 * Luck that's always the same. The whole market comes out of one number, so a
 * morning can be gone through again exactly as it was, and no day has to be
 * kept to be looked back at.
 */

/** A number for a few whole numbers, spread so that neighbours have nothing in common. */
export function hash(a: number, b = 0, c = 0): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(c + 0x165667b1, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
}
/** The same from 0 to 1. */
export const chance = (a: number, b = 0, c = 0) => hash(a, b, c) / 4294967296;

/** One after another from 0 to 1. What it has come to can be read and put back. */
export type Luck = { (): number; at: () => number; back: (state: number) => void };
export function luck(seed: number): Luck {
  let state = seed | 0 || 1;
  const next = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
  return Object.assign(next, { at: () => state, back: (kept: number) => void (state = kept) });
}
/** Round zero with a spread of one, near enough: most are small and a few aren't. */
export const bell = (random: () => number) => (random() + random() + random() + random() - 2) * 1.732;
/** One of them. */
export const oneOf = <T,>(all: readonly T[], random: () => number): T => all[Math.floor(random() * all.length)];
