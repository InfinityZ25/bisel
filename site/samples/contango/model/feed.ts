import { bars as barsOf, type Bar, type Bars } from "@bisel/react";

import { beforeOf, CLOSE, DAYS, rows, type Rows } from "./before.js";
import { midnightOf, momentOf, OPENS, SECONDS } from "./day.js";
import { BAR } from "./lane.js";
import type { DayBar, Market } from "./market.js";
import { instruments } from "./names.js";

/*
 * What a chart is given: bars of any length, from two years ago to this
 * second. The last one is brought up to date from the market, and a day that's
 * looked back at ends in the middle of a bar where it was then.
 */

export const intervals = ["10s", "1m", "5m", "15m", "1h", "1D"] as const;
export type Interval = (typeof intervals)[number];
export const lengths: Record<Interval, number> = { "10s": 10, "1m": 60, "5m": 300, "15m": 900, "1h": 3600, "1D": 86_400 };

/** The days that have been traded here and are over: what each of them did in each, and one of them through one of those days, in the shortest bars. */
export type Past = { bars: Record<number, DayBar[]>; rowsOf: (day: number, index: number) => Rows };

/** When the bar begins that a second of a day is in. Hours begin when the market does. */
const beginning = (day: number, second: number, long: number) => (long >= 86_400 ? midnightOf(day) : momentOf(day, Math.floor(second / long) * long));

/** Shorter bars put together into longer ones, day by day. */
function gather(from: Rows, long: number): Rows {
  const out = rows(from.time.length);
  let [count, begun] = [0, Number.NaN];
  for (let row = 0; row < from.time.length; row += 1) {
    const at = from.time[row];
    const midnight = Math.floor(at / 86_400_000) * 86_400_000;
    const begins = long >= 86_400 ? midnight : midnight + (OPENS + Math.floor(((at - midnight) / 1000 - OPENS) / long) * long) * 1000;
    if (begins !== begun) {
      begun = begins;
      out.time[count] = begins;
      out.open[count] = from.open[row];
      out.high[count] = from.high[row];
      out.low[count] = from.low[row];
      count += 1;
    }
    const last = count - 1;
    if (from.high[row] > out.high[last]) out.high[last] = from.high[row];
    if (from.low[row] < out.low[last]) out.low[last] = from.low[row];
    out.close[last] = from.close[row];
    out.volume[last] += from.volume[row];
  }
  return Object.fromEntries(Object.entries(out).map(([name, row]) => [name, row.slice(0, count)])) as Rows;
}
const joined = (parts: Rows[]): Rows =>
  Object.fromEntries((["time", "open", "high", "low", "close", "volume"] as const).map((name) => {
    const all = new Float64Array(parts.reduce((sum, part) => sum + part.time.length, 0));
    parts.reduce((at, part) => (all.set(part[name], at), at + part.time.length), 0);
    return [name, all];
  })) as Rows;

/** A day that's over, or one that's going on, in its shortest bars. */
export function dayRows(market: Market, index: number, until = Infinity): Rows {
  const { bars, t } = market.lanes[index];
  const { tick, decimals } = instruments[index];
  const count = Math.min(Math.ceil(t / BAR), Math.ceil(until / BAR));
  const out = rows(count);
  const price = (ticks: number) => Number((ticks * tick).toFixed(decimals));
  for (let slot = 0; slot < count; slot += 1) {
    out.time[slot] = momentOf(market.day.index, slot * BAR);
    out.open[slot] = price(bars.open[slot]);
    out.high[slot] = price(bars.high[slot]);
    out.low[slot] = price(bars.low[slot]);
    out.close[slot] = price(bars.close[slot]);
    out.volume[slot] = bars.volume[slot];
  }
  return out;
}

export type Feed = {
  readonly bars: Bars;
  readonly index: number;
  readonly interval: Interval;
  /** Brings the last bar up to date, and adds those that have begun since. Says whether there was anything. */
  pull: () => boolean;
  /** Has it end at a second of today, in the middle of a bar if that's where it was. null is now. */
  look: (second: number | null) => void;
  /** A day more in front, if there is one. */
  earlier: () => void;
};

