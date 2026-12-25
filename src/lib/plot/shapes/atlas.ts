import { still } from "../../flip.js";
import { between } from "../../steps.js";
import { createCard } from "../card.js";
import type { Crossfilter, Tally } from "../dense/cross.js";
import { teller, type Parts, type Works, RIM } from "../dense/stand.js";
import { settle } from "../flow/flock.js";
import { inksOn, light } from "../flow/legible.js";
import { attachHands, viewKeys, type Spot } from "../hands.js";
import { forcedColors, kindToken, RAMP, rampColor, rampTable, type Ink } from "../ink.js";
import { createLabels, type Label } from "../labels.js";
import { crisp } from "../scale.js";
import { createStage, type Layer } from "../stage.js";
import type { View } from "../view.js";
import { widthOf } from "../widths.js";
import { around, boxOf, edgesAt, evenly, innermost, inside, resampled, ringsOf, touching, type Box, type Point, type Ring } from "./outline.js";
import { createPlane, nextTo } from "./plane.js";

/*
 * The works of an Atlas: places where they are, each a plate let into the page
 * with its edge to the light. How much is in it is its colour, and when that
 * changes it can go out from one place to all the others.
 */

export type AtlasArea = {
  id: string;
  name: string;
  /** Its corners as x, y, x, y, in any measure, with y counted downwards. A list of lists for one with islands or holes. */
  outline: ArrayLike<number> | readonly ArrayLike<number>[];
};
export type AtlasPoint = {
  x: number;
  y: number;
  name: string;
  /** How much it stands for: a disc's area. */
  size?: number;
  /** Which of the `kinds` it is, by its place there. */
  kind?: number;
};

type Pointed = { area: number } | { point: number } | null;
type Shape = { id: string; name: string; rings: readonly Ring[]; box: Box; /** Where its name has most room, and how much. */ middle: Point & { deep: number }; path: Path2D | null; round: Float64Array | null };
export type AtlasMap = { shapes: Shape[]; at: Map<string, number>; box: Box; beside: number[][]; even: { cells: Point[]; size: number } };
/** Everything that can be known of the outlines before anything is drawn. */
export function mapOf(areas: readonly AtlasArea[]): AtlasMap {
  const outlines = areas.map(({ outline }) => ringsOf(outline).filter((ring) => ring.length > 5));
  // One whose outline isn't known is a point in the middle of the rest. Drawn alike it still has its square.
  const { left: from, top: over, right: to, bottom: under } = around(outlines.map(boxOf));
  const [x, y] = [(from + to) / 2, (over + under) / 2];
  const nowhere = [[x, y, x, y, x, y]];
  const shapes = areas.map(({ id, name }, index): Shape => {
    const rings = outlines[index].length ? outlines[index] : nowhere;
    return { id, name, rings, box: boxOf(rings), middle: innermost(rings), path: null, round: null };
  });
  const box = around(shapes.map((shape) => shape.box), 0.012);
  const { columns, rows, cells } = evenly(shapes.map(({ middle }) => middle), box);
  const size = Math.min((box.right - box.left) / columns, (box.bottom - box.top) / rows);
  const [left, top] = [(box.left + box.right - size * columns) / 2, (box.top + box.bottom - size * rows) / 2];
  return { shapes, at: new Map(areas.map(({ id }, index) => [id, index])), box, beside: touching(shapes.map(({ rings }) => rings)), even: { size, cells: cells.map((cell) => ({ x: left + (cell.x + 0.5) * size, y: top + (cell.y + 0.5) * size })) } };
}

export type AtlasOf = {
  map: AtlasMap;
  even: boolean;
  /** A figure for each place, or things of which each is in one. */
  source: { values: ArrayLike<number | null> } | { from: Crossfilter; by: string; /** For each kind of that column, which place it is. null when the column says so itself. */ placed: readonly number[] | null };
  /** How many there could be in each: then it's how many of those. */
  per: ArrayLike<number> | null;
  /** The figure that has the last colour. null for the most there is. */
  most: number | null;
  /** The one that's neither one thing nor the other. */
  middle: number | null;
  points: readonly AtlasPoint[];
  kinds: readonly string[];
  /** Which point somebody has settled on, by its place. */
  marked: number | null;
  picked: readonly string[];
  /** Where a change begins. It goes out from there. */
  origin: Point | null;
  say: (value: number) => string;
  onPick: (ids: string[]) => void;
  onPoint?: (index: number) => void;
  onPass: () => void;
};
export type AtlasFacts =
  | { kind: "area"; id: string; name: string; value: number | null; count: number | null; per: number | null; rank: number; of: number; picked: boolean; /** Those that touch it, and what they come to on average. */ beside: { names: string[]; value: number | null } }
  | { kind: "point"; index: number; name: string; size: number | null; group: number | null; area: string | null };
