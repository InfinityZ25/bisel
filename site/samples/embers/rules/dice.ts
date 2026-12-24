/*
 * Chance that can be written down. Every run has four dice of its own, one for
 * the way, one for the pile, one for what the creatures do and one for what is
 * found, so that playing a fight differently doesn't change what comes after it.
 */
export type Die = "way" | "pile" | "foes" | "loot";
export type Dice = Record<Die, number>;

/** Any words as a number: a seed can be a name as well as a code. */
export function hash(text: string) {
  let sum = 0x811c9dc5;
  for (const letter of text) sum = Math.imul(sum ^ letter.codePointAt(0)!, 0x01000193);
  return sum >>> 0;
}

/** The next number of a die, from 0 to 1, and what the die turns into. */
export function roll(state: number): [value: number, next: number] {
  const next = (state + 0x6d2b79f5) >>> 0;
  let mixed = Math.imul(next ^ (next >>> 15), next | 1);
  mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
  return [((mixed ^ (mixed >>> 14)) >>> 0) / 0x100000000, next];
}

export const diceOf = (seed: string): Dice => ({ way: hash(`${seed} way`), pile: hash(`${seed} pile`), foes: hash(`${seed} foes`), loot: hash(`${seed} loot`) });

/** Rolls one of a set of dice, which keeps what it turns into. */
export function chance(dice: Dice, die: Die) {
  const [value, next] = roll(dice[die]);
  dice[die] = next;
  return value;
}
export const below = (dice: Dice, die: Die, count: number) => Math.floor(chance(dice, die) * count);
export const among = <T>(dice: Dice, die: Die, options: readonly T[]) => options[below(dice, die, options.length)];
export function shuffled<T>(dice: Dice, die: Die, list: readonly T[]) {
  const mixed = [...list];
  for (let at = mixed.length - 1; at > 0; at--) {
    const other = below(dice, die, at + 1);
    [mixed[at], mixed[other]] = [mixed[other], mixed[at]];
  }
  return mixed;
}
/** One of several, some of them likelier than others. */
export function weighed<T>(dice: Dice, die: Die, options: readonly (readonly [T, number])[]) {
  let at = chance(dice, die) * options.reduce((sum, [, weight]) => sum + weight, 0);
  return (options.find(([, weight]) => (at -= weight) < 0) ?? options[options.length - 1])[0];
}

/** Without I, L, O or U: nothing to take for a figure, and nothing rude. */
const letters = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
/** A new seed out of any two numbers from 0 to 1, in the letters that can be read aloud. */
export const seedFrom = (one: number, other: number) => Array.from({ length: 6 }, (_, at) => letters[Math.floor((at < 3 ? one : other) * 32 ** ((at % 3) + 1)) % 32]).join("");
/** A seed as somebody typed it. */
export const tidySeed = (text: string) => text.trim().toUpperCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 24);
