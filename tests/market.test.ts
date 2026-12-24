import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { daily, gathered, hourly, minutes, others } from "../site/demos/data/market.js";
import { alongside, asBars, averaged, bars, farthestOf, type Bars, type BarsChange } from "../src/lib/plot/market/bars.js";
import { awayFrom, bent, createHistory, fibOf, handlesOf, pointsOf, straight, strokesOf, type DrawingKind } from "../src/lib/plot/market/drawings.js";
import { createEcho } from "../src/lib/plot/market/echo.js";
import { isThere, lastThere, withoutGaps } from "../src/lib/plot/market/gaps.js";
import { profileOf, reckon } from "../src/lib/plot/market/indicators.js";
import { colorsOf, keysOf, kinds, knownOf, type Indicator, type IndicatorKind } from "../src/lib/plot/market/kinds.js";
import { firstLook, placeAt, sideFor, timeAt, type Told } from "../src/lib/plot/market/market.js";
import { airOf, barStrokes, barTicks, beginnings, framed, holding, outward, shapeOf, slotsOf, whole, WIDEST } from "../src/lib/plot/market/slots.js";
import { placeTags } from "../src/lib/plot/market/tags.js";
import { createPyramid } from "../src/lib/plot/pyramid.js";
import { clockOf } from "../src/lib/plot/time.js";
import { createView } from "../src/lib/plot/view.js";

