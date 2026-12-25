import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { Atlas, BiselProvider, es, Overlaps, Spans, Web } from "../src/index.js";
import { allWith, bitsIn, combosOf, ordered, setsIn } from "../src/lib/plot/shapes/combos.js";
import { coverOf, lanesOf, sortedLanes } from "../src/lib/plot/shapes/lanes.js";
import { around, boxOf, evenly, innermost, inside, resampled, ringsOf, roomAt, touching } from "../src/lib/plot/shapes/outline.js";
import { apart, createPull } from "../src/lib/plot/shapes/pull.js";
import { tiesOf, wayBetween } from "../src/lib/plot/shapes/ties.js";

const seeded = (seed: number) => () => ((seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647);

describe("sets that overlap", () => {
  it("count what's due by chance, and find what isn't", () => {
    const random = seeded(5);
    const counts = new Int32Array(16);
    // Three that have nothing to do with each other, and a fourth that only comes with the first.
    for (let thing = 0; thing < 40_000; thing += 1) {
      const first = random() < 0.4;
      counts[Number(first) | (Number(random() < 0.3) << 1) | (Number(random() < 0.2) << 2) | (Number(first && random() < 0.5) << 3)] += 1;
    }
    const { combos, totals, all } = combosOf(counts, 4);
    expect(all).toBe(40_000);
    expect(totals[0] / all).toBeCloseTo(0.4, 1);
    // By hand, for one of them.
    const share = totals.map((total) => total / all);
    const one = combos.find(({ mask }) => mask === 0b0110)!;
    expect(one.due).toBeCloseTo(all * (1 - share[0]) * share[1] * share[2] * (1 - share[3]), 6);
    const best = ordered(combos, "surprise", 3, 1, new Set());
    expect(best[0].mask & 0b1001).toBe(0b1001);
    expect(best[0].count).toBeGreaterThan(best[0].due * 1.8);
    // The fourth never comes without the first.
    expect(combos.some(({ mask }) => (mask & 0b1000) !== 0 && (mask & 1) === 0)).toBe(false);
  });
  it("come in an order, and what's been kept always has a place", () => {
    const counts = Int32Array.from([5, 90, 70, 12, 40, 3, 2, 1]);
    const { combos } = combosOf(counts, 3);
    expect(ordered(combos, "size", 3, 1, new Set()).map(({ mask }) => mask)).toEqual([1, 2, 4]);
    expect(ordered(combos, "size", 3, 1, new Set([7])).map(({ mask }) => mask)).toEqual([1, 2, 7]);
    expect(ordered(combos, "size", 9, 10, new Set([7])).map(({ mask }) => mask)).toEqual([1, 2, 4, 3, 7]);
    expect(ordered(combos, "sets", 9, 1, new Set()).map(({ mask }) => bitsIn(mask))).toEqual([1, 1, 1, 2, 2, 2, 3]);
    expect(allWith(combos, 0).sort()).toEqual([1, 3, 5, 7]);
    expect(setsIn(0b101, 3)).toEqual([0, 2]);
  });
  it("say nothing of nothing", () => expect(combosOf(new Int32Array(8), 3)).toEqual({ combos: [], totals: [0, 0, 0], all: 0 }));
});

describe("places on a map", () => {
  const crescent = [0, 0, 10, 0, 10, 2, 2, 2, 2, 8, 10, 8, 10, 10, 0, 10];
  const square = (x: number, y: number, size = 1) => [x, y, x + size, y, x + size, y + size, x, y + size];
  it("know what's inside, holes and islands too", () => {
    expect(inside([crescent], 1, 5)).toBe(true);
    expect(inside([crescent], 6, 5)).toBe(false);
    const holed = [square(0, 0, 10), square(4, 4, 2)];
    expect(inside(holed, 5, 5)).toBe(false);
    expect(inside(holed, 2, 5)).toBe(true);
    expect(ringsOf(square(0, 0))).toHaveLength(1);
    expect(ringsOf(holed)).toHaveLength(2);
  });
  it("put a name where there's room, not in the middle of a crescent", () => {
    const { x, y, deep } = innermost([crescent]);
    expect(inside([crescent], x, y)).toBe(true);
    expect(deep).toBeGreaterThan(1.05);
    expect(roomAt([square(0, 0, 10)], 3, 5)).toBeCloseTo(6);
  });
  it("touch along an edge and not at a corner", () => {
    const all = [square(0, 0), square(1, 0), square(1, 1), square(5, 5)].map(ringsOf);
    expect(touching(all)).toEqual([[1], [0, 2], [1], []]);
  });
  it("go round the same way from the top, however they were drawn", () => {
    const [one, other] = [square(0, 0, 4), [0, 4, 4, 4, 4, 0, 0, 0]].map((ring) => resampled(ring, 16, { x: 2, y: 2 }));
    expect([one[0], one[1]]).toEqual([2, 0]);
    one.forEach((value, index) => expect(other[index]).toBeCloseTo(value));
    // With the clock: to the right first.
    expect(one[2]).toBeGreaterThan(2);
  });
  it("have a square each when they're made even, near to where they were", () => {
    const random = seeded(9);
    const middles = Array.from({ length: 60 }, () => ({ x: random() * 200, y: random() * 100 }));
    const { columns, rows, cells } = evenly(middles, { left: 0, top: 0, right: 200, bottom: 100 });
    expect(new Set(cells.map(({ x, y }) => `${x} ${y}`)).size).toBe(60);
    const off = middles.map(({ x, y }, index) => Math.hypot((x / 200) * columns - 0.5 - cells[index].x, (y / 100) * rows - 0.5 - cells[index].y));
    expect(off.reduce((sum, each) => sum + each, 0) / 60).toBeLessThan(1.6);
  });
  it("fit in a box", () => expect(around([boxOf([square(0, 0)]), boxOf([square(4, 2)])])).toEqual({ left: 0, top: 0, right: 5, bottom: 3 }));
});

describe("what's tied together", () => {
  const web = tiesOf(["a", "b", "c", "d", "e", "alone"].map((id) => ({ id })), [{ from: "a", to: "b" }, { from: "b", to: "a", weight: 2 }, { from: "b", to: "c", weight: 5 }, { from: "a", to: "d", weight: 4 }, { from: "d", to: "c", weight: 4 }, { from: "c", to: "e" }, { from: "e", to: "e" }, { from: "a", to: "nobody" }]);
  const said = ({ nodes }: { nodes: number[] }) => nodes.map((node) => web.nodes[node].id).join("");
  it("is one tie between two, however often it's said", () => {
    expect(web.weight).toHaveLength(5);
    expect(web.weight[0]).toBe(3);
    expect(web.beside[2].map(({ node }) => web.nodes[node].id)).toEqual(["b", "d", "e"]);
  });
  it("goes through the fewest, and of two ways as short along the stronger", () => {
    expect(said(wayBetween(web, 0, 4))).toBe("adce");
    expect(wayBetween(web, 0, 4).ties).toHaveLength(3);
    expect(said(wayBetween(web, 4, 0))).toBe("ecda");
    expect(said(wayBetween(web, 0, 5))).toBe("");
    expect(said(wayBetween(web, 1, 1))).toBe("b");
  });

  const many = (count: number, ties: number, seed: number) => {
    const random = seeded(seed);
    const nodes = Array.from({ length: count }, (_, index) => ({ id: String(index) }));
    // Heaps of forty, hardly tied to one another.
    const links = Array.from({ length: ties }, () => {
      const from = Math.floor(random() * count);
      const near = Math.floor(from / 40) * 40 + Math.floor(random() * 40);
      return { from: String(from), to: String(random() < 0.95 ? Math.min(count - 1, near) : Math.floor(random() * count)) };
    });
    return tiesOf(nodes, links);
  };
  it("stands in the same places every time, comes to rest, and has together what belongs together", () => {
    const ties = many(400, 1200, 3);
    const [one, other] = [createPull(ties, 7), createPull(ties, 7)];
    // In one go, or in small pieces with the page answering in between.
    while (one.work(1000));
    while (other.work(0));
    expect([...other.places]).toEqual([...one.places]);
    expect(one.work(10)).toBe(false);
    expect(one.places.every(Number.isFinite)).toBe(true);
    const far = (a: number, b: number) => Math.hypot(one.places[a * 2] - one.places[b * 2], one.places[a * 2 + 1] - one.places[b * 2 + 1]);
    let [near, any] = [0, 0];
    for (let node = 0; node < 400; node += 1) {
      near += far(node, Math.floor(node / 40) * 40 + ((node + 7) % 40));
      any += far(node, (node + 200) % 400);
    }
    expect(near).toBeLessThan(any * 0.5);
  });
  it("stops as soon as its time is up, however slow the machine", () => {
    // A clock that goes on by a millisecond each time it's looked at.
    let now = 0;
    const clock = vi.spyOn(performance, "now").mockImplementation(() => (now += 1));
    const pull = createPull(many(400, 1200, 3), 7);
    const looks: number[] = [];
    for (let more = true; more; ) {
      const began = now;
      more = pull.work(5);
      looks.push(now - began);
    }
    clock.mockRestore();
    expect(looks.length).toBeGreaterThan(10);
    // Once to begin with, and once after each turn until five have gone by.
    expect(Math.max(...looks)).toBe(6);
  });
  it("takes little more for each of thousands than for each of hundreds", () => {
    const [few, all] = [900, 3600].map((count) => ({ pull: createPull(many(count, count * 4, 5), 1), turns: [] as number[] }));
    // Turn and turn about, so that a slow machine is as slow for both.
    for (let turn = 0; turn < 40; turn += 1)
      for (const { pull, turns } of [few, all]) {
        const began = performance.now();
        pull.work(0);
        turns.push(performance.now() - began);
      }
    const middle = (turns: number[]) => turns.sort((one, other) => one - other)[turns.length >> 1];
    // Four times as many. Everybody against everybody would be sixteen times the work.
    expect(middle(all.turns) / middle(few.turns)).toBeLessThan(10);
  });
  it("is moved apart in pieces to where it would have been in one go", () => {
    const random = seeded(5);
    const places = Float64Array.from({ length: 240 }, () => random() * 90);
    const radius = (node: number) => 2 + (node % 5);
    let pieces: Float64Array = places;
    for (let turn = 0; turn < 8; turn += 1) pieces = apart(pieces, radius, 3, 5);
    expect([...pieces]).toEqual([...apart(places, radius, 3, 40)]);
    expect(pieces).not.toEqual(places);
  });
  it("can be moved apart until nothing lies on anything", () => {
    const random = seeded(2);
    const places = Float64Array.from({ length: 120 }, () => random() * 60);
    const now = apart(places, () => 4, 2, 400);
    for (let one = 0; one < 60; one += 1) for (let other = one + 1; other < 60; other += 1) expect(Math.hypot(now[one * 2] - now[other * 2], now[one * 2 + 1] - now[other * 2 + 1])).toBeGreaterThan(9.4);
  });
});

describe("lanes of time", () => {
  const spans = { lane: [2, 0, 0, 1, 0], from: [5, 6, 1, 3, Number.NaN], to: [9, 8, 4, 3, 7], kind: [0, 1, 0, 1, 0] };
  it("have their stretches in order, and leave out what isn't known", () => {
    const lanes = lanesOf(spans, 4);
    expect(lanes.count).toBe(4);
    expect([...lanes.of.subarray(lanes.starts[0], lanes.starts[1])]).toEqual([2, 1]);
    expect(lanes.starts[4] - lanes.starts[3]).toBe(0);
    expect(lanes.range).toEqual([1, 9]);
  });
  it("are sorted by a figure, those without one last", () => {
    expect([...sortedLanes(4, [3, Number.NaN, 1, 3])]).toEqual([2, 0, 3, 1]);
    expect([...sortedLanes(3)]).toEqual([0, 1, 2]);
  });
  it("cover what they cover, a pixel in part when they do", () => {
    const lanes = lanesOf(spans, 3);
    const { share } = coverOf(spans, lanes, [0, 1, 2], (time) => time * 2, 20, 3, 2);
    const at = (row: number, pixel: number, kind: number) => share[(row * 20 + pixel) * 2 + kind];
    expect([at(0, 1, 0), at(0, 2, 0), at(0, 7, 0), at(0, 8, 0)]).toEqual([0, 1, 1, 0]);
    expect(at(0, 13, 1)).toBe(1);
    // A moment is as wide as it takes to be seen, a pixel and a quarter, in the middle of where it is.
    expect([at(1, 4, 1), at(1, 5, 1), at(1, 6, 1), at(1, 7, 1)]).toEqual([0, 0.625, 0.625, 0]);
    // All three in one row: a third each.
    const one = coverOf(spans, lanes, [0, 1, 2], (time) => time * 2, 20, 1, 2);
    expect(one.share[4 * 2]).toBeCloseTo(1 / 3);
  });
  it("leave a row empty where there's nobody, and don't mind having none", () => {
    const lanes = lanesOf(spans, 3);
    expect(coverOf(spans, lanes, [], (time) => time, 10, 4, 2).share.every((each) => each === 0)).toBe(true);
    expect([...sortedLanes(0)]).toEqual([]);
  });
});

describe("the page as a server writes it", () => {
  const spanish = (chart: ReactElement) => renderToStaticMarkup(createElement(BiselProvider, { locale: "es", messages: es, children: chart }));
  /** What a reader is left with that no stylesheet hides: words, and what things are called. */
  const wordsIn = (html: string) => `${html.replace(/<[^>]*>/g, " ")} ${[...html.matchAll(/aria-label="([^"]*)"/g)].map(([, words]) => words).join(" ")}`;
  const areas = [{ id: "norte", name: "Norte", outline: [0, 0, 100, 0, 100, 60, 0, 60] }, { id: "sur", name: "Sur", outline: [0, 60, 100, 60, 100, 120, 0, 120] }];
  const nodes = [{ id: "a", name: "Horno", kind: 0 }, { id: "b", name: "Molino", kind: 1 }, { id: "c", name: "Fonda", kind: 0 }];
  const links = [{ from: "a", to: "b", weight: 2 }, { from: "b", to: "c", weight: 1 }];
  const spans = { lane: [0, 0, 1], from: [0, 40, 10], to: [40, 90, 70], kind: [0, 1, 0] };
  it("says all of it in the reader's language", () => {
    const pages = {
      atlas: spanish(createElement(Atlas, { label: "Casos", areas, values: [4, 9] })),
      web: spanish(createElement(Web, { label: "Quién sirve a quién", nodes, links, kinds: ["Locales", "Reparto"], defaultKept: ["a", "c"] })),
      overlaps: spanish(createElement(Overlaps, { label: "Lo que va junto", sets: ["Fiebre", "Tos"], members: [1, 3, 3, 2], defaultPicked: [3] })),
      spans: spanish(createElement(Spans, { label: "Turnos", spans, kinds: ["Espera", "Obra"], lanes: ["Ana", "Leo"], orders: [{ name: "Por comienzo", by: [0, 10] }, { name: "Por final", by: [90, 70] }], format: (time) => `${time} h` })),
    };
    for (const name of ["Norte", "Sur"]) expect(pages.atlas).toContain(name);
    for (const name of ["Fiebre", "Tos"]) expect(pages.overlaps).toContain(name);
    for (const name of ["Locales", "Reparto"]) expect(pages.web).toContain(name);
    for (const name of ["Espera", "Por final"]) expect(pages.spans).toContain(name);
    for (const [chart, html] of Object.entries(pages)) expect(wordsIn(html), chart).not.toMatch(/\b(the|of|all|only|this|more|from|figures|remove|shows|press|point|name|closer|further|whole|order|and|to|it|chance|between|beside)\b/i);
  });
  it("has nothing in it that isn't a number, whatever it's given", () => {
    const [bad, endless] = [Number.NaN, Number.POSITIVE_INFINITY];
    const all = [
      createElement(Atlas, { label: "x", areas, values: [bad, endless] }),
      createElement(Atlas, { label: "x", areas: [{ id: "a", name: "a", outline: [] }], values: [1] }),
      createElement(Atlas, { label: "x", areas: [] }),
      createElement(Web, { label: "x", nodes: [{ id: "a", size: bad }, { id: "b", size: endless }], links: [{ from: "a", to: "nowhere", weight: bad }] }),
      createElement(Web, { label: "x", nodes: [], links: [] }),
      createElement(Overlaps, { label: "x", sets: ["a", "b"], members: [0, 0] }),
      createElement(Overlaps, { label: "x", sets: [], members: [] }),
      createElement(Spans, { label: "x", spans: { lane: [0, 1], from: [bad, 4], to: [3, endless] } }),
      createElement(Spans, { label: "x", spans: { lane: [], from: [], to: [] } }),
    ].map((chart) => renderToStaticMarkup(chart));
    for (const html of all) expect(html).not.toMatch(/NaN|Infinity|∞/);
    for (const at of [1, 2, 4, 6, 8]) expect(all[at], String(at)).toContain("No figures");
  });
});
