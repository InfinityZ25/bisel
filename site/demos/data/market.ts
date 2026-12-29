import { bars, type Bar, type Bars } from "@bisel/react";

import { bell, once, seeded } from "./random.js";

/*
 * Prices that never were, of companies that aren't. They're made as real ones
 * come about: a day is a few hundred minutes of small steps, calm days follow
 * calm ones and wild ones wild ones, more changes hands first thing and last
 * thing, and four times a year there are figures and the price jumps.
 */

const MINUTE = 60_000;
const DAY = 86_400_000;

export type Company = { name: string; code: string; seed: number; price: number; /** How much it moves in a day, usually. */ wild: number; /** How much more it's worth a year. */ grows: number; /** How many change hands in a day, usually. */ traded: number };
export const companies = {
  quillmarsh: { name: "Quillmarsh Timber", code: "QUILM", seed: 4127, price: 38, wild: 0.017, grows: 0.16, traded: 5.2e6 },
  ombrel: { name: "Ombrel Water", code: "OMBRL", seed: 90211, price: 61, wild: 0.009, grows: 0.05, traded: 1.9e6 },
  vantry: { name: "Vantry & Loom", code: "VANLO", seed: 7717, price: 112, wild: 0.022, grows: 0.24, traded: 3.4e6 },
  tessaline: { name: "Tessaline Glass", code: "TESGL", seed: 5519, price: 24, wild: 0.026, grows: -0.08, traded: 7.7e6 },
} satisfies Record<string, Company>;

/** Bars as rows of their own, so a part of them is cut out without copying. */
export type Rows = Record<"time" | "open" | "high" | "low" | "close" | "volume", Float64Array>;
export const part = (rows: Rows, from: number, to?: number) => Object.fromEntries(Object.entries(rows).map(([name, row]) => [name, row.subarray(from, to)])) as Rows;

/** The working days from one on, as when each begins. */
function workdays(from: number, count: number): number[] {
  const days: number[] = [];
  for (let at = from; days.length < count; at += DAY) if (![0, 6].includes(new Date(at).getUTCDay())) days.push(at);
  return days;
}

const cents = (value: number) => Math.round(value * 100) / 100;
/** What a day did to it before anybody looks at its minutes: how much it moves, and which way it leans. */
function weather(random: () => number, noise: () => number, wild: number, count: number, grows: number) {
  const days: { wild: number; lean: number; jump: number }[] = [];
  let storm = 1;
  let mood = 0;
  for (let day = 0; day < count; day += 1) {
    storm += (1 - storm) * 0.045 + Math.abs(noise()) ** 3 * 2.1 - 0.055;
    storm = Math.min(3.4, Math.max(0.55, storm));
    mood = mood * 0.975 + noise() * 0.06;
    // Figures every sixty-three days, and now and then news nobody was waiting for.
    const figures = day % 63 === 41;
    const jump = figures ? noise() * wild * 5.5 : random() < 0.012 ? noise() * wild * 3.4 : noise() * wild * 0.35;
    if (figures) storm += 0.9;
    days.push({ wild: wild * storm, lean: grows / 252 + mood * wild * 0.9, jump });
  }
  return days;
}

