import { readFileSync } from "node:fs";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { valueLabels } from "../src/lib/plot/axis.js";
import { columns } from "../src/lib/plot/columns.js";
import { roomy } from "../src/lib/plot/fit.js";
import { placeWords } from "../src/lib/plot/labels.js";
import { createPyramid } from "../src/lib/plot/pyramid.js";
import { createFinder, createReading } from "../src/lib/plot/reading.js";
import { bands, linear, log, logTicks, roundTicks } from "../src/lib/plot/scale.js";
import { clockOf } from "../src/lib/plot/time.js";
import { createView, wayTo } from "../src/lib/plot/view.js";
import { readTokens, type Mode, type Paint } from "./tokens.js";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** The same numbers every time. */
const seeded = (seed: number) => () => ((seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647);

describe("scales", () => {
  it("go both ways, whichever way round they are", () => {
    const y = linear(0, 50, 200, 0);
    expect(y(50)).toBe(0);
    expect(y(0)).toBe(200);
    expect(y.back(100)).toBe(25);
    const far = log(1, 1000, 0, 300);
    expect(far(10)).toBeCloseTo(100);
    expect(far.back(200)).toBeCloseTo(100);
    expect(far(0)).toBe(Number.NEGATIVE_INFINITY);
  });
  it("have slots for things with names", () => {
    const slots = bands(4, 0, 400, 0.2);
    expect([slots(0), slots(3), slots.width]).toEqual([10, 310, 80]);
    expect([slots.back(0), slots.back(199), slots.back(200), slots.back(900)]).toEqual([0, 1, 2, 3]);
    expect(bands(4, 400, 0).back(399)).toBe(0);
  });
  it("have ticks a person would choose, and never more than are asked for", () => {
    expect(roundTicks(0, 10, 5)).toEqual([0, 2, 4, 6, 8, 10]);
    expect(roundTicks(0.12, 0.31, 4)).toEqual([0.15, 0.2, 0.25, 0.3]);
    expect(roundTicks(-37, 81, 4)).toEqual([0, 50]);
    const random = seeded(7);
    for (let round = 0; round < 400; round += 1) {
      const from = (random() - 0.5) * 10 ** (random() * 12 - 6);
      const span = 10 ** (random() * 12 - 6);
      const most = 2 + Math.floor(random() * 9);
      const ticks = roundTicks(from, from + span, most);
      expect(ticks.length).toBeLessThanOrEqual(most + 1);
      for (const tick of ticks) expect(tick >= from - span * 1e-6 && tick <= from + span * (1 + 1e-6)).toBe(true);
    }
  });
  it("never stand alone beside a plot that has room for two", () => {
    const say = (value: number, decimals: number) => value.toFixed(decimals);
    expect(roundTicks(0.3, 3.5, 3)).toEqual([2]);
    expect(valueLabels(linear(0.3, 3.5, 170, 0), say, { most: 3, x: 0 }).labels.map(({ text }) => text)).toEqual(["1", "2", "3"]);
    expect(valueLabels(linear(0.3, 3.5, 30, 0), say, { most: 1, x: 0 }).ticks.length).toBeLessThan(2);
  });
  it("go by tens when there are many of them", () => {
    expect(logTicks(1, 1000, 12)).toEqual([1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]);
    expect(logTicks(1, 1e6, 7)).toEqual([1, 10, 100, 1000, 10_000, 100_000, 1_000_000]);
    expect(logTicks(200, 400, 4)).toEqual(roundTicks(200, 400, 4));
  });
  it("leave some air round what they show, and don't go past zero for it", () => {
    expect(roomy(0.4, 3.4)[0]).toBeGreaterThan(0);
    expect(roomy(0.1, 3.4)[0]).toBe(0);
    expect(roomy(2, 3, true)[0]).toBe(0);
    expect(roomy(5, 5)).toEqual([4.5, 5.5]);
  });
});

describe("time", () => {
  const start = Date.UTC(2026, 2, 3, 7, 12, 20);
  const spans = [3650 * DAY, 1200 * DAY, 365 * DAY, 100 * DAY, 40 * DAY, 13 * DAY, 3 * DAY, 26 * HOUR, 5 * HOUR, HOUR, 20 * 60e3, 3 * 60e3, 30e3, 3e3];
  it("is said in as many words as there's room for, and none touches the next", () => {
    for (const [locale, zone] of [["en", "UTC"], ["en-GB", "Europe/London"], ["es-EC", "America/Guayaquil"], ["de", "Europe/Berlin"], ["ja", "Asia/Tokyo"]] as const)
      for (const width of [240, 380, 700, 1800])
        for (const span of spans) {
          const { ticks } = clockOf(locale, zone).ticks(start, start + span, width, 6.4);
          const at = (time: number) => ((time - start) / span) * width;
          expect(ticks.length, `${locale} ${span / HOUR}h on ${width}`).toBeGreaterThan(0);
          for (let index = 1; index < ticks.length; index += 1) expect(at(ticks[index].at) - at(ticks[index - 1].at), `${locale} ${span / HOUR}h on ${width}: ${ticks[index - 1].text} ${ticks[index].text}`).toBeGreaterThan(((ticks[index].text.length + ticks[index - 1].text.length) / 2) * 6.4);
        }
  });
  it("says the bigger unit once, where it changes", () => {
    const { ticks, spans: bigger } = clockOf("en-GB").ticks(Date.UTC(2026, 1, 20), Date.UTC(2026, 2, 8), 700);
    expect(ticks.map(({ text }) => text)).toContain("1");
    expect(bigger.map(({ full }) => full)).toEqual(["February 2026", "March 2026"]);
    expect(bigger[1].text).toBe("March");
  });
  it("leaves out the hour the clocks skip, and says the one they repeat once", () => {
    const clock = clockOf("en-GB", "Europe/London");
    const spring = clock.ticks(Date.UTC(2026, 2, 28, 22), Date.UTC(2026, 2, 29, 6), 900).ticks.map(({ text }) => text);
    expect(spring).toContain("02:00");
    expect(spring).not.toContain("01:00");
    const autumn = clock.ticks(Date.UTC(2026, 9, 24, 22), Date.UTC(2026, 9, 25, 6), 900).ticks.map(({ text }) => text);
    expect(new Set(autumn).size).toBe(autumn.length);
  });
  it("is said in words as short as the figures are apart", () => {
    const clock = clockOf("en-GB");
    expect(clock.moment(start, DAY)).not.toMatch(/07/);
    expect(clock.moment(start, 60_000)).toMatch(/07:12$/);
    expect(clock.length(36 * HOUR)).toBe("1 day 12 hours");
    // With plain spaces only: which kind goes before AM depends on who's asked, and a server isn't a browser.
    expect(clockOf("en-US").stretch(start, start + HOUR)).toMatch(/^[ -~]+ – [ -~]+$/);
  });
});

describe("a pyramid", () => {
  const random = seeded(99);
  const row = Array.from({ length: 5000 }, (_, index) => (index % 97 === 0 || (index > 700 && index < 900) ? null : Math.sin(index / 50) * 10 + random()));
  const plain = (from: number, to: number) => {
    const seen = row.slice(Math.max(0, from), to).filter((value) => value !== null);
    return { low: seen.length ? Math.min(...seen) : Number.NaN, high: seen.length ? Math.max(...seen) : Number.NaN, count: seen.length, sum: seen.reduce((sum, value) => sum + value, 0) };
  };
  const agree = (pyramid: ReturnType<typeof createPyramid>, from: number, to: number) => {
    const [is, was] = [pyramid.read(from, to), plain(from, to)];
    expect([is.low, is.high, is.count], `${from} to ${to}`).toEqual([was.low, was.high, was.count]);
    expect(is.sum).toBeCloseTo(was.sum, 6);
  };
  it("says of any stretch what going through it would, gaps and all", () => {
    const pyramid = createPyramid(row);
    for (let round = 0; round < 500; round += 1) {
      const from = Math.floor(random() * 5000);
      agree(pyramid, from, from + Math.floor(random() ** 3 * 5000) + 1);
    }
    agree(pyramid, 710, 880);
  });
  it("takes in what's added without going through the rest", () => {
    const pyramid = createPyramid(row, 1);
    let asked = 0;
    const watched = new Proxy(row, { get: (target, key) => (typeof key === "string" && /^\d/.test(key) && (asked += 1), Reflect.get(target, key)) });
    for (let length = 2; length <= 5000; length += 1) pyramid.extend(watched, length);
    // Each figure is looked at once, and not again with every one after it.
    expect(asked).toBeLessThan(5000 * 20);
    for (let round = 0; round < 200; round += 1) agree(pyramid, Math.floor(random() * 3000), 3000 + Math.floor(random() * 2000));
  });
});

describe("columns", () => {
  it("find a moment, evenly apart or not", () => {
    const even = columns({ start: 1000, step: 10 }, [[1, 2, 3, null, 5]]);
    expect([even.before(999), even.before(1000), even.before(1029), even.before(9999)]).toEqual([-1, 0, 2, 4]);
    expect(even.nearest(1016)).toBe(2);
    expect(even.value(0, 3)).toBeNaN();
    const uneven = columns([5, 6, 20, 400], [[1, 2, 3, 4]]);
    expect([uneven.before(4), uneven.before(19), uneven.nearest(19), uneven.nearest(9999)]).toEqual([-1, 1, 2, 3]);
  });
  it("grow at the end, and leave the rows they were given alone", () => {
    const given = [1, 2, 3];
    const data = columns({ start: 0, step: 10 }, [given]);
    const heard = vi.fn();
    data.subscribe(heard);
    data.add(30, [4]);
    expect(given).toEqual([1, 2, 3]);
    expect([data.length, data.time(3), data.value(0, 3), data.pyramid(0).read(0, 4).sum]).toEqual([4, 30, 4, 10]);
    // From the first that comes at another time, each has its own.
    data.add(77, [null]);
    data.add(80, [6]);
    expect([data.time(4), data.nearest(78), data.value(0, 4), data.pyramid(0).read(0, 6).count]).toEqual([77, 4, Number.NaN, 5]);
    expect(heard).toHaveBeenCalledTimes(3);
  });
});

describe("a view", () => {
  let waiting: FrameRequestCallback[] = [];
  let now = 0;
  const draw = (took = 1000 / 60) => {
    now += took;
    const due = waiting;
    waiting = [];
    due.forEach((each) => each(now));
  };
  const settle = () => {
    let frames = 0;
    for (; waiting.length && frames < 600; frames += 1) draw();
    return frames;
  };
  beforeEach(() => {
    vi.stubGlobal("requestAnimationFrame", (each: FrameRequestCallback) => waiting.push(each));
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal("window", globalThis);
  });
  afterEach(() => {
    settle();
    vi.unstubAllGlobals();
  });
  const made = (range: [number, number] = [0, 1000], least = 10) => {
    const view = createView({ whole: range, least });
    return view;
  };

  it("goes from one place to another by way of both", () => {
    const { at } = wayTo([0, 10], [900, 910]);
    expect(at(0)[0]).toBeCloseTo(0);
    expect(at(1)).toEqual([900, 910]);
    const [from, to] = at(0.5);
    expect(to - from).toBeGreaterThan(300);
    // Into a place that's in sight it doesn't go out first.
    const closer = wayTo([0, 100], [40, 50]);
    for (let share = 0.1; share < 1; share += 0.1) expect(closer.at(share)[1] - closer.at(share)[0]).toBeLessThan(100);
  });
  it("stays where it is when there's nowhere to go", () => {
    expect(wayTo([0, 100], [0, 100]).at(0.5)).toEqual([0, 100]);
    const view = made();
    // As far out as it goes, and out once more: it used to come to no figures at all, and nothing was ever drawn again.
    for (let time = 0; time < 5; time += 1) {
      view.zoom(1.6, 400, true);
      settle();
      expect([view.from, view.to]).toEqual([0, 1000]);
    }
    view.go(200, 300);
    settle();
    expect([view.from, view.to]).toEqual([200, 300]);
  });

  it("stays inside what there is, and no closer than it may", () => {
    const view = made();
    view.go(-500, 100, true);
    expect([view.from, view.to]).toEqual([0, 600]);
    view.zoom(0.0001, 300);
    expect(view.to - view.from).toBeCloseTo(10);
    expect((view.from + view.to) / 2).toBeCloseTo(300, 0);
    view.zoom(1e9, 300);
    expect([view.from, view.to, view.isWhole]).toEqual([0, 1000, true]);
  });
  it("holds the place it's zoomed about", () => {
    const view = made();
    view.zoom(0.5, 250);
    expect([view.from, view.to]).toEqual([125, 625]);
    expect((250 - view.from) / (view.to - view.from)).toBeCloseTo(0.25);
  });
  it("goes on when it's thrown, gives past the end and comes back", () => {
    const view = made();
    view.go(400, 500, true);
    view.grab();
    view.hold(410, 510);
    view.release(200);
    expect(settle()).toBeGreaterThan(20);
    expect(view.from).toBeGreaterThan(460);
    expect(view.to - view.from).toBeCloseTo(100);
    view.hold(-80, 20);
    expect(view.from).toBeLessThan(0);
    expect(view.from).toBeGreaterThan(-80);
    view.release();
    settle();
    expect(view.from).toBe(0);
  });
  it("takes no longer when it's asked again on the way", () => {
    const view = made();
    view.go(700, 720);
    for (let frame = 0; frame < 10; frame += 1) draw();
    expect(view.moving).toBe(true);
    view.go(100, 200);
    settle();
    expect([view.from, view.to, view.moving]).toEqual([100, 200, false]);
  });
  it("follows the end while it's there, and stays where it is when it isn't", () => {
    const [view, owner] = [createView({ start: [800, 1000] }), {}];
    view.reach(owner, [0, 1000]);
    expect([view.from, view.to]).toEqual([800, 1000]);
    view.reach(owner, [0, 1050]);
    settle();
    expect([view.from, view.to]).toEqual([850, 1050]);
    view.go(100, 300, true);
    view.reach(owner, [0, 1100]);
    settle();
    expect([view.from, view.to]).toEqual([100, 300]);
    view.home(true);
    view.reach(owner, [0, 1200]);
    settle();
    expect([view.from, view.to]).toEqual([0, 1200]);
  });
  it("shows what's asked for first, though what there is goes further", () => {
    const [view, one, other] = [createView({ start: [40, 60] }), {}, {}];
    view.reach(one, [0, 500]);
    view.reach(other, [0, 505]);
    settle();
    expect([view.from, view.to]).toEqual([40, 60]);
    view.reach(other);
    expect(view.whole).toEqual([0, 500]);
  });
});

describe("what's read", () => {
  it("is told once for each time it's another", () => {
    const [reading, heard, chart] = [createReading(), vi.fn(), {}];
    reading.subscribe(heard);
    reading.read(5, chart);
    reading.read(5, chart);
    expect(heard).toHaveBeenCalledTimes(1);
    reading.pick([5, 9], chart);
    reading.read(null);
    expect([reading.at, reading.stretch]).toEqual([null, [5, 9]]);
  });
  it("is the nearest point there is", () => {
    const random = seeded(5);
    const xs = Array.from({ length: 3000 }, () => random() ** 3 * 100);
    const ys = Array.from({ length: 3000 }, () => random() * 5);
    const finder = createFinder(xs, ys);
    for (let round = 0; round < 300; round += 1) {
      const [x, y, kx, ky] = [random() * 100, random() * 5, 6, 40];
      let [best, near] = [-1, 24 ** 2];
      xs.forEach((_, index) => {
        const away = ((xs[index] - x) * kx) ** 2 + ((ys[index] - y) * ky) ** 2;
        if (away < near) [near, best] = [away, index];
      });
      expect(finder.nearest(x, y, kx, ky, 24)).toBe(best);
    }
    expect(createFinder([], []).nearest(0, 0, 1, 1)).toBe(-1);
  });
});

describe("words along a line", () => {
  const random = seeded(31);
  it("never touch, and stay in view", () => {
    for (let round = 0; round < 200; round += 1) {
      const words = Array.from({ length: 12 }, (_, index) => ({ key: String(index), at: random() * 700 - 50, width: 30 + random() * 90, weight: Math.floor(random() * 3), until: random() < 0.4 ? 700 : undefined }));
      const placed = [...placeWords(words, 600, { lanes: 2, gap: 8 })].map(([key, { x, lane, before }]) => ({ lane, from: before ? x - words[Number(key)].width : x, to: before ? x : x + words[Number(key)].width }));
      for (const one of placed) {
        expect(one.from).toBeGreaterThanOrEqual(0);
        expect(one.to).toBeLessThanOrEqual(600);
        for (const other of placed) if (one !== other && one.lane === other.lane) expect(one.to + 8 <= other.from || other.to + 8 <= one.from).toBe(true);
      }
    }
  });
  it("go before their place where there's no room after it, and along with a stretch that goes on", () => {
    expect(placeWords([{ key: "a", at: 580, width: 60 }], 600).get("a")).toEqual({ x: 587, lane: 0, before: true });
    expect(placeWords([{ key: "a", at: -200, until: 300, width: 60 }], 600).get("a")).toEqual({ x: 0, lane: 0, before: false });
    expect(placeWords([{ key: "a", at: -200, until: 40, width: 60 }], 600).has("a")).toBe(false);
  });
  it("give way to those that matter more", () => {
    const placed = placeWords([{ key: "small", at: 10, width: 80 }, { key: "big", at: 40, width: 80, weight: 2 }], 600, { lanes: 1 });
    expect([...placed.keys()]).toEqual(["big"]);
  });
});

describe("colours for data", () => {
  const read = (file: string) => readFileSync(new URL(`../src/styles/${file}`, import.meta.url), "utf8");
  const own = read("components/charts.css").match(/:root,\s*\[data-appearance\],\s*\.bisel-theme\s*\{([^{}]*)\}/)![1].replace(/\/\*[\s\S]*?\*\//g, "");
  // As if they were in tokens.css, at the end of what's worked out there.
  let block = 0;
  const tokens = readTokens(read("tokens.css").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(:root(?:,\s*\[data-appearance\],\s*\.bisel-theme)?\s*\{)([^{}]*)\}/g, (all, head, body) => ((block += 1) === 2 ? `${head}${body}${own}}` : all)));
  const clear = (value: number) => Math.min(1, Math.max(0, value));
  const views = { plain: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]], deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]] };
  /** As somebody sees it, and where that is to the eye. */
  const seen = ({ rgb }: Paint, by: number[][]) => {
    const [r, g, b] = by.map((row) => clear(row[0] * rgb[0] + row[1] * rgb[1] + row[2] * rgb[2]));
    const [l, m, s] = [Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)];
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  };
  const apart = (one: Paint, other: Paint, by: number[][]) => {
    const [a, b] = [seen(one, by), seen(other, by)];
    return 100 * Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  };
  const bright = ({ rgb }: Paint) => 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  const against = (one: Paint, other: Paint) => {
    const [low, high] = [bright(one), bright(other)].sort((a, b) => a - b);
    return (high + 0.05) / (low + 0.05);
  };
  const modes: Mode[] = ["light", "dark"];

  it("are told from their neighbours by anybody, whatever the theme's hue", () => {
    for (const mode of modes)
      for (let hue = 0; hue < 360; hue += 15) {
        const kinds = Array.from({ length: 8 }, (_, index) => tokens.paint(`kind-${index + 1}`, mode, { hue }));
        for (let index = 1; index < 8; index += 1) {
          const which = `${index} and ${index + 1}, ${mode}, hue ${hue}`;
          expect(apart(kinds[index - 1], kinds[index], views.plain), which).toBeGreaterThan(15);
          expect(Math.min(apart(kinds[index - 1], kinds[index], views.protan), apart(kinds[index - 1], kinds[index], views.deutan)), which).toBeGreaterThan(6);
        }
        for (const kind of kinds) expect(against(kind, tokens.paint("surface", mode, { hue })), `${mode}, hue ${hue}`).toBeGreaterThan(2.7);
      }
  });
  it("pass in full at Bisel's own hue", () => {
    for (const mode of modes) {
      const kinds = Array.from({ length: 8 }, (_, index) => tokens.paint(`kind-${index + 1}`, mode));
      for (let index = 1; index < 8; index += 1) for (const view of [views.protan, views.deutan]) expect(apart(kinds[index - 1], kinds[index], view)).toBeGreaterThan(9.5);
      for (const kind of kinds) expect(against(kind, tokens.paint("surface", mode))).toBeGreaterThan(3);
    }
  });
  it("go from little to much in even steps, and from both ends to the middle", () => {
    for (const mode of modes)
      for (let hue = 0; hue < 360; hue += 30) {
        const steps = (which: string) => Array.from({ length: 7 }, (_, index) => seen(tokens.paint(`${which}-${index + 1}`, mode, { hue }), views.plain)[0]);
        const way = mode === "light" ? -1 : 1;
        const ramp = steps("ramp");
        for (let index = 1; index < 7; index += 1) expect(way * (ramp[index] - ramp[index - 1]), `${mode} ${hue} step ${index}`).toBeGreaterThan(0.045);
        const split = steps("split");
        for (let index = 1; index < 4; index += 1) {
          expect(-way * (split[index] - split[index - 1])).toBeGreaterThan(0.08);
          expect(way * (split[index + 3] - split[index + 2])).toBeGreaterThan(0.08);
        }
      }
  });
});
