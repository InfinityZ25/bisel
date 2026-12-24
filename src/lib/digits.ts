/*
 * What a Ticker shows, taken apart: every digit has a name that stays the same
 * while the number around it grows or shrinks (units, tens, tenths), so each
 * one rolls in its own place and "1,240" becoming "980" lets go of its thousands.
 */
export type TickerPart = {
  key: string;
  char: string;
  /** Which way up its strip of digits is, counted on without wrapping: 9 going up to 0 is 10. Null for anything that isn't a digit. */
  roll: number | null;
  /** Where its strip was before this turn, for one that's only drawn now. */
  was?: number;
  /** The digit it last stood still on, which its strip is laid out from. Far from its own beginning, Safari takes a strip for out of sight and doesn't draw it. */
  base?: number;
  /** The stretch of the strip that can be seen on the way. */
  low?: number;
  high?: number;
  entering?: boolean;
  leaving?: boolean;
};

/** The parts are only there while they turn. Standing still, it's plain text. */
export type TickerState = { text: string; parts: TickerPart[] | null; at: number };

// Thousands come in threes; whatever follows the last separator otherwise is decimals.
const NUMBER = /\d+(?:[.,'’\u00a0\u202f]\d{3})*(?:[.,]\d+)?/g;

type Token = { key: string; char: string; number: number };

function tokens(text: string): { list: Token[]; sizes: number[] } {
  const list: Token[] = [];
  const sizes: number[] = [];
  let at = 0;
  let run = 0;
  const plain = (value: string) => value && list.push({ key: `t${run}`, char: value, number: -1 });
  for (const match of text.matchAll(NUMBER)) {
    plain(text.slice(at, match.index));
    const value = match[0];
    const decimals = /[.,]\d+$/.exec(value);
    const whole = decimals && decimals[0].length !== 4 ? value.length - decimals[0].length : value.length;
    [...value].forEach((char, index) => list.push({ key: index < whole ? `${run}w${whole - 1 - index}` : `${run}d${index - whole}`, char, number: run }));
    sizes.push(Number(`${value.slice(0, whole).replace(/\D/g, "") || 0}.${value.slice(whole).replace(/\D/g, "") || 0}`));
    at = match.index + value.length;
    run += 1;
  }
  plain(text.slice(at));
  return { list, sizes };
}

const isDigit = (char: string) => char >= "0" && char <= "9" && char.length === 1;

/** What digit is at a place on the strip. */
export const digitAt = (roll: number) => ((roll % 10) + 10) % 10;

const settled = (key: string, char: string): TickerPart => (isDigit(char) ? { key, char, roll: Number(char), base: Number(char), low: Number(char), high: Number(char) } : { key, char, roll: null });

/** Standing still. */
export const restTicker = (text: string, at = Number.NEGATIVE_INFINITY): TickerState => ({ text, at, parts: null });

/** The same number, moved on: digits turn the way the number went, the short way round. */
export function turnTicker(state: TickerState, text: string, at: number, quiet: boolean): TickerState {
  // Changing many times a second it's following a hand, and has to keep up with it rather than roll.
  if (quiet || at - state.at < 140) return restTicker(text, at);
  const { list, sizes } = tokens(text);
  const { list: earlier, sizes: before } = tokens(state.text);
  const standing = state.parts ?? earlier.map(({ key, char }) => settled(key, char));
  const old = new Map(standing.map((part) => [part.key, part]));
  const parts: TickerPart[] = list.map(({ key, char, number }) => {
    const was = old.get(key);
    if (!was || was.leaving || (was.roll === null) === isDigit(char)) return { ...settled(key, char), entering: true };
    if (was.roll === null) return settled(key, char);
    const digit = Number(char);
    const from = digitAt(was.roll);
    const up = (sizes[number] ?? 0) >= (before[number] ?? 0);
    const roll = was.roll + (up ? (digit - from + 10) % 10 : -((from - digit + 10) % 10));
    return { key, char, roll, was: was.roll, base: was.base, low: Math.min(was.low!, roll), high: Math.max(was.high!, roll) };
  });
  // What the number no longer has closes up where it stood.
  const kept = new Set(parts.map((part) => part.key));
  standing.forEach((part, index) => {
    if (kept.has(part.key) || part.key.startsWith("t")) return;
    const next = standing.slice(index + 1).find((each) => kept.has(each.key));
    const place = next ? parts.findIndex((each) => each.key === next.key) : parts.length;
    parts.splice(place, 0, { ...part, entering: false, leaving: true });
  });
  return { text, at, parts };
}
