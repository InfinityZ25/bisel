import { createElement, type ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Distribution } from "../src/components/distribution.js";
import { Heatmap } from "../src/components/heatmap.js";
import { Horizon } from "../src/components/horizon.js";
import { Scatter } from "../src/components/scatter.js";
import { columns } from "../src/lib/plot/columns.js";
import { dayOf, edgesOf, placesOf, runsOf, stepped, STEPS, strideFor, taken, yearOf } from "../src/lib/plot/dense/cells.js";
import { altogether, inCommon, lineThrough } from "../src/lib/plot/dense/common.js";
import { createCrossfilter, differ, type Filter } from "../src/lib/plot/dense/cross.js";
import { alongOf, barsLike, barsOf as barsAlong, BARS, crowdIn, edgeIn, loneSquares, nameFew, placed, radiusFor, reachOf, SIDE, sidesIn, squaresOf, touches, type Dot } from "../src/lib/plot/dense/crowd.js";
import { bandFor, oddness } from "../src/lib/plot/dense/folds.js";
import { turnOver } from "../src/lib/plot/dense/lasso.js";
import { levelFor, levelsOf, NONE } from "../src/lib/plot/dense/levels.js";
import { byLikeness } from "../src/lib/plot/dense/likeness.js";
import { standoutIn, standoutsOf } from "../src/lib/plot/dense/standouts.js";
import { barsOf, boxOf, curveOf, goodWidth, spreadOf, spreadOfCounts, widthsFor } from "../src/lib/plot/dense/spread.js";
import { askDraw, askMove, askWrite } from "../src/lib/plot/frame.js";
import { createFinder } from "../src/lib/plot/reading.js";
import { createView } from "../src/lib/plot/view.js";
import { apples } from "../site/demos/data/clouds.js";
import { APIARIES, hives } from "../site/demos/data/rows.js";