const MINUTE = 60_000;
const DAY = 86_400_000;
const seeded = (seed: number) => () => ((seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647);
/** Five minutes at a time from half past nine to four, on working days. */
function made(count: number, seed = 5, every = 5 * MINUTE): Bars {
  const random = seeded(seed);
  const rows = { time: [] as number[], open: [] as number[], high: [] as number[], low: [] as number[], close: [] as number[], volume: [] as number[] };
  let price = 100;
  for (let day = Date.UTC(2025, 11, 1); rows.time.length < count; day += DAY) {
    if ([0, 6].includes(new Date(day).getUTCDay())) continue;
    for (let at = day + 570 * MINUTE; at < day + 960 * MINUTE && rows.time.length < count; at += every) {
      const open = price;
      price *= 1 + (random() - 0.5) * 0.01;
      rows.time.push(at);
      rows.open.push(open);
      rows.close.push(price);
      rows.high.push(Math.max(open, price) * (1 + random() * 0.003));
      rows.low.push(Math.min(open, price) * (1 - random() * 0.003));
      rows.volume.push(Math.round(random() * 9000));
    }
  }
  return bars(rows);
}

describe("bars", () => {
  it("change at the end, and leave the rows they were given alone", () => {
    const close = Float64Array.from([3, 4]);
    const source = bars({ time: { start: 0, step: 10 }, open: [1, 2], high: [5, 6], low: [0, 1], close });
    const seen: BarsChange[] = [];
    source.subscribe((change) => seen.push(change));
    expect([source.lows.read(0, 2).low, source.highs.read(0, 2).high]).toEqual([0, 6]);
    source.update({ time: 10, open: 2, high: 9, low: 1, close: 8 });
    source.update({ time: 20, open: 8, high: 8, low: -1, close: 0, volume: 7 });
    source.update({ time: 5, open: 0, high: 0, low: 0, close: 0 });
    expect(seen).toEqual([{ from: 1, before: 0 }, { from: 2, before: 0 }]);
    expect([source.length, source.close[1], source.close[2], source.traded, source.volume[2]]).toEqual([3, 8, 0, true, 7]);
    expect([source.lows.read(0, 3).low, source.highs.read(0, 3).high]).toEqual([-1, 9]);
    expect([...close]).toEqual([3, 4]);
  });
  it("can be a list of bars as well, and are made once from it", () => {
    const list = [{ time: 0, open: 1, high: 5, low: 0, close: 3 }, { time: 10, open: 3, high: 6, low: 1, close: 4, volume: 9 }];
    const source = asBars(list);
    expect([source.length, source.traded, [...source.close], [...source.volume]]).toEqual([2, true, [3, 4], [0, 9]]);
    expect(asBars(list)).toBe(source);
    source.prepend([{ time: -10, open: 1, high: 1, low: 1, close: 1 }]);
    expect([source.length, source.origin, source.close[0], source.close[2]]).toEqual([3, -1, 1, 4]);
    expect(bars(list.map(({ time, open, high, low, close }) => ({ time, open, high, low, close }))).traded).toBe(false);
    // Somebody who adds to the list they gave gets others.
    list.push({ time: 20, open: 4, high: 4, low: 4, close: 4 });
    expect(asBars(list).length).toBe(3);
  });
  it("keep their places when earlier ones are put in front", () => {
    const source = made(300);
    const [place, time] = [source.place(source.time[40]), source.time[40]];
    const early = { start: source.time[0] - 50 * MINUTE, step: MINUTE };
    source.prepend({ time: early, open: Array(20).fill(1), high: Array(20).fill(2), low: Array(20).fill(0.5), close: Array(20).fill(1) });
    expect([source.length, source.origin]).toEqual([320, -20]);
    expect(source.place(time)).toBe(place);
    expect(source.moment(place)).toBe(time);
    expect(source.lows.read(0, 30).low).toBe(0.5);
  });
  it("have a place for any moment, in a night, before the first and after the last", () => {
    const source = made(200);
    for (const position of [-12, 0, 0.25, 77.5, 78, 199, 230.5]) expect(source.place(source.moment(position))).toBeCloseTo(position, 6);
    // The night between two days is as wide as one bar.
    expect(source.time[78] - source.time[77]).toBeGreaterThan(DAY / 2);
    expect(source.place(source.time[78]) - source.place(source.time[77])).toBe(1);
  });
  it("averaged, go on from where they were", () => {
    const [whole, source] = [made(400), made(390)];
    const live = averaged(source);
    source.subscribe((change) => live.catchUp(change));
    for (let index = 390; index < 400; index += 1) {
      source.update({ time: whole.time[index], open: whole.open[index], high: whole.open[index], low: whole.open[index], close: whole.open[index] });
      source.update({ time: whole.time[index], open: whole.open[index], high: whole.high[index], low: whole.low[index], close: whole.close[index] });
    }
    const all = averaged(whole);
    for (const row of ["open", "high", "low", "close"] as const) for (let index = 0; index < 400; index += 1) expect(live[row][index]).toBe(all[row][index]);
    expect(all.close[7]).toBeCloseTo((whole.open[7] + whole.high[7] + whole.low[7] + whole.close[7]) / 4);
  });
  it("find what another cost by then, and nothing before it was there", () => {
    const source = made(100);
    const other = bars({ time: [source.time[10] + 1, source.time[50]], open: [1, 1], high: [1, 1], low: [1, 1], close: [7, 9] });
    const row = alongside(source, other, new Float64Array(0));
    expect([row[10], row[11], row[49], row[50], row[99]]).toEqual([Number.NaN, 7, 7, 9, 9]);
    row.fill(0, 60);
    expect(alongside(source, other, row, 60)[99]).toBe(9);
  });
  it("say how long one lasts, though every day of them is as long as the next", () => {
    // Nine to a day: looked at evenly, each could be the last before a night.
    expect(hourly().step).toBe(60 * MINUTE);
    expect(daily().step).toBe(DAY);
  });
  it("find the highest and the lowest of any stretch, and say which it was", () => {
    const source = made(3000, 41);
    const random = seeded(8);
    for (let time = 0; time < 200; time += 1) {
      const from = Math.floor(random() * 2900);
      const to = from + 1 + Math.floor(random() * (3000 - from));
      const highs = Array.from(source.high.subarray(from, to));
      const lows = Array.from(source.low.subarray(from, to));
      expect(farthestOf(source.high, from, to, true, source.highs)).toBe(from + highs.indexOf(Math.max(...highs)));
      expect(farthestOf(source.low, from, to, false, source.lows)).toBe(from + lows.indexOf(Math.min(...lows)));
    }
    expect(farthestOf(source.high, 5, 5, true)).toBe(-1);
  });
  it("of a day and of its hours are over one another, and leave as much empty past the end", () => {
    const [days, hours] = [daily(), hourly()];
    for (const place of [-3, 100, 800.2, 800.5, 801.3, 1558, 1559.4, 1564]) {
      const time = timeAt(days, place);
      expect(placeAt(days, time)).toBeCloseTo(place, 6);
      // Nine hours to a day, whose nights are in the day and not between its hours.
      expect(Math.abs((placeAt(hours, time) + 0.5) / 9 - (place + 0.5)), String(place)).toBeLessThan(0.36);
    }
    expect(timeAt(days, days.length - 1 - 0.5)).toBe(days.time[days.length - 1]);
  });
  it("have a pyramid that takes another last figure", () => {
    const row = Float64Array.from({ length: 300 }, (_, index) => Math.sin(index) * 50);
    for (const length of [1, 16, 17, 64, 65, 128, 256, 257, 300]) {
      const pyramid = createPyramid(row, length);
      const next = row.slice();
      next[length - 1] = 999;
      pyramid.renew(next, length);
      expect(pyramid.read(0, length).high).toBe(999);
      next[length - 1] = -999;
      pyramid.renew(next, length);
      expect(pyramid.read(0, length).high).toBeLessThan(51);
      expect(pyramid.read(0, length).low).toBe(-999);
    }
  });
});

describe("where bars stand", () => {
  it("on whole pixels, as far apart as each other, with the wick in the middle", () => {
    for (const ratio of [1, 1.5, 2, 3])
      for (let step = 1; step <= 60 * ratio; step += 1) {
        const { body, wick, gap, slim } = shapeOf(step, ratio);
        expect(body + gap, `${step} at ${ratio}`).toBe(step);
        for (const each of [body, wick, gap]) expect(Number.isInteger(each)).toBe(true);
        if (slim) expect(wick).toBe(body);
        else expect((body - wick) % 2, `${step} at ${ratio}`).toBe(0);
        if (step > 1) expect(gap).toBeGreaterThan(0);
        // Never more air than body, and never a wall.
        if (step > 3) expect(gap / step).toBeLessThan(0.42);
      }
  });
  it("and stay as far apart while they're dragged, whatever part of a pixel that comes to", () => {
    for (const step of [1, 3, 7, 14])
      for (let share = 0; share < 1; share += 0.0317) {
        const slots = slotsOf(1000.5 + share, 1000.5 + share + 840 / step, 840);
        const edges = Array.from({ length: slots.to - slots.from }, (_, index) => slots.edge(slots.from + index));
        for (let index = 1; index < edges.length; index += 1) expect(edges[index] - edges[index - 1]).toBe(step);
        expect(edges[0]).toBeLessThanOrEqual(0);
        expect(edges[edges.length - 1] + step).toBeGreaterThanOrEqual(840);
      }
  });
  it("several to a pixel, always the same ones together", () => {
    const one = slotsOf(1000, 9400, 1200);
    const other = slotsOf(1003.7, 9403.7, 1200);
    expect(one.each).toBe(7);
    expect([one.from % 7, other.from % 7]).toEqual([0, 0]);
    expect([whole(6.6), whole(1.2), whole(0.45), whole(0.31)]).toEqual([7, 1, 0.5, 1 / 3]);
  });
  it("with words under them that never touch, and don't come and go while they're dragged", () => {
    for (const [every, zone] of [[5 * MINUTE, "UTC"], [MINUTE, "America/New_York"], [30 * MINUTE, "Europe/Madrid"]] as const) {
      const source = made(9000, 3, every);
      const clock = clockOf("en-GB", zone);
      for (const step of [0.4, 1, 3, 8, 22, 60]) {
        const [apart, wide] = [56 / step, 900 / step];
        const known = new Map<number, string>();
        for (let from = 2000; from < 2000 + apart * 2; from += Math.max(1, apart / 7)) {
          const ticks = barTicks(source, clock, from, from + wide, apart);
          expect(ticks.length, `${every / MINUTE}m at ${step}`).toBeGreaterThan(wide > 9000 ? 0 : 2);
          ticks.forEach((tick, index) => {
            if (index) expect(tick.index - ticks[index - 1].index).toBeGreaterThanOrEqual(apart * 0.64);
            if (tick.index > from + apart && tick.index < from + wide - apart) {
              if (known.has(tick.index)) expect(known.get(tick.index)).toBe(tick.text);
              known.set(tick.index, tick.text);
            }
          });
        }
      }
    }
  });
  it("have the beginning and the middle of a month, where there's no room for its weeks", () => {
    const days = daily();
    const ticks = barTicks(days, clockOf("en"), 1400, 1500, 8, 6);
    expect(new Set(ticks.map(({ index }) => Math.ceil(new Date(days.time[index]).getUTCDate() / 8)))).toEqual(new Set([1, 2, 3].filter((week) => ticks.some(({ index }) => Math.ceil(new Date(days.time[index]).getUTCDate() / 8) === week))));
    const months = new Map<number, number>();
    for (const { index } of ticks) months.set(new Date(days.time[index]).getUTCMonth(), (months.get(new Date(days.time[index]).getUTCMonth()) ?? 0) + 1);
    // Every whole month has both.
    expect([...months.values()].slice(1, -1).every((many) => many === 2)).toBe(true);
  });
  it("have a stroke for each week between them, never where there's no room for one", () => {
    const days = daily();
    const strokes = barStrokes(days, clockOf("en"), 1400, 1500, 8, 6, 1);
    expect(strokes.length).toBeGreaterThan(15);
    for (const apart of [8, 40, 200]) {
      const all = barStrokes(days, clockOf("en"), 300, 1500, apart, apart * 0.75, apart / 9);
      all.forEach((index, place) => place && expect(index - all[place - 1]).toBeGreaterThanOrEqual((apart / 9) * 0.6));
    }
  });
  it("show all of what was asked for, however wide the chart is and whatever the screen", () => {
    const end = 1559;
    for (const ratio of [1, 1.5, 2, 3])
      for (let width = 244; width <= 1400; width += 17) {
        const wide = Math.round(width * ratio);
        const least = holding(wide, 1560 * 1.06);
        for (const count of [22, 64, 130, 252, 752, 1254, 1560]) {
          const { range: [from, to], step } = framed(end - count + 1, end, end, wide, [least, WIDEST * ratio]);
          const said = `${count} at ${width}×${ratio}`;
          expect(from, said).toBeLessThanOrEqual(end - count + 0.5 + 1e-6);
          expect(to, said).toBeGreaterThan(end + 0.5);
          // The usual air and no more.
          expect(to - end - 0.5, said).toBeLessThanOrEqual(airOf(to - from) + 1e-6);
          expect(wide / (to - from), said).toBeCloseTo(step, 6);
          if (step >= 2) expect(Number.isInteger(step), said).toBe(true);
          const middle = framed(400, 400 + count - 1, end, wide, [least, WIDEST * ratio]).range;
          if (400 + count - 1 < end) expect([middle[0] <= 399.5 + 1e-6, middle[1] >= 400 + count - 0.5 - 1e-6], said).toEqual([true, true]);
        }
      }
  });
  it("aren't left out at one end while there's nothing to see at the other", () => {
    // Out from the middle of the last two hundred, four times as much each time.
    let range: [number, number] = [1360, 1567];
    const all = [-0.5, 1559.5] as const;
    for (let time = 0; time < 4; time += 1) {
      const from = outward(range, 1.6, (range[0] + range[1]) / 2, all, airOf((range[1] - range[0]) * 1.6));
      range = [from, from + (range[1] - range[0]) * 1.6];
      expect(range[1] - all[1]).toBeLessThanOrEqual(Math.max(airOf(range[1] - range[0]), (range[1] - range[0]) * 0.06) + 1);
    }
    // Where there are bars on both sides, it's about where the hand is.
    expect(outward([600, 700], 2, 650, all, 9)).toBe(550);
  });
  it("say a new day louder than an hour, and a new month louder than a day", () => {
    const source = made(4000);
    const ticks = barTicks(source, clockOf("en-GB"), 0, 220, 14);
    expect(ticks.map(({ text, rank }) => `${text}${rank ? "!" : ""}`)).toEqual(expect.arrayContaining(["2!", "3!", "12:00"]));
    const days = barTicks(source, clockOf("en-GB"), 0, 3900, 200);
    expect(days.some(({ text, rank }) => text === "2026" && rank > 1)).toBe(true);
  });
  it("leave no month out for being a short one", () => {
    const source = made(3000, 5, 390 * MINUTE);
    for (const apart of [18, 20, 22, 23]) {
      const months = barTicks(source, clockOf("en-GB"), 200, 700, apart).map(({ index }) => new Date(source.time[index]).getUTCMonth());
      months.forEach((month, index) => index && expect((month - months[index - 1] + 12) % 12, `${apart}`).toBe(1));
    }
  });
  it("know where a day, a week, a month and a year begin", () => {
    const source = made(3000);
    const row = beginnings(source, clockOf("en-GB"), new Uint8Array(0));
    for (let index = 1; index < source.length; index += 1) {
      const [was, is] = [new Date(source.time[index - 1]), new Date(source.time[index])];
      const expected = was.getUTCFullYear() !== is.getUTCFullYear() ? 4 : was.getUTCMonth() !== is.getUTCMonth() ? 3 : is.getTime() - was.getTime() > 2 * DAY ? 2 : was.getUTCDate() !== is.getUTCDate() ? 1 : 0;
      expect(row[index], is.toISOString()).toBe(expected);
    }
  });
});

const all: Indicator[] = [
  { kind: "sma", length: 9 }, { kind: "ema", length: 21 }, { kind: "wma", length: 14 }, { kind: "bollinger" }, { kind: "vwap" }, { kind: "vwap", anchor: "week" }, { kind: "ichimoku" }, { kind: "supertrend" },
  { kind: "volume" }, { kind: "rsi" }, { kind: "macd" }, { kind: "stochastic" }, { kind: "atr" }, { kind: "obv" },
  { kind: (each, index, before) => (Number.isNaN(before) ? each.close[index] : before + (each.close[index] - before) / 5) },
];
const rowsOf = (given: Indicator, source: Bars) => {
  const known = knownOf(given);
  const rows = Array.from({ length: known.plots.length + known.keeps }, () => new Float64Array(source.time.length));
  return { known, rows, plots: known.plots.length };
};
const given = (source: Bars) => ({ bars: source, begins: beginnings(source, clockOf("en-GB"), new Uint8Array(0)) });

describe("indicators", () => {
  const source = made(2200);
  const { close, high, low, volume } = source;
  const whole = (each: Indicator) => {
    const { known, rows } = rowsOf(each, source);
    reckon(known, given(source), rows, 0, source.length);
    return rows;
  };
  it("come to the same whether they're worked out at once or go on from any bar", () => {
    const random = seeded(99);
    for (const each of all) {
      const rows = whole(each);
      const { known, rows: again, plots } = rowsOf(each, source);
      for (let from = 0; from < source.length; ) {
        const to = Math.min(source.length, from + 1 + Math.floor(random() * 300));
        // The last bar more than once, as when its price goes up and down.
        reckon(known, given(source), again, from, to);
        reckon(known, given(source), again, to - 1, to);
        reckon(known, given(source), again, to - 1, to);
        from = to;
      }
      for (let plot = 0; plot < plots; plot += 1)
        for (let index = 0; index < source.length; index += 1) {
          const [one, other] = [rows[plot][index], again[plot][index]];
          if (one !== other && !(one !== one && other !== other)) expect(other, `${known.name} ${plot} at ${index}`).toBeCloseTo(one, 7);
        }
    }
  });
  const window = (index: number, length: number) => Array.from({ length }, (_, at) => index - length + 1 + at);
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  it("are what their books say", () => {
    const places = [60, 700, 1537, 2199];
    const [sma] = whole({ kind: "sma", length: 20 });
    const [wma] = whole({ kind: "wma", length: 10 });
    const [middle, upper, lower] = whole({ kind: "bollinger", length: 20, width: 2 });
    const [quick] = whole({ kind: "stochastic", length: 14, smooth: 1, signal: 3 });
    const [conversion, , , leadB] = whole({ kind: "ichimoku" });
    const [atr] = whole({ kind: "atr", length: 5 });
    for (const at of places) {
      const twenty = window(at, 20).map((index) => close[index]);
      expect(sma[at]).toBeCloseTo(mean(twenty), 8);
      expect(middle[at]).toBeCloseTo(mean(twenty), 8);
      const spread = Math.sqrt(mean(twenty.map((value) => (value - mean(twenty)) ** 2)));
      expect(upper[at] - lower[at]).toBeCloseTo(spread * 4, 8);
      expect(wma[at]).toBeCloseTo(window(at, 10).reduce((sum, index, weight) => sum + close[index] * (weight + 1), 0) / 55, 8);
      const [top, bottom] = [Math.max(...window(at, 14).map((index) => high[index])), Math.min(...window(at, 14).map((index) => low[index]))];
      expect(quick[at]).toBeCloseTo((100 * (close[at] - bottom)) / (top - bottom), 8);
      expect(conversion[at]).toBeCloseTo((Math.max(...window(at, 9).map((index) => high[index])) + Math.min(...window(at, 9).map((index) => low[index]))) / 2, 8);
      expect(leadB[at]).toBeCloseTo((Math.max(...window(at, 52).map((index) => high[index])) + Math.min(...window(at, 52).map((index) => low[index]))) / 2, 8);
      expect(atr[at]).toBeGreaterThan(0);
    }
    expect([sma[18], Number.isNaN(sma[19])]).toEqual([Number.NaN, false]);
    // By hand: 1, 2, 3, then half of what's left each time.
    const steps = bars({ time: { start: 0, step: DAY }, open: [1, 2, 3, 7], high: [1, 2, 3, 7], low: [1, 2, 3, 7], close: [1, 2, 3, 7] });
    const { known, rows } = rowsOf({ kind: "ema", length: 3 }, steps);
    reckon(known, given(steps), rows, 0, 4);
    expect([...rows[0].slice(0, 4)]).toEqual([Number.NaN, Number.NaN, 2, 4.5]);
    const [rsi] = whole({ kind: "rsi" });
    for (const at of places) expect(rsi[at] > 0 && rsi[at] < 100).toBe(true);
  });
  it("begin the day's average again every morning", () => {
    const [vwap, upper] = whole({ kind: "vwap", width: 1 });
    const begins = given(source).begins;
    const morning = Array.from(begins).findIndex((mark, index) => index > 500 && mark > 0);
    const price = (index: number) => (high[index] + low[index] + close[index]) / 3;
    expect(vwap[morning]).toBeCloseTo(price(morning), 8);
    const noon = Array.from({ length: 30 }, (_, index) => morning + index);
    const sum = noon.reduce((total, index) => total + volume[index], 0);
    const weighted = noon.reduce((total, index) => total + price(index) * volume[index], 0) / sum;
    expect(vwap[morning + 29]).toBeCloseTo(weighted, 8);
    expect(upper[morning + 29] - weighted).toBeCloseTo(Math.sqrt(noon.reduce((total, index) => total + volume[index] * (price(index) - weighted) ** 2, 0) / sum), 7);
  });
  it("leave out what's beside it when that's no way off", () => {
    const { known, rows } = rowsOf({ kind: "vwap", width: 0 }, source);
    expect([known.plots.length, rows.length]).toEqual([1, 3]);
    reckon(known, given(source), rows, 0, source.length);
    expect(rows[0]).toEqual(whole({ kind: "vwap" })[0]);
  });
  it("begin it each week when every bar is a day", () => {
    const days = made(400, 23, DAY);
    const [rows, mondays] = [rowsOf({ kind: "vwap" }, days), rowsOf({ kind: "vwap", anchor: "week" }, days)].map(({ known, rows: into }) => {
      reckon(known, given(days), into, 0, days.length);
      return into[0];
    });
    expect(rows).toEqual(mondays);
    // At every day it would only be that day's own price.
    const same = Array.from({ length: 400 }, (_, index) => Math.abs(rows[index] - (days.high[index] + days.low[index] + days.close[index]) / 3) < 1e-9).filter(Boolean).length;
    expect(same).toBeLessThan(130);
  });
  it("have the trend on one side of the price at a time", () => {
    const [rising, falling] = whole({ kind: "supertrend" });
    let turns = 0;
    for (let index = 12; index < source.length; index += 1) {
      expect(Number.isNaN(rising[index])).toBe(!Number.isNaN(falling[index]));
      if (rising[index] === rising[index]) expect(rising[index]).toBeLessThanOrEqual(close[index]);
      else expect(falling[index]).toBeGreaterThanOrEqual(close[index]);
      if (Number.isNaN(rising[index]) !== Number.isNaN(rising[index - 1])) turns += 1;
    }
    expect(turns).toBeGreaterThan(4);
  });
  it("spread what changed hands over where it did, and lose none", () => {
    for (const [from, to] of [[0, 2200], [300, 340]]) {
      const reach = [source.lows.read(from, to).low, source.highs.read(from, to).high] as const;
      const profile = profileOf(source, from, to, 40, reach);
      const sum = [...profile.up, ...profile.down].reduce((total, value) => total + value, 0);
      expect(sum).toBeCloseTo(volume.slice(from, to).reduce((total, value) => total + value, 0), 3);
      const held = Array.from({ length: 40 }, (_, row) => (row >= profile.from && row <= profile.to ? profile.up[row] + profile.down[row] : 0)).reduce((total, value) => total + value, 0);
      expect(held / sum).toBeGreaterThanOrEqual(0.7);
      expect(profile.busiest >= profile.from && profile.busiest <= profile.to).toBe(true);
    }
  });
  it("say all there is to set about each, with a value inside its limits", () => {
    for (const kind of Object.keys(kinds) as IndicatorKind[]) {
      const known = knownOf({ kind } as Indicator);
      for (const { key, value, min, max, choices } of known.fields) {
        expect(known.settings[key]).toBe(value);
        if (choices) expect(choices).toContain(value);
        else expect(Number(value) >= min! && Number(value) <= max!, `${kind} ${key}`).toBe(true);
      }
    }
  });
});

describe("bars that are missing", () => {
  const holes = (rows: Bars, missing: readonly number[]) => {
    const copy = (row: Float64Array) => Float64Array.from(row.subarray(0, rows.length), (value, index) => (missing.includes(index) ? Number.NaN : value));
    return bars({ time: rows.time.slice(0, rows.length), open: copy(rows.open), high: copy(rows.high), low: copy(rows.low), close: copy(rows.close), volume: copy(rows.volume) });
  };
  const without = (rows: Bars, missing: readonly number[]) => {
    const kept = (row: Float64Array) => row.slice(0, rows.length).filter((_, index) => !missing.includes(index));
    return bars({ time: kept(rows.time), open: kept(rows.open), high: kept(rows.high), low: kept(rows.low), close: kept(rows.close), volume: kept(rows.volume) });
  };
  const missing = [0, 1, 300, 301, 302, 700, 1199];
  const source = made(1200);
  const gapped = holes(source, missing);

  it("are known, and none is made up for them", () => {
    expect(withoutGaps(source)).toBe(null);
    expect([isThere(gapped, 299), isThere(gapped, 300), lastThere(gapped, 1199), lastThere(gapped, 302), lastThere(gapped, 1)]).toEqual([true, false, 1198, 299, -1]);
  });
  it("leave every indicator what it would be without them, and nothing where they are", () => {
    const solid = withoutGaps(gapped)!;
    const plain = without(source, missing);
    expect(solid.bars.length).toBe(plain.length);
    for (const each of all) {
      const [mine, theirs] = [solid.bars, plain].map((some) => {
        const { known, rows } = rowsOf(each, some);
        reckon(known, given(some), rows, 0, some.length);
        return rows;
      });
      expect(mine).toEqual(theirs);
      if (!mine[0]) continue;
      const row = new Float64Array(gapped.length);
      solid.spread(mine[0], row, 0);
      for (const index of missing) expect(row[index]).toBeNaN();
      expect(row[299]).toEqual(mine[0][297]);
      expect(row[303]).toEqual(mine[0][298]);
    }
  });
  it("are taken in when they come, one after another or late", () => {
    const live = holes(source, [100, 1198, 1199]);
    const solid = withoutGaps(live)!;
    live.subscribe(solid.catchUp);
    const bar = (index: number, time = source.time[index]) => ({ time, open: source.open[index], high: source.high[index], low: source.low[index], close: source.close[index], volume: source.volume[index] });
    live.update(bar(1199));
    expect(solid.bars.length).toBe(1198);
    expect(solid.bars.close[1197]).toBe(source.close[1199]);
    live.update(bar(5, source.time[1199] + 5 * MINUTE));
    expect(solid.bars.length).toBe(1199);
    live.update(bar(1198));
    expect(solid.bars.length).toBe(1200);
    expect([solid.at(99), solid.at(100), solid.at(101)]).toEqual([99, 100, 100]);
  });
  it("are gone over by an average of bars", () => {
    const { open, close } = averaged(gapped);
    expect(close[301]).toBeNaN();
    expect(open[303]).toBeCloseTo((open[299] + close[299]) / 2, 9);
  });
});

describe("what stands at the side", () => {
  const heights = (first: number | null, rest: number[], from = 0, to = 300, under = 0) => {
    const placed = placeTags(first === null ? null : { key: "first", y: first, half: 9 }, rest.map((y, index) => ({ key: String(index), y, half: 9 })), from, to, under);
    return { first: placed.get("first"), rest: rest.map((_, index) => placed.get(String(index))!) };
  };
  it("never touches, and the price as it stands is where it belongs", () => {
    const random = seeded(77);
    for (let time = 0; time < 300; time += 1) {
      const under = time % 2 ? 15 : 0;
      const first = random() * 300;
      const { first: price, rest } = heights(first, Array.from({ length: 1 + (time % 9) }, () => random() * 340 - 20), 0, 300, under);
      if (first > 9 && first < 291 - under) expect(price!.y).toBe(first);
      const all = [{ y: price!.y, top: price!.y - 9, bottom: price!.y + 9 + under }, ...rest.map(({ y }) => ({ y, top: y - 9, bottom: y + 9 }))].sort((one, other) => one.y - other.y);
      all.forEach(({ top, bottom }, index) => {
        expect(top).toBeGreaterThanOrEqual(-1e-6);
        expect(bottom).toBeLessThanOrEqual(300 + 1e-6);
        if (index) expect(top).toBeGreaterThanOrEqual(all[index - 1].bottom - 1e-6);
      });
    }
  });
  it("keeps its order and moves no further than it has to", () => {
    expect(heights(150, [80, 220]).rest.map(({ y }) => y)).toEqual([80, 220]);
    const { rest } = heights(150, [140, 146, 155]);
    expect(rest[0].y).toBeLessThan(rest[1].y);
    expect(rest[1].y).toBeCloseTo(132, 6);
    expect(rest[2].y).toBeCloseTo(168, 6);
  });
  it("says which way what's out of sight is", () => {
    const { rest } = heights(150, [-40, 90, 900]);
    expect(rest.map(({ way }) => way)).toEqual(["up", null, "down"]);
    expect(rest[0].y).toBeCloseTo(9, 6);
    expect(rest[2].y).toBeCloseTo(291, 6);
  });
});

describe("two charts that go together", () => {
  it("tell what a hand does, and never answer each other", () => {
    const told: string[] = [];
    type Range = readonly [number, number];
    const make = (name: string) => {
      let range: Range = [0, 1];
      const self = {
        beside: null as null | { show: (range: Range) => void },
        get range() { return range; },
        hand(next: Range) {
          echo.own();
          range = next;
          echo.tell(range, false);
        },
        /** What moves by itself after the hand has let go. */
        glide(next: Range, over: boolean) {
          range = next;
          echo.tell(range, over);
        },
        show: (next: Range) => {
          echo.told(() => {
            if (next[0] === range[0] && next[1] === range[1]) return false;
            range = next;
          });
          echo.tell(range, true);
        },
      };
      const echo = createEcho<Range>((next) => {
        told.push(`${name} ${next.join("–")}`);
        self.beside?.show(next);
      });
      return self;
    };
    const [one, other] = [make("one"), make("other")];
    [one.beside, other.beside] = [other, one];
    one.hand([5, 9]);
    one.glide([6, 10], false);
    one.glide([7, 11], true);
    // After that it isn't the hand's any more, and nobody hears of it.
    one.glide([8, 12], true);
    expect(told).toEqual(["one 5–9", "one 6–10", "one 7–11"]);
    expect(other.range).toEqual([7, 11]);
    other.hand([1, 2]);
    expect(told.slice(3)).toEqual(["other 1–2"]);
    expect(one.range).toEqual([1, 2]);
    // The same again is nothing new.
    other.hand([1, 2]);
    expect(told).toHaveLength(4);
  });
});

describe("prices that never were", () => {
  it("are the same by the minute as by the day", () => {
    const [short, long] = [minutes(), others()[1].bars];
    expect(short.close.length).toBeGreaterThan(500_000);
    const days = gathered(short, DAY);
    const from = long.length - days.close.length;
    for (const name of ["time", "open", "high", "low", "close"] as const) for (let day = 0; day < days.close.length; day += 1) if (Math.abs(days[name][day] - long[name][from + day]) > 0.011) expect.fail(`${name} on day ${day}: ${days[name][day]} and ${long[name][from + day]}`);
    for (let index = 0; index < short.close.length; index += 997) {
      expect(short.high[index]).toBeGreaterThanOrEqual(Math.max(short.open[index], short.close[index]));
      expect(short.low[index]).toBeLessThanOrEqual(Math.min(short.open[index], short.close[index]));
    }
  });
});

describe("a view with room past its end", () => {
  let frames: ((now: number) => void)[] = [];
  let now = 0;
  const run = (count: number) => {
    for (let index = 0; index < count; index += 1) {
      now += 16;
      const due = frames;
      frames = [];
      due.forEach((frame) => frame(now));
    }
  };
  beforeEach(() => {
    vi.stubGlobal("requestAnimationFrame", (work: (now: number) => void) => frames.push(work));
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {} }));
    vi.stubGlobal("document", { addEventListener() {} });
  });
  afterEach(() => {
    run(200);
    frames = [];
    vi.unstubAllGlobals();
  });
  const roomy = () => {
    const view = createView({ start: [900, 1010], whole: [0, 1000], room: (width) => [width * 0.3, width * 0.5], most: (all) => Math.max(all, 200) });
    return view;
  };
  it("goes that far and no further, and comes back", () => {
    const view = roomy();
    view.go(980, 1090, true);
    expect([view.from, view.to]).toEqual([945, 1055]);
    view.hold(1000, 1110);
    expect(view.to).toBeGreaterThan(1055);
    expect(view.to).toBeLessThan(1110);
    view.release();
    run(120);
    expect(view.to).toBeCloseTo(1055);
    view.go(-500, -390, true);
    expect(view.from).toBe(-33);
  });
  it("goes along with what comes in at the end, keeping its distance", () => {
    const view = roomy();
    const me = {};
    view.reach(me, [0, 1000]);
    view.reach(me, [0, 1003]);
    run(80);
    expect([view.from, view.to]).toEqual([903, 1013]);
    view.go(500, 610, true);
    view.reach(me, [0, 1004]);
    run(80);
    expect(view.to).toBe(610);
    // Not out of somebody's hand.
    view.hold(895, 1005);
    view.reach(me, [0, 1009]);
    run(10);
    expect(view.to).toBe(1005);
  });
  it("isn't stopped on its way by what's put in front", () => {
    const view = roomy();
    const me = {};
    view.reach(me, [0, 1000]);
    view.hold(600, 710);
    view.release(-900);
    run(4);
    const before = view.from;
    view.reach(me, [-500, 1000]);
    expect(view.from).toBe(before);
    expect(view.moving).toBe(true);
    run(300);
    expect(view.from).toBeLessThan(400);
  });
});

