import { bars, type Bar, type Bars } from "@bisel/react";

const A_DAY = 86_400_000;
/** Prices that wander, in place of yours. */
function wander(seed: number, price: number, from: number, step: number, count: number, wild = 0.03) {
  const [time, open, high, low, close, volume] = Array.from({ length: 6 }, () => new Float64Array(count));
  for (let at = 0; at < count; at += 1) {
    seed = (seed * 48_271) % 2_147_483_647;
    [time[at], open[at], volume[at]] = [from + at * step, price, seed / 1e3];
    price *= 1 + (seed / 2_147_483_647 - 0.488) * wild;
    [close[at], high[at], low[at]] = [price, Math.max(open[at], price) * (1 + wild / 6), Math.min(open[at], price) * (1 - wild / 6)];
  }
  return { time, open, high, low, close, volume };
}
const days = bars(wander(29, 40, Date.UTC(2021, 0, 1), A_DAY, 2170));
export const daily = () => days;
const inHours = bars(wander(7, 236, Date.UTC(2026, 7, 1), A_DAY / 24, 2900, 0.006));
export const hourly = () => inHours;
const weeks = bars(wander(3, 40, Date.UTC(2021, 0, 4), 7 * A_DAY, 310, 0.06));
export const weekly = () => weeks;
const rest = ["Ombrel Water", "Vantry & Loom", "Tessaline Glass"].map((name, at) => ({ name, bars: bars(wander(at + 11, 60, Date.UTC(2021, 0, 1), A_DAY, 2170)) }));
export const others = () => rest;
export const morning = () => bars(wander(5, 24, Date.UTC(2026, 11, 23, 8, 30), A_DAY / 288, 60, 0.008));
export const minutes = () => wander(2, 60, Date.UTC(2025, 11, 1), A_DAY / 1440, 500_000, 0.0012);
type Rows = ReturnType<typeof wander>;
export const part = (rows: Rows, from: number, to?: number) => Object.fromEntries(Object.entries(rows).map(([name, row]) => [name, row.subarray(from, to)])) as Rows;
/** The next trade each time it’s asked for, and now and then the next bar. Yours come from a server. */
export function tape(source: Bars, every: number, { trades = 24, wild = 0.0011 } = {}): () => Bar {
  let done = 0;
  return () => {
    const last = source.length - 1;
    const [open, close] = [source.close[last], source.close[last] * (1 + (Math.random() - 0.5) * wild)];
    const next = { time: source.time[last] + every, open, high: open, low: open, volume: 0 };
    const now = { time: source.time[last], open: source.open[last], high: source.high[last], low: source.low[last], volume: source.volume[last] };
    const bar = (done += 1) % trades ? now : next;
    return { ...bar, high: Math.max(bar.high, close), low: Math.min(bar.low, close), close, volume: bar.volume + 500 };
  };
}