export function createFeed(market: Market, past: Past, index: number, interval: Interval): Feed {
  const long = lengths[interval];
  const today = market.day.index;
  const { tick, decimals } = instruments[index];
  const price = (ticks: number) => Number((ticks * tick).toFixed(decimals));
  const before = () => beforeOf(market.day.seed, index);
  const dayOver = (day: number): Rows => {
    const bar = past.bars[day]?.[index];
    const out = rows(bar ? 1 : 0);
    if (bar) [out.time[0], out.open[0], out.high[0], out.low[0], out.close[0], out.volume[0]] = [midnightOf(day), price(bar[0]), price(bar[1]), price(bar[2]), price(bar[3]), bar[4]];
    return out;
  };
  const ran = (day: number) => gather(past.rowsOf(day, index), long);
  /** The first day that's in it. Past it, there's what was before anybody was here. */
  let first = today;
  const parts = [gather(dayRows(market, index), long)];
  if (interval === "1D") {
    for (; first > 0; first -= 1) parts.unshift(dayOver(first - 1));
    parts.unshift(before().days);
    first = -DAYS;
  } else {
    // Yesterday is at hand. The days before it are fetched as somebody goes there.
    if (first > 0) parts.unshift(ran((first -= 1)));
    if (first === 0 && long >= 60) {
      parts.unshift(gather(before().minutes, long));
      first = -CLOSE;
    }
  }
  const all = joined(parts);
  if (!all.time.length) {
    // Not a second has gone: a bar that's only where it stands.
    const at = price(market.lanes[index].last);
    all.time = Float64Array.of(beginning(today, 0, long));
    for (const name of ["open", "high", "low", "close"] as const) all[name] = Float64Array.of(at);
    all.volume = Float64Array.of(0);
  }
  const bars = barsOf(all);

  /** What a bar of today came to, up to a second. */
  const reckon = (begins: number, until: number): Bar | null => {
    const { bars: row } = market.lanes[index];
    const [from, to] = [Math.floor(begins / BAR), Math.min(Math.ceil(until / BAR), Math.floor(begins / BAR) + Math.max(1, long / BAR), SECONDS / BAR)];
    if (to <= from || !row.close[from]) return null;
    let [high, low, volume, close] = [row.high[from], row.low[from], 0, row.close[from]];
    for (let slot = from; slot < to && row.close[slot]; slot += 1) {
      if (row.high[slot] > high) high = row.high[slot];
      if (row.low[slot] < low) low = row.low[slot];
      volume += row.volume[slot];
      close = row.close[slot];
    }
    return { time: beginning(today, begins, long), open: price(row.open[from]), high: price(high), low: price(low), close: price(close), volume };
  };
  const beginOf = (second: number) => (long >= 86_400 ? 0 : Math.floor(Math.max(0, second - 0.001) / long) * long);
  let done = market.lanes[index].t;
  let bent: number | null = null;
  const put = (begins: number, until: number) => {
    const bar = reckon(begins, until);
    if (bar) bars.update(bar);
  };
  const pull = () => {
    const { t } = market.lanes[index];
    if (t === done || bent !== null) return false;
    for (let begins = beginOf(done || 1); begins < t; begins += long) put(begins, t);
    done = t;
    return true;
  };
  return {
    bars, index, interval, pull,
    look(second) {
      const { t } = market.lanes[index];
      if (bent !== null) put(bent, t);
      bent = second === null ? null : beginOf(Math.max(1, second));
      if (bent !== null) put(bent, second!);
      else pull();
    },
    earlier() {
      if (first <= -CLOSE || interval === "1D") return;
      if (first > 0) return bars.prepend(ran((first -= 1)));
      if (long < 60) return;
      first = -CLOSE;
      bars.prepend(gather(before().minutes, long));
    },
  };
}
