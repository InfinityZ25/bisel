import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { BiselProvider, es, Flame, Sankey, Treemap } from "../src/index.js";
import { planOf, type Plan } from "../src/lib/plot/flow/layers.js";
import { beginnings, blendOf, endAt, everThrough, gathered, networkOf, sizeAt, smallOnes, through, throughEach, type FlowLink, type Network, type Part } from "../src/lib/plot/flow/network.js";
import { modelOf, partOf, type Model } from "../src/lib/plot/flow/model.js";
import { BAR, boxOfName, formOf, namesOf, type Name } from "../src/lib/plot/flow/naming.js";
import { layOut } from "../src/lib/plot/flow/sankey.js";
import { traceOf } from "../src/lib/plot/flow/tracing.js";
import { createFlock, settle } from "../src/lib/plot/flow/flock.js";
import { beside, broken, freeSpot, placed, spaced, stairs, type Box } from "../src/lib/plot/flow/words.js";
import { bendOf, bendsOf, middleAt, ribbon, roundRibbon, type Pen } from "../src/lib/plot/flow/ribbon.js";
import { aroundOf, callAt, callersOf, foundOf, inRow, mergedOf, profileOf, sumsOf, type FlameCall } from "../src/lib/plot/flow/calls.js";
import { contrast, inksOn, light, mixed } from "../src/lib/plot/flow/legible.js";
import { labelsHtml } from "../src/lib/plot/labels.js";
import { amongOf, laid, squarified, tilesOf, treeOf, type TileMemory, type Tiles, type Tree, type TreemapItem } from "../src/lib/plot/flow/tiles.js";
import { namingOf } from "../src/lib/plot/flow/treemap.js";
import { disk } from "../site/demos/data/disk.js";
import { exchange, MINUTES } from "../site/demos/data/exchange.js";
import { grid } from "../site/demos/data/grid.js";
import { lastYear, thisYear } from "../site/demos/data/household.js";
import { opening } from "../site/demos/data/profile.js";
import { visits } from "../site/demos/data/visits.js";