export type AtlasWorks = Works<AtlasFacts> & { readonly keyed: boolean; readonly views: readonly [View, View]; leave: () => void; /** The place a point is in, by name. */ areaOf: (point: number) => string | null; /** What each place comes to now, and how many. */ figures: () => { values: (number | null)[]; counts: (number | null)[] } };

/** Under the map, for the scale of its colours. */
export const SCALE = 34;
const ROUND = 72;
/** How long a change takes to reach the furthest place, and to happen in one, in seconds. */
const [REACH, TURN] = [0.95, 0.5];
const NAME = "500 12px";
const TINY = "500 11px";
const FIGURE = "400 11px";
const soft = (share: number) => (share <= 0 ? 0 : share >= 1 ? 1 : share * share * (3 - 2 * share));

/** A name of several words as two lines, as even as they come. null when it's one word. */
const inTwo = (name: string): [string, string] | null => {
  const breaks = [...name.matchAll(/ /g)].map(({ index }) => index);
  if (!breaks.length) return null;
  const at = breaks.reduce((best, each) => (Math.abs(each - name.length / 2) < Math.abs(best - name.length / 2) ? each : best));
  return [name.slice(0, at), name.slice(at + 1)];
};

export function createAtlas(parts: Parts, latest: () => AtlasOf): AtlasWorks {
  const { root } = parts;
  const labels = createLabels(parts.words);
  const card = createCard(parts.card);
  const told = teller<AtlasFacts>();
  const plane = createPlane();
  let map: AtlasMap | null = null;
  let size = { width: 0, height: 0 };
  let sun = 0;
  /** What each comes to, as it is, and how many that is. */
  let values: (number | null)[] = [];
  let counts: (number | null)[] = [];
  let most = 1;
  let tally: { of: Crossfilter; by: string; map: AtlasMap; tally: Tally; stop: () => void } | null = null;
  /** Where each is on the ramp, on its way from where it was. */
  let [shade, from, goal, speed] = [new Float64Array(0), new Float64Array(0), new Float64Array(0), new Float64Array(0)];
  let wave: { since: number; late: Float64Array } | null = null;
  /** 0 as they are, 1 all as large as each other. */
  const [form, formTo, forming] = [new Float64Array(1), new Float64Array(1), new Float64Array(1)];
  let [discs, discsTo, discing] = [new Float64Array(0), new Float64Array(0), new Float64Array(0)];
  let quick = true;
  let pointed: Pointed = null;
  let keyed = false;
  let hand: Spot | null = null;
  let table: { of: string; colors: Uint8ClampedArray; words: string[] } | null = null;

  const measure = (ask: AtlasOf) => {
    const { source, per } = ask;
    const many = ask.map.shapes.length;
    if ("from" in source) {
      if (tally?.of !== source.from || tally.by !== source.by || tally.map !== ask.map) {
        tally?.stop();
        const { values: which } = source.from.column(source.by);
        const { placed } = source;
        const places = Uint16Array.from(which, (kind) => {
          const place = placed ? placed[kind] : kind;
          return place >= 0 && place < many ? place : many;
        });
        const kept = source.from.tally({ places, size: many, ignoring: [source.by] });
        const over = source.from.subscribe(() => stage.redraw());
        tally = { of: source.from, by: source.by, map: ask.map, tally: kept, stop: () => { kept.stop(); over(); } };
      }
      counts = Array.from(tally.tally.counts.subarray(0, many));
    } else {
      tally?.stop();
      tally = null;
      counts = Array.from({ length: many }, (_, index) => (Number.isFinite(source.values[index] ?? Number.NaN) ? source.values[index]! : null));
    }
    values = counts.map((count, index) => (count === null ? null : per ? (per[index] > 0 ? count / per[index] : null) : count));
    // While a hand is on a filter the scale stays, or every colour would say something else at every step.
    if (!("from" in source && source.from.held)) {
      const known = values.filter((value) => value !== null);
      most = ask.most ?? (ask.middle === null ? Math.max(0, ...known) : Math.max(0, ...known.map((value) => Math.abs(value - ask.middle!))));
    }
  };
  const shareOf = (value: number | null, middle: number | null) => (value === null ? Number.NaN : middle === null ? between(most > 0 ? value / most : 0, 0, 1) : between(0.5 + (most > 0 ? (value - middle) / most / 2 : 0), 0, 1));

  const aim = (ask: AtlasOf, now: number) => {
    const next = Float64Array.from(values, (value) => shareOf(value, ask.middle) * 100);
    if (next.length !== shade.length) {
      [shade, from, goal, speed] = [next.slice(), next.slice(), next, new Float64Array(next.length)];
      wave = null;
      return;
    }
    if (next.every((each, index) => each === goal[index] || (each !== each && goal[index] !== goal[index]))) return;
    from = shade.slice();
    goal = next;
    next.forEach((each, index) => { if (each !== each || shade[index] !== shade[index]) shade[index] = from[index] = each; });
    const held = "from" in ask.source && ask.source.from.held;
    if (!ask.origin || held || still()) return void (wave = null);
    const far = ask.map.shapes.map(({ middle }) => Math.hypot(middle.x - ask.origin!.x, middle.y - ask.origin!.y));
    const last = Math.max(...far) || 1;
    wave = { since: now, late: Float64Array.from(far, (each) => (each / last) * REACH) };
    speed.fill(0);
  };

  const colors = (ink: Ink, split: boolean) => {
    const of = `${split}|${ink("split-1")}|${ink("split-4")}|${ink("ramp-1")}|${ink("ramp-7")}|${ink("ink")}|${ink("surface")}`;
    if (table?.of === of) return table;
    const list = rampTable(ink, split ? "split" : "ramp");
    const { on } = inksOn(ink);
    return (table = { of, colors: list, words: Array.from({ length: RAMP }, (_, index) => on(light(list.subarray(index * 3, index * 3 + 3)))) });
  };

  const pathOf = (shape: Shape) => {
    if (shape.path) return shape.path;
    const path = new Path2D();
    for (const ring of shape.rings) {
      for (let at = 0; at < ring.length; at += 2) path[at ? "lineTo" : "moveTo"](ring[at], ring[at + 1]);
      path.closePath();
    }
    return (shape.path = path);
  };
  const cellPath = ({ x, y }: Point, wide: number) => {
    const path = new Path2D();
    const half = wide * 0.47;
    path.roundRect(x - half, y - half, half * 2, half * 2, wide * 0.09);
    return path;
  };
  /** Half way from what it is to a square, or however far it has got. */
  const between2 = (shape: Shape, cell: Point, wide: number, share: number) => {
    const largest = shape.rings.reduce((best, ring) => (ring.length && boxArea(ring) > boxArea(best) ? ring : best), shape.rings[0]);
    shape.round ??= resampled(largest, ROUND, shape.middle);
    const half = wide * 0.47;
    const square = (squares ??= resampled([-1, -1, 1, -1, 1, 1, -1, 1], ROUND, { x: 0, y: 0 }));
    const path = new Path2D();
    for (let at = 0; at < ROUND; at += 1) {
      const x = shape.round[at * 2] * (1 - share) + (cell.x + square[at * 2] * half) * share;
      const y = shape.round[at * 2 + 1] * (1 - share) + (cell.y + square[at * 2 + 1] * half) * share;
      path[at ? "lineTo" : "moveTo"](x, y);
    }
    path.closePath();
    return path;
  };
  let squares: Float64Array | null = null;
  const boxArea = (ring: Ring) => {
    const { left, right, top, bottom } = boxOf([ring]);
    return (right - left) * (bottom - top);
  };
  let drawn: Path2D[] = [];

  const middleOf = (index: number): Point => {
    const { middle } = map!.shapes[index];
    const cell = map!.even.cells[index];
    return { x: middle.x + (cell.x - middle.x) * form[0], y: middle.y + (cell.y - middle.y) * form[0] };
  };
  const plot = () => ({ left: 0, top: 0, width: size.width, height: size.height });
  const discOf = ({ size: much }: AtlasPoint, largest: number) => (much === undefined ? 4 : Math.max(much > 0 ? 2.25 : 0, Math.sqrt(much / largest) * Math.min(15, 6 + size.width / 70)));

  const base = (layer: Layer, elapsed: number, now: number) => {
    const ask = latest();
    const { context, ratio, ink } = layer;
    size = { width: layer.width - RIM * 2, height: layer.height - RIM * 2 - SCALE };
    if (map !== ask.map) {
      map = ask.map;
      quick = true;
    }
    plane.fit(map.box, size.width, size.height);
    root.toggleAttribute("data-awake", true);
    measure(ask);
    aim(ask, now);
    formTo[0] = Number(ask.even);
    const largest = ask.points.reduce((top, { size: much = 0 }) => Math.max(top, much), 0) || 1;
    discsTo = Float64Array.from(ask.points, (point) => discOf(point, largest));
    if (discs.length !== discsTo.length) [discs, discing] = [discsTo.slice(), new Float64Array(discsTo.length)];
    let moving = false;
    if (quick || still()) {
      shade.set(goal);
      form.set(formTo);
      discs.set(discsTo);
      [speed, forming, discing].forEach((each) => each.fill(0));
      wave = null;
    } else {
      if (wave) {
        const since = (now - wave.since) / 1000;
        for (let index = 0; index < shade.length; index += 1) shade[index] = from[index] + (goal[index] - from[index]) * soft((since - wave.late[index]) / TURN);
        if (since < REACH + TURN) moving = true;
        else wave = null;
      } else moving = settle(shade, goal, speed, elapsed, "from" in ask.source && ask.source.from.held ? 0.12 : 0.42, 0.1);
      moving = settle(form, formTo, forming, elapsed, 0.62, 0.001) || moving;
      moving = settle(discs, discsTo, discing, elapsed, 0.42, 0.05) || moving;
    }
    quick = false;

    const split = ask.middle !== null;
    const palette = colors(ink, split);
    const plain = forcedColors();
    const { shapes, even } = map;
    const share = form[0];
    const [left, top, scale] = [plane.toX(0), plane.toY(0), plane.scale];
    const [px, dark] = [1 / scale, light(ink.rgb("surface")) < 0.2];
    if (!moving) sun = Number(getComputedStyle(root).getPropertyValue("--bisel-sun")) || 0;
    context.translate(crisp(RIM, ratio), crisp(RIM, ratio));
    context.save();
    context.beginPath();
    context.rect(-RIM, -RIM, size.width + RIM * 2, size.height + RIM * 2);
    context.clip();
    context.translate(left, top);
    context.scale(scale, scale);
    context.lineJoin = "round";
    const seen = shapes.map(({ box }) => {
      if (share > 0) return true;
      return left + box.right * scale > -RIM && left + box.left * scale < size.width + RIM && top + box.bottom * scale > -RIM && top + box.top * scale < size.height + RIM;
    });
    drawn = shapes.map((shape, index) => (share === 0 ? pathOf(shape) : share === 1 ? cellPath(even.cells[index], even.size) : between2(shape, even.cells[index], even.size, share)));
    // All of them lie on the page as one thing, and throw one shadow.
    if (!plain) {
      const all = new Path2D();
      drawn.forEach((path, index) => seen[index] && all.addPath(path));
      context.save();
      context.shadowColor = `rgb(0 0 0 / ${dark ? 0.5 : 0.16})`;
      context.shadowBlur = 7 * ratio;
      context.shadowOffsetY = 2.5 * ratio;
      context.shadowOffsetX = -sun * 3 * ratio;
      context.fillStyle = ink("surface");
      context.fill(all, "nonzero");
      context.restore();
    }
    const cut = shapes.length <= 160 || !(moving || plane.x.moving);
    const chosen = new Set(ask.picked);
    shapes.forEach((shape, index) => {
      if (!seen[index]) return;
      const path = drawn[index];
      const at = shade[index];
      const unknown = at !== at;
      const back = chosen.size > 0 && !chosen.has(shape.id);
      context.globalAlpha = 1;
      context.fillStyle = ink("surface");
      context.fill(path, "evenodd");
      context.globalAlpha = (unknown ? 0.08 : 1) * (back ? 0.42 : 1);
      context.fillStyle = unknown ? ink("ink") : rampColor(palette.colors, at / 100);
      context.fill(path, "evenodd");
      if (cut && !plain) {
        // The cut along its edge: bright where it faces the sun, and dark on the other side. Only what's inside shows, so it's never wider than its place.
        context.save();
        context.clip(path, "evenodd");
        context.lineWidth = 2.2 * px;
        for (const [way, color, strength] of [[1, "#fff", dark ? 0.2 : 0.62], [-1, "#000", dark ? 0.42 : 0.17]] as const) {
          context.save();
          context.translate(-sun * way * px * 0.9, way * px * 0.9);
          context.globalAlpha = strength * (back ? 0.6 : 1);
          context.strokeStyle = color;
          context.stroke(path);
          context.restore();
        }
        context.restore();
      }
      context.globalAlpha = 1;
      context.lineWidth = (plain ? 1 : 1.25) * px;
      context.strokeStyle = plain ? ink("ink") : ink("surface");
      context.stroke(path);
    });
    // What's been picked stands over what's beside it.
    shapes.forEach(({ id }, index) => {
      if (!chosen.has(id) || !seen[index]) return;
      context.globalAlpha = 1;
      for (const [color, width] of [["surface", 5], ["ink", 2]] as const) {
        context.strokeStyle = ink(color);
        context.lineWidth = width * px;
        context.stroke(drawn[index]);
      }
    });
    context.restore();

    // Points are where they are, and in a map of squares nothing is.
    if (share < 1) {
      const order = ask.points.map((_, index) => index).sort((one, other) => discs[other] - discs[one]);
      const grown = Math.min(1.8, Math.sqrt(scaled()));
      for (const index of order) {
        const point = ask.points[index];
        const [x, y, r] = [plane.toX(point.x), plane.toY(point.y), discs[index] * grown];
        if (r < 0.4 || x < -r || y < -r || x > size.width + r || y > size.height + r) continue;
        const mine = index === ask.marked;
        context.globalAlpha = (1 - share) * (ask.marked !== null && !mine ? 0.5 : 1);
        context.beginPath();
        context.arc(x, y, r + 1.5, 0, Math.PI * 2);
        context.fillStyle = ink("surface");
        context.fill();
        context.beginPath();
        context.arc(x, y, r, 0, Math.PI * 2);
        context.fillStyle = ink(point.kind === undefined ? "ink-2" : kindToken(point.kind));
        context.fill();
        if (mine) {
          context.lineWidth = 2;
          context.strokeStyle = ink("ink");
          context.beginPath();
          context.arc(x, y, r + 4, 0, Math.PI * 2);
          context.stroke();
        }
      }
    }
    context.globalAlpha = 1;
    key(layer, palette.colors);
    write(ask, palette.words, moving);
    stage.redraw(1);
    return moving;
  };
  /** How much closer than all of it. */
  const scaled = () => (plane.x.whole[1] - plane.x.whole[0]) / (plane.x.to - plane.x.from || 1);

  /** The scale of the colours, under the map. */
  const keyWidth = () => Math.min(180, size.width * 0.42);
  const key = ({ context, ratio }: Layer, list: Uint8ClampedArray) => {
    const [wide, y] = [keyWidth(), size.height + 20];
    const steps = Math.round(wide * ratio);
    for (let step = 0; step < steps; step += 1) {
      context.fillStyle = rampColor(list, step / (steps - 1));
      context.fillRect(step / ratio, y, 1.5 / ratio, 6);
    }
  };
  /** And where on it the one that's read is. */
  const mark = ({ context, ink }: Layer, share: number) => {
    const [x, y] = [share * keyWidth(), size.height + 20];
    context.fillStyle = ink("surface");
    context.fillRect(x - 2, y - 3, 4, 12);
    context.fillStyle = ink("ink");
    context.fillRect(x - 1, y - 3, 2, 12);
  };

  const write = (ask: AtlasOf, words: string[], moving: boolean) => {
    const { shapes, even } = map!;
    const said: Label[] = [];
    const family = stage.ink.family;
    const chosen = new Set(ask.picked);
    const boxes: [number, number, number, number][] = [];
    // A name has to be clear of every point: those are what's looked for.
    if (form[0] < 0.5) ask.points.forEach((point, index) => {
      const r = discs[index] + 1.5;
      if (r > 4) boxes.push([plane.toX(point.x) - r, plane.toY(point.y) - r, plane.toX(point.x) + r, plane.toY(point.y) + r]);
    });
    const lone = ask.marked === null ? null : ask.points[ask.marked];
    if (lone && form[0] < 0.5) {
      const [x, y, r] = [plane.toX(lone.x), plane.toY(lone.y), discs[ask.marked!]];
      const wide = widthOf(`${NAME} ${family}`, lone.name) + 8;
      const before = x + r + 8 + wide > size.width;
      if (x > 0 && x < size.width && y > 0 && y < size.height) {
        said.push({ key: "marked", text: lone.name, x: before ? x - r - 8 : x + r + 8, y: y - 8, align: before ? "end" : "start", kind: "name" });
        boxes.push([before ? x - r - 8 - wide : x + r + 4, y - 11, before ? x : x + r + 8 + wide, y + 11]);
      }
    }
    const order = shapes.map((_, index) => index).sort((one, other) => Number(chosen.has(shapes[other].id)) - Number(chosen.has(shapes[one].id)) || shapes[other].middle.deep - shapes[one].middle.deep);
    for (const index of order) {
      const { id, name, rings } = shapes[index];
      const at = middleOf(index);
      let [x, y] = [plane.toX(at.x), plane.toY(at.y)];
      if (x < 0 || y < 0 || x > size.width || y > size.height) continue;
      /** How far the edges are before and after the middle, for words so far down from it. */
      const sidesOf = (down: number) => {
        const [[a, b], [c, d]] = [down - 5, down + 5].map((by) => edgesAt(rings, at.x, at.y + by / plane.scale));
        return [Math.min(a, c) * plane.scale, Math.min(b, d) * plane.scale];
      };
      /** How wide words may be so far down from the middle, their top and their feet included. */
      const roomFor = (down: number) => (form[0] > 0.5 ? even.size * 0.9 * plane.scale : 2 * Math.min(...sidesOf(down))) - 8;
      const deep = (form[0] > 0.5 ? even.size * 0.47 : shapes[index].middle.deep) * plane.scale;
      const value = values[index];
      const figure = value === null || deep < 19 ? "" : ask.say(value);
      const full = widthOf(`${NAME} ${family}`, name);
      // Two lines, or its name alone, or that a little smaller.
      const two = figure && full <= roomFor(-7) && widthOf(`${FIGURE} ${family}`, figure) <= roomFor(9);
      const small = !two && full > roomFor(0);
      const single = small ? widthOf(`${TINY} ${family}`, name) : full;
      // Too long for one line, and it's two words: one under the other.
      const halves = small && single > roomFor(0) ? inTwo(name) : null;
      const wide = halves ? Math.max(...halves.map((word) => widthOf(`${TINY} ${family}`, word))) : single;
      const tall = two ? 15 : halves ? 14 : small ? 7 : 8;
      if (small && wide > (halves ? Math.min(roomFor(-7), roomFor(7)) : roomFor(0))) {
        if (halves || form[0] > 0) continue;
        // Off the middle, where the place is wider: a little to the side is better than nameless.
        const down = [0, -7, 7, -14, 14].find((by) => sidesOf(by)[0] + sidesOf(by)[1] - 8 >= wide);
        if (down === undefined) continue;
        const [before, after] = sidesOf(down);
        x += (after - before) / 2;
        y += down;
      }
      // Beside a point rather than under it, a little up or down if that's enough.
      const spot = [0, -14, 14, -24, 24].map((by) => y + by).find((top) => Math.abs(top - y) <= Math.max(0, deep - tall) && boxes.every(([l, t, r, b]) => x + wide / 2 + 2 < l || x - wide / 2 - 2 > r || top + tall < t || top - tall > b));
      if (spot === undefined) continue;
      boxes.push([x - wide / 2, spot - tall, x + wide / 2, spot + tall]);
      const share = shade[index];
      const back = chosen.size > 0 && !chosen.has(id);
      said.push({ key: `a${id}`, text: halves ? halves.join("\n") : name, after: two ? figure : "", x, y: spot - tall, align: "middle", kind: small ? "tile tiny" : "tile small", color: back || share !== share ? "var(--bisel-ink)" : words[Math.round((between(share, 0, 100) / 100) * (RAMP - 1))] });
    }
    const y = size.height + 1;
    const [low, high] = ask.middle === null ? [0, most] : [ask.middle - most, ask.middle + most];
    said.push({ key: "low", text: ask.say(low), x: 0, y, align: "start", kind: "tick" }, { key: "high", text: ask.say(high), x: keyWidth(), y, align: "end", kind: "tick" });
    labels.set(said, moving || plane.x.moving || still());
  };

  const areaOf = ({ x, y }: Point) => latest().map.shapes.find(({ box, rings }) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom && inside(rings, x, y))?.name ?? null;
  const factsOf = (ask: AtlasOf): AtlasFacts | null => {
    if (!pointed || !map) return null;
    if ("point" in pointed) {
      const point = ask.points[pointed.point];
      if (!point) return null;
      return { kind: "point", index: pointed.point, name: point.name, size: point.size ?? null, group: point.kind ?? null, area: areaOf(point) };
    }
    const shape = map.shapes[pointed.area];
    if (!shape) return null;
    const value = values[pointed.area];
    const known = map.beside[pointed.area].filter((index) => values[index] !== null);
    return {
      kind: "area", id: shape.id, name: shape.name, value,
      count: ask.per ? counts[pointed.area] : null, per: ask.per ? ask.per[pointed.area] : null,
      rank: value === null ? 0 : 1 + values.filter((each) => each !== null && each > value).length,
      of: values.filter((each) => each !== null).length,
      picked: ask.picked.includes(shape.id),
      beside: { names: map.beside[pointed.area].map((index) => map!.shapes[index].name), value: known.length ? known.reduce((sum, index) => sum + values[index]!, 0) / known.length : null },
    };
  };

  const over = (layer: Layer) => {
    const ask = latest();
    const { context, ratio, ink } = layer;
    const facts = factsOf(ask);
    told.say(facts);
    if (!facts || !pointed || !map) return card.hide();
    context.translate(crisp(RIM, ratio), crisp(RIM, ratio));
    const halo = (draw: () => void, px = 1) => {
      for (const [color, width] of [["surface", 4.5], [keyed ? "focus" : "ink", 2]] as const) {
        context.strokeStyle = ink(color);
        context.lineWidth = width * px;
        context.beginPath();
        draw();
      }
    };
    let [x, y, r] = [0, 0, 0];
    if ("point" in pointed) {
      const point = ask.points[pointed.point];
      [x, y, r] = [plane.toX(point.x), plane.toY(point.y), discs[pointed.point] * Math.min(1.8, Math.sqrt(scaled()))];
      halo(() => {
        context.arc(x, y, r + 2.5, 0, Math.PI * 2);
        context.stroke();
      });
    } else {
      const { area } = pointed;
      const at = middleOf(area);
      [x, y, r] = [plane.toX(at.x), plane.toY(at.y), 10];
      context.save();
      context.beginPath();
      context.rect(-RIM, -RIM, size.width + RIM * 2, size.height + RIM * 2);
      context.clip();
      context.translate(plane.toX(0), plane.toY(0));
      context.scale(plane.scale, plane.scale);
      context.lineJoin = "round";
      halo(() => drawn[area] && context.stroke(drawn[area]), 1 / plane.scale);
      context.restore();
      if (shade[area] === shade[area]) mark(layer, shade[area] / 100);
    }
    const all = { width: size.width, height: size.height };
    if (hand && !keyed) return card.place({ from: hand.x, y: hand.y, finger: hand.touch ? hand : null, ...all });
    card.place({ from: x - r, to: x + r, ...all, busy: () => [y - r, y + r] });
  };

  /* ---- In the hand ---- */

  const hit = ({ x, y, touch }: Spot): Pointed => {
    if (!map || x < 0 || y < 0 || x > size.width || y > size.height) return null;
    const { points, onPoint } = latest();
    if (form[0] < 0.5) {
      let [best, near] = [-1, touch ? 18 : 7];
      const grown = Math.min(1.8, Math.sqrt(scaled()));
      points.forEach((point, index) => {
        if (discs[index] < 0.4) return;
        // From its edge, so a small one beside a large one can still be had.
        const far = Math.hypot(plane.toX(point.x) - x, plane.toY(point.y) - y) - discs[index] * grown;
        if (far < near && (onPoint || far < 3)) [best, near] = [index, far];
      });
      if (best >= 0) return { point: best };
    }
    const [mx, my] = [plane.backX(x), plane.backY(y)];
    if (form[0] > 0.5) {
      const half = map.even.size / 2;
      const area = map.even.cells.findIndex((cell) => Math.abs(cell.x - mx) < half && Math.abs(cell.y - my) < half);
      return area < 0 ? null : { area };
    }
    const area = map.shapes.findIndex(({ box, rings }) => mx >= box.left && mx <= box.right && my >= box.top && my <= box.bottom && inside(rings, mx, my));
    return area < 0 ? null : { area };
  };
  const press = () => {
    const ask = latest();
    if (!pointed || !map) return;
    if ("point" in pointed) return ask.onPoint?.(pointed.point);
    const { id } = map.shapes[pointed.area];
    ask.onPick(ask.picked.includes(id) ? ask.picked.filter((each) => each !== id) : [...ask.picked, id]);
  };
  const same = (one: Pointed, other: Pointed) => JSON.stringify(one) === JSON.stringify(other);

  const stage = createStage(parts.picture, [base, over], { sharp: 3, onSize: () => void (quick = true) });
  let touched: Pointed = null;
  const detach = attachHands(root, {
    x: plane.x,
    y: plane.y,
    plot,
    drag: () => (plane.x.isWhole && plane.y.isWhole ? "read" : "move"),
    onRead(spot) {
      if (!spot && keyed) return;
      hand = spot;
      keyed = false;
      pointed = spot && hit(spot);
      root.style.cursor = pointed && ("area" in pointed || latest().onPoint) ? "pointer" : "";
      stage.redraw(1);
    },
    onTap(spot) {
      const now = hit(spot);
      // A finger reads first. The same one touched again is meant.
      const again = !spot.touch || same(now, touched);
      touched = again ? null : now;
      if (!again) return;
      pointed = now;
      press();
    },
    onPass: () => latest().onPass(),
  });
  const stops = [plane.x, plane.y].map((view) => view.subscribe(() => stage.redraw()));

  return {
    views: [plane.x, plane.y],
    get facts() { return told.facts; },
    get keyed() { return keyed; },
    areaOf: (index) => {
      const point = latest().points[index];
      return point ? areaOf(point) : null;
    },
    figures() {
      measure(latest());
      return { values: [...values], counts: [...counts] };
    },
    subscribe: told.subscribe,
    redraw(anew = false) {
      if (anew) quick = true;
      stage.redraw();
    },
    leave() {
      if (!keyed) return;
      keyed = false;
      pointed = null;
      stage.redraw(1);
    },
    key(event) {
      if (!map || event.ctrlKey || event.metaKey || event.altKey) return false;
      const ask = latest();
      const took = () => {
        event.preventDefault();
        event.stopPropagation();
        return true;
      };
      const show = (next: NonNullable<Pointed>) => {
        keyed = true;
        hand = null;
        pointed = next;
        // What's read is brought into view.
        const at = "area" in next ? middleOf(next.area) : ask.points[next.point];
        const [x, y] = [plane.toX(at.x), plane.toY(at.y)];
        if (x < 0 || y < 0 || x > size.width || y > size.height) {
          plane.x.pan(at.x - (plane.x.from + plane.x.to) / 2);
          plane.y.pan(-at.y - (plane.y.from + plane.y.to) / 2);
        }
        stage.redraw(1);
        return took();
      };
      const middles = map.shapes.map((_, at) => ({ at, ...middleOf(at) }));
      const ranked = () => middles.map(({ at }) => at).filter((at) => values[at] !== null).sort((one, other) => values[other]! - values[one]!);
      if (event.key === "Escape") {
        if (ask.picked.length) ask.onPick(ask.picked.slice(0, -1));
        else if (pointed) {
          pointed = null;
          stage.redraw(1);
        } else return false;
        return took();
      }
      if (event.key === "Enter" || event.key === " ") {
        if (!pointed) return false;
        keyed = true;
        press();
        return took();
      }
      if (event.key === "Home" || event.key === "End") {
        const at = ranked().at(event.key === "Home" ? 0 : -1);
        return at === undefined ? false : show({ area: at });
      }
      if (event.key.toLowerCase() === "n" && ask.points.length && form[0] < 0.5) {
        const order = ask.points.map((_, index) => index).filter((index) => discsTo[index] > 0.4).sort((one, other) => (ask.points[other].size ?? 0) - (ask.points[one].size ?? 0) || one - other);
        if (!order.length) return false;
        const now = pointed && "point" in pointed ? order.indexOf(pointed.point) : -1;
        return show({ point: order[(now + (event.shiftKey ? -1 : 1) + order.length + Number(now < 0 && event.shiftKey)) % order.length] });
      }
      const about = pointed && ("area" in pointed ? middleOf(pointed.area) : ask.points[pointed.point]);
      if (viewKeys(event, plane.x, about?.x)) {
        viewKeys(event, plane.y, about ? -about.y : undefined);
        return true;
      }
      if (!event.key.startsWith("Arrow")) return false;
      if (!pointed) {
        const first = ranked()[0] ?? 0;
        return map.shapes.length ? show({ area: first }) : false;
      }
      const here = "area" in pointed ? middleOf(pointed.area) : ask.points[pointed.point];
      const near = "area" in pointed ? new Set(map.beside[pointed.area]) : null;
      // To one it touches, if there's one that way.
      const [touch, any] = [near ? nextTo(here, middles.filter(({ at }) => near.has(at)), event.key) : -1, nextTo(here, middles.filter(({ at }) => !(pointed && "area" in pointed && pointed.area === at)), event.key)];
      const next = touch >= 0 && form[0] < 0.5 ? touch : any;
      return next >= 0 ? show({ area: next }) : took();
    },
    stop() {
      detach();
      stops.forEach((stop) => stop());
      tally?.stop();
      stage.stop();
      card.stop();
      labels.clear();
    },
  };
}
