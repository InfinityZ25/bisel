import { still } from "../../flip.js";
import { between } from "../../steps.js";
import { valueLabels } from "../axis.js";
import { createCard } from "../card.js";
import { hairline } from "../draw.js";
import { attachHands, viewKeys, type Spot } from "../hands.js";
import { kindToken, rampTable, type Ink } from "../ink.js";
import { createLabels, type Label } from "../labels.js";
import { createFinder, type Finder } from "../reading.js";
import { crisp, linear, log as logScale, type Scale } from "../scale.js";
import { createStage, type Layer } from "../stage.js";
import type { View } from "../view.js";
import { widthOf } from "../widths.js";

import { cursorOf, grip, takeHold, waysAt, type Band, type Hold } from "./brush.js";
import { lineThrough, type Fitted } from "./common.js";
import type { Crossfilter, Tally } from "./cross.js";
import { alongOf, BARS, barsLike, barsOf, besides, crowdIn, edgeIn, loneSquares, nameFew, placed, radiusFor, reachOf as spanOf, SIDE, sidesIn, squaresOf, type Along, type Dot, type Named, type Side } from "./crowd.js";
import { createFog, type FogOf } from "./fog.js";
import { onCard } from "./gpu.js";
import { turnOver } from "./lasso.js";
import { alongLabels, clearOf, createGlide, gutterFor, lastDown, NARROW, RIM, roofOver, teller, type Parts, type Works } from "./stand.js";

/* The works of a scatter chart. What's picked lives in the crossfilter it's drawn from, its own or one that others share. */

export type CloudTool = "move" | "box" | "lasso";
export type CloudAxis = { name: string; log: boolean; from?: number; to?: number; say: (value: number, decimals?: number) => string };
export type CloudOf = {
  things: Crossfilter;
  x: string;
  y: string;
  kind: string | null;
  size: string | null;
  /** What each is called. null when they have no names. */
  name: ((index: number) => string) | null;
  across: CloudAxis;
  up: CloudAxis;
  /** Whether there are words over and under the plot: what the axes are of, or how many are further out. */
  worded: boolean;
  /** How many may have their name beside them. */
  most: number;
  fit: boolean;
  edges: boolean;
  tool: CloudTool;
  /** How much of it a line accounts for, in words. */
  explains: (share: number) => string;
  /** What the bars along the edges say of those that are picked. */
  shares: string;
  /** Once a hand has let go: what's picked by now. */
  onPick: () => void;
  onPass: () => void;
};
export type CloudFacts = { kind: "at"; index: number } | { kind: "pick"; left: number };
export type Outside = "left" | "right" | "top" | "bottom";
export type CloudWorks = Works<CloudFacts> & {
  readonly keyed: boolean;
  leave: () => void;
  /** What's shown at first, which isn't all of it when an axis ends before the points do. */
  home: { is: () => boolean; go: () => void };
  /** Whether the view ends at one side where it did at first, and takes in those that are outside there. */
  ends: (side: Outside) => boolean;
  show: (side: Outside) => void;
};

/** Under what name a line that's drawn round some of them is kept among the filters. */
export const drawnOf = (x: string, y: string) => `${x} × ${y}`;
/** How far past the outermost points there's still something to see. */
const PAD = 0.035;
/** And with large points, so that none is cut. */
const ROOM = 0.07;
const GAP = 5;
export const EDGE = 30;
/** How long a finger holds still before it draws, in milliseconds: a page is scrolled in less. */
const HELD = 300;
/** And how wide a line has to go before it's round something. */
const ROUND = 8;
/** How long nobody has to move the view before its edges are counted again. */
const REST = 120;
export const marginsOf = (edges: boolean, names: boolean) => ({ top: (names ? 20 : 6) + (edges ? EDGE + GAP : 0), bottom: 22 + (names ? 16 : 0) });