/** The same numbers every time. */
const seeded = (seed: number) => () => ((seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647);

describe("filters that cross", () => {
  const COUNT = 6000;
  const random = seeded(11);
  const late = Float32Array.from({ length: COUNT }, () => (random() < 0.02 ? Number.NaN : Math.round((random() ** 3 * 60 - 3) * 10) / 10));
  const hour = Uint8Array.from({ length: COUNT }, () => Math.floor(random() * 24));
  const line = Uint8Array.from({ length: COUNT }, () => Math.floor(random() ** 2 * 7));
  const names = ["A", "B", "C", "D", "E", "F", "G"];
  /** What a filter is supposed to let through, worked out for each thing by itself. */
  const passes = (filter: Filter | undefined, value: number, index: number) => !filter || ("these" in filter ? filter.these[index] === 1 : "only" in filter ? filter.only.includes(value) : value >= filter.from && value < filter.to);
  let work: (() => void)[] = [];
  beforeEach(() => void (work = []));
  const make = () => createCrossfilter({ late, hour, line: { values: line, names } }, (each) => work.push(each));

  it("say of every chart what going through everything would", () => {
    const things = make();
    const byHour = Uint16Array.from(hour);
    const byLate = Uint16Array.from(late, (value) => (value === value ? Math.floor((value + 3) / 3) : 99));
    const tallies = [
      { tally: things.tally({ places: byHour, size: 24, ignoring: ["hour"], sum: "late" }), places: byHour, size: 24, ignoring: "hour", sum: true },
      { tally: things.tally({ places: byLate, size: 20, ignoring: ["late"] }), places: byLate, size: 20, ignoring: "late", sum: false },
      { tally: things.tally({ places: Uint16Array.from(line), size: 7 }), places: line, size: 7, ignoring: "", sum: false },
    ];
    // The last is no column, but a list of things somebody drew a line round.
    const values: Record<string, ArrayLike<number> | null> = { late, hour, line, drawn: null };
    for (let round = 0; round < 120; round += 1) {
      const which = Math.floor(random() * 4);
      if (random() < 0.15 && things.filters.has(Object.keys(values)[which])) things.filter(Object.keys(values)[which], null);
      else if (which === 3) things.filter("drawn", { these: Uint8Array.from({ length: COUNT }, (_, index) => Number((index * 7 + round * 31) % 100 < 20 + round / 2)) });
      else if (which === 0) things.filter("late", { from: random() * 30 - 5, to: random() * 60 });
      else if (which === 1) things.filter("hour", { from: Math.floor(random() * 12), to: 12 + Math.floor(random() * 13) });
      else things.filter("line", { only: Array.from({ length: 1 + Math.floor(random() * 4) }, () => Math.floor(random() * 7)) });
      // Some are asked for at once and some a few filters later.
      if (random() < 0.4) continue;
      const through = (index: number, but = "") => Object.keys(values).every((name) => name === but || passes(things.filters.get(name), values[name]?.[index] ?? Number.NaN, index));
      let left = 0;
      for (let index = 0; index < COUNT; index += 1) left += Number(through(index));
      expect(things.left).toBe(left);
      for (const { tally, places, size, ignoring, sum } of tallies) {
        if (random() < 0.3) continue;
        const [counts, sums] = [new Array(size).fill(0), new Array(size).fill(0)];
        for (let index = 0; index < COUNT; index += 1) {
          if (!through(index, ignoring) || places[index] >= size || (sum && late[index] !== late[index])) continue;
          counts[places[index]] += 1;
          sums[places[index]] += late[index];
        }
        expect([...tally.counts].slice(0, size)).toEqual(counts);
        if (sum) sums.forEach((each, place) => expect(tally.sums[place]).toBeCloseTo(each, 6));
      }
      expect([...things.failed].filter((bits) => bits === 0).length).toBe(left);
    }
    things.clear();
    expect(things.left).toBe(COUNT);
    expect([...tallies[1].tally.counts]).toEqual([...tallies[1].tally.whole.counts]);
  });

  it("tell once for all that was asked in a frame", () => {
    const things = make();
    let told = 0;
    things.subscribe(() => void (told += 1));
    things.filter("hour", { from: 3, to: 9 });
    things.filter("hour", { from: 4, to: 9 });
    things.filter("line", { only: [2] });
    expect([work.length, told]).toEqual([1, 0]);
    work[0]();
    expect(told).toBe(1);
  });

  it("tell when a hand lets go, though what it drew was there already", () => {
    const work: (() => void)[] = [];
    const things = createCrossfilter({ late: [1, 5, 9] }, (each) => work.push(each));
    const heard: boolean[] = [];
    things.subscribe(() => heard.push(things.held));
    const frame = () => work.splice(0).forEach((each) => each());
    things.held = true;
    things.filter("late", { from: 4, to: 10 });
    frame();
    things.held = true;
    frame();
    things.held = false;
    frame();
    expect(heard).toEqual([true, false]);
    expect(things.left).toBe(2);
  });

  it("know an average and a share of what's left", () => {
    const things = createCrossfilter({ late: [0, 10, 20, Number.NaN], kind: { values: [0, 1, 1, 0], names: ["slow", "fast"] } }, () => {});
    expect(things.average("late")).toBe(10);
    expect(things.share("late", { from: 0, to: 15 })).toBeCloseTo(0.5);
    things.filter("kind", { only: [1] });
    expect(things.average("late")).toBe(15);
    expect(things.share("late", { from: 0, to: 15 })).toBeCloseTo(0.5);
    // What isn't known passes nothing.
    things.filter("late", { from: -Infinity, to: Infinity });
    things.filter("kind", null);
    expect(things.left).toBe(3);
  });

  it("say what there's more of than usual, once there's enough of it", () => {
    const kinds = ["a", "b", "c", "d", "e", "f", "g", "h"];
    // Late things happen on Tuesdays and Wednesdays, and mostly to D.
    const [rand, count] = [seeded(12), 20_000];
    const day = Float32Array.from({ length: count }, () => Math.floor(rand() * 70));
    const kind = Uint8Array.from({ length: count }, () => Math.floor(rand() * 8));
    const minutes = Float32Array.from({ length: count }, (_, index) => rand() * 10 + (day[index] % 7 > 0 && day[index] % 7 < 3 && kind[index] === 3 ? 20 : 0));
    const weekday = Uint8Array.from(day, (each) => each % 7);
    const things = createCrossfilter({ day, minutes, kind: { values: kind, names: kinds }, weekday: { values: weekday, names: kinds.slice(0, 7) } }, (work) => work());
    const ask = () => standoutsOf(things, ["kind", { column: "weekday", ordered: true }, { column: "day", step: 1 }]);
    expect(ask()).toEqual([]);
    things.filter("minutes", { from: 20, to: Infinity });
    const found = ask();
    expect(found.every(({ times }, index) => !index || times <= found[index - 1].times)).toBe(true);
    const [first, second] = ["kind", "weekday"].map((name) => found.find(({ column }) => column === name)!);
    expect([first.column, first.filter, second.column, second.filter]).toEqual(["kind", { only: [3] }, "weekday", { only: [1, 2] }]);
    expect([first.times, second.times]).toEqual([expect.closeTo(8, 0), expect.closeTo(3.5, 0)]);
    expect(first.count).toBe(things.left);
    // What's filtered already is no news.
    things.filter("kind", first.filter);
    expect(ask().map(({ column }) => column)).not.toContain("kind");
    // Too few to say anything of.
    things.filter("day", { from: 1, to: 2 });
    expect(standoutsOf(things, ["weekday"], 1000)).toEqual([]);
    expect(standoutIn([40, 0, 0], [40, 0, 9], 3, 40, 4000, 30, true)).toMatchObject({ from: 0, to: 1, times: 100, count: 40 });
    expect(standoutIn([1], [1], 1, 0, 1, 1, false)).toBeNull();
  });
  it("say which charts have something to draw again", () => {
    const things = make();
    const byHour = things.tally({ places: Uint16Array.from(hour), size: 24, ignoring: ["hour"] });
    const byLine = things.tally({ places: Uint16Array.from(line), size: 7 });
    const before = [byHour.edition, byLine.edition];
    // The chart a hand draws on heeds everything but itself.
    things.filter("hour", { from: 3, to: 9 });
    expect([byHour.edition, byLine.edition].map((now, index) => now !== before[index])).toEqual([false, true]);
    const then = byLine.edition;
    // The same again: nobody has gone and nobody has come.
    things.filter("hour", { from: 3, to: 9 });
    expect(byLine.edition).toBe(then);
    things.filter("line", { only: [2] });
    expect(byHour.edition).not.toBe(before[0]);
  });

  it("say which column isn't there, and take nothing for an answer", () => {
    expect(() => make().filter("lat", null)).toThrow(/"lat".*late, hour, line/);
    const none = createCrossfilter({}, () => {});
    expect([none.count, none.left]).toEqual([0, 0]);
    expect(createCrossfilter({ late: [] }, () => {}).left).toBe(0);
  });

  it("only look at what an edge has passed over", () => {
    expect(differ([0, 100], [20, 60])).toEqual([{ from: 0, to: 20, on: false }, { from: 60, to: 100, on: false }]);
    expect(differ([20, 60], [30, 70])).toEqual([{ from: 20, to: 30, on: false }, { from: 60, to: 70, on: true }]);
    expect(differ([0, 10, 20, 30], [0, 10, 20, 30])).toEqual([]);
    expect(differ([0, 10], [10, 20])).toEqual([{ from: 0, to: 10, on: false }, { from: 10, to: 20, on: true }]);
    expect(differ([], [5, 9])).toEqual([{ from: 5, to: 9, on: true }]);
  });
});

describe("a frame", () => {
  afterEach(() => void vi.unstubAllGlobals());

  it("writes on the page when all is drawn, and at once outside of it", () => {
    const [waiting, order]: [FrameRequestCallback[], string[]] = [[], []];
    vi.stubGlobal("requestAnimationFrame", (each: FrameRequestCallback) => waiting.push(each));
    vi.stubGlobal("reportError", () => order.push("reported"));
    askWrite(() => order.push("at once"));
    for (const chart of ["one", "two"])
      askDraw(() => {
        order.push(`${chart} draws`);
        askWrite(() => {
          order.push(`${chart} writes`);
          if (chart === "one") throw new Error("a chart that went");
        });
      });
    askMove(() => void order.push("moves"));
    expect(waiting).toHaveLength(1);
    waiting[0](16);
    expect(order).toEqual(["at once", "moves", "one draws", "two draws", "one writes", "reported", "two writes"]);
    expect(waiting).toHaveLength(1);
  });
});

describe("how figures are spread", () => {
  const random = seeded(3);
  const bell = () => (random() + random() + random() + random() - 2) * 2;
  const waits = Float64Array.from({ length: 4000 }, () => 20 + bell() * 5);

  it("is the same counted as one by one", () => {
    const one = spreadOf(waits);
    const step = 0.5;
    const counts = new Int32Array(200);
    for (const value of waits) counts[Math.floor(value / step)] += 1;
    const counted = spreadOfCounts(counts, 0, step);
    expect(counted.count).toBe(one.count);
    for (const edge of [0, 12, 17.5, 20, 31, 99, 200]) expect(counted.under(edge)).toBe(one.under(edge));
    for (const share of [0.05, 0.25, 0.5, 0.75, 0.95]) expect(Math.abs(counted.at(share) - one.at(share))).toBeLessThan(step);
  });
  it("has the quarters where they are, and nobody where there's nobody", () => {
    const spread = spreadOf([4, 1, null, 3, 2, Number.NaN, 5]);
    expect([spread.count, spread.low, spread.high, spread.at(0.5), spread.at(0.25)]).toEqual([5, 1, 5, 3, 2]);
    expect(boxOf(spreadOf([1, 2, 3, 4, 5, 40]))).toMatchObject({ middle: 3.5, high: 40 });
    expect(boxOf(spreadOf([1, 2, 3, 4, 5, 40])).to).toBeLessThan(10);
    expect([spreadOf([]).at(0.5), spreadOfCounts([0, 0], 0, 1).at(0.5)]).toEqual([Number.NaN, Number.NaN]);
  });
  it("comes in bars that hold everybody once, whatever their width", () => {
    const spread = spreadOf(waits);
    for (const width of widthsFor(spread.high - spread.low)) {
      const bars = barsOf(spread, width);
      expect(bars.counts.reduce((sum, each) => sum + each, 0)).toBe(4000);
      expect(bars.from).toBeLessThanOrEqual(spread.low);
      expect(Math.abs(bars.from / width - Math.round(bars.from / width))).toBeLessThan(1e-6);
    }
    // The highest there is, right at the end of a bar.
    expect([...barsOf(spreadOf([0, 1, 2, 3, 4]), 2).counts]).toEqual([2, 3]);
    expect([...barsOf(spreadOf([0.1, 0.2, 0.3]), 0.1).counts]).toEqual([1, 2]);
  });
  it("has bars of a width a person would choose, and narrower ones for more figures", () => {
    expect(widthsFor(100)).toEqual([0.5, 1, 2, 5, 10, 20]);
    expect(widthsFor(100, 1)[0]).toBe(1);
    const few = goodWidth([spreadOf(waits.slice(0, 60))], widthsFor(20), 80);
    const many = goodWidth([spreadOf(waits)], widthsFor(20), 80);
    expect(many).toBeLessThan(few);
    expect(goodWidth([spreadOf(waits)], widthsFor(20), 5)).toBeGreaterThanOrEqual(4);
    expect(goodWidth([spreadOf([])], [1, 2, 5], 10)).toBeGreaterThan(0);
  });
  it("is a curve that holds everybody, has the humps there are and ends where they do", () => {
    const two = spreadOf(Float64Array.from({ length: 6000 }, (_, index) => (index % 3 ? 10 + bell() * 2 : 30 + bell() * 2)));
    const curve = curveOf(two, 0, 40, 401);
    expect(curve.reduce((sum, each) => sum + each, 0) * 0.1).toBeCloseTo(1, 1);
    const humps = [...curve].filter((each, index) => each > (curve[index - 1] ?? 0) && each >= (curve[index + 1] ?? 0) && each > 0.005).length;
    expect(humps).toBe(2);
    // Most of them right at nothing: the curve doesn't sink before it gets there, nor goes on past it.
    const sudden = curveOf(spreadOf(Float64Array.from({ length: 5000 }, () => -Math.log(random()) * 4)), -5, 30, 351);
    expect(sudden.slice(0, 49).every((each) => each === 0)).toBe(true);
    expect(sudden.indexOf(Math.max(...sudden))).toBeLessThan(56);
    expect(sudden.reduce((sum, each) => sum + each, 0) * 0.1).toBeCloseTo(1, 1);
  });
});

describe("likeness", () => {
  it("puts what behaves alike together, however large each is", () => {
    const random = seeded(5);
    const kinds = Array.from({ length: 5 }, () => Array.from({ length: 24 }, () => random()));
    const who = Array.from({ length: 60 }, () => Math.floor(random() * 5));
    const rows = who.map((kind) => {
      const [size, base] = [1 + random() * 40, random() * 90];
      return kinds[kind].map((value) => base + size * (value + random() * 0.12));
    });
    const { order, cuts } = byLikeness(60, 24, (row, column) => rows[row][column]);
    expect([...order].sort((one, other) => one - other)).toEqual(Array.from({ length: 60 }, (_, index) => index));
    // Each kind in one piece: as many changes along the order as there are kinds, less one.
    const changes = order.flatMap((row, index) => (index && who[row] !== who[order[index - 1]] ? [index] : []));
    expect(changes.length).toBe(4);
    // And the gaps go where one ends and another begins.
    expect(cuts).toEqual(changes);
  });
  it("sees no groups where there are none", () => {
    for (const seed of [3, 14, 15, 92, 65]) {
      const random = seeded(seed);
      const values = Array.from({ length: 40 * 30 }, () => random());
      expect(byLikeness(40, 30, (row, column) => values[row * 30 + column]).cuts).toEqual([]);
    }
  });
  it("orders two thousand while somebody waits, and what has gaps or is all the same", () => {
    const random = seeded(8);
    const { order } = byLikeness(1500, 60, (row, column) => (column % 11 === row % 13 ? Number.NaN : Math.sin(column / (3 + (row % 4))) + random() * 0.2));
    expect(new Set(order).size).toBe(1500);
    expect(byLikeness(3, 4, () => 7)).toMatchObject({ order: { length: 3 }, cuts: [] });
    expect([byLikeness(0, 0, () => 0), byLikeness(1, 1, () => 0)]).toEqual([{ order: [], cuts: [] }, { order: [0], cuts: [] }]);
  });
});

describe("what some have in common", () => {
  const random = seeded(21);
  const COUNT = 4000;
  const chosen = Array.from({ length: COUNT }, (_, index) => index % 20 === 0);
  const view = Uint8Array.from(chosen, (one) => (random() < (one ? 0.7 : 0.05) ? 1 : 0));
  const built = Float32Array.from(chosen, (one) => 1950 + (one ? 12 : 0) + random() * 40);
  const noise = Float32Array.from(chosen, () => random());
  it("is found, strongest first, and what's only chance is left out", () => {
    const found = inCommon([{ name: "Noise", values: noise }, { name: "Built", values: built }, { name: "View", values: view, names: ["none", "the sea"] }], (index) => Number(chosen[index]), COUNT);
    expect(found.map(({ trait }) => trait)).toEqual([2, 1]);
    expect(found[0]).toMatchObject({ kind: 1 });
    expect(Math.abs(found[0].chosen - 0.7)).toBeLessThan(0.08);
    expect(found[0].rest).toBeCloseTo(0.05, 1);
    expect(Math.abs(found[1].chosen - 1982)).toBeLessThan(3);
    expect(Math.abs(found[1].rest - 1970)).toBeLessThan(2);
  });
  it("is nothing for nobody", () => expect(inCommon([{ name: "Built", values: built }], () => 0, COUNT)).toEqual([]));
  it("has a line through it that says how good it is", () => {
    const xs = Array.from({ length: 500 }, () => 1e6 + random() * 100);
    const exact = lineThrough(xs, xs.map((x) => 3 * x - 7))!;
    expect(exact.slope).toBeCloseTo(3, 6);
    expect(exact.explains).toBeCloseTo(1, 9);
    expect(lineThrough(xs, xs.map(() => random()))!.explains).toBeLessThan(0.05);
    expect(lineThrough([1, 1, 1], [1, 2, 3])).toBeNull();
  });
});

describe("traits", () => {
  it("say what they're all like", () => {
    const found = altogether([{ name: "Kind", values: [0, 1, 1, 1], names: ["a", "b"] }, { name: "Size", values: [1, 2, 3, 100] }, { name: "Same", values: [7, 7, 7, 7] }], 4);
    expect(found.map(({ trait, kind, chosen }) => [trait, kind, Math.round(chosen)])).toEqual([[0, 1, 1], [1, null, 2]]);
    expect(found[0].chosen).toBe(0.75);
  });
});

describe("a lasso", () => {
  it("holds what's inside it, however it winds and wherever it is by now", () => {
    const random = seeded(4);
    const xs = Float32Array.from({ length: 4000 }, () => random());
    const ys = Float32Array.from({ length: 4000 }, () => random());
    // It goes round one and a half times, in and out.
    const loop = Array.from({ length: 60 }, (_, index) => {
      const [turn, far] = [(index / 40) * Math.PI * 2, 0.15 + random() * 0.35];
      return [0.5 + Math.cos(turn) * far, 0.5 + Math.sin(turn) * far];
    });
    /** How often a line to the right crosses it, for all of it at once. */
    const inside = (all: number[][], x: number, y: number) => all.reduce((within, [ax, ay], index) => {
      const [bx, by] = all[(index + 1) % all.length];
      return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !within : within;
    }, false);
    const within = new Uint8Array(xs.length);
    for (let index = 2; index < loop.length; index += 1) {
      turnOver(within, xs, ys, loop[0][0], loop[0][1], loop[index - 1][0], loop[index - 1][1], loop[index][0], loop[index][1]);
      if (index % 12 === 0 || index === loop.length - 1) expect([...within]).toEqual([...xs].map((x, at) => Number(inside(loop.slice(0, index + 1), x, ys[at]))));
    }
  });
});

describe("a crowd", () => {
  const random = seeded(21);
  const xs = Float64Array.from({ length: 5000 }, () => 100 + (random() + random()) * 50);
  const ys = Float64Array.from({ length: 5000 }, () => 10 ** (random() * 4));

  it("is put on two scales from 0 to 1, by tens too", () => {
    const [across, up] = [alongOf(xs), alongOf(ys, { log: true, from: 1, to: 10_000 })];
    expect(Math.min(...placed(xs, across))).toBe(0);
    expect(Math.max(...placed(xs, across))).toBe(1);
    expect([up.place(100), up.back(0.25)]).toEqual([0.5, 10]);
    expect([...placed([0, -3, 100, Number.NaN], up)]).toEqual([Number.NaN, Number.NaN, 0.5, Number.NaN]);
    // One value, or none, still has a scale.
    expect(alongOf([5, 5]).place(5)).toBe(0.5);
    expect(alongOf([]).back(1)).toBe(1);
  });
  it("is counted by the square, whole and in part", () => {
    const [px, py] = [placed(xs, alongOf(xs)), placed(ys, alongOf(ys, { log: true }))];
    const counts = new Int32Array(SIDE * SIDE + 1);
    squaresOf(px, py).forEach((square) => (counts[square] += 1));
    expect(crowdIn(counts, [-0.1, 1.1], [0, 1]).many).toBe(5000);
    expect(crowdIn(counts, [-0.1, 1.1], [0, 1]).fullest).toBe(Math.max(...counts));
    const half = px.reduce((sum, x, index) => sum + Number(x < 0.5 && py[index] >= 0.25), 0);
    expect(crowdIn(counts, [0, 0.5], [0.25, 1]).many).toBe(half);
    // What's outside is nowhere.
    expect([...squaresOf(Float32Array.of(1.2, Number.NaN, 1), Float32Array.of(0.5, 0.5, 1))]).toEqual([SIDE * SIDE, SIDE * SIDE, SIDE * SIDE - 1]);
  });
  it("has edges whose bars hold everybody, and stay where they are when it's moved", () => {
    const counts = new Int32Array(BARS + 1);
    barsAlong(placed(xs, alongOf(xs))).forEach((bar) => (counts[bar] += 1));
    const all = edgeIn(counts, [0, 1], 600);
    expect(all.sums.reduce((sum, each) => sum + each, 0)).toBe(5000);
    expect(all.wide * 600).toBeGreaterThanOrEqual(3.5);
    const moved = edgeIn(counts, [0.103, 1], 600 * 0.897);
    expect(moved.sums).toEqual(all.sums.slice(Math.round(moved.first / all.wide)));
  });
  it("knows who stands alone", () => {
    const counts = new Int32Array(SIDE * SIDE + 1);
    for (let row = 40; row < 80; row += 1) for (let column = 40; column < 80; column += 1) counts[row * SIDE + column] = 9;
    counts[10 * SIDE + 100] = 1;
    counts[60 * SIDE + 82] = 1;
    expect(loneSquares(counts, [0, 1], [0, 1], 5)).toEqual([10 * SIDE + 100]);
    expect(loneSquares(counts, [0, 0.5], [0, 1], 5)).toEqual([]);
  });
  it("has edges that add up to the points in view, of all and of the picked", () => {
    const random = seeded(77);
    const [across, up] = [0, 1].map(() => Float32Array.from({ length: 5000 }, (_, index) => (index % 50 ? random() * 1.3 - 0.1 : Number.NaN)));
    const failed = Uint8Array.from({ length: 5000 }, () => Number(random() < 0.7));
    for (const [left, right, low, high] of [[0, 1, 0, 1], [0.31, 0.52, 0.2, 0.77], [-0.1, 1.2, 0.9, 1.2]]) {
      const inside = [...across.keys()].filter((index) => across[index] >= left && across[index] < right && up[index] >= low && up[index] < high);
      const { sides, many, mine } = sidesIn(across, up, failed, [left, right], [low, high], [600, 300]);
      const picked = inside.filter((index) => !failed[index]).length;
      expect([many, mine]).toEqual([inside.length, picked]);
      const sum = (counts: Float64Array) => counts.reduce((sum, count) => sum + count, 0);
      for (const side of sides) expect([sum(side.all), sum(side.mine)]).toEqual([inside.length, picked]);
      // Bars that become others begin as high as what stood there.
      const [other] = sidesIn(across, up, failed, [0.4, 0.5], [0, 1], [600, 300]).sides;
      expect(barsLike(sides[0], other).all.length).toBe(other.all.length);
      expect(barsLike(sides[0], sides[0]).all).toEqual(sides[0].all);
    }
    expect([reachOf(Float32Array.of(Number.NaN, 0.5, -2, 3)), reachOf(new Float32Array(0))]).toEqual([[-2, 3], [0, 1]]);
  });
  it("has names that touch nothing, and the loneliest have one", () => {
    // The apples as they stand in a chart of an ordinary size, and of a phone's.
    const { names, sweet, sour, weight } = apples();
    const [across, up] = [placed(sweet, alongOf(sweet)), placed(sour, alongOf(sour))];
    for (const [width, height] of [[629, 362], [270, 362]]) {
      const radius = radiusFor(names.length, width * height, [2.5, 18], 1);
      const heaviest = Math.max(...weight);
      const dots = names.map((text, index): Dot => ({ index, text, wide: text.length * 5.8, x: ((across[index] + 0.07) / 1.14) * width, y: (1 - (up[index] + 0.07) / 1.14) * height, radius: Math.max(1.2, radius * Math.sqrt(weight[index] / heaviest)) }));
      const named = nameFew(dots, width, height, 10);
      expect(named.length).toBeGreaterThan(width > 400 ? 7 : 3);
      const boxes = named.map(({ dot, dx, dy }) => [dot.x + dx, dot.y + dy, dot.x + dx + dot.wide, dot.y + dy + 14] as const);
      boxes.forEach((box, index) => {
        expect(box[0] >= 0 && box[1] >= 0 && box[2] <= width && box[3] <= height).toBe(true);
        for (const dot of dots) expect(touches(dot, box), `${named[index].dot.text} on ${dot.text}`).toBe(false);
        for (const other of boxes.slice(index + 1)) expect(box[2] <= other[0] || other[2] <= box[0] || box[3] <= other[1] || other[3] <= box[1]).toBe(true);
        // What stands apart from its point has a line to it.
        const { dot, line } = named[index];
        const away = Math.hypot(Math.max(box[0] - dot.x, 0, dot.x - box[2]), Math.max(box[1] - dot.y, 0, dot.y - box[3])) - dot.radius;
        expect(away > 6.5, `${dot.text}, ${away}`).toBe(line !== null);
      });
      const ninths = named.map(({ dot }) => Math.floor((dot.x / width) * 3) + 3 * Math.floor((dot.y / height) * 3));
      for (const ninth of ninths) expect(ninths.filter((each) => each === ninth).length).toBeLessThan(3);
      if (width > 400) expect(named.map(({ dot }) => dot.index)).toContain(sweet.indexOf(Math.max(...sweet)));
    }
  });
  it("draws them smaller the more there are", () => {
    expect([radiusFor(10, 1e5), radiusFor(1e6, 1e5)]).toEqual([4.5, 1.1]);
    expect(radiusFor(1000, 1e5)).toBeCloseTo(3.6);
  });
  it("finds those in a box, and gives up when they're too many", () => {
    const finder = createFinder(xs, ys);
    const brute = [...xs.keys()].filter((index) => xs[index] >= 120 && xs[index] <= 130 && ys[index] >= 5 && ys[index] <= 400);
    expect(finder.inside(120, 130, 5, 400, 5000)!.sort((one, other) => one - other)).toEqual(brute);
    expect(finder.inside(120, 130, 5, 400, brute.length - 1)).toBeNull();
    expect(finder.inside(120, 130, 5, 400, 5000, (index) => index % 2 === 0)!.length).toBe(brute.filter((index) => index % 2 === 0).length);
    expect(finder.inside(900, 901, 0, 1, 10)).toEqual([]);
    // Those that aren't seen aren't found, however near they are.
    const [x, y] = [xs[17], ys[17]];
    expect(finder.nearest(x, y, 1, 1)).toBe(17);
    expect(finder.nearest(x, y, 1, 1, 1000, (index) => index !== 17)).not.toBe(17);
  });
});

describe("a matrix", () => {
  it("is so many steps of a scale, with one for nothing", () => {
    expect([...stepped([null, Number.NaN, -5, 0, 5, 10, 99], 0, 10)]).toEqual([0, 0, 1, 1, 1 + STEPS / 2, STEPS + 1, STEPS + 1]);
  });
  it("keeps the one that matters where several share a pixel", () => {
    const steps = Uint8Array.from({ length: 36 }, (_, index) => (index === 14 ? 200 : 10));
    const order = [0, 1, 2, 3, 4, 5];
    const { wide, tall, steps: found } = taken(steps, 6, { from: 0, to: 6, by: 2 }, { from: 0, to: 6, by: 3 }, order, order, 1);
    expect([wide, tall, ...found]).toEqual([2, 3, 10, 10, 200, 10, 10, 10]);
    // And in another order, where that puts it.
    expect([...taken(steps, 6, { from: 0, to: 1, by: 1 }, { from: 0, to: 6, by: 1 }, [2, 0, 1, 3, 4, 5], [5, 4, 3, 2, 1, 0], 1).steps]).toEqual([10, 10, 10, 200, 10, 10]);
  });
  it("has edges that are averages, weighed by how many there are", () => {
    const { rows, columns: across, inRows } = edgesOf([1, 3, null, 5], [1, 3, 7, 1], 2, 2);
    expect([...rows, ...across, ...inRows]).toEqual([2.5, 5, 1, 3.5, 4, 1]);
    expect(placesOf([2, 0, 1])).toEqual(Float64Array.of(1, 2, 0));
    expect(runsOf([5, 1, 2, 3])).toEqual([[1, 4], [5, 6]]);
    expect([strideFor(20, 15), strideFor(4, 15), strideFor(1, 27)]).toEqual([1, 4, 30]);
  });
  it("is a calendar when it's a year", () => {
    // The first of January 2026 was a Thursday.
    const year = yearOf("2026-01-01", 365, 1);
    expect([year.weeks, year.at(0), year.at(4), year.day(0, 0), year.day(3, 0)]).toEqual([53, [3, 0], [0, 1], -1, 0]);
    expect(year.months.length).toBe(12);
    expect(dayOf("2026-01-01", year.months[2].day)).toBe("2026-03-01");
    for (const day of [0, 59, 200, 364]) expect(year.day(...year.at(day))).toBe(day);
    expect(yearOf("2026-02-10", 100, 0).months.map(({ date }) => date)).toEqual(["2026-03-01", "2026-04-01", "2026-05-01"]);
  });
});

describe("folds", () => {
  it("have a band that holds nearly everything in three", () => {
    expect(bandFor([1, 2, 3, 8.9])).toBe(3);
    expect(bandFor([])).toBe(1);
  });
  it("say who's odd: not who's higher, nor who goes up with the rest", () => {
    const random = seeded(9);
    const all = Array.from({ length: 12 }, (_, series) => Float32Array.from({ length: 900 }, (_, index) => series * 5 + Math.sin(index / 40) * 4 + random() * 0.4 - (series === 7 && index > 700 ? (index - 700) / 60 : 0)));
    const odd = oddness(columns({ start: 0, step: 1 }, all), 0, 900);
    expect(odd.indexOf(Math.max(...odd))).toBe(7);
    // Before it began, nobody was.
    expect(Math.max(...oddness(columns({ start: 0, step: 1 }, all), 0, 700))).toBeLessThan(6);
    expect(odd[7]).toBeGreaterThan(9);
  });
  it("find a jump and a slow slide alike, so every hive that has something comes first", () => {
    // Swarms, hives without a queen and hives that were robbed: everything that's told of them, and one that was only silent isn't odd.
    const special = Array.from({ length: 40 }, (_, index) => index).filter((index) => index % 7 === 3 || index % 19 === 7 || index % 23 === 16);
    for (const place of APIARIES) {
      const { data } = hives(place);
      const odd = oddness(data, 0, data.length);
      const first = [...odd.keys()].sort((one, other) => odd[other] - odd[one]).slice(0, special.length);
      expect(first.sort((one, other) => one - other), place).toEqual(special);
    }
  });
});

describe("rows on a card", () => {
  it("are averages and what goes furthest, however many share a place", () => {
    const random = seeded(33);
    const values = [0, 1].map(() => Float32Array.from({ length: 1000 }, (_, index) => (index > 300 && index < 340 ? Number.NaN : random() * 10 - 5)));
    values[1][777] = -80;
    const { levels, step, rows } = levelsOf(columns({ start: 0, step: 60 }, values), (row) => row, 2);
    expect([step, rows, levels[0].wide]).toEqual([60, 2, 1000]);
    expect(levels[0].averages[1000 + 5]).toBeCloseTo((values[1][5] - 1) / 2);
    expect(levels[0].averages[310]).toBe(NONE);
    for (const { size, wide, averages, peaks } of levels) {
      // The one that goes furthest is there from however far away.
      expect(peaks[wide + Math.floor(777 / size)]).toBeCloseTo(-40.5);
      expect(averages.length).toBe(wide * 2);
      expect(averages.some((value) => value !== NONE && Math.abs(value) > 41)).toBe(false);
    }
    expect([levelFor(levels, 0.2), levelFor(levels, 1), levelFor(levels, 1.9), levelFor(levels, 4), levelFor(levels, 1e6)]).toEqual([0, 0, 1, 2, levels.length - 1]);
  });
  it("begin with several together when there'd be too many", () => {
    const { levels, step } = levelsOf(columns({ start: 0, step: 1 }, [Float32Array.from({ length: 1000 }, (_, index) => index)]), () => 0, 1, 300);
    expect([step, levels[0].wide]).toEqual([4, 250]);
    expect(levels[0].averages[1]).toBeCloseTo(5.5);
  });
});

describe("nothing to show", () => {
  const nothing: [what: string, values: (number | null)[] | null][] = [["no list", null], ["an empty list", []], ["no figure among them", [Number.NaN, Number.NaN, Number.NaN, Number.NaN]], ["nothing but gaps", [null, null, null, null]]];
  const charts: [name: string, draw: (values: (number | null)[] | null) => ReactElement][] = [
    ["heatmap", (values) => createElement(Heatmap, { label: "x", values: values ?? [], rows: values?.length ? ["a", "b"] : [], columns: values?.length ? ["c", "d"] : [] })],
    ["horizon", (values) => createElement(Horizon, { label: "x", series: values ? ["a"] : [], data: values && { times: { start: 0, step: 60_000 }, values: [values as number[]] } })],
    ["scatter", (values) => createElement(Scatter, { label: "x", x: (values ?? []) as number[], y: (values ?? []) as number[] })],
    ["distribution", (values) => createElement(Distribution, { label: "x", values: values ?? undefined })],
  ];
  const bare = (html: string) => html.replace(/<[^>]+>/g, " ");
  for (const [name, draw] of charts) {
    it(`is said by the ${name}, and nothing else is`, () => {
      for (const [what, values] of nothing) {
        const html = renderToString(draw(values));
        expect(html, what).toMatch(/<p role="status"[^>]*>No figures yet<\/p>/);
        expect(html, what).toContain("data-empty");
        // Nobody can go into what isn't there.
        expect(html, what).not.toContain('role="application"');
      }
      // One figure, and four of the same, are something.
      for (const values of [[5], [5, 5, 5, 5]]) {
        const html = renderToString(draw(name === "heatmap" && values.length === 1 ? [5, null, null, null] : values));
        expect(html).not.toContain("data-empty");
        expect(bare(html)).not.toMatch(/NaN|Infinity|undefined/);
      }
    });
  }
});

describe("a view", () => {
  it("shows all of it as soon as a chart says how much that is, and glides only when it grows", () => {
    const [view, owner] = [createView(), {}];
    view.reach(owner, [0, 400]);
    expect([view.from, view.to]).toEqual([0, 400]);
  });
});