/** Bars of so many minutes from eight to half past four, for so many working days. */
export function intraday({ seed, price, wild, grows, traded }: Company, { from, days, every = 1 }: { from: number; days: number; every?: number }): Rows {
  const random = seeded(seed);
  const noise = bell(random);
  const inDay = Math.floor(510 / every);
  const count = days * inDay;
  const [time, open, high, low, close, volume] = Array.from({ length: 6 }, () => new Float64Array(count));
  const each = weather(random, noise, wild, days, grows);
  let at = price;
  workdays(from, days).forEach((begins, day) => {
    const { wild: moves, lean, jump } = each[day];
    at *= Math.exp(jump);
    // Bell-shaped steps have a spread of about 0.47, and there are four to a bar.
    const step = moves / Math.sqrt(inDay * 4) / 0.47;
    let slope = 0;
    for (let slot = 0; slot < inDay; slot += 1) {
      const index = day * inDay + slot;
      const share = slot / inDay;
      const busy = 0.62 + 1.7 * Math.exp(-share * 13) + 0.95 * Math.exp(-(1 - share) * 11);
      slope = slope * 0.985 + noise() * 0.055;
      let [first, top, bottom] = [at, at, at];
      if (slot === 0) first = top = bottom = at;
      for (let part = 0; part < 4; part += 1) {
        at *= Math.exp(noise() * step * Math.sqrt(busy) + (lean * 0.55) / (inDay * 4) + slope * step * 0.5);
        if (at > top) top = at;
        if (at < bottom) bottom = at;
      }
      time[index] = begins + (480 + slot * every) * MINUTE;
      open[index] = cents(first);
      close[index] = cents(at);
      high[index] = Math.max(cents(top), open[index], close[index]);
      low[index] = Math.min(cents(bottom), open[index], close[index]);
      const swing = (high[index] - low[index]) / at / (step * 2);
      volume[index] = Math.round(((traded * (moves / wild)) / inDay) * busy * (0.25 + random() * 0.8 + swing * 0.28));
    }
  });
  return { time, open, high, low, close, volume };
}

/**
 * The other way: each bar as so many shorter ones. What happened in between is
 * made up, but it begins where the bar opened, ends where it closed and gets as
 * high and as low as it did, so the minutes of a day are that day's.
 */
export function finer(data: Rows, parts: number, seed: number): Rows {
  const random = seeded(seed);
  const noise = bell(random);
  const count = data.close.length;
  const step = (data.time[1] - data.time[0]) / parts;
  const [time, open, high, low, close, volume] = Array.from({ length: 6 }, () => new Float64Array(count * parts));
  const [way, weight] = [new Float64Array(parts + 1), new Float64Array(parts)];
  const half = parts >> 1;
  for (let bar = 0; bar < count; bar += 1) {
    const [first, top, bottom, last] = [data.open[bar], data.high[bar], data.low[bar], data.close[bar]];
    const much = (top - bottom) / Math.sqrt(parts);
    // Most of those that went up had gone down first, and the other way round.
    const [one, other] = last >= first ? [bottom, top] : [top, bottom];
    const turns: [part: number, price: number][] = [[0, first], [one === first ? 0 : 1 + Math.floor(random() * half), one], [other === last ? parts : half + 1 + Math.floor(random() * (parts - half - 1)), other], [parts, last]];
    turns.slice(1).forEach(([to, price], turn) => {
      const [from, begun] = turns[turn];
      const long = to - from;
      let off = 0;
      for (let part = 1; part <= long; part += 1) way[from + part] = off += noise() * much;
      // It has to arrive, so what it's off by at the end is taken back all along the way, and past the highest and the lowest it turns round.
      for (let part = 0; part <= long; part += 1) {
        const at = begun + ((price - begun) * part) / (long || 1) + (part ? way[from + part] : 0) - (off * part) / (long || 1);
        const kept = at > top ? 2 * top - at : at < bottom ? 2 * bottom - at : at;
        way[from + part] = part === long ? price : Math.min(top, Math.max(bottom, kept));
      }
    });
    let all = 0;
    for (let part = 0; part < parts; part += 1) all += weight[part] = 0.35 + random() + (Math.abs(way[part + 1] - way[part]) / (much || 1)) * 0.6;
    for (let part = 0; part < parts; part += 1) {
      const index = bar * parts + part;
      time[index] = data.time[bar] + part * step;
      open[index] = cents(way[part]);
      close[index] = cents(way[part + 1]);
      const more = () => Math.abs(noise()) * much * 0.55;
      high[index] = Math.max(open[index], close[index], cents(Math.min(top, Math.max(way[part], way[part + 1]) + more())));
      low[index] = Math.min(open[index], close[index], cents(Math.max(bottom, Math.min(way[part], way[part + 1]) - more())));
      volume[index] = Math.round((data.volume[bar] * weight[part]) / all);
    }
  }
  return { time, open, high, low, close, volume };
}