export function createCloud(parts: Parts, latest: () => CloudOf, across: View, up: View): CloudWorks {
  const { root, picture, frame } = parts;
  const me = {};
  const facts = teller<CloudFacts>();
  const words = createLabels(parts.words);
  const card = createCard(parts.card);
  const down = lastDown(root);
  const fog = createFog();

  let quick = true;
  let plot = { left: 0, top: 0, width: 0, height: 0 };
  let gutter = 0;
  let [x, y]: [Scale, Scale] = [linear(0, 1, 0, 1), linear(0, 1, 1, 0)];

  type Known = {
    of: Crossfilter;
    key: string;
    ways: [Along, Along];
    xs: Float32Array;
    ys: Float32Array;
    sizes: Float32Array | null;
    kinds: Uint8Array | null;
    finder: Finder;
    square: Tally;
    sides: [Tally, Tally];
    /** What's shown at first, both ways, and how many are outside it. */
    first: [readonly [number, number], readonly [number, number]];
    outside: number;
  };
  let known: Known | null = null;
  let edition = 0;
  let sifted = 0;
  let framed = "";
  let back: { key: string; whole: ReturnType<typeof crowdIn> } | null = null;
  // The bars along the edges: what they should be, what they come from, and since when.
  let bars: { key: string; sides: [Side, Side]; sifted: number; from: [Side, Side] | null; gone: number; took: number; at: number } | null = null;
  let seen = { key: "", at: 0 };
  let resting: ReturnType<typeof setTimeout> | undefined;
  let dim = 1;
  let line: { sifted: number; it: Fitted | null } = { sifted: -1, it: null };
  const slant = createGlide(0.09);
  let named: { key: string; all: Named[] } = { key: "", all: [] };

  let hand: Spot | null = null;
  let reading = -1;
  let keyed = false;
  let begun: number | null = null;
  let hold: Hold | null = null;
  /** The line a hand is drawing, from 0 to 1 both ways: x, y, x, y. It stays with what it went round. */
  let loop: number[] = [];
  let looped: Uint8Array | null = null;
  let doing = false;
  /** Shift draws a box, whatever the tool. */
  let boxed = false;
  /** Where a finger has been still for long enough to draw round something. Until then it reads, or the page scrolls. */
  let ready: { x: number; y: number } | null = null;
  let holding: ReturnType<typeof setTimeout> | undefined;

  const gather = (told: CloudOf): Known => {
    const { things } = told;
    const key = JSON.stringify([told.x, told.y, told.kind, told.size, told.across.log, told.across.from, told.across.to, told.up.log, told.up.from, told.up.to]);
    if (known?.of === things && known.key === key) return known;
    known?.square.stop();
    known?.sides.forEach((side) => side.stop());
    const values = [things.column(told.x).values, things.column(told.y).values];
    const ways: [Along, Along] = [alongOf(values[0], told.across), alongOf(values[1], told.up)];
    const [xs, ys] = values.map((each, index) => placed(each, ways[index]));
    let sizes: Float32Array | null = null;
    if (told.size !== null) {
      const { values: given, high } = things.column(told.size);
      sizes = Float32Array.from({ length: things.count }, (_, index) => Math.max(0, given[index] / (high || 1)) || 0);
    }
    const kinds = told.kind === null ? null : Uint8Array.from({ length: things.count }, (_, index) => Math.min(8, things.column(told.kind!).values[index]));
    edition += 1;
    sifted += 1;
    quick = true;
    const pad = sizes ? ROOM : PAD;
    const least = between(4 / Math.sqrt(things.count || 1), 0.003, 0.08);
    // An end that's given is where it begins to be looked at, and not where it stops: what's further out is still there.
    const kept = known !== null && !isFirst();
    const first = [told.across, told.up].map(({ from, to }, index): readonly [number, number] => {
      const view = index ? up : across;
      const ends: [number, number] = [from === undefined ? -pad : 0, to === undefined ? 1 + pad : 1];
      const [low, high] = things.count ? spanOf(index ? ys : xs) : [0, 1];
      const more = (Math.max(high, 1) - Math.min(low, 0)) * 0.03;
      const whole: [number, number] = [low < ends[0] ? low - more : ends[0], high > ends[1] ? high + more : ends[1]];
      view.reach(me, whole, least);
      if (!kept) view.go(ends[0], ends[1], true);
      return ends;
    }) as unknown as Known["first"];
    let outside = 0;
    for (let index = 0; index < xs.length; index += 1) if (xs[index] < 0 || xs[index] > 1 || ys[index] < 0 || ys[index] > 1) outside += 1;
    bars = null;
    return (known = {
      first, outside,
      of: things, key, ways, xs, ys, sizes, kinds, finder: createFinder(xs, ys),
      square: things.tally({ places: squaresOf(xs, ys), size: SIDE * SIDE }),
      sides: [things.tally({ places: barsOf(xs, ys), size: BARS }), things.tally({ places: barsOf(ys, xs), size: BARS })],
    });
  };
  const near = (one: number, other: number) => Math.abs(one - other) < 1e-6;
  const isFirst = () => !known || [across, up].every((view, index) => near(view.goal[0], known!.first[index][0]) && near(view.goal[1], known!.first[index][1]));
  /** Back to what it began with, and from there to all of it. */
  const goHome = () => {
    if (known && !isFirst()) [across, up].forEach((view, index) => view.go(...known!.first[index]));
    else [across, up].forEach((view) => view.home());
  };

  /** What the edges should say. Of all of it that's kept counted; of a part it's gone through, once nobody has moved it for a moment. */
  const edgesNow = (told: CloudOf, shown: { across: readonly [number, number]; up: readonly [number, number] }, elapsed: number, now: number): boolean => {
    if (!told.edges) {
      bars = null;
      return false;
    }
    const { xs, ys, sides, of } = known!;
    const key = `${edition}|${shown.across}|${shown.up}|${plot.width}|${plot.height}`;
    if (key !== seen.key) {
      seen = { key, at: quick ? 0 : now };
      clearTimeout(resting);
      resting = setTimeout(() => stage.redraw(0), REST + 10);
    }
    const rested = !across.moving && !up.moving && now - seen.at >= REST;
    const first = isFirst() && !across.moving && !up.moving;
    const pixels = [plot.width, plot.height] as const;
    const settle = (next: [Side, Side], took: number) => {
      // Another part of it: they grow or shrink into what they are there.
      const other = bars !== null && bars.key !== key && !still();
      bars = { key, sides: next, sifted, from: other ? [barsLike(drawnOfSide(0), next[0]), barsLike(drawnOfSide(1), next[1])] : bars?.key === key ? bars.from : null, gone: other ? 0 : (bars?.gone ?? 0), took, at: now };
    };
    if (first && (rested || !bars) && (bars?.key !== key || bars.sifted !== sifted)) {
      const share = (counts: Int32Array, index: number, many: number) => {
        const { first, wide, sums } = edgeIn(counts, index ? shown.up : shown.across, pixels[index]);
        return { first, wide, sums: Float64Array.from(sums, (sum) => sum / (many || 1)) };
      };
      settle(sides.map((side, index): Side => {
        const [whole, mine] = [side.whole.counts, side.counts];
        const all = share(whole, index, of.count - whole[BARS]);
        return { first: all.first, wide: all.wide, all: all.sums, mine: share(mine, index, of.left - mine[BARS]).sums };
      }) as [Side, Side], 0);
    } else if (!first && (rested || !bars) && (bars?.key !== key || (bars.sifted !== sifted && (!of.held || now - bars.at > bars.took * 5)))) {
      const began = performance.now();
      const { sides: found, many, mine } = sidesIn(xs, ys, of.failed, shown.across, shown.up, pixels);
      settle(found.map((side) => ({ ...side, all: side.all.map((sum) => sum / (many || 1)), mine: side.mine.map((sum) => sum / (mine || 1)) })) as [Side, Side], performance.now() - began);
    }
    if (bars?.from) {
      bars.gone += elapsed;
      if (bars.gone >= 0.2) bars.from = null;
    }
    const aim = bars?.key === key || quick ? 1 : 0.5;
    dim = still() || Math.abs(aim - dim) < 0.02 ? aim : dim + (aim - dim) * (1 - Math.exp(-elapsed / 0.05));
    return Boolean(bars?.from) || dim !== aim;
  };
  /** The bars as they are by now, on their way or there. */
  const drawnOfSide = (index: 0 | 1): Side => {
    const { sides, from, gone } = bars!;
    if (!from) return sides[index];
    const share = 1 - (1 - Math.min(1, gone / 0.2)) ** 3;
    const mix = (one: Float64Array, other: Float64Array) => other.map((value, bar) => one[bar] + (value - one[bar]) * share);
    return { ...sides[index], all: mix(from[index].all, sides[index].all), mine: mix(from[index].mine, sides[index].mine) };
  };

  const layOut = (told: CloudOf, width: number, height: number, ink: Ink) => {
    const { ways } = known!;
    // Among the points a figure hides some and can hardly be read. Only where there's no room at all does it have to be there.
    const [narrow, cramped] = [width < NARROW, width < 200];
    const { top, bottom } = marginsOf(told.edges, told.worded);
    const side = told.edges ? EDGE + GAP : 0;
    const tall = Math.max(1, height - top - bottom);
    const scaleOf = (way: Along, view: View, start: number, end: number) => (way.log ? logScale : linear)(way.back(view.from), way.back(view.to), start, end);
    y = scaleOf(ways[1], up, tall, 0);
    const most = Math.max(2, Math.floor(tall / 52));
    const figures = valueLabels(y, told.up.say, { most, x: 0 }).labels;
    const longest = Math.max(0, ...figures.map(({ text }) => widthOf(`400 11px ${ink.family}`, text)));
    const wants = cramped ? 0 : narrow ? Math.ceil(longest) + 6 : gutterFor(longest / 6.4);
    // It only grows while somebody goes closer: a plot that jumps about can't be followed.
    gutter = quick ? wants : Math.max(gutter, wants);
    plot = { left: gutter, top, width: Math.max(1, width - gutter - side), height: tall };
    x = scaleOf(ways[0], across, 0, plot.width);
    const next = `${plot.left}|${side}|${top}|${bottom}`;
    if (next !== framed) {
      framed = next;
      Object.assign(frame.style, { insetInlineStart: `${plot.left}px`, insetInlineEnd: `${side}px`, top: `${top}px`, bottom: `${bottom}px` });
    }
    const { labels, ticks } = alongLabels(x, told.across.say, { y: tall + 5 });
    const upright = valueLabels(y, told.up.say, { most, x: cramped ? 4 : narrow ? -5 : -8, inside: cramped });
    const said: Label[] = [...labels, ...upright.labels.filter((label) => label.y > -10).map((label) => ({ ...label, key: `u${label.key}` }))].map((label) => ({ ...label, x: label.x + plot.left, y: label.y + top }));
    if (told.up.name) said.push({ key: "up", text: told.up.name, x: 0, y: 0, kind: "axis" });
    if (told.across.name) said.push({ key: "across", text: told.across.name, x: plot.left + plot.width, y: top + tall + 20, align: "end", kind: "axis" });
    return { said, ticks: { x: ticks, y: upright.ticks } };
  };

  /** Pixels of the plot for a point. */
  const at = (index: number): [number, number] => [((known!.xs[index] - across.from) / (across.to - across.from)) * plot.width, (1 - (known!.ys[index] - up.from) / (up.to - up.from)) * plot.height];
  let radius = 1;
  const radiusOf = (index: number) => (known!.sizes ? Math.max(1.2, radius * Math.sqrt(known!.sizes[index])) : radius);
  const passes = (index: number) => known!.of.failed[index] === 0;

  /** Which of them get their name, once nobody is moving anything. */
  const nameSome = (told: CloudOf, ink: Ink, many: number) => {
    const { finder, square } = known!;
    const key = `${sifted}|${across.from}|${across.to}|${up.from}|${up.to}|${plot.width}|${plot.height}|${told.most}`;
    if (named.key === key || !told.name || !told.most) return;
    const dotOf = (index: number): Dot => {
      const [left, top] = at(index);
      const text = told.name!(index);
      return { index, x: left, y: top, radius: radiusOf(index), text, wide: widthOf(`400 11px ${ink.family}`, text) };
    };
    const isIn = ({ x: left, y: top }: { x: number; y: number }) => left >= 0 && left <= plot.width && top >= 0 && top <= plot.height;
    const few = many < 500 ? finder.inside(across.from, across.to, up.from, up.to, 500, passes) : null;
    if (few) {
      named = { key, all: nameFew([...few].map(dotOf).filter(isIn), plot.width, plot.height, Math.max(told.most, few.length <= 24 ? 24 : 0)) };
      return;
    }
    const chosen = loneSquares(square.counts, [across.from, across.to], [up.from, up.to], told.most * 6).flatMap((one) => {
      const [column, row] = [one % SIDE, Math.floor(one / SIDE)];
      return finder.inside(column / SIDE, (column + 1) / SIDE, row / SIDE, (row + 1) / SIDE, 3, passes) ?? [];
    });
    // Counted as much further out as the largest of them reaches.
    const out = radius + 1.5;
    const [kx, ky] = [(across.to - across.from) / plot.width, (up.to - up.from) / plot.height];
    const free = ([left, top, right, bottom]: readonly [number, number, number, number]) => finder.inside(across.from + (left - out) * kx, across.from + (right + out) * kx, up.to - (bottom + out) * ky, up.to - (top - out) * ky, 1, passes)?.length === 0;
    named = { key, all: besides(chosen.map(dotOf).filter((dot) => dot.text && isIn(dot)), free, plot.width, plot.height, told.most) };
  };

  let table: { key: string; ramp: Uint8ClampedArray } | null = null;
  const tallest = [-3, -3];
  let peak = 1;

  const base = (layer: Layer, elapsed: number, now: number): boolean => {
    const told = latest();
    const { context, ratio, ink } = layer;
    const [width, height] = [layer.width - RIM * 2, layer.height - RIM * 2];
    if (!told.things.count || width < 40) {
      words.set([], true);
      return false;
    }
    const { xs, ys, sizes, kinds, square, of, outside } = gather(told);
    const { said, ticks } = layOut(told, width, height, ink);
    context.translate(crisp(RIM + plot.left, ratio), crisp(RIM + plot.top, ratio));
    const shown = { across: [across.from, across.to] as const, up: [up.from, up.to] as const };
    const all = of.left === of.count;
    const area = plot.width * plot.height;
    const here = crowdIn(square.counts, shown.across, shown.up);
    // Those further out than the squares go are few, and still they take room.
    if (outside && (across.from < -ROOM || across.to > 1 + ROOM || up.from < -ROOM || up.to > 1 + ROOM)) here.many += outside;
    // Where it's narrow the large ones would hide the rest, however few there are.
    const [reach, share] = sizes ? [[2.5, between(plot.width / 22, 7, 18)] as const, 1] : [[1.1, 4.5] as const, 0.36];
    radius = radiusFor(here.many, area, reach, share);
    // How many lie over each other where it's fullest: as many as there are to a square, for as much of it as one of them covers.
    const perSquare = area / ((shown.across[1] - shown.across[0]) * SIDE) / ((shown.up[1] - shown.up[0]) * SIDE);
    const over = (fullest: number, size: number) => Math.max(1, (fullest * Math.PI * size * size * (sizes ? 0.3 : 1)) / perSquare);
    const aim = Math.log(over(here.fullest, radius));
    const share2 = quick || still() ? 1 : 1 - Math.exp(-elapsed / 0.12);
    peak += (aim - peak) * share2;
    let moving = Math.abs(aim - peak) > 0.01;
    // What's behind them only changes with the view.
    const backed = `${edition}|${across.from}|${across.to}|${up.from}|${up.to}|${plot.width}|${plot.height}`;
    if (back?.key !== backed) back = { key: backed, whole: crowdIn(square.whole.counts, shown.across, shown.up) };
    const { whole } = back;
    const behind = all ? null : radiusFor(whole.many, area, reach, share);

    for (const [way, values] of [["across", ticks.y], ["down", ticks.x]] as const) for (const value of values) {
      const place = way === "across" ? y(value) : x(value);
      if (place >= -1 && place <= (way === "across" ? plot.height : plot.width) + 1) hairline(layer, way, place, 0, way === "across" ? plot.width : plot.height, ink("line"));
    }
    const ramped = Array.from({ length: 7 }, (_, index) => ink(`ramp-${index + 1}`)).join();
    if (table?.key !== ramped) table = { key: ramped, ramp: rampTable(ink) };
    const spec: FogOf = {
      xs, ys, sizes, kinds, failed: of.failed, edition, sifted, ...shown, width: plot.width, height: plot.height, ratio, radius, behind,
      peak: Math.exp(peak), peakBehind: behind === null ? 1 : over(whole.fullest, behind),
      ramp: table.ramp, colours: Array.from({ length: 9 }, (_, index) => ink.rgb(kindToken(index))), grey: ink.rgb("ink-3"),
    };
    if (!fog.draw(context, spec)) plain(layer, spec);

    // How each edge is spread, and in the colour of what's picked how that is. As shares, so a few can be compared with all there are.
    if (edgesNow(told, shown, elapsed, now)) moving = true;
    if (bars) {
      for (const index of [0, 1] as const) {
        const reach = index ? shown.up : shown.across;
        const long = index ? plot.height : plot.width;
        const side = drawnOfSide(index);
        const most = side.all.reduce((most, sum, bar) => Math.max(most, sum, all ? 0 : side.mine[bar]), 1e-6);
        const goal = Math.log(most);
        tallest[index] += (goal - tallest[index]) * share2;
        if (Math.abs(goal - tallest[index]) > 0.01) moving = true;
        const per = EDGE / Math.exp(tallest[index]);
        context.globalAlpha = dim;
        for (const [sums, color] of [[side.all, ink("line-strong")], ...(all ? [] : [[side.mine, ink("ramp-6")] as const])] as const) {
          context.fillStyle = color;
          sums.forEach((sum, bar) => {
            const [low, high] = [0, 1].map((end) => ((side.first + (bar + end) * side.wide - reach[0]) / (reach[1] - reach[0])) * long);
            // One that's cut by the side of the plot stands for what's left of it, or the edge would seem to drop there.
            const seen = (Math.min(high, long) - Math.max(low, 0)) / (high - low);
            if (!sum || seen < 0.2) return;
            const [from, to] = [low, high].map((edge) => crisp(between(edge, 0, long), ratio));
            const tall = Math.min(EDGE, Math.max(1 / ratio, (sum / seen) * per));
            const gap = to - from > 5 ? 1 : 1 / ratio;
            if (index) context.fillRect(plot.width + GAP, plot.height - to, tall, Math.max(1 / ratio, to - from - gap));
            else context.fillRect(from, -GAP - tall, Math.max(1 / ratio, to - from - gap), tall);
          });
        }
        context.globalAlpha = 1;
      }
      // Two heaps of the same height would be taken for as many.
      if (!all && plot.top >= 20 + EDGE) said.push({ key: "shares", text: told.shares, x: plot.left + plot.width, y: 0, align: "end", kind: "tick" });
    }

    /** Where the line says what it explains: no name goes there. */
    let taken = { left: 0, right: 0, top: 0, bottom: 0 };
    if (told.fit) {
      if (line.sifted !== sifted && !of.held) line = { sifted, it: lineThrough(xs, ys, all ? undefined : passes) };
      const { it } = line;
      if (it) {
        slant.aim([it.from, it.slope], quick || undefined);
        if (slant.step(elapsed)) moving = true;
        const [from, slope] = slant.now;
        const on = (place: number) => (1 - (from + slope * place - up.from) / (up.to - up.from)) * plot.height;
        const [left, right] = [on(across.from), on(across.to)];
        context.save();
        context.beginPath();
        context.rect(0, 0, plot.width, plot.height);
        context.clip();
        for (const [color, thick] of [[ink("surface"), 4.5], [ink("ink"), 1.75]] as const) {
          context.strokeStyle = color;
          context.lineWidth = thick;
          context.globalAlpha = thick > 3 ? 0.7 : 1;
          context.beginPath();
          context.moveTo(0, left);
          context.lineTo(plot.width, right);
          context.stroke();
        }
        context.restore();
        // At the end of it that's in the plot, on the side where it leaves more room.
        const end = Math.abs(right - left) < 1 ? plot.width : between((((right > left ? plot.height - 20 : 20) - left) / (right - left)) * plot.width, 0, plot.width);
        const height = left + ((right - left) * end) / plot.width;
        if (height > 0 && height < plot.height) {
          const text = told.explains(it.explains);
          const top = between(height + (right > left ? -24 : 10), 0, plot.height - 18);
          said.push({ key: "fit", text, x: plot.left + end - 6, y: plot.top + top, align: "end", kind: "mark" });
          taken = { left: end - 18 - widthOf(`500 11px ${ink.family}`, text), right: end + 4, top: top - 14, bottom: top + 18 };
        }
      }
    }

    const calm = !across.moving && !up.moving && !of.held;
    if (calm) nameSome(told, ink, here.many);
    for (const { dot, dx, dy, line } of named.all) {
      const [left, top] = at(dot.index);
      if (!passes(dot.index) || left < 0 || top < 0 || left > plot.width || top > plot.height || left + dx < 0 || left + dx + dot.wide > plot.width + 2) continue;
      if (left + dx < taken.right && left + dx + dot.wide > taken.left && top + dy < taken.bottom && top + dy > taken.top) continue;
      said.push({ key: `n${dot.index}`, text: dot.text, x: plot.left + left + dx, y: plot.top + top + dy, kind: "dot" });
      if (!line) continue;
      context.strokeStyle = ink("ink-3");
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(left + line[0], top + line[1]);
      context.lineTo(left + line[2], top + line[3]);
      context.stroke();
    }
    // A figure of the scale gives way to a name that lies on it.
    const names = said.filter(({ kind }) => kind === "dot");
    words.set([...clearOf(said.filter(({ kind }) => kind !== "dot"), narrowed(names)), ...names], quick);
    quick = false;
    stage.redraw(1);
    return moving;
  };
  const narrowed = (names: Label[]) => (plot.left ? [] : names);

  /** Without a card: as many as lie in each place, coloured the same way. */
  const plain = (layer: Layer, { xs, ys, sizes, kinds, failed, across, up, width, height, behind, peak, ramp, colours, grey }: FogOf) => {
    const { context } = layer;
    const few = crowdIn(known!.square.counts, across, up).many < 6000;
    const rest = behind !== null && crowdIn(known!.square.whole.counts, across, up).many < 6000 ? new Path2D() : null;
    context.save();
    context.beginPath();
    context.rect(0, 0, width, height);
    context.clip();
    const [wide, tall] = [Math.ceil(width), Math.ceil(height)];
    const [kx, ky] = [width / (across[1] - across[0]), height / (up[1] - up[0])];
    const counts = [new Uint32Array(wide * tall), new Uint32Array(wide * tall)];
    const looks = new Map<number, Path2D>();
    for (let index = 0; index < xs.length; index += 1) {
      const gone = failed[index] !== 0;
      if (gone && behind === null) continue;
      const [left, top] = [(xs[index] - across[0]) * kx, height - (ys[index] - up[0]) * ky];
      if (!(left >= 0 && top >= 0 && left < width && top < height)) continue;
      if (gone && rest) {
        const size = sizes ? Math.max(1.2, behind! * Math.sqrt(sizes[index])) : behind!;
        rest.moveTo(left + size, top);
        rest.arc(left, top, size, 0, Math.PI * 2);
      } else if (few && !gone) {
        const look = kinds?.[index] ?? 9;
        let path = looks.get(look);
        if (!path) looks.set(look, (path = new Path2D()));
        const size = sizes ? radiusOf(index) : radius;
        path.moveTo(left + size, top);
        path.arc(left, top, size, 0, Math.PI * 2);
      } else counts[Number(gone)][Math.floor(top) * wide + Math.floor(left)] += 1;
    }
    const image = new ImageData(wide, tall);
    const most = Math.log(Math.max(2.5, peak));
    for (let place = 0; place < wide * tall; place += 1) {
      const [n, back] = [counts[0][place], counts[1][place]];
      if (!n && !back) continue;
      const step = Math.round((0.35 + 0.65 * Math.min(1, Math.log(n || 1) / most)) * 255) * 3;
      image.data.set(n ? [ramp[step], ramp[step + 1], ramp[step + 2], 255] : [...grey, 60], place * 4);
    }
    const canvas = Object.assign(document.createElement("canvas"), { width: wide, height: tall });
    canvas.getContext("2d")!.putImageData(image, 0, 0);
    if (rest) {
      context.fillStyle = `rgb(${grey.join(" ")})`;
      context.globalAlpha = 0.24;
      context.fill(rest);
      context.globalAlpha = 1;
    }
    context.drawImage(canvas, 0, 0);
    for (const [look, path] of looks) {
      context.fillStyle = look === 9 ? layer.ink("ramp-5") : `rgb(${colours[look].join(" ")})`;
      context.globalAlpha = sizes ? 0.7 : 0.9;
      context.fill(path);
    }
    context.restore();
  };

  const filtersOf = (told: CloudOf) => [told.x, told.y].map((name) => {
    const filter = told.things.filters.get(name);
    return filter && "from" in filter ? filter : null;
  });
  /** The box that's picked, in pixels. */
  const bandsOf = (told: CloudOf): Band[] | null => {
    const [one, other] = filtersOf(told);
    if (!known || (!one && !other)) return null;
    const [ways0, ways1] = known.ways;
    const put = (way: Along, view: View, filter: typeof one, long: number, turned: boolean): Band => {
      if (!filter) return [0, long];
      const [from, to] = [filter.from, filter.to].map((value) => {
        const share = (between(value === Infinity ? view.whole[1] : value === -Infinity || (way.log && value <= 0) ? view.whole[0] : way.place(value), view.whole[0] - ROOM, view.whole[1] + ROOM) - view.from) / (view.to - view.from);
        return (turned ? 1 - share : share) * long;
      });
      return [Math.min(from, to), Math.max(from, to)];
    };
    return [put(ways0, across, one, plot.width, false), put(ways1, up, other, plot.height, true)];
  };

  const above = (layer: Layer) => {
    const { context, ratio, ink } = layer;
    const told = latest();
    if (!known || !plot.width || !told.things.count) return facts.say(null);
    context.translate(crisp(RIM + plot.left, ratio), crisp(RIM + plot.top, ratio));
    const bands = bandsOf(told);
    const filter = told.things.filters.get(drawnOf(told.x, told.y));
    if (loop.length && !doing && !(filter && "these" in filter && filter.these === looped)) loop = [];
    context.save();
    context.beginPath();
    context.rect(-1, -1, plot.width + 2, plot.height + 2);
    context.clip();
    context.strokeStyle = ink("ink-2");
    context.lineWidth = 1;
    if (bands) {
      const [[left, right], [top, bottom]] = bands;
      context.strokeRect(crisp(left, ratio) + 0.5, crisp(top, ratio) + 0.5, right - left - 1, bottom - top - 1);
    } else if (loop.length > 4) {
      context.beginPath();
      for (let index = 0; index < loop.length; index += 2) context.lineTo(((loop[index] - across.from) / (across.to - across.from)) * plot.width, (1 - (loop[index + 1] - up.from) / (up.to - up.from)) * plot.height);
      context.closePath();
      context.lineWidth = 1.5;
      context.lineJoin = "round";
      context.stroke();
      context.globalAlpha = 0.05;
      context.fillStyle = ink("ink");
      context.fill();
      context.globalAlpha = 1;
    }
    context.restore();
    if (bands) {
      const [[left, right], [top, bottom]] = bands;
      const [one, other] = filtersOf(told);
      if (one && bottom - top > 26) for (const edge of [left, right]) if (edge > -1 && edge < plot.width + 1) grip(layer, edge, between((top + bottom) / 2, 0, plot.height));
      if (other && right - left > 26) for (const edge of [top, bottom]) if (edge > -1 && edge < plot.height + 1) grip(layer, between((left + right) / 2, 0, plot.width), edge, false);
    }

    // The finger may draw now: a ring round it says so, wide enough to be seen beside it.
    if (ready && !doing) {
      context.lineWidth = 2;
      for (const [radius, alpha] of [[30, 1], [34, 0.3]] as const) {
        context.globalAlpha = alpha;
        context.strokeStyle = ink("ramp-6");
        context.beginPath();
        context.arc(ready.x, ready.y, radius, 0, Math.PI * 2);
        context.stroke();
      }
      context.globalAlpha = 1;
    }
    // Asked anew each time: what's under a hand that stands still changes when the view does.
    if (!keyed) reading = hand && !doing && !across.moving && !up.moving ? known.finder.nearest(across.from + (hand.x / plot.width) * (across.to - across.from), up.from + (1 - hand.y / plot.height) * (up.to - up.from), plot.width / (across.to - across.from), plot.height / (up.to - up.from), hand.touch ? 44 : 28, passes) : -1;
    if (reading >= 0) {
      const [left, top] = at(reading);
      if (left < -2 || left > plot.width + 2 || top < -2 || top > plot.height + 2) {
        facts.say(null);
        return card.hide();
      }
      const size = Math.max(4, radiusOf(reading) + 1.5);
      context.globalAlpha = 0.4;
      hairline(layer, "down", left, top + size + 1, plot.height, ink("ink"));
      hairline(layer, "across", top, 0, left - size - 1, ink("ink"));
      if (told.edges) {
        hairline(layer, "down", left, -GAP - EDGE, top - size - 1, ink("ink"));
        hairline(layer, "across", top, left + size + 1, plot.width + GAP + EDGE, ink("ink"));
      }
      context.globalAlpha = 1;
      for (const [color, thick] of [[ink("surface"), 5], [ink("ink"), 2]] as const) {
        context.strokeStyle = color;
        context.lineWidth = thick;
        context.beginPath();
        context.arc(left, top, size, 0, Math.PI * 2);
        context.stroke();
      }
      facts.say({ kind: "at", index: reading });
      return card.place({ from: left, width: plot.width, height: plot.height + 20, top: roofOver(plot.height), y: top, finger: hand?.touch ? hand : null });
    }
    if (doing && hand) {
      facts.say({ kind: "pick", left: told.things.left });
      return card.place({ from: between(hand.x, 0, plot.width), width: plot.width, height: plot.height, y: between(hand.y, 0, plot.height), finger: hand.touch ? hand : null });
    }
    facts.say(null);
    card.hide();
  };

  const stage = createStage(picture, [base, above], { sharp: 2, onSize: () => void (quick = true) });

  const reachOf = (touch: boolean) => (touch ? 20 : 6);
  /** A box in pixels as two filters. An edge that's at the end takes in all there is that way. */
  const pickBox = (told: CloudOf, bands: Band[] | null) => {
    const { things } = told;
    if (things.filters.has(drawnOf(told.x, told.y))) things.filter(drawnOf(told.x, told.y), null);
    [told.x, told.y].forEach((name, index) => {
      const [way, view, long] = index ? [known!.ways[1], up, plot.height] : [known!.ways[0], across, plot.width];
      const band = bands?.[index];
      if (!band) return things.filter(name, null);
      const [from, to] = (index ? [long - band[1], long - band[0]] : band).map((pixel) => view.from + (pixel / long) * (view.to - view.from));
      // The same at the end of what it began with, unless somebody has gone out from there and sees what's behind it.
      const [least, most] = [Math.min(view.from, known!.first[index][0]), Math.max(view.to, known!.first[index][1])];
      const [begins, ends] = [from <= least + 1e-6, to >= most - 1e-6];
      things.filter(name, begins && ends ? null : { from: begins ? -Infinity : way.back(from), to: ends ? Infinity : way.back(to) });
    });
  };
  const clear = (told: CloudOf) => {
    loop = [];
    [told.x, told.y, drawnOf(told.x, told.y)].forEach((name) => told.things.filters.has(name) && told.things.filter(name, null));
  };
  const isPicked = (told: CloudOf) => [told.x, told.y, drawnOf(told.x, told.y)].some((name) => told.things.filters.has(name));
  const roundNothing = () => {
    const reach = (from: 0 | 1, long: number, view: View) => {
      let [low, high] = [Infinity, -Infinity];
      for (let index = from; index < loop.length; index += 2) [low, high] = [Math.min(low, loop[index]), Math.max(high, loop[index])];
      return ((high - low) / (view.to - view.from)) * long;
    };
    return !(reach(0, plot.width, across) >= ROUND && reach(1, plot.height, up) >= ROUND) || !looped?.includes(1);
  };
  const isRound = (told: CloudOf) => told.tool === "lasso" && !boxed && hold!.ways.includes("new");

  const detach = attachHands(root, {
    x: across,
    y: up,
    plot: () => plot,
    drag(event, rested) {
      const told = latest();
      const touch = event.pointerType === "touch";
      clearTimeout(holding);
      boxed = event.shiftKey;
      const still = isFirst() || (across.isWhole && up.isWhole);
      if (waysAt([down.x - plot.left, down.y - plot.top], bandsOf(told), reachOf(touch))[0] !== "new" || event.shiftKey) return "stretch";
      // Something drawn round goes every way, and so does a page under a finger. It has to hold still first.
      if (told.tool === "lasso" && (!touch || ready)) return "stretch";
      if (told.tool === "box") return rested || down.sideways(event) ? "stretch" : "read";
      return still ? (touch ? "read" : "stretch") : "move";
    },
    onRead(spot) {
      keyed = false;
      begun = null;
      hand = spot && (spot.touch || (spot.x >= -RIM && spot.x <= plot.width + RIM && spot.y >= -RIM && spot.y <= plot.height + RIM)) ? spot : null;
      if (spot && !spot.touch) root.style.cursor = cursorOf(waysAt([spot.x, spot.y], bandsOf(latest()), reachOf(false)), latest().tool === "move" && !(across.isWhole && up.isWhole) ? "grab" : "");
      stage.redraw(1);
    },
    onStretch(start, now, done) {
      const told = latest();
      const { things } = told;
      if (!known) return;
      if (!hold) {
        hold = takeHold([start.x, start.y], bandsOf(told), [[0, plot.width], [0, plot.height]], reachOf(start.touch));
        if (isRound(told)) clear(told);
      }
      ready = null;
      doing = !done;
      hand = now;
      things.held = !done;
      if (isRound(told)) {
        const [left, top] = [between(now.x, 0, plot.width), between(now.y, 0, plot.height)];
        const [px, py] = [across.from + (left / plot.width) * (across.to - across.from), up.from + (1 - top / plot.height) * (up.to - up.from)];
        const { xs, ys } = known;
        const far = Math.hypot(((px - loop.at(-2)!) / (across.to - across.from)) * plot.width, ((py - loop.at(-1)!) / (up.to - up.from)) * plot.height);
        // Every few pixels is enough to go round something, and the end of it always counts.
        if (!loop.length || far > 3 || done) {
          // Another list each time: what has changed is told by the one before.
          looped = loop.length && looped ? looped.slice() : new Uint8Array(things.count);
          if (loop.length > 2) turnOver(looped, xs, ys, loop[0], loop[1], loop.at(-2)!, loop.at(-1)!, px, py);
          loop.push(px, py);
          things.filter(drawnOf(told.x, told.y), { these: looped });
        }
      } else pickBox(told, hold.to(now.x, now.y));
      if (done) {
        // Round nothing at all, or no wider than a slip of the hand: then nothing was meant by it.
        if (isRound(told) ? roundNothing() : hold.ways.includes("new") && (Math.min(Math.abs(now.x - start.x), Math.abs(now.y - start.y)) < ROUND / 2 || !things.left)) clear(told);
        hold = null;
        if (now.touch) hand = null;
        told.onPick();
      }
      stage.redraw();
    },
    onTap(spot) {
      const told = latest();
      const bands = bandsOf(told);
      if (!isPicked(told) || (bands && waysAt([spot.x, spot.y], bands, 0)[0] !== "new")) return;
      clear(told);
      told.onPick();
    },
    onBack() {
      const told = latest();
      if (isPicked(told)) {
        clear(told);
        told.onPick();
      }
      goHome();
    },
    onPass: () => latest().onPass(),
  });

  let heard: Crossfilter | null = null;
  let unhear: (() => void) | undefined;
  const listen = () => {
    const { things } = latest();
    if (things === heard) return;
    unhear?.();
    heard = things;
    unhear = things.subscribe(() => {
      sifted += 1;
      stage.redraw();
    });
  };
  listen();
  // Hands know a finger that rested for a moment from one that didn't. To draw, it has to have meant it.
  const ends = new AbortController();
  const letGo = () => {
    clearTimeout(holding);
    if (!ready) return;
    ready = null;
    stage.redraw(1);
  };
  root.addEventListener("pointerdown", (event) => {
    letGo();
    if (event.pointerType !== "touch" || !event.isPrimary || latest().tool !== "lasso") return;
    const [left, top] = [down.x - plot.left, down.y - plot.top];
    if (left < 0 || top < 0 || left > plot.width || top > plot.height) return;
    holding = setTimeout(() => {
      ready = { x: left, y: top };
      hand = null;
      stage.redraw(1);
    }, HELD);
  }, { signal: ends.signal });
  // From here on the finger is the chart's, however it goes.
  root.addEventListener("touchmove", (event) => ready && event.cancelable && event.preventDefault(), { signal: ends.signal, passive: false });
  for (const type of ["pointerup", "pointercancel"] as const) root.addEventListener(type, letGo, { signal: ends.signal });
  const stops = [across.subscribe(() => stage.redraw()), up.subscribe(() => stage.redraw()), onCard(() => stage.redraw())];

  /** The next one in a direction: near, and not far to the side. */
  const towards = (from: number, dx: number, dy: number) => {
    const [left, top] = at(from);
    let [best, least] = [from, Infinity];
    for (let index = 0; index < known!.xs.length; index += 1) {
      if (known!.of.failed[index]) continue;
      const [px, py] = at(index);
      const along = (px - left) * dx + (py - top) * dy;
      // Beside each other by less than this, they'd take a thousand keys to cross.
      if (!(along > 6)) continue;
      const far = along + 2.5 * Math.abs((px - left) * dy - (py - top) * dx);
      if (far < least) [best, least] = [index, far];
    }
    return best;
  };

  return {
    get facts() { return facts.facts; },
    subscribe: facts.subscribe,
    get keyed() { return keyed; },
    home: { is: isFirst, go: goHome },
    ends(side) {
      const [index, end] = [Number(side === "top" || side === "bottom"), Number(side === "right" || side === "top")];
      return !known || near((index ? up : across).goal[end], known.first[index][end]);
    },
    show(side) {
      const view = side === "left" || side === "right" ? across : up;
      if (side === "left" || side === "bottom") view.go(view.whole[0], view.goal[1]);
      else view.go(view.goal[0], view.whole[1]);
    },
    leave() {
      if (!keyed) return;
      keyed = false;
      hand = null;
      stage.redraw(1);
    },
    redraw(anew = false) {
      if (anew) quick = true;
      listen();
      stage.redraw();
    },
    key(event) {
      const told = latest();
      if (event.altKey || !known) return false;
      if (event.key === "0" && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        goHome();
        return true;
      }
      const middle = reading >= 0 ? [known.xs[reading], known.ys[reading]] : [undefined, undefined];
      if (viewKeys(event, across, middle[0])) {
        viewKeys(event, up, middle[1]);
        return true;
      }
      if (event.ctrlKey || event.metaKey) return false;
      if (event.key === "Escape") {
        if (isPicked(told)) {
          clear(told);
          told.onPick();
        } else if (reading >= 0) {
          reading = -1;
          keyed = false;
          hand = null;
        } else return false;
        begun = null;
        event.preventDefault();
        event.stopPropagation();
        stage.redraw(1);
        return true;
      }
      if (event.key === "Enter") {
        const bands = bandsOf(told);
        if (!bands) return false;
        event.preventDefault();
        const inside = ([from, to]: Band, view: View, long: number, turned: boolean): [number, number] => {
          const [one, other] = [turned ? long - to : from, turned ? long - from : to].map((pixel) => view.from + (pixel / long) * (view.to - view.from));
          return [one, other];
        };
        const [one, other] = [inside(bands[0], across, plot.width, false), inside(bands[1], up, plot.height, true)];
        across.go(...one);
        up.go(...other);
        return true;
      }
      const way = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[event.key];
      if (!way) return false;
      event.preventDefault();
      const from = reading >= 0 ? reading : known.finder.nearest((across.from + across.to) / 2, (up.from + up.to) / 2, plot.width / (across.to - across.from), plot.height / (up.to - up.from), plot.width, passes);
      if (from < 0) return true;
      const to = reading >= 0 ? towards(from, ...way) : from;
      if (event.shiftKey) {
        begun ??= from;
        const [[ax, ay], [bx, by]] = [at(begun), at(to)];
        pickBox(told, [[Math.min(ax, bx) - 1, Math.max(ax, bx) + 1], [Math.min(ay, by) - 1, Math.max(ay, by) + 1]]);
        told.onPick();
      } else begun = null;
      reading = to;
      hand = null;
      keyed = true;
      // What's read by the keys is always in view.
      for (const [view, place] of [[across, known.xs[to]], [up, known.ys[to]]] as const) {
        const wide = view.to - view.from;
        if (place < view.from || place > view.to) view.go(place - wide / 2, place + wide / 2, true);
      }
      stage.redraw(1);
      return true;
    },
    stop() {
      detach();
      ends.abort();
      clearTimeout(holding);
      clearTimeout(resting);
      down.stop();
      unhear?.();
      stops.forEach((stop) => stop());
      stage.stop();
      fog.stop();
      known?.square.stop();
      known?.sides.forEach((side) => side.stop());
      across.reach(me);
      up.reach(me);
      card.stop();
      words.clear();
    },
  };
}