describe("what an indicator is known by", () => {
  it("keeps the names that are given, and never gives one twice", () => {
    expect(keysOf([{ kind: "ema" }, { kind: "ema" }, { kind: "rsi" }, { kind: () => 1 }])).toEqual(["ema~1", "ema~2", "rsi~1", "own~1"]);
    // One that was named by the chart and handed back stands beside a new one.
    expect(keysOf([{ kind: "ema", id: "ema~1" }, { kind: "ema" }, { kind: "ema", id: "mine" }])).toEqual(["ema~1", "ema~2", "mine"]);
  });

  it("gives each a colour of its own, and leaves the first to the price", () => {
    expect(colorsOf([{ kind: "ema" }, { kind: "sma" }, { kind: "rsi" }])).toEqual([1, 2, 3]);
    expect(colorsOf([{ kind: "ema" }, { kind: "sma", color: 1 }, { kind: "rsi" }])).toEqual([2, 1, 3]);
    const many = colorsOf(Array.from({ length: 12 }, () => ({ kind: "ema" })));
    expect(new Set(many.slice(0, 7)).size).toBe(7);
    expect(many.every((color) => color > 0 && color < 8)).toBe(true);
  });
});

describe("what's drawn by hand", () => {
  const size = { width: 400, height: 200 };
  const places = [{ x: 100, y: 150 }, { x: 200, y: 50 }];

  it("goes as far as it says: a line between its points, a ray past the edge, a level all the way across", () => {
    expect(strokesOf("line", places, size)).toEqual([[100, 150, 200, 50]]);
    const [[, , x, y]] = strokesOf("ray", places, size);
    expect(x > size.width || y < 0).toBe(true);
    expect((y - 150) / (x - 100)).toBeCloseTo(-1, 9);
    expect(strokesOf("level", places, size)).toEqual([[0, 150, 400, 150]]);
    expect(strokesOf("moment", places, size)).toEqual([[100, 0, 100, 200]]);
    // Both points in one place is a dot, and nothing that can't be reckoned with.
    expect(strokesOf("ray", [places[0], places[0]], size)).toEqual([[100, 150, 100, 150]]);
  });

  it("has the sides of a channel alike, however the third point got there", () => {
    const [[x0, y0, x1, y1], [, z0, , z1]] = strokesOf("channel", [...places, { x: 130, y: 160 }], size);
    expect([x0, y0, x1, y1]).toEqual([100, 150, 200, 50]);
    expect(z0 - y0).toBeCloseTo(40, 9);
    expect(z1 - y1).toBeCloseTo(40, 9);
  });

  it("knows how far a hand is, and that inside is on it", () => {
    expect(awayFrom("line", places, size, { x: 150, y: 100 })).toBeCloseTo(0, 9);
    expect(awayFrom("line", places, size, { x: 210, y: 50 })).toBeCloseTo(10, 9);
    // Within a rectangle is on it, but a line that crosses there is nearer.
    const within = awayFrom("box", places, size, { x: 150, y: 90 });
    expect(within).toBeGreaterThan(0);
    expect(within).toBeLessThan(6);
    expect(awayFrom("box", places, size, { x: 250, y: 90 })).toBe(50);
    expect(awayFrom("channel", [...places, { x: 100, y: 190 }], size, { x: 150, y: 120 })).toBeLessThan(6);
    expect(awayFrom("channel", [...places, { x: 100, y: 190 }], size, { x: 150, y: 60 })).toBeGreaterThan(20);
    expect(awayFrom("text", places, size, { x: 90, y: 100 })).toBe(Number.POSITIVE_INFINITY);
    expect(awayFrom("text", places, size, { x: 90, y: 100 }, [], { x: 100, y: 90, width: 50, height: 20 })).toBe(10);
  });

  it("is bent by the handle that's taken, and by no other", () => {
    const points = [{ at: 10, price: 5 }, { at: 20, price: 9 }];
    expect(bent("line", points, 1, { at: 30, price: 1 })).toEqual([{ at: 10, price: 5 }, { at: 30, price: 1 }]);
    // A level has only a price, and a moment only a moment.
    expect(bent("level", [points[0]], 0, { at: 99, price: 7 })).toEqual([{ at: 10, price: 7 }]);
    expect(bent("moment", [points[0]], 0, { at: 99, price: 7 })).toEqual([{ at: 99, price: 5 }]);
    // The corners in between take a side of each.
    expect(bent("box", points, 2, { at: 1, price: 2 })).toEqual([{ at: 1, price: 5 }, { at: 20, price: 2 }]);
    expect(bent("box", points, 3, { at: 1, price: 2 })).toEqual([{ at: 10, price: 2 }, { at: 1, price: 9 }]);
    expect(points[0]).toEqual({ at: 10, price: 5 });
    for (const kind of Object.keys(pointsOf) as DrawingKind[]) expect(handlesOf(kind, [...places, { x: 100, y: 190 }].slice(0, pointsOf[kind]), size).every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y)), kind).toBe(true);
  });

  it("counts a retracement from where the move ended", () => {
    const heights = fibOf([{ at: 0, price: 100 }, { at: 1, price: 200 }]);
    expect(heights[0]).toEqual({ share: 0, price: 200 });
    expect(heights.at(-1)).toEqual({ share: 1, price: 100 });
    expect(heights.find(({ share }) => share === 0.618)!.price).toBeCloseTo(138.2, 9);
  });

  it("goes straight across, straight up or half way between", () => {
    expect(straight({ x: 0, y: 0 }, { x: 100, y: 12 })).toMatchObject({ y: 0 });
    const half = straight({ x: 0, y: 0 }, { x: 100, y: 80 });
    expect(half.x).toBeCloseTo(half.y, 9);
    expect(straight({ x: 0, y: 0 }, { x: 5, y: -90 }).x).toBeCloseTo(0, 9);
  });

  it("goes back and forward again, and forgets what was ahead once something else is done", () => {
    const past = createHistory<number>(3);
    let now = 0;
    const go = (next: number) => {
      past.keep(now);
      now = next;
    };
    [1, 2, 3].forEach(go);
    now = past.back(now);
    now = past.back(now);
    expect([now, past.undo, past.redo]).toEqual([1, true, true]);
    now = past.again(now);
    expect(now).toBe(2);
    go(9);
    expect(past.redo).toBe(false);
    expect(past.again(now)).toBe(9);
    // As far back as it says, and there it stays.
    [10, 11, 12].forEach(go);
    for (let times = 0; times < 9; times += 1) now = past.back(now);
    expect([now, past.undo]).toEqual([9, false]);
  });
});