/** Several bars as one: five minutes, an hour, a day, a week. The first of each day begins one, however long it is. */
export function gathered(data: Rows, every: number): Rows {
  const out = { time: [] as number[], open: [] as number[], high: [] as number[], low: [] as number[], close: [] as number[], volume: [] as number[] };
  let begun = Number.NEGATIVE_INFINITY;
  let today = -1;
  let first = 0;
  let last = -1;
  for (let index = 0; index < data.close.length; index += 1) {
    const at = data.time[index];
    const day = Math.floor(at / DAY);
    if (day !== today) [today, first] = [day, at];
    // Weeks begin on a Monday, and time began on a Thursday.
    const slot = every >= 7 * DAY ? (Math.floor((day + 3) / 7) * 7 - 3) * DAY : every >= DAY ? day * DAY : first + Math.floor((at - first) / every) * every;
    if (slot !== begun) {
      begun = slot;
      last += 1;
      out.time[last] = slot;
      out.open[last] = data.open[index];
      out.high[last] = data.high[index];
      out.low[last] = data.low[index];
      out.volume[last] = 0;
    }
    if (data.high[index] > out.high[last]) out.high[last] = data.high[index];
    if (data.low[index] < out.low[last]) out.low[last] = data.low[index];
    out.close[last] = data.close[index];
    out.volume[last] += data.volume[index];
  }
  return Object.fromEntries(Object.entries(out).map(([name, row]) => [name, Float64Array.from(row)])) as Rows;
}

const halves = once(() => intraday(companies.quillmarsh, { from: Date.UTC(2020, 11, 1), days: 1560, every: 30 }));
/** Quillmarsh for six years, by the day: long enough to have been wrong about it more than once. */
export const daily = once(() => bars(gathered(halves(), DAY)));
/** The same by the hour and by the week. */
export const hourly = once(() => bars(gathered(halves(), 60 * MINUTE)));
export const weekly = once(() => bars(gathered(halves(), 7 * DAY)));
const halvesOf = Object.fromEntries((["ombrel", "vantry", "tessaline"] as const).map((key) => [key, once(() => intraday(companies[key], { from: Date.UTC(2020, 11, 1), days: 1560, every: 30 }))])) as Record<"ombrel" | "vantry" | "tessaline", () => Rows>;
/** The others over the same six years. */
export const others = once(() => (["ombrel", "vantry", "tessaline"] as const).map((key) => ({ name: companies[key].name, bars: bars(gathered(halvesOf[key](), DAY)) })));
/** How many half-hours there are to a day. */
const HALVES = 17;
/** Tessaline this morning, by five minutes and up to a little after eleven, with the seven days before it. */
export const morning = () => {
  const all = halvesOf.tessaline();
  return bars(part(finer(part(all, all.close.length - 8 * HALVES), 6, 23), 0, 7 * HALVES * 6 + 38));
};
/** Half a million minutes: Vantry for nearly four years of those six. */
export const minutes = once(() => {
  const all = halvesOf.vantry();
  return finer(part(all, all.close.length - 981 * HALVES), 30, 97);
});

/** What's happening to a price now: each call is another trade, and now and then the next bar. */
export function tape(source: Bars, every: number, { seed = 11, trades = 24, wild = 0.0011 } = {}): () => Bar {
  const random = seeded(seed);
  const noise = bell(random);
  let done = 0;
  let lean = 0;
  return () => {
    const last = source.length - 1;
    const before: Bar = { time: source.time[last], open: source.open[last], high: source.high[last], low: source.low[last], close: source.close[last], volume: source.volume[last] };
    lean = lean * 0.96 + noise() * 0.1;
    const price = cents(before.close * Math.exp(noise() * (wild / Math.sqrt(trades / 4)) + lean * wild * 0.12));
    const size = Math.round(200 + random() ** 3 * 9000);
    done += 1;
    if (done % trades === 0) return { time: before.time + every, open: before.close, high: Math.max(before.close, price), low: Math.min(before.close, price), close: price, volume: size };
    return { ...before, high: Math.max(before.high, price), low: Math.min(before.low, price), close: price, volume: before.volume! + size };
  };
}