/** The same numbers every time. */
const seeded = (seed: number) => () => ((seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647);

/** A flow in layers in which as much leaves every place as comes to it. */
function made(random: () => number, layers: number, wide: number, skips = 0.2): FlowLink[] {
  const links: FlowLink[] = [];
  const has = new Map<string, number>();
  for (let place = 0; place < wide; place += 1) has.set(`0-${place}`, 10 + random() * 90);
  for (let layer = 0; layer < layers - 1; layer += 1)
    for (let place = 0; place < wide; place += 1) {
      const from = `${layer}-${place}`;
      let left = has.get(from) ?? 0;
      while (left > 1e-9) {
        const to = `${Math.min(layers - 1, layer + (random() < skips ? 2 : 1))}-${Math.floor(random() * wide)}`;
        const value = left < 4 ? left : left * (0.2 + random() * 0.6);
        links.push({ from, to, value });
        has.set(to, (has.get(to) ?? 0) + value);
        left -= value;
      }
    }
  return links;
}

/** Every way from a beginning to an end, and how much goes along each: what tracing has to come to, found the long way. */
function everyWay(network: Network): { bands: number[]; places: number[]; amount: number }[] {
  const ways: { bands: number[]; places: number[]; amount: number }[] = [];
  const walk = (place: number, bands: number[], places: number[], amount: number) => {
    if (!network.out[place].length) return void ways.push({ bands, places, amount });
    for (const band of network.out[place]) walk(network.to[band], [...bands, band], [...places, network.to[band]], (amount * network.value[band]) / network.went[place]);
  };
  network.ids.forEach((_, place) => !network.into[place].length && walk(place, [], [place], network.went[place]));
  return ways;
}

describe("what goes through what", () => {
  it("is what following every way there is comes to", () => {
    const random = seeded(3);
    for (let round = 0; round < 12; round += 1) {
      const network = networkOf(made(random, 4, 4));
      const ways = everyWay(network);
      for (const part of [{ place: Math.floor(random() * network.ids.length) }, { band: Math.floor(random() * network.from.length) }] as Part[]) {
        const found = through(network, network.value, part);
        const right = network.value.map((_, band) => ways.reduce((sum, way) => sum + (way.bands.includes(band) && ("place" in part ? way.places.includes(part.place) : "band" in part && way.bands.includes(part.band)) ? way.amount : 0), 0));
        found.forEach((amount, band) => expect(amount).toBeCloseTo(right[band], 6));
      }
    }
  });
  it("can be asked again of what it said: what goes through both", () => {
    const random = seeded(11);
    const network = networkOf(made(random, 5, 4));
    const ways = everyWay(network);
    for (let round = 0; round < 20; round += 1) {
      const [one, other] = [Math.floor(random() * network.ids.length), Math.floor(random() * network.ids.length)];
      const both = through(network, through(network, network.value, { place: one }), { place: other });
      both.forEach((amount, band) => expect(amount).toBeCloseTo(ways.reduce((sum, way) => sum + (way.bands.includes(band) && way.places.includes(one) && way.places.includes(other) ? way.amount : 0), 0), 6));
      // And what's left when one is taken away is the rest of the other, and no more.
      const rest = network.value.map((value, band) => value - through(network, network.value, { place: one })[band]);
      through(network, rest, { place: other }).forEach((amount, band) => expect(amount).toBeCloseTo(ways.reduce((sum, way) => sum + (way.bands.includes(band) && !way.places.includes(one) && way.places.includes(other) ? way.amount : 0), 0), 6));
    }
  });
  it("comes back to where it was with loops, and still adds up", () => {
    // Of 100, a quarter comes back from the basket each time: 100 go in, and 133 go through.
    const network = networkOf([{ from: "Shop", to: "Basket", value: 400 / 3 }, { from: "Door", to: "Shop", value: 100 }, { from: "Basket", to: "Shop", value: 100 / 3 }, { from: "Basket", to: "Paid", value: 60 }, { from: "Basket", to: "Gone", value: 40 }]);
    expect(network.back[network.band("Basket", "Shop")]).toBe(1);
    expect([...network.back].filter(Boolean)).toHaveLength(1);
    expect(network.whole).toBeCloseTo(100);
    const paid = through(network, network.value, { place: network.at.get("Paid")! });
    expect(paid[network.band("Basket", "Paid")]).toBeCloseTo(60);
    expect(paid[network.band("Basket", "Gone")]).toBeCloseTo(0);
    // Six in ten of everybody who came pay in the end, however often they went back.
    expect(paid[network.band("Door", "Shop")]).toBeCloseTo(60, 4);
  });
  it("doesn't count whoever stops on the way among those who went on", () => {
    // A hundred come in, forty get as far as the basket, and ten pay.
    const network = networkOf([{ from: "Door", to: "Shop", value: 100 }, { from: "Shop", to: "Basket", value: 40 }, { from: "Basket", to: "Paid", value: 10 }]);
    expect(Array.from(through(network, network.value, { place: network.at.get("Paid")! }), Math.round)).toEqual([10, 10, 10]);
    // Of what goes on from the basket, all of it came in by the door.
    expect(Array.from(through(network, network.value, { place: network.at.get("Basket")! }), Math.round)).toEqual([40, 40, 10]);
  });
  it("knows what ends on the way, where that came from, and how much of all there is ever came through", () => {
    const network = networkOf([{ from: "Search", to: "Plant", value: 60 }, { from: "Letter", to: "Plant", value: 40 }, { from: "Plant", to: "Basket", value: 50 }, { from: "Basket", to: "Plant", value: 25 }, { from: "Basket", to: "Paid", value: 10 }]);
    const [plant, basket] = [network.at.get("Plant")!, network.at.get("Basket")!];
    expect(endAt(network, network.value, plant)).toBeCloseTo(75);
    expect(endAt(network, network.value, basket)).toBeCloseTo(15);
    // Where everything ends there's nothing that might have gone on.
    expect(endAt(network, network.value, network.at.get("Paid")!)).toBe(0);
    expect(network.whole).toBeCloseTo(100);
    const left = through(network, network.value, { end: plant });
    expect(endAt(network, left, plant)).toBeCloseTo(75, 5);
    expect(left[network.band("Search", "Plant")] / left[network.band("Letter", "Plant")]).toBeCloseTo(1.5, 5);
    expect(left[network.band("Basket", "Paid")]).toBeCloseTo(0);
    // 125 come through the page and only a hundred people.
    expect(network.size[plant]).toBeCloseTo(125);
    expect(everThrough(network, network.value, { place: plant })).toBeCloseTo(100, 5);
    const ends = [{ end: plant }, { end: basket }, { place: network.at.get("Paid")! }].map((part) => everThrough(network, network.value, part));
    expect(ends[0]).toBeCloseTo(75, 5);
    expect(ends.reduce((sum, each) => sum + each, 0)).toBeCloseTo(100, 5);
    // One after another they never come to more than there is.
    const { sum, rest } = throughEach(network, network.value, [{ place: plant }, { end: basket }, { band: 0 }]);
    sum.forEach((value, band) => expect(value + rest[band]).toBeCloseTo(network.value[band], 5));
  });
  it("leaves out what's no amount at all, and counts the rest", () => {
    const network = networkOf([{ from: "a", to: "b", value: 5 }, { from: "a", to: "c", value: Number.POSITIVE_INFINITY }, { from: "b", to: "d", value: Number.NaN }, { from: "b", to: "e", value: -4 }, { from: "b", to: "f", value: 5 }]);
    expect(network.ids).toEqual(["a", "b", "f"]);
    expect(network.whole).toBe(5);
    expect(planOf({ network, height: 200 }).size.every((size) => size > 0 && size < 200)).toBe(true);
    const nothing = planOf({ network: networkOf([{ from: "a", to: "b", value: 0 }]), height: 200 });
    expect([...nothing.start, ...nothing.size].every(Number.isFinite)).toBe(true);
  });
  it("sends as little as it can round the outside", () => {
    // Three ways to break the loop, whatever order they're told in: the thinnest is the one that comes back.
    const links: FlowLink[] = [{ from: "B", to: "C", value: 30 }, { from: "C", to: "A", value: 4 }, { from: "A", to: "B", value: 50 }];
    for (const turn of [0, 1, 2]) {
      const network = networkOf([...links.slice(turn), ...links.slice(0, turn)]);
      expect([...network.back].reduce((sum, back, band) => sum + back * network.value[band], 0)).toBe(4);
    }
  });
  it("keeps a loop the way round it was, though the figures turn over", () => {
    const links = (there: number, back: number) => [{ from: "A", to: "B", value: there }, { from: "B", to: "A", value: back }, { from: "Start", to: "A", value: 5 }, { from: "B", to: "End", value: 5 }];
    const first = networkOf(links(10, 6));
    expect(first.back[first.band("B", "A")]).toBe(1);
    const next = networkOf(links(6, 7), [], first);
    expect(next.back[next.band("B", "A")]).toBe(1);
  });
  it("says what each band is made of, by where it began or where it ends", () => {
    const random = seeded(5);
    const network = networkOf(made(random, 4, 3));
    const ways = everyWay(network);
    const begins = network.ids.map((_, place) => (network.into[place].length ? 3 : Number(network.ids[place].slice(2))));
    const blend = blendOf(network, network.value, begins, 4);
    for (let band = 0; band < network.from.length; band += 1)
      for (let kind = 0; kind < 3; kind += 1) expect(blend[band * 4 + kind] * network.value[band]).toBeCloseTo(ways.reduce((sum, way) => sum + (way.bands.includes(band) && begins[way.places[0]] === kind ? way.amount : 0), 0), 3);
    const ends = network.ids.map((_, place) => (network.out[place].length ? 3 : Number(network.ids[place].slice(2))));
    const ahead = blendOf(network, network.value, ends, 4, true);
    for (let band = 0; band < network.from.length; band += 1) expect([0, 1, 2, 3].reduce((sum, kind) => sum + ahead[band * 4 + kind], 0)).toBeCloseTo(1, 5);
  });
  it("puts places together without losing anything on the way", () => {
    const network = networkOf(made(seeded(9), 4, 12));
    const plan = planOf({ network, height: 400 });
    const groups = smallOnes(network, plan.layer, 0.05, () => false);
    expect(groups.length).toBeGreaterThan(0);
    const links = network.ids.length ? [...network.value].map((value, band) => ({ from: network.ids[network.from[band]], to: network.ids[network.to[band]], value })) : [];
    const less = networkOf(gathered(links, groups));
    expect(less.ids.length).toBe(network.ids.length - groups.reduce((sum, group) => sum + group.members.length - 1, 0));
    expect(less.whole).toBeCloseTo(network.whole, 6);
    for (const { id, members } of groups) expect(sizeAt(less, less.value, less.at.get(id)!)).toBeCloseTo(members.reduce((sum, member) => sum + network.size[network.at.get(member)!], 0), 6);
  });
});

/** Nothing over anything else, and nothing outside. */
function tidy(plan: Plan) {
  const { network, layer, start, size, ways, width, height, loops } = plan;
  for (let at = 0; at < plan.layers; at += 1) {
    const all = [
      ...network.ids.flatMap((_, place) => (layer[place] === at ? [{ from: start[place], to: start[place] + size[place] }] : [])),
      ...ways.flatMap((way, band) => {
        const middle = way[at - layer[network.from[band]] - 1];
        return middle === undefined || at <= layer[network.from[band]] ? [] : [{ from: middle - width[band] / 2, to: middle + width[band] / 2 }];
      }),
    ].sort((one, other) => one.from - other.from);
    all.forEach((each, index) => {
      expect(each.from).toBeGreaterThan(-0.01);
      expect(each.to).toBeLessThan(height + 0.01);
      if (index) expect(each.from).toBeGreaterThanOrEqual(all[index - 1].to - 0.01);
    });
  }
  for (const loop of loops) {
    expect(loop.lane - width[loop.band] / 2).toBeGreaterThan(-0.01);
    expect(loop.lane + width[loop.band] / 2).toBeLessThan(height + 0.01);
  }
  network.from.forEach((from, band) => {
    if (network.back[band]) return;
    expect(layer[network.to[band]]).toBeGreaterThan(layer[from]);
  });
}

/** What the best order of all crosses, by trying them all. */
function least(network: Network, plan: Plan) {
  const rows = Array.from({ length: plan.layers }, (_, at) => network.ids.map((_, place) => place).filter((place) => plan.layer[place] === at));
  const orders = <T,>(all: T[]): T[][] => (all.length < 2 ? [all] : all.flatMap((one, index) => orders(all.filter((_, other) => other !== index)).map((rest) => [one, ...rest])));
  const most = Math.max(...network.size);
  const heft = network.value.map((value) => value / most + 0.02);
  let best = Number.POSITIVE_INFINITY;
  const walk = (at: number, rank: Map<number, number>) => {
    if (at === rows.length) {
      let sum = 0;
      network.from.forEach((a, one) => network.from.forEach((b, other) => {
        if (one < other && plan.layer[a] === plan.layer[b] && (rank.get(a)! - rank.get(b)!) * (rank.get(network.to[one])! - rank.get(network.to[other])!) < 0) sum += heft[one] * heft[other];
      }));
      best = Math.min(best, sum);
      return;
    }
    for (const order of orders(rows[at])) walk(at + 1, new Map([...rank, ...order.map((place, index) => [place, index] as const)]));
  };
  walk(0, new Map());
  return best;
}

describe("where everything in a Sankey goes", () => {
  it("is over nothing else and inside, however much there is", () => {
    const random = seeded(21);
    for (const [layers, wide, height] of [[3, 3, 300], [5, 8, 420], [4, 30, 500], [6, 33, 700]] as const) for (const pitch of [0, 18]) tidy(planOf({ network: networkOf(made(random, layers, wide)), height, pitch }));
  });
  it("crosses as little as the best order there is, or nearly", () => {
    const random = seeded(4);
    let [ours, best] = [0, 0];
    for (let round = 0; round < 14; round += 1) {
      const network = networkOf(made(random, 3, 4, 0));
      const plan = planOf({ network, height: 400 });
      const right = least(network, plan);
      expect(plan.crossed).toBeGreaterThan(right - 1e-9);
      ours += plan.crossed;
      best += right;
    }
    expect(ours).toBeLessThan(best * 1.02);
  });
  it("runs straight where nothing's in the way", () => {
    const plan = planOf({ network: networkOf([{ from: "a", to: "b", value: 5 }, { from: "b", to: "c", value: 5 }, { from: "d", to: "e", value: 3 }, { from: "e", to: "c", value: 3 }, { from: "f", to: "c", value: 2 }]), height: 300 });
    expect(plan.crossed).toBe(0);
    const straight = plan.network.value.filter((_, band) => {
      const at = [plan.leaves[band], ...plan.ways[band], plan.arrives[band]];
      return at.every((each) => Math.abs(each - at[0]) < 0.01);
    });
    expect(straight.length).toBeGreaterThanOrEqual(3);
  });
  it("moves nothing past anything else when only the figures change", () => {
    const random = seeded(13);
    const links = made(random, 5, 9);
    let plan = planOf({ network: networkOf(links), height: 420 });
    const order = (each: Plan) => Array.from({ length: each.layers }, (_, at) => each.network.ids.filter((_, place) => each.layer[place] === at).sort((one, other) => each.start[each.network.at.get(one)!] - each.start[each.network.at.get(other)!]));
    const first = order(plan);
    for (let round = 0; round < 8; round += 1) {
      plan = planOf({ network: networkOf(links.map((link) => ({ ...link, value: link.value * random() * 2 })), [], plan.network), height: 420, memory: plan.memory });
      tidy(plan);
      expect(order(plan)).toEqual(first);
    }
    // One that has gone comes back to where it was.
    const without = links.filter((link) => link.from !== "1-3" && link.to !== "1-3");
    const gone = planOf({ network: networkOf(without), height: 420, memory: plan.memory });
    expect(gone.network.at.has("1-3")).toBe(false);
    const again = planOf({ network: networkOf(links), height: 420, memory: gone.memory });
    expect(order(again)[1]).toEqual(first[1]);
  });
  it("opens a group where it stands, its members side by side", () => {
    const links = made(seeded(17), 4, 7);
    const network = networkOf(links);
    const members = ["2-1", "2-3", "2-5", "2-6"].filter((id) => network.at.has(id));
    const shut = planOf({ network: networkOf(gathered(links, [{ id: "group", members }])), height: 420 });
    const order = (plan: Plan) => plan.network.ids.filter((id) => plan.layer[plan.network.at.get(id)!] === 2).sort((one, other) => plan.start[plan.network.at.get(one)!] - plan.start[plan.network.at.get(other)!]);
    const before = order(shut);
    const open = planOf({ network, height: 420, memory: shut.memory, clusters: network.ids.map((id) => (members.includes(id) ? 0 : -1)), kin: (id) => (members.includes(id) ? ["group"] : []) });
    tidy(open);
    const after = order(open);
    const at = before.indexOf("group");
    expect(after.slice(0, at)).toEqual(before.slice(0, at));
    expect([...after.slice(at, at + members.length)].sort()).toEqual([...members].sort());
    expect(after.slice(at + members.length)).toEqual(before.slice(at + 1));
  });
  it("puts one where a hand has it, and only its neighbours make room", () => {
    const network = networkOf(made(seeded(23), 4, 6));
    const plan = planOf({ network, height: 420 });
    const place = network.at.get("1-2")!;
    for (const wanted of [40, 210, 380]) {
      const moved = plan.move(place, wanted);
      tidy(moved);
      const middle = moved.start[place] + moved.size[place] / 2;
      // As near as there's room for it, with the others in the same layer.
      expect(Math.abs(middle - wanted)).toBeLessThan(wanted === 210 ? 30 : 80);
      network.ids.forEach((_, other) => plan.layer[other] !== 1 && expect(moved.start[other]).toBe(plan.start[other]));
      const kept = planOf({ network, height: 420, memory: moved.memory, put: new Map([["1-2", middle]]) });
      tidy(kept);
      expect(kept.start[place] + kept.size[place] / 2).toBeCloseTo(middle, 0);
    }
  });
  it("lets a wide band run on where it's straight, and has what's dragged stop beside it", () => {
    const network = networkOf([{ from: "Gas", to: "Works", value: 140 }, { from: "Works", to: "Lost", value: 65 }, { from: "Works", to: "Grid", value: 75 }, { from: "Sea", to: "Grid", value: 25 }, { from: "Grid", to: "Homes", value: 60 }, { from: "Grid", to: "Trains", value: 30 }, { from: "Grid", to: "Lost", value: 10 }]);
    const plan = planOf({ network, height: 420 });
    const [grid, lost] = [network.at.get("Grid")!, network.band("Works", "Lost")];
    const straight = (each: Plan) => Math.max(...each.ways[lost].map((at) => Math.max(Math.abs(at - each.leaves[lost]), Math.abs(at - each.arrives[lost]))));
    expect(straight(plan)).toBeLessThan(8);
    const middle = plan.start[grid] + plan.size[grid] / 2;
    for (let wanted = middle; wanted > 0; wanted -= 16) {
      const moved = plan.move(grid, wanted);
      tidy(moved);
      expect(straight(moved)).toBeLessThan(plan.width[lost] * 0.5);
    }
  });
  it("keeps room over whoever stands in the middle for its name, and lets the lightest go without where there isn't enough", () => {
    const random = seeded(37);
    for (const [wide, height] of [[4, 420], [30, 420]] as const) {
      const plan = planOf({ network: networkOf(made(random, 5, wide)), height, over: () => 30 });
      tidy(plan);
      let without = 0;
      plan.network.ids.forEach((_, place) => {
        const at = plan.layer[place];
        if (!at || at === plan.layers - 1) return void expect(plan.over[place]).toBe(0);
        if (!plan.over[place]) return void (without += 1);
        const top = plan.start[place];
        expect(top).toBeGreaterThan(29.9);
        plan.network.ids.forEach((_, other) => other !== place && plan.layer[other] === at && plan.start[other] < top && expect(plan.start[other] + plan.size[other]).toBeLessThan(top - 29.9));
      });
      expect(without > 0).toBe(wide === 30);
    }
  });
  it("has what goes no further between what goes on and what turns back under it", () => {
    const network = networkOf([{ from: "Door", to: "Shop", value: 100 }, { from: "Shop", to: "Basket", value: 60 }, { from: "Basket", to: "Shop", value: 20 }, { from: "Basket", to: "Paid", value: 10 }]);
    const plan = planOf({ network, height: 320 });
    const basket = network.at.get("Basket")!;
    const [on, round] = [network.band("Basket", "Paid"), network.band("Basket", "Shop")];
    expect(plan.loops[0].side).toBe(1);
    const gap = plan.start[basket] + plan.gaps[basket];
    expect(plan.leaves[on] + (10 * plan.scale) / 2).toBeCloseTo(gap, 4);
    expect(plan.leaves[round] - (20 * plan.scale) / 2 - gap).toBeCloseTo(30 * plan.scale, 4);
    expect(plan.leaves[round] + (20 * plan.scale) / 2).toBeCloseTo(plan.start[basket] + plan.size[basket], 4);
  });
  it("takes what comes back round the outside", () => {
    const plan = planOf({ network: networkOf([{ from: "Door", to: "Shop", value: 100 }, { from: "Shop", to: "Basket", value: 80 }, { from: "Basket", to: "Till", value: 60 }, { from: "Basket", to: "Shop", value: 20 }, { from: "Till", to: "Shop", value: 12 }, { from: "Till", to: "Paid", value: 40 }]), height: 320 });
    tidy(plan);
    expect(plan.loops).toHaveLength(2);
    const [near, far] = plan.loops.filter((loop) => loop.side === plan.loops[0].side).map((loop) => loop.lane);
    const edge = plan.loops[0].side > 0 ? Math.max(...plan.start.map((start, place) => start + plan.size[place])) : Math.min(...plan.start);
    for (const loop of plan.loops) expect(loop.side > 0 ? loop.lane > edge : loop.lane < edge || loop.side !== plan.loops[0].side).toBe(true);
    if (far !== undefined) expect(Math.abs(far - edge)).toBeGreaterThan(Math.abs(near - edge));
  });
  it("is quick with two hundred places and eight hundred bands", () => {
    const random = seeded(31);
    const links: FlowLink[] = [];
    for (let band = 0; band < 800; band += 1) {
      const layer = Math.floor(random() * 4);
      links.push({ from: `${layer}-${Math.floor(random() * 40)}`, to: `${Math.min(4, layer + 1 + (random() < 0.15 ? 1 : 0))}-${Math.floor(random() * 40)}`, value: 1 + random() ** 4 * 100 });
    }
    const network = networkOf(links);
    const began = performance.now();
    const plan = planOf({ network, height: 900 });
    const first = performance.now() - began;
    tidy(plan);
    const again = performance.now();
    planOf({ network, height: 900, memory: plan.memory });
    const next = performance.now() - again;
    console.log(`200 and 800: ${first.toFixed(0)} ms, and ${next.toFixed(0)} ms with a memory`);
    expect(first).toBeLessThan(4000);
  });
});

/** Follows a pen and gives the points it goes through. */
function traced(draw: (pen: Pen) => void) {
  const points: [number, number][] = [];
  draw({
    moveTo: (x, y) => void points.push([x, y]),
    lineTo: (x, y) => void points.push([x, y]),
    closePath: () => {},
    arc(x, y, radius, from, to, against) {
      let turn = to - from;
      if (against && turn > 0) turn -= Math.PI * 2;
      if (!against && turn < 0) turn += Math.PI * 2;
      for (let step = 0; step <= 60; step += 1) points.push([x + radius * Math.cos(from + (turn * step) / 60), y + radius * Math.sin(from + (turn * step) / 60)]);
    },
  });
  return points;
}
/** How far a point is from a line through many. */
const off = ([x, y]: [number, number], line: [number, number][]) => Math.min(...line.slice(1).map(([bx, by], index) => {
  const [ax, ay] = line[index];
  const [dx, dy] = [bx - ax, by - ay];
  const share = dx || dy ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(x - ax - dx * share, y - ay - dy * share);
}));

describe("a band", () => {
  it("is as wide all along, up or down, shallow or steep", () => {
    for (const [x1, y1, width] of [[120, 20, 30], [120, -20, 30], [120, 110, 40], [120, -110, 40], [90, 300, 20], [90, -300, 20], [100, 0, 50], [100, 45, 90]] as const) {
      const bend = bendOf(0, 0, x1, y1, width);
      expect(bend.lean).toBe(1);
      const points = traced((pen) => ribbon(pen, [bend], -width / 2, width / 2));
      const half = points.length / 2;
      const [over, under] = [points.slice(0, half), points.slice(half)];
      for (const point of over) expect(off(point, under)).toBeCloseTo(width, 0);
      for (const point of under) expect(off(point, over)).toBeCloseTo(width, 0);
      // It begins and ends exactly where it's told to.
      expect(points[0]).toEqual([0, -width / 2]);
      expect(points.some(([x, y]) => Math.abs(x - x1) < 1e-6 && Math.abs(y - y1 + width / 2) < 1e-6)).toBe(true);
    }
  });
  it("is where it's said to be", () => {
    for (const y1 of [30, -90, 260]) {
      const bend = bendOf(0, 0, 100, y1, 10);
      const points = traced((pen) => ribbon(pen, [bend], 0, 0));
      for (const [x, y] of points.slice(0, points.length / 2)) expect(Math.abs(middleAt(bend, x).y - y)).toBeLessThan(0.5);
    }
  });
  it("wider than there's room to turn is still whole", () => {
    const points = traced((pen) => ribbon(pen, [bendOf(0, 0, 60, 30, 200)], -100, 100));
    for (const [x] of points) expect(x > -0.01 && x < 60.01).toBe(true);
  });
  it("too wide to turn goes through a layer in one line, with no step on either of its edges", () => {
    for (const width of [20, 60, 113, 160]) for (const [y1, y2] of [[0, 0], [180, 0], [40, 190], [-90, 60], [6, 12]]) {
      const bends = bendsOf([[0, 0], [90, y1], [190, y2]], 8, width);
      for (const side of [-0.5, 0, 0.5]) {
        const edges = bends.map((bend) => {
          const points = traced((pen) => ribbon(pen, [bend], side * width, side * width));
          return points.slice(1, points.length / 2);
        });
        const [before, after] = [edges[0].at(-1)!, edges[1][0]];
        expect(Math.abs(before[1] - after[1])).toBeLessThan(0.5);
        expect(after[0] - before[0]).toBeLessThan(8.01);
      }
      // And what's drawn is where it's said to be.
      for (const bend of bends) {
        // Straight down there's no one height at a place along it.
        if (bend.angle > 1.5 && bend.soft?.much !== 1) continue;
        const points = traced((pen) => ribbon(pen, [bend], 0, 0));
        for (const [x, y] of points.slice(1, points.length / 2)) expect(Math.abs(middleAt(bend, x).y - y)).toBeLessThan(0.6);
      }
    }
  });
  it("turns into that line little by little", () => {
    // A pixel wider is never drawn anywhere much else.
    const edge = (width: number) => middleAt(bendsOf([[0, 0], [90, 70], [190, 150]], 8, width)[0], 60).y;
    for (let width = 4; width < 160; width += 1) expect(Math.abs(edge(width + 1) - edge(width))).toBeLessThan(3);
  });
  it("goes round the outside as wide as it set off", () => {
    for (const side of [1, -1] as const) {
      const round = { x0: 200, y0: 50 * side, right: 224, left: 60, lane: 160 * side, x1: 84, y1: 40 * side, side };
      const points = traced((pen) => roundRibbon(pen, round, -6, 6));
      const back = points.findIndex(([x, y], index) => index > 0 && Math.abs(x - 84) < 1e-6 && Math.abs(y - (40 * side + 6)) < 1e-6);
      const [one, other] = [points.slice(0, back), points.slice(back)];
      expect(points[0]).toEqual([200, 50 * side - 6]);
      for (const point of one.slice(1, -1)) expect(off(point, other)).toBeCloseTo(12, 0);
    }
  });
});

describe("names beside things that stand close", () => {
  it("never touch, and the lightest go without first", () => {
    const random = seeded(41);
    for (let round = 0; round < 60; round += 1) {
      const all = Array.from({ length: 2 + Math.floor(random() * 26) }, () => ({ at: random() * 300, weight: random() }));
      const names = beside(all, 300);
      const boxes = names.filter(({ rows }) => rows).map(({ rows, at }) => ({ from: at - (rows === 2 ? 15 : 8), to: at + (rows === 2 ? 15 : 8) })).sort((one, other) => one.from - other.from);
      boxes.forEach((box, index) => {
        expect(box.from).toBeGreaterThan(-0.01);
        expect(box.to).toBeLessThan(300.01);
        if (index) expect(box.from).toBeGreaterThan(boxes[index - 1].to - 0.05);
      });
      const heaviest = all.reduce((best, each, index) => (each.weight > all[best].weight ? index : best), 0);
      expect(names[heaviest].rows).toBeGreaterThan(0);
    }
  });
  it("go down like stairs under a row, and no line goes through a name", () => {
    const random = seeded(43);
    for (let round = 0; round < 60; round += 1) {
      let at = 0;
      const all = Array.from({ length: 3 + Math.floor(random() * 7) }, () => {
        const from = at;
        at += 3 + random() * 60;
        return { from, to: at - 3, width: 30 + random() * 70, weight: random() };
      });
      const steps = stairs(all, 340, 3).filter((step) => step !== null);
      expect(steps.length).toBeGreaterThan(0);
      for (const one of steps) {
        expect(one.from > -40 && one.to < 341).toBe(true);
        for (const other of steps) {
          if (one === other) continue;
          if (one.lane === other.lane) expect(one.to <= other.from || other.to <= one.from).toBe(true);
          else if (one.lane < other.lane) expect(other.stem < one.from || other.stem > one.to).toBe(true);
        }
      }
    }
  });
  it("never leave a large one out for the sake of a small one", () => {
    // What an island's power goes to at noon, under each other on a telephone.
    const all = [["Lost", 0, 41, 66, 513], ["Trains", 52, 54, 56, 33], ["Smelter", 64, 91, 70, 340], ["Factories", 101, 137, 72, 448], ["Cars", 147, 153, 58, 76], ["Homes", 163, 203, 72, 503], ["Shops and offices", 213, 257, 100, 550], ["Farms", 267, 271, 58, 48]] as const;
    const steps = stairs(all.map(([, from, to, width, weight]) => ({ from, to, width, weight })), 277, 3);
    const named = all.flatMap(([name], index) => (steps[index] ? [name] : []));
    for (const name of ["Lost", "Smelter", "Factories", "Homes", "Shops and offices"]) expect(named).toContain(name);
  });
});

describe("buttons on places that stand close", () => {
  it("are left where they belong while there's room", () => expect(spaced([10, 40, 90], 24)).toEqual([10, 40, 90]));
  it("give way to one another by as little as they can", () => {
    expect(spaced([10, 104, 125, 200], 24)).toEqual([10, 102.5, 126.5, 200]);
    const all = spaced([0, 3, 5, 60, 70, 71, 300], 24);
    for (const [index, at] of all.slice(1).entries()) expect(at - all[index]).toBeGreaterThanOrEqual(24 - 1e-9);
    expect(all.at(-1)).toBe(300);
  });
  it("can be none at all", () => expect(spaced([], 24)).toEqual([]));
});

describe("a name with no room on one line", () => {
  const wide = (text: string) => text.length * 6;
  it("breaks where its lines are most even, over no more than it needs", () => {
    expect(broken("Mantenimiento de las redes", wide, 90)).toBe("Mantenimiento\nde las redes");
    expect(broken("Uno dos tres", wide, 40, 3)).toBe("Uno\ndos\ntres");
    expect(broken("Uno dos tres", wide, 40)).toBeNull();
    expect(broken("Mantenimiento", wide, 40)).toBeNull();
  });
  it("has a second, quieter text that's as safe as the first", () => {
    expect(labelsHtml([{ key: "a", text: "Sun & wind", after: "4 \"GW\"", left: "0", top: "0" }])).toContain('data-after="4 &quot;GW&quot;"');
    expect(labelsHtml([{ key: "a", text: "Sun", left: "0", top: "0" }])).not.toContain("data-after");
  });
});

describe("numbers that move together", () => {
  it("get there without going past, however long the frames are, and can be sent elsewhere on the way", () => {
    for (const frame of [1 / 240, 1 / 60, 1 / 12]) {
      const [now, speed] = [Float64Array.of(0, 100), new Float64Array(2)];
      let last = 0;
      for (let time = 0; time < 0.12; time += frame) {
        settle(now, [100, 100], speed, frame, 0.4);
        expect(now[0]).toBeGreaterThanOrEqual(last);
        expect(now[0]).toBeLessThanOrEqual(100);
        last = now[0];
      }
      // The same after the same time, whatever the frames.
      expect(now[1]).toBe(100);
      const before = speed[0];
      settle(now, [0, 100], speed, 1e-6, 0.4);
      expect(speed[0]).toBeCloseTo(before, 0);
      let frames = 0;
      while (settle(now, [0, 100], speed, frame, 0.4)) frames += 1;
      expect(now[0]).toBe(0);
      expect(frames * frame).toBeLessThan(1.6);
    }
  });
  it("keep whoever leaves until they've gone", () => {
    const flock = createFlock();
    flock.aim("a", [10, 0]);
    flock.aim("b", [5, 5], [0, 0]);
    expect(flock.all.get("b")!.now[0]).toBe(0);
    expect(flock.others(new Set(["b"]))).toEqual(["a"]);
    flock.leave("a", (now) => [now[0], 50]);
    flock.step(1 / 60, 0.3);
    expect(flock.all.has("a")).toBe(true);
    while (flock.step(1 / 60, 0.3)) { /* until it's there */ }
    flock.step(1 / 60, 0.3);
    expect(flock.all.has("a")).toBe(false);
    expect([...flock.all.get("b")!.now]).toEqual([5, 5]);
    flock.aim("b", [1, 2, 3], null, (now) => [now[0], now[1], 9]);
    expect([...flock.all.get("b")!.now]).toEqual([5, 5, 9]);
  });
});

/** A tree of so many levels, with sizes as uneven as a disk's. */
function grown(random: () => number, levels: number, most: number): TreemapItem[] {
  return Array.from({ length: 2 + Math.floor(random() * most) }, (_, index) =>
    levels > 1 && random() < 0.7 ? { name: `g${index}`, children: grown(random, levels - 1, most) } : { name: `f${index}`, value: Math.exp(random() * 6), shade: random() });
}

describe("tiles within tiles", () => {
  const every = { head: 18 };
  it("add up, by value and by what's in them", () => {
    const tree = treeOf("All", [{ name: "a", children: [{ name: "x", value: 3, shade: 1 }, { name: "y", value: 1, shade: 5 }] }, { name: "b", value: 6 }]);
    expect([...tree.value]).toEqual([10, 4, 3, 1, 6]);
    expect([...tree.inside]).toEqual([3, 2, 1, 1, 1]);
    expect(tree.shade[1]).toBeCloseTo(2);
    expect(tree.at.get("a/y")).toBe(3);
  });
  it("have a second figure for what has parts, whichever way it's asked for", () => {
    const items = [{ name: "a", children: [{ name: "x", value: 30, shade: 0.5 }, { name: "y", value: 90, shade: -0.1 }] }, { name: "b", value: 10 }];
    const shadeOf = (of?: Parameters<typeof treeOf>[2]) => treeOf("All", items, of).shade;
    expect(shadeOf()[1]).toBeCloseTo((30 * 0.5 - 90 * 0.1) / 120);
    expect([shadeOf("least")[1], shadeOf("most")[1]]).toEqual([-0.1, 0.5]);
    // They were 20 and 100, and are 30 and 90: together they haven't moved, whatever their average says.
    const { shade, gained } = treeOf("All", items, "change");
    expect(shade[1]).toBeCloseTo(0);
    expect(Array.from(gained!, (each) => Math.round(each * 1e6) / 1e6)).toEqual([0, 0, 10, -10, 0]);
  });
  it("say how much of each is among some of the colours", () => {
    const tree = treeOf("All", [{ name: "a", children: [{ name: "x", value: 3, shade: 1 }, { name: "y", value: 1, shade: 5 }] }, { name: "b", value: 6, shade: 7 }, { name: "c", value: 2 }]);
    const among = amongOf(tree, [5, Number.POSITIVE_INFINITY]);
    expect([...among.value]).toEqual([7, 1, 0, 1, 6, 0]);
    expect([...among.inside]).toEqual([2, 1, 0, 1, 1, 0]);
  });
  it("take what isn't a figure for nothing, and leave everybody else as they were", () => {
    const tree = treeOf("All", [{ name: "good", value: 4, shade: 2 }, { name: "bad", value: Number.NaN, shade: 1 }, { name: "endless", value: Number.POSITIVE_INFINITY }, { name: "less", value: -3 }, { name: "odd", value: 2, shade: Number.NaN }]);
    expect([...tree.value]).toEqual([6, 4, 0, 0, 0, 2]);
    expect(tree.shade[0]).toBe(2);
    const { boxes, state } = tilesOf({ tree, root: 0, width: 300, height: 200, ...every });
    expect(Array.from(state)).toEqual([3, 1, 0, 0, 0, 1]);
    expect(Array.from(boxes).every(Number.isFinite)).toBe(true);
    expect(treeOf("All", [{ name: "a", value: 0 }, { name: "b", value: 0 }]).value[0]).toBe(0);
    expect(tilesOf({ tree: treeOf("All", [{ name: "one", value: 5 }]), root: 0, width: 300, height: 200, ...every }).boxes.slice(4)).toEqual(Float64Array.of(0, 0, 300, 200));
  });
  it("are two when two have the same name", () => {
    const tree = treeOf("All", [{ name: "a", value: 1 }, { name: "a", value: 2 }]);
    expect(new Set(tree.ids).size).toBe(3);
  });
  it("have a name over their parts as soon as there's room for a few letters, and on themselves whole or not at all", () => {
    const ruler = { wide: (text: string, font: string) => text.length * (font.includes("15px") ? 8 : 6.5), cut: (text: string, _: string, room: number) => (text.length * 6.5 <= room ? text : room < 40 ? "" : `${text.slice(0, Math.floor(room / 6.5) - 1)}…`) };
    const random = seeded(79);
    const long = (items: readonly TreemapItem[]): TreemapItem[] => items.map((item, index) => ({ ...item, name: `${"quite a long name for so small a thing".slice(0, 3 + Math.floor(random() * 34))}-${index}`, short: random() < 0.5 ? `${index}x` : undefined, children: item.children && long(item.children) }));
    const tree = treeOf("All", long(grown(random, 3, 9)));
    const tiles = tilesOf({ tree, root: 0, width: 520, height: 400, ...every });
    const names = namingOf(tree, 0, tiles, () => "12", ruler);
    for (const { index, text, head, wide, tall } of names) {
      expect(wide).toBeLessThanOrEqual(tiles.boxes[index * 4 + 2]);
      expect(tall).toBeLessThanOrEqual(tiles.boxes[index * 4 + 3] + 1);
      if (!head) expect([tree.names[index], tree.shorts[index]]).toContain(text.replaceAll("\n", " "));
    }
    // Every folder that has a heading at all has something in it.
    const headed = Array.from(tiles.state).filter((state) => state === 2).length;
    expect(headed).toBeGreaterThan(3);
    expect(names.filter(({ head }) => head)).toHaveLength(headed);
    expect(names.some(({ text, head }) => head && text.endsWith("…"))).toBe(true);
  });
  it("each has as much of the room as it is of the whole, inside what it's a part of and over nobody", () => {
    const random = seeded(61);
    for (let round = 0; round < 12; round += 1) {
      const tree = treeOf("All", grown(random, 4, 9));
      const { boxes, state } = tilesOf({ tree, root: 0, width: 640, height: 400, ...every });
      const box = (index: number) => ({ x: boxes[index * 4], y: boxes[index * 4 + 1], w: boxes[index * 4 + 2], h: boxes[index * 4 + 3] });
      tree.kids.forEach((kids, parent) => {
        const shown = kids.filter((kid) => state[kid]);
        if (!shown.length) return;
        const out = box(parent);
        const areas = shown.map((kid) => (box(kid).w * box(kid).h) / tree.value[kid]);
        for (const area of areas) expect(area / areas[0]).toBeCloseTo(1, 5);
        shown.forEach((kid, index) => {
          const one = box(kid);
          expect(one.x).toBeGreaterThan(out.x - 1e-6);
          expect(one.y).toBeGreaterThan(out.y - 1e-6);
          expect(one.x + one.w).toBeLessThan(out.x + out.w + 1e-6);
          expect(one.y + one.h).toBeLessThan(out.y + out.h + 1e-6);
          for (const other of shown.slice(index + 1).map(box)) expect(Math.min(one.x + one.w - other.x, other.x + other.w - one.x) < 1e-6 || Math.min(one.y + one.h - other.y, other.y + other.h - one.y) < 1e-6).toBe(true);
        });
      });
    }
  });
  it("are nearly square, the largest first", () => {
    const random = seeded(67);
    const values = Array.from({ length: 60 }, () => Math.exp(random() * 4)).sort((one, other) => other - one);
    let sum = 0;
    laid(values, squarified(values, { x: 0, y: 0, w: 600, h: 380 }), { x: 0, y: 0, w: 600, h: 380 }, (_, _x, _y, w, h) => (sum += Math.max(w / h, h / w)));
    expect(sum / values.length).toBeLessThan(1.5);
  });
  it("stay where they are while the figures change a little, and begin anew when they've changed too much", () => {
    const random = seeded(71);
    const make = (change: (index: number) => number) => treeOf("All", Array.from({ length: 24 }, (_, index) => ({ name: `t${index}`, value: (30 - index) * change(index) })));
    const [first, next, other] = [make(() => 1), make(() => 0.85 + random() * 0.3), make((index) => (index % 5 ? 0.02 : 9))];
    const at = (tree: Tree, memory?: TileMemory) => tilesOf({ tree, root: 0, width: 600, height: 400, memory, ...every });
    const one = at(first);
    const two = at(next, one.memory);
    const loose = at(next);
    const moved = (tiles: Tiles) => first.kids[0].reduce((sum, kid) => sum + Math.hypot(tiles.boxes[kid * 4] - one.boxes[kid * 4], tiles.boxes[kid * 4 + 1] - one.boxes[kid * 4 + 1]), 0) / 24;
    expect(moved(two)).toBeLessThan(30);
    expect(moved(two)).toBeLessThan(moved(loose) / 2);
    expect(at(other, two.memory).memory.get("")!.rows).toEqual(at(other).memory.get("")!.rows);
  });
  it("are quick by the thousand", () => {
    const random = seeded(73);
    const tree = treeOf("All", Array.from({ length: 12 }, (_, a) => ({ name: `a${a}`, children: Array.from({ length: 20 }, (_, b) => ({ name: `b${b}`, children: Array.from({ length: 40 }, (_, c) => ({ name: `c${c}`, value: Math.exp(random() * 7) })) })) })));
    const began = performance.now();
    const { memory } = tilesOf({ tree, root: 0, width: 1200, height: 700, ...every });
    const first = performance.now() - began;
    tilesOf({ tree, root: 0, width: 1200, height: 700, memory, ...every });
    console.log(`${tree.ids.length} tiles: ${first.toFixed(1)} ms, and ${(performance.now() - began - first).toFixed(1)} ms with a memory`);
    expect(first).toBeLessThan(400);
  });
});

/** A profile of calls that call others, each a little shorter than what it's in. */
function called(random: () => number, depth: number, names: number, long: number, start = 0): FlameCall[] {
  const all: FlameCall[] = [];
  let at = start;
  while (at < start + long * 0.94) {
    const length = Math.min(start + long - at, long * (0.05 + random() * 0.5));
    all.push({ name: `n${Math.floor(random() * names)}`, kind: `k${Math.floor(random() * 3)}`, start: at, length, children: depth > 1 && random() < 0.85 ? called(random, depth - 1, names, length * 0.9, at + length * 0.05) : [] });
    at += length * (1 + random() * 0.1);
  }
  return all;
}

describe("time inside time", () => {
  it("knows who called whom, whatever order it's told in", () => {
    const columns = { names: ["a", "b", "c"], name: [2, 0, 1, 1], start: [2, 0, 1, 6], length: [1, 10, 4, 2], depth: [2, 0, 1, 1] };
    const { name, parent, self, rows } = profileOf(columns);
    expect([...name]).toEqual([0, 1, 2, 1]);
    expect([...parent]).toEqual([-1, 0, 1, 0]);
    expect([...self]).toEqual([4, 3, 1, 2]);
    expect(rows.map((row) => [...row])).toEqual([[0], [1, 3], [2]]);
  });
  it("loses no time: what's their own adds up to all of it, whole or merged", () => {
    const random = seeded(83);
    for (let round = 0; round < 8; round += 1) {
      const calls = called(random, 5, 9, 1000);
      const profile = profileOf(calls);
      const all = calls.reduce((sum, call) => sum + call.length, 0);
      const sum = (list: Float64Array) => list.reduce((one, other) => one + other, 0);
      expect(sum(profile.self)).toBeCloseTo(all, 6);
      const { profile: merged, into, slot } = mergedOf(profile);
      expect(sum(merged.self)).toBeCloseTo(all, 6);
      expect(merged.times.reduce((one, other) => one + other, 0)).toBe(profile.name.length);
      // Every call is inside what it has become a part of, and it's the same name at the same depth.
      into.forEach((node, call) => {
        expect(merged.name[node]).toBe(profile.name[call]);
        expect(merged.depth[node]).toBe(profile.depth[call]);
        expect(slot[call]).toBeGreaterThan(merged.start[node] - 1e-6);
        expect(slot[call] + profile.end[call] - profile.start[call]).toBeLessThan(merged.end[node] + 1e-6);
      });
      // Nothing beside anything of the same way down has the same name, and nothing sticks out of what it's in.
      merged.parent.forEach((above, node) => {
        if (above < 0) return;
        expect(merged.start[node]).toBeGreaterThan(merged.start[above] - 1e-6);
        expect(merged.end[node]).toBeLessThan(merged.end[above] + 1e-6);
      });
      expect(new Set(Array.from(merged.name, (name, node) => `${merged.parent[node]} ${name}`)).size).toBe(merged.name.length);
    }
  });
  it("adds up a call that calls itself once", () => {
    const profile = profileOf([{ name: "sort", length: 10, children: [{ name: "sort", length: 6, children: [{ name: "swap", length: 2 }] }] }]);
    const [first, second] = sumsOf(profile, 0, 10);
    expect({ ...first, name: profile.names[first.name] }).toEqual({ name: "sort", self: 8, total: 10, times: 2 });
    expect(second).toMatchObject({ self: 2, total: 2, times: 1 });
    expect(foundOf(profile, [1, 1])).toEqual({ time: 10, times: 3 });
    expect(foundOf(profile, [0, 1])).toEqual({ time: 2, times: 1 });
    // And between two moments only what's between them.
    expect(sumsOf(profile, 1, 3).map(({ self, total, times }) => [self, total, times])).toEqual([[1, 2, 2], [1, 1, 1]]);
  });
  it("leaves out what has no moment or no length, and keeps what was made in it", () => {
    const profile = profileOf([
      { name: "a", start: 0, length: 10, children: [{ name: "b", start: 1, length: Number.NaN, children: [{ name: "c", start: 2, length: 3 }, { name: "d", start: 6, length: 1 }] }, { name: "e", start: 8, length: Number.POSITIVE_INFINITY }, { name: "f", start: 9, length: -4 }] },
    ]);
    expect(Array.from(profile.name, (name) => profile.names[name])).toEqual(["a", "c", "d", "f"]);
    // With nobody between them any more, a called both.
    expect([...profile.parent]).toEqual([-1, 0, 0, 0]);
    expect([...profile.self]).toEqual([6, 3, 1, 0]);
    expect([profile.from, profile.to]).toEqual([0, 10]);
    expect(profileOf({ names: ["a"], name: [0, 0], start: [Number.NaN, 4], length: [1, 2], depth: [0, 0] }).name).toHaveLength(1);
    // Without any length there's still a moment, and an axis that begins there.
    const still = profileOf([{ name: "a", start: 3, length: 0 }]);
    expect([still.from, still.to]).toEqual([3, 4]);
    expect(callersOf(still, 0)).toBeNull();
  });
  it("knows who calls a name: all of its time, once each, and never more than that", () => {
    const random = seeded(101);
    const sum = (list: ArrayLike<number>) => Array.from(list).reduce((one, other) => one + other, 0);
    for (let round = 0; round < 10; round += 1) {
      const profile = profileOf(called(random, 6, 7, 1000));
      const whole = sumsOf(profile, profile.from, profile.to);
      for (const { name, total } of whole) {
        const callers = callersOf(profile, name)!;
        const { profile: around, row, stretch, pieces } = callers;
        expect(callers.time).toBeCloseTo(total, 6);
        const long = (index: number) => (around.end[index] - around.start[index]) * stretch;
        // It fills the width alone, and nobody around it is wider than the one a step nearer to it.
        expect(around.rows[row]).toHaveLength(1);
        expect(long(around.rows[row][0])).toBeCloseTo(total, 6);
        around.parent.forEach((near, index) => {
          if (near < 0) return;
          expect(around.start[index]).toBeGreaterThan(around.start[near] - 1e-6);
          expect(around.end[index]).toBeLessThan(around.end[near] + 1e-6);
          expect(Math.abs(around.depth[index] - around.depth[near])).toBe(1);
        });
        // Beside each other they don't overlap, and they stand from left to right.
        for (const level of around.rows) for (let at = 1; at < level.length; at += 1) expect(around.start[level[at]]).toBeGreaterThan(around.end[level[at - 1]] - 1e-6);
        // What its callers one step up have of it is all of it, but for what nobody called.
        const nobody = Array.from(profile.name).reduce((time, each, call) => (each === name && profile.parent[call] < 0 ? time + profile.end[call] - profile.start[call] : time), 0);
        if (row) expect(sum(Array.from(around.rows[row - 1], long))).toBeCloseTo(total - nobody, 6);
        // What was in a piece of its own is as wide together as what it has become.
        const widths = new Float64Array(around.rows.length);
        pieces.long.forEach((each, index) => (widths[pieces.row[index]] += each * stretch));
        around.rows.forEach((level, at) => expect(widths[at]).toBeCloseTo(sum(Array.from(level, long)), 5));
        for (const { time } of aroundOf(callers, profile.from, profile.to)) expect(time).toBeLessThan(total + 1e-6);
      }
    }
  });
  it("counts one that calls itself through somebody else once", () => {
    const profile = profileOf([{ name: "walk", length: 10, children: [{ name: "open", length: 8, children: [{ name: "walk", length: 6, children: [{ name: "read", length: 4 }] }] }] }]);
    const read = callersOf(profile, profile.names.indexOf("read"))!;
    expect(aroundOf(read, profile.from, profile.to).map(({ name, time, times }) => [profile.names[name], time, times])).toEqual([["walk", 4, 1], ["open", 4, 1]]);
    expect(callersOf(profile, 0)!).toMatchObject({ time: 10, times: 1, row: 0 });
  });
  it("draws all of a row and no more than there are pixels", () => {
    const random = seeded(89);
    const calls: FlameCall[] = [];
    let at = 0;
    for (let index = 0; index < 20_000; index += 1) {
      const length = random() < 0.01 ? random() * 4 : random() * 0.02;
      calls.push({ name: "x", start: at, length });
      at += length + random() * 0.01;
    }
    const profile = profileOf(calls);
    const pixel = at / 600;
    let [drawn, last, covered] = [0, -1, 0];
    inRow(profile, profile.rows[0], 0, at, pixel, (_, from, to, full) => {
      drawn += 1;
      expect(from).toBeGreaterThan(last - pixel * 1.01);
      covered += (to - from) * full;
      last = to;
    });
    expect(drawn).toBeLessThan(1300);
    expect(covered / profile.self.reduce((sum, each) => sum + each, 0)).toBeCloseTo(1, 1);
    // What's under a hand is what's drawn there.
    for (let round = 0; round < 200; round += 1) {
      const moment = random() * at;
      const call = callAt(profile, profile.rows[0], moment, 0);
      const found = calls.findIndex(({ start, length }) => start! <= moment && start! + length > moment);
      expect(call).toBe(found);
    }
  });
  it("goes over eighty thousand calls in no time", () => {
    const random = seeded(97);
    const [name, start, length, depth]: number[][] = [[], [], [], []];
    for (let block = 0; block < 4000; block += 1)
      for (let deep = 0; deep < 20; deep += 1) {
        name.push(Math.floor(random() * 300));
        start.push(block * 10 + deep * 0.1);
        length.push(9 - deep * 0.3);
        depth.push(deep);
      }
    const began = performance.now();
    const profile = profileOf({ names: Array.from({ length: 300 }, (_, index) => `f${index}`), name, start, length, depth });
    const made = performance.now();
    mergedOf(profile);
    const merged = performance.now();
    sumsOf(profile, 0, 40_000);
    const summed = performance.now();
    let drawn = 0;
    for (const row of profile.rows) inRow(profile, row, 0, 40_000, 40, () => (drawn += 1));
    const now = performance.now();
    console.log(`80,000 calls: read in ${(made - began).toFixed(0)} ms, merged in ${(merged - made).toFixed(0)}, added up in ${(summed - merged).toFixed(1)}, gone over in ${(now - summed).toFixed(1)}`);
    expect(drawn).toBeLessThan(20 * 1010);
    expect(now - began).toBeLessThan(3000);
  });
});

const drawnFrom = (links: FlowLink[], more: Partial<Parameters<typeof modelOf>[0]> = {}): Model => modelOf({ links, gather: 0, open: [], others: (count) => `Other ${count}`, ...more });

describe("somebody's hand", () => {
  it("leaves a place as near to where it let go of it as there's room, whatever has to go round it", () => {
    const random = seeded(61);
    for (let round = 0; round < 12; round += 1) {
      const network = networkOf(made(random, 4, 4, 0.6));
      const plan = planOf({ network, height: 260 });
      const place = network.ids.findIndex((_, each) => plan.layer[each] === 1);
      const at = (some: Plan) => some.start[place] + some.size[place] / 2;
      for (const wanted of [20, 80, 130, 190, 250]) {
        const [held, left] = [plan.move(place, wanted), plan.move(place, wanted, true)];
        expect(Math.abs(at(left) - wanted)).toBeLessThanOrEqual(Math.abs(at(held) - wanted) + 1e-6);
      }
    }
  });
});

describe("what's lit", () => {
  /** Some of it goes round again, some stops on the way, and nothing adds up quite. */
  const messy = (random: () => number) => [...made(random, 5, 5), { from: "3-1", to: "1-2", value: 20 }, { from: "2-0", to: "1-0", value: 9 }].map((link) => ({ ...link, value: link.value * (0.5 + random()) }));
  it("is never more of a place, a band or an end than there is of it", () => {
    const random = seeded(77);
    for (let round = 0; round < 24; round += 1) {
      const links = messy(random);
      const model = drawnFrom(links, round % 2 ? { before: links.map((link) => ({ ...link, value: link.value * (random() < 0.1 ? 0 : 0.4 + random() * 1.4) })) } : {});
      const { ids, from } = model.network;
      const anything = () => (random() < 0.6 ? { place: Math.floor(random() * ids.length) } : { band: Math.floor(random() * from.length) });
      const kept = Array.from({ length: round % 4 }, (_, index) => ({ id: String(index), token: "kind-1", part: anything() }));
      const trace = traceOf(model, round % 3 ? anything() : null, "here", kept);
      if (!trace) continue;
      for (const [low, high, count] of [["from", "to", from.length], ["over", "under", ids.length], ["above", "below", ids.length]] as const)
        for (let each = 0; each < count; each += 1) {
          let at = 0;
          for (const mark of trace.marks) {
            expect(mark[low][each]).toBeGreaterThanOrEqual(at - 1e-9);
            expect(mark[high][each]).toBeGreaterThanOrEqual(mark[low][each] - 1e-9);
            at = mark[high][each];
          }
          expect(at).toBeLessThanOrEqual(1);
        }
    }
  });
  it("is a share of all there is, and never all of itself", () => {
    const model = drawnFrom([{ from: "a", to: "c", value: 30 }, { from: "b", to: "c", value: 70 }, { from: "c", to: "d", value: 45 }]);
    expect(traceOf(model, partOf(model, "a"), "a", [])!.share).toBeCloseTo(0.3);
    expect(traceOf(model, null, null, [{ id: "d", token: "", part: partOf(model, "d")! }])!.share).toBeCloseTo(0.45);
    expect(traceOf(model, partOf(model, "c →"), "c →", [])!).toMatchObject({ of: 55, share: expect.closeTo(0.55) });
    // Two that share some of it have that only once.
    expect(traceOf(model, null, null, ["a", "d"].map((id) => ({ id, token: "", part: partOf(model, id)! })))!.share).toBeCloseTo(0.3 + 0.45 - 0.3 * 0.45);
  });
  it("counts what goes round and comes back once", () => {
    const model = drawnFrom([{ from: "in", to: "a", value: 100 }, { from: "a", to: "b", value: 80 }, { from: "b", to: "a", value: 40 }, { from: "b", to: "out", value: 40 }]);
    const a = model.network.at.get("a")!;
    expect(model.network.size[a]).toBe(140);
    expect(model.ever[a]).toBeCloseTo(100);
    // Of the hundred who came, as many ever got to b as left a for it for the first time.
    expect(model.ever[model.network.at.get("b")!]).toBeLessThan(80);
  });
  it("is made of what it's coloured by, and of nothing else", () => {
    const model = drawnFrom(made(seeded(8), 4, 4));
    const starts = model.network.ids.flatMap((_, place) => (model.network.into[place].length ? [] : [place]));
    const trace = traceOf(model, { place: model.network.ids.indexOf("3-1") }, "3-1", [], [...starts.slice(0, 2).map((place) => ({ token: `kind-${place + 1}`, places: [place] })), { token: "chart-2", places: starts.slice(2) }])!;
    trace.amounts.forEach((amount, band) => expect(trace.mix!.reduce((sum, some) => sum + some[band], 0)).toBeCloseTo(amount, 6));
  });
  it("can be all there is: what's left is what was traced, and it can be narrowed down again", () => {
    const links = made(seeded(5), 4, 5);
    const all = drawnFrom(links);
    const trace = traceOf(all, partOf(all, "1-2"), "1-2", [])!;
    const only = drawnFrom(links, { only: ["1-2"] });
    only.network.ids.forEach((id) => expect(sizeAt(only.network, only.now, only.network.at.get(id)!)).toBeCloseTo(sizeAt(all.network, trace.amounts, all.network.at.get(id)!), 5));
    expect(only.only).toEqual([{ id: "1-2", name: "1-2", amount: expect.closeTo(trace.of, 5) }]);
    const end = only.network.ids.find((id) => id.startsWith("3-"))!;
    const twice = drawnFrom(links, { only: ["1-2", end] });
    expect(twice.whole).toBeCloseTo(sizeAt(only.network, only.now, only.network.at.get(end)!), 5);
    expect(twice.only).toHaveLength(2);
    // Something that isn't there narrows nothing.
    expect(drawnFrom(links, { only: ["nobody"] }).whole).toBeCloseTo(all.whole);
  });
});

describe("names over and beside", () => {
  const wide = (text: string, figure: boolean) => text.length * (figure ? 6.1 : 6.7);
  const cut = (text: string, room: number) => (wide(text, false) <= room ? text : `${text.slice(0, Math.max(3, Math.floor(room / 6.7) - 1))}…`);
  const share = (value: number) => `${Math.round(value * 100)}%`;
  const named = (model: Model, length: number, height: number, { upright = false, matter }: { upright?: boolean; matter?: (place: number) => number } = {}) => {
    const widest = (place: number) => ({ value: String(Math.round(model.network.size[place])), share: "100%", long: `${share(model.ever[place] / model.whole)} of all` });
    const form = upright ? "row" : formOf(model, widest, wide, length);
    const plan = layOut(model, { room: upright ? length : height, upright, form });
    const { names, margins } = namesOf({ plan, model, upright, form, length: upright ? height : length, widest, wide, cut, matter });
    const step = ((upright ? height : length) - margins.before - margins.after - BAR) / Math.max(1, plan.layers - 1);
    const box = (name: Name) => boxOfName(name, upright, { along: margins.before + plan.layer[name.place] * step, start: plan.start[name.place], size: plan.size[name.place] });
    return { names, plan, boxes: names.map(box) };
  };
  const apart = (boxes: Box[]) => boxes.forEach((one, index) => boxes.slice(index + 1).forEach((other) => expect(one.left >= other.right - 0.5 || other.left >= one.right - 0.5 || one.top >= other.bottom - 0.5 || other.top >= one.bottom - 0.5).toBe(true)));
  it("leaves nobody out of a chain that's narrower than its names", () => {
    const names = ["Ordered", "Checked by hand", "Paid", "Picked from the shelf", "Packed", "Weighed", "Labelled", "Handed over", "At the depot", "On the road", "At the border", "Through customs", "At the second depot", "Out for delivery", "Delivered"];
    const model = drawnFrom(names.slice(1).map((to, index) => ({ from: names[index], to, value: 100 - index })));
    const { names: found, boxes } = named(model, 700, 420);
    expect(found).toHaveLength(names.length);
    apart(boxes);
  });
  it("never puts two on each other, lying or standing", () => {
    const random = seeded(21);
    for (let round = 0; round < 10; round += 1) {
      const model = drawnFrom(made(random, 3 + (round % 4), 3 + (round % 6)));
      apart(named(model, 760, 440).boxes);
      apart(named(model, 340, 560, { upright: true }).boxes);
    }
  });
  it("names those who have most of what's been kept, however small they are", () => {
    const random = seeded(90);
    const links = Array.from({ length: 90 }, (_, index) => [{ from: "wood", to: `shop ${index}`, value: 1 + random() * 3 + (index % 9 ? 0 : 6) }, { from: "all the others", to: `shop ${index}`, value: 20 + random() * 80 }]).flat();
    const model = drawnFrom(links);
    const { amounts } = traceOf(model, partOf(model, "wood"), "wood", [])!;
    const { names, plan } = named(model, 760, 860, { matter: (place) => sizeAt(model.network, amounts, place) });
    const most = model.network.ids.map((_, place) => place).filter((place) => model.network.ids[place].startsWith("shop")).sort((one, other) => sizeAt(model.network, amounts, other) - sizeAt(model.network, amounts, one));
    const has = (place: number) => (names.find((name) => name.place === place)?.says ?? 0) > 0;
    const middle = (place: number) => plan.start[place] + plan.size[place] / 2;
    expect(most.slice(0, 12).filter(has).length).toBeGreaterThan(8);
    // Whoever goes without stands right beside somebody with more.
    most.slice(0, 20).forEach((place, index) => has(place) || expect(most.slice(0, index).some((other) => has(other) && Math.abs(middle(other) - middle(place)) < 33), model.network.ids[place]).toBe(true));
  });
  it("finds a card a place where it covers none of the answer, or says there's none", () => {
    const random = seeded(4);
    const paper = { left: 0, right: 600, top: 0, bottom: 400 };
    let found = 0;
    for (let round = 0; round < 60; round += 1) {
      const never = Array.from({ length: 5 + round }, (): Box => {
        const [left, top] = [random() * 520, random() * 370];
        return { left, right: left + 80, top, bottom: top + 30 };
      });
      const spot = freeSpot({ wide: 160, tall: 60, paper, about: never[0], never, rather: [] });
      if (!spot) continue;
      found += 1;
      for (const box of never) expect(spot.x >= box.right || spot.x + 160 <= box.left || spot.y >= box.bottom || spot.y + 60 <= box.top).toBe(true);
    }
    expect(found).toBeGreaterThan(15);
    expect(freeSpot({ wide: 160, tall: 60, paper, about: paper, never: [paper], rather: [] })).toBeNull();
  });
  it("gives the first of its places to the heaviest", () => {
    const box = (left: number): Box => ({ left, right: left + 50, top: 0, bottom: 16 });
    const [light, heavy] = placed([{ weight: 1, ways: [{ box: box(0) }, { box: box(60) }] }, { weight: 5, ways: [{ box: box(20) }] }], [], { left: 0, right: 200, top: 0, bottom: 20 });
    expect(heavy!.box.left).toBe(20);
    expect(light).toBeNull();
  });
});

describe("words on a colour", () => {
  it("are as light or as dark as can be read", () => {
    expect(contrast(light([0, 0, 0]), light([255, 255, 255]))).toBeCloseTo(21);
    expect(mixed([255, 255, 255], [0, 0, 0], 0.5)).toEqual([128, 128, 128]);
    // Of black and white one can always be read.
    for (let value = 0; value < 256; value += 5) expect(Math.max(contrast(light([value, value, value]), 0), contrast(light([value, value, value]), 1))).toBeGreaterThan(4.5);
  });
  it("have an ink for any colour, on a light page and on a dark one", () => {
    for (const page of [{ ink: [27, 26, 24], surface: [255, 255, 255] }, { ink: [236, 237, 239], surface: [26, 27, 29] }]) {
      const rgb = (token: string) => (token === "on-accent" ? [255, 255, 255] : page[token as "ink" | "surface"]);
      const { on } = inksOn(Object.assign((token: string) => token, { rgb }) as unknown as Parameters<typeof inksOn>[0]);
      for (let value = 0; value < 256; value += 3) {
        const under = light([value, value, value]);
        const word = light(on(under).match(/\d+/g)!.map(Number));
        expect(contrast(under, word), `on ${value}`).toBeGreaterThan(4.45);
      }
    }
  });
});

/** What the pages say over the charts is what's in them. */
describe("the headlines", () => {
  it("are true of the disk", () => {
    const tree = treeOf("Disk", disk(), "least");
    const { value, inside } = amongOf(tree, [2 * 365, Number.POSITIVE_INFINITY]);
    expect(Math.round(value[0] / 1e9)).toBe(184);
    expect(Math.round(tree.value[0] / 1e9)).toBe(460);
    expect(Math.round(tree.inside[0] / 1000)).toBe(7);
    expect(inside[0]).toBeGreaterThan(2000);
    // A folder has been opened when anything in it was.
    expect(tree.shade[tree.at.get("Virtual machines")!]).toBe(46);
  });
  it("are true of the exchange, at every hour", () => {
    exchange().forEach((items, minute) => {
      const tree = treeOf("Everything", items, "change");
      const [energy, all] = [tree.shade[tree.at.get("Energy")!], tree.shade[0]];
      // From when it's said that energy is down, the rest is holding it up.
      if (energy < -0.003) expect(all).toBeGreaterThan(0.001);
      if (minute < MINUTES) return;
      expect((energy * 100).toFixed(1)).toBe("-2.1");
      expect((all * 100).toFixed(1)).toBe("0.2");
      const most = tree.kids[0].reduce((best, kid) => (tree.gained![kid] > tree.gained![best] ? kid : best));
      expect(tree.names[most]).toBe("Software");
    });
  });
  it("are true of the diary", () => {
    const profile = profileOf(opening());
    const [readDate, isSameDay] = ["readDate", "isSameDay"].map((name) => profile.names.indexOf(name));
    const callers = callersOf(profile, readDate)!;
    expect(Math.round((callers.time / (profile.to - profile.from)) * 100)).toBe(35);
    const same = aroundOf(callers, profile.from, profile.to).find(({ name, calls }) => calls && name === isSameDay)!;
    expect(Math.round((same.time / callers.time) * 100)).toBe(65);
    expect(same.times / callers.times).toBeCloseTo(0.65, 1);
  });
  it("are true of the island", () => {
    const now = drawnFrom(grid()[12]);
    /** How much of what gets to one place began at another. */
    const from = (to: string, begin: string) => {
      const { of, amounts } = traceOf(now, partOf(now, to), to, [])!;
      return now.network.out[now.network.at.get(begin)!].reduce((sum, band) => sum + amounts[band], 0) / of;
    };
    const starts = now.network.ids.filter((_, place) => !now.network.into[place].length);
    const most = (to: string) => starts.reduce((best, start) => (from(to, start) > from(to, best) ? start : best));
    expect(most("Homes")).toBe("Sun");
    expect(from("Homes", "Sun")).toBeGreaterThan(0.5);
    expect(most("Smelter")).toBe("Wind at sea");
  });
  it("are true of the household and the shop", () => {
    const income = (links: readonly FlowLink[]) => beginnings(drawnFrom([...links]).network, drawnFrom([...links]).now).reduce((sum, each) => sum + each, 0);
    expect(Math.round(income(thisYear) - income(lastYear))).toBe(1220);
    const shop = drawnFrom(visits());
    expect(sizeAt(shop.network, shop.now, shop.network.at.get("Bought")!)).toBe(1510);
  });
});

describe("the page as a server writes it", () => {
  const spanish = (chart: ReactElement) => renderToStaticMarkup(createElement(BiselProvider, { locale: "es", messages: es, children: chart }));
  const links = [{ from: "Cuotas", to: "Obras", value: 40 }, { from: "Ayudas", to: "Obras", value: 22 }, { from: "Obras", to: "Fachada", value: 38 }, { from: "Obras", to: "Ascensor", value: 14 }];
  const items = [{ name: "Fotos", children: [{ name: "2026", value: 40, shade: 0.1 }, { name: "2025", value: 25, shade: -0.02 }] }, { name: "Correo", value: 12, shade: 0 }];
  const calls = [{ name: "abrir", kind: "Diario", length: 100, children: [{ name: "leer", kind: "Fechas", start: 10, length: 60 }] }];
  /** What a reader is left with that no stylesheet hides: words, and what things are called. */
  const wordsIn = (html: string) => `${html.replace(/<[^>]*>/g, " ")} ${[...html.matchAll(/aria-label="([^"]*)"/g)].map(([, words]) => words).join(" ")}`;
  it("has the names in it already, and not a word of another language", () => {
    const pages = {
      sankey: spanish(createElement(Sankey, { label: "Obras", links, defaultKept: ["Obras"] })),
      treemap: spanish(createElement(Treemap, { label: "Disco", items, shade: { label: "Cambio", of: "change", middle: 0 }, defaultRange: [0, Number.POSITIVE_INFINITY] })),
      flame: spanish(createElement(Flame, { label: "Abrir", calls, defaultShow: "callers", defaultAbout: "leer" })),
    };
    for (const name of ["Cuotas", "Fachada"]) expect(pages.sankey).toContain(name);
    for (const name of ["Fotos", "2026", "Correo"]) expect(pages.treemap).toContain(name);
    for (const name of ["abrir", "leer"]) expect(pages.flame).toContain(name);
    for (const [chart, html] of Object.entries(pages)) expect(wordsIn(html), chart).not.toMatch(/\b(the|of|all|only|this|more|from|calls?|figures|remove|shows|press|point|name|closer|further|whole|order|added|idle|and|to|it)\b/i);
  });
  it("has nothing in it that isn't a number, whatever it's given", () => {
    const [bad, endless] = [Number.NaN, Number.POSITIVE_INFINITY];
    const all = [
      createElement(Sankey, { label: "x", links: [{ from: "a", to: "b", value: bad }, { from: "a", to: "c", value: endless }, { from: "a", to: "d", value: 4 }, { from: "e", to: "e", value: -2 }] }),
      createElement(Sankey, { label: "x", links: [{ from: "a", to: "b", value: 0 }] }),
      createElement(Treemap, { label: "x", items: [{ name: "a", value: bad }, { name: "b", value: endless }, { name: "c", value: 3, shade: bad }], shade: { label: "y" } }),
      createElement(Treemap, { label: "x", items: [{ name: "a", value: 0 }] }),
      createElement(Treemap, { label: "x", items: [] }),
      createElement(Flame, { label: "x", calls: [{ name: "a", length: bad }, { name: "b", start: 2, length: 3 }] }),
      createElement(Flame, { label: "x", calls: [{ name: "a", start: 3, length: 0 }] }),
      createElement(Flame, { label: "x", calls: [{ name: "a", length: bad }], defaultShow: "callers" }),
    ].map((chart) => renderToStaticMarkup(chart));
    for (const html of all) expect(html).not.toMatch(/NaN|Infinity|∞/);
    // With nothing left to show it says so.
    for (const at of [1, 3, 4, 7]) expect(all[at]).toContain("No figures");
  });
});