describe("what's in the page before it wakes", () => {
  const count = 200;
  const close = Array.from({ length: count }, (_, index) => 1000 + index);
  const all = bars({ time: close.map((_, index) => Date.UTC(2026, 0, 1) + index * 86_400_000), open: close, high: close.map((price) => price + 2), low: close.map((price) => price - 2), close });
  const told = (more: Partial<Told> = {}): Told => ({
    label: "Something", bars: all, look: "candles", scale: "linear", clock: clockOf("en", "UTC"), decimals: 2, say: (price, places = 2) => price.toFixed(places), sayMuch: String, sayShare: (change, places = 2) => `${(change * 100).toFixed(places)}%`, sayBars: String, sayTraded: String,
    studies: [], volume: true, others: [], marks: [], lines: [], hours: null, baseline: undefined, until: null, magnet: false, now: null, start: undefined, onEarlier: undefined, onLine: () => {}, onAuto: () => {}, onPass: () => {}, onFree: () => {}, side: 0, onSide: undefined, onView: undefined, onPoint: undefined, ...more,
  });

  it("has the figures of both scales and of the last bar", () => {
    const first = firstLook(told(), 420);
    expect(first.cells).toMatchObject({ close: "1199.00", high: "1201.00", change: "+1.00", share: "0.08%" });
    expect(first.figures).toContain("1160.00");
    expect(first.times).toContain("Jul");
    // Room for as many letters as there are.
    expect(first.side).toBe(sideFor(7));
    expect(first.heights).toHaveLength(1);
  });

  it("says the last price there was, when the last bar has none", () => {
    const row = (values: number[]) => values.map((value, index) => (index === count - 1 ? Number.NaN : value));
    const gapped = bars({ time: all.time, open: row(close), high: row(close), low: row(close), close: row(close) });
    expect(firstLook(told({ bars: gapped }), 420).cells).toMatchObject({ close: "1198.00", change: "+1.00" });
  });

  it("knows only what was known then while it's played again", () => {
    expect(firstLook(told({ until: Date.UTC(2026, 0, 11) }), 420).cells.close).toBe("1010.00");
    expect(firstLook(told({ until: Date.UTC(2025, 0, 1) }), 420).cells).toEqual({});
  });

  it("has a place for each part, and nothing in them without bars", () => {
    const studies = [{ kind: "rsi" }, { kind: "ema" }, { kind: "macd" }].map((each, index) => ({ key: String(index), known: knownOf(each as Indicator), color: "chart-2", hidden: false }));
    const first = firstLook(told({ bars: null, studies }), 420);
    expect(first.heights).toHaveLength(3);
    expect(first.tops[1]).toBe(first.heights[0]);
    expect(first.figures).toBe("");
  });
});
