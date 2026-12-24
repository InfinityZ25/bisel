import { bars, type Bar, type Bars, type BarsChange } from "./bars.js";

/*
 * Bars that aren't there. A feed that missed a minute sends nothing for it, or
 * a row without figures, and then nothing is drawn. An average doesn't stop
 * there, though, and it doesn't take the hole for a price either: it's worked
 * out from the bars there are, as if the others had never been, and put back
 * beside them.
 */

/** Whether a bar has its prices. */
export const isThere = ({ open, high, low, close }: Pick<Bars, "open" | "high" | "low" | "close">, index: number) => {
  // Anything that isn't a figure leaves a sum that isn't one either.
  const sum = open[index] + high[index] + low[index] + close[index];
  return sum === sum;
};
/** The last bar with prices from one on, going back, or -1. */
export function lastThere(source: Bars, from: number): number {
  let index = from;
  while (index >= 0 && !isThere(source, index)) index -= 1;
  return index;
}

/** The bars there are, without the holes. */
export type Solid = {
  readonly bars: Bars;
  /** Takes in what's different. */
  catchUp: (change: BarsChange) => void;
  /** Puts a row that was worked out from them back beside all the bars, from one on, with nothing where there's nothing. */
  spread: (row: Float64Array, into: Float64Array, from: number) => void;
  /** Which of its own bars one of all of them is, or the first after it where that's a hole. */
  at: (index: number) => number;
};

/** null when none is missing, which is nearly always. Then the bars are used as they are. */
export function withoutGaps(source: Bars): Solid | null {
  const { length } = source;
  let first = 0;
  while (first < length && isThere(source, first)) first += 1;
  if (first === length) return null;

  let made = pack();
  function pack() {
    const kept: number[] = [];
    for (let index = 0; index < source.length; index += 1) if (isThere(source, index)) kept.push(index);
    const row = (name: "time" | "open" | "high" | "low" | "close" | "volume") => Float64Array.from(kept, (index) => source[name][index]);
    return bars({ time: row("time"), open: row("open"), high: row("high"), low: row("low"), close: row("close"), ...(source.traded && { volume: row("volume").map((value) => value || 0) }) });
  }
  const barAt = (index: number): Bar => ({ time: source.time[index], open: source.open[index], high: source.high[index], low: source.low[index], close: source.close[index], volume: source.traded ? source.volume[index] || 0 : undefined });
  const at = (index: number) => {
    const before = made.before(source.time[index]);
    return before >= 0 && made.time[before] === source.time[index] ? before : before + 1;
  };

  return {
    get bars() { return made; },
    catchUp({ from, before }) {
      // Many at once, one that had its prices and has lost them, or an old one that has got them: from the beginning.
      const place = before || from >= source.length ? 0 : at(from);
      const known = made.time[place] === source.time[from];
      if (before || source.length - from > 64 || (place < made.length && known !== isThere(source, from))) return void (made = pack());
      for (let index = from; index < source.length; index += 1) if (isThere(source, index)) made.update(barAt(index));
    },
    at,
    spread(row, into, from) {
      for (let index = from, next = at(from); index < source.length; index += 1) into[index] = isThere(source, index) ? row[next++] : Number.NaN;
    },
  };
}
