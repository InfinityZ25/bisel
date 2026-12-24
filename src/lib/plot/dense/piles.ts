import { between } from "../../steps.js";
import { createCard } from "../card.js";
import { hairline } from "../draw.js";
import { createFit } from "../fit.js";
import { attachHands, viewKeys, type Spot } from "../hands.js";
import { forcedColors } from "../ink.js";
import { askWrite } from "../frame.js";
import { reword } from "../../reword.js";
import { createLabels, type Label } from "../labels.js";
import { crisp, decimalsOf, linear, roundTicks, type Scale } from "../scale.js";
import { createStage, type Layer } from "../stage.js";
import type { Range, View } from "../view.js";
import { widthOf } from "../widths.js";

import { cursorOf, fade, grip, takeHold, waysAt, type Hold } from "./brush.js";
import type { Crossfilter, Tally } from "./cross.js";
import { barsOf, boxOf, curveOf, goodWidth, spreadOfCounts, widthsFor, type Bars, type Spread } from "./spread.js";
import { alongLabels, createGlide, gutterFor, lastDown, LETTER, NARROW, RIM, teller, ticksBy, type Glide, type Parts, type Works } from "./stand.js";

/*
 * The works of a chart of how figures are spread: bars, curves or boxes, for one
 * group or twenty under one another on the same scale.
 */

export type Form = "bars" | "ridges" | "boxes";
type Own = Spread & { sorted?: Float64Array };
export type PilesOf = {
  /** The figures themselves, or where to have them counted. */
  source: { own: readonly Own[] } | { from: Crossfilter; column: string; by: string | null };
  names: readonly string[];
  form: Form;
  /** Two of them, one over the other. */
  together: boolean;
  /** How wide a bar is. Without it, as wide as is good. */
  width: number | null;
  widths: readonly number[] | null;
  picked: { from: number; to: number } | null;
  say: (value: number) => string;
  sayTick: (value: number, decimals: number) => string;
  sayShare: (share: number, decimals?: number) => string;
  quarterUnder: (value: string) => string;
  halfUnder: (value: string) => string;
  /** The same where there's room for a word: "Half 4:12". */
  halfShort: string;
  quarterOver: (value: string) => string;
  half: string;
  /** What the picked stretch is, over the shares beside the rows. */
  sayStretch: (from: number, to: number) => string;
  someOf: (some: number, all: number) => string;
  /** So many that lie further than what's shown. */
  beyond: (count: number, value: string) => string;
  onPick: (picked: { from: number; to: number } | null) => void;
  onWidth: (width: number) => void;
  onPass: () => void;
};
export type PileRow = { index: number; count: number; share: number; /** How many are lower, as a share. */ under: number; middle: number };
export type PileFacts = { kind: "at" | "stretch"; from: number; to: number; rows: PileRow[]; /** The row under the hand. */ focus: number };

export type PilesWorks = Works<PileFacts> & {
  /** Whether it's the keys that are reading. */
  readonly keyed: boolean;
  /** Nobody is reading any more. */
  leave: () => void;
  /** Every bar as it's drawn, a row for each group, and how many each group has. */
  bins: () => { start: number; width: number; counts: ArrayLike<number>[]; all: number[] };
};

const LANE = 17;
/** Less than this and the figures of the scale stand among the bars. */
const SLIM = 200;
const TICKS = 22;
/** The words over a row, where there's no room beside it. */
const LINE = 21;
/** Dots enough to be a cloud. More are only slower. */
const DOTS = 9000;

export const rowsOf = (told: { names: readonly string[]; together: boolean; form: Form }) => (told.names.length > 1 && !(told.together && told.form === "bars") ? told.names.length : 1);
/** What stands round the plot: quarters over it when it's one, a heading when it's rows. */
export const topOf = (rows: number) => (rows > 1 ? 20 : LANE * 2 + 6);
export const bottomOf = (form: Form, pulled: boolean) => TICKS + (pulled && form === "bars" ? 26 : 0);
/** Where there's something to see of a spread: without the last of a long tail, which is still there to go to. */
export function worthSeeing(spreads: readonly Spread[], width: number): [whole: Range, start: Range] {
  const known = spreads.filter(({ count }) => count);
  if (!known.length) return [[0, 1], [0, 1]];
  const [low, high] = [Math.min(...known.map((each) => each.low)), Math.max(...known.map((each) => each.high))];
  const edge = (value: number, way: "floor" | "ceil") => Number((Math[way](value / width + (way === "floor" ? 1e-9 : -1e-9)) * width).toPrecision(12));
  // All of them the same: one bar with room on both sides, or it would fill the plot and look like a lot.
  if (high === low) {
    const alone: Range = [edge(low - 5 * width, "floor"), edge(low + 5 * width, "floor") + width];
    return [alone, alone];
  }
  const whole: Range = [edge(low, "floor"), Math.max(edge(high, "ceil"), edge(low, "floor") + width)];
  const [near, far] = [Math.min(...known.map((each) => each.at(0.002))), Math.max(...known.map((each) => each.at(0.996)))];
  const main = far - near;
  return [whole, [near - low > main * 0.6 ? edge(near, "floor") : whole[0], high - far > main * 0.6 ? edge(far, "ceil") : whole[1]]];
}

export function createPiles(parts: Parts & { pull: HTMLElement | null }, latest: () => PilesOf, view: View): PilesWorks {
  const { root, picture, frame, pull } = parts;
  const me = {};
  const facts = teller<PileFacts>();
  const words = createLabels(parts.words);
  const card = createCard(parts.card);
  const fit = createFit();
  const forms = createGlide(0.06);
  let quick = true;
  let plot = { left: 0, top: 0, width: 0, height: 0 };
  let x: Scale = linear(0, 1, 0, 1);
  let rows = 1;
  let narrow = false;
  let row = 0;
  let spreads: Own[] = [];
  let wholes: Spread[] | null = null;
  let width = 1;
  let widths: readonly number[] = [1];
  let bars: { shape: Bars; glide: Glide; all: number }[] = [];
  let reading: { at: number; row: number } | null = null;
  let keyed = false;
  let hand: Spot | null = null;
  /** Where a stretch picked with the keys was begun. */
  let begun: number | null = null;
  const down = lastDown(root);
  /** What was shown at the start, which may not be all of it. */
  let begunAt: readonly [number, number] | null = null;
  let hold: Hold | null = null;
  let doing = false;
  let stretch: { from: number; to: number } | null = null;

  // Counted by a crossfilter, in steps narrow enough for any bar.
  let tally: { of: object; key: string; tally: Tally; from: number; step: number; size: number; edition: number; now: Own[] } | null = null;
  const counted = (source: Extract<PilesOf["source"], { from: Crossfilter }>, groups: number) => {
    const { from: things, column, by } = source;
    const key = `${column}|${by}`;
    if (tally?.of !== things || tally.key !== key) {
      tally?.tally.stop();
      const { values, low, high } = things.column(column);
      const step = 10 ** Math.floor(Math.log10((high - low || 1) / 400));
      const from = Math.floor(low / step + 1e-9) * step;
      const size = Math.floor((high - from) / step + 1e-9) + 1;
      const kinds = by === null ? null : things.column(by).values;
      const places = new Uint16Array(things.count);
      for (let index = 0; index < places.length; index += 1) {
        const value = values[index];
        const place = Math.floor((value - from) / step + 1e-6) + (kinds ? kinds[index] * size : 0);
        places[index] = value === value && place < size * groups ? place : size * groups;
      }
      tally = { of: things, key, tally: things.tally({ places, size: size * groups, ignoring: [column] }), from, step, size, edition: -1, now: [] };
      wholes = null;
    }
    const { tally: kept, from, step, size } = tally;
    const spread = (counts: Int32Array) => Array.from({ length: groups }, (_, group) => spreadOfCounts(groups > 1 ? counts.subarray(group * size, (group + 1) * size) : counts, from, step, size));
    wholes ??= spread(kept.whole.counts);
    if (tally.edition !== kept.edition) Object.assign(tally, { edition: kept.edition, now: spread(kept.counts) });
    return tally.now;
  };
  const gather = (told: PilesOf) => {
    if ("own" in told.source) {
      tally?.tally.stop();
      tally = wholes = null;
      spreads = [...told.source.own];
    } else spreads = counted(told.source, told.names.length);
    const all = wholes ?? spreads;
    const [low, high] = [Math.min(...all.map((each) => (each.count ? each.low : Infinity))), Math.max(...all.map((each) => (each.count ? each.high : -Infinity)))];
    const span = high > low ? high - low : 0;
    widths = told.widths?.length ? told.widths : widthsFor(span, tally?.step);
    width = told.width ?? goodWidth(all, widths, between(plot.width / 4, 30, 160));
    const [whole, start] = worthSeeing(all, width);
    view.reach(me, whole, width * 4);
    // A few that are far out would leave no room for the rest. They're counted at that end, and one step further away.
    if (!begunAt && whole[1] > whole[0] && all.some(({ count }) => count)) {
      begunAt = start;
      if (start[0] !== whole[0] || start[1] !== whole[1]) view.go(start[0], start[1], true);
    }
  };

  const heightOf = (index: number) => plot.height - (rows - 1 - (rows > 1 ? index : 0)) * row;
  /** What a density is in pixels. */
  let per = 0;

  const drawBars = (layer: Layer, index: number, strength: number, told: PilesOf) => {
    const { context, ink, ratio } = layer;
    const { shape, glide } = bars[index];
    const [foot, single] = [heightOf(index), rows === 1 && spreads.length === 1];
    const wide = Math.abs(x(shape.width) - x(0));
    const gap = wide >= 5 ? 1 : wide >= 3 ? 1 / ratio : 0;
    const corner = wide >= 9 ? 2.5 : wide >= 5 ? 1.5 : 0;
    const first = Math.max(0, Math.floor((x.back(-2) - shape.from) / shape.width));
    const last = Math.min(shape.counts.length, Math.ceil((x.back(plot.width + 2) - shape.from) / shape.width));
    const box = single && !tally && !told.picked && spreads[0].count > 8 ? boxOf(spreads[0]) : null;
    const path = (heights: ArrayLike<number>, inset: number) => {
      const made = new Path2D();
      for (let at = first; at < last; at += 1) {
        const tall = heights[at] * per;
        if (!(tall > 0)) continue;
        const [left, right] = [crisp(x(shape.from + at * shape.width) + inset, ratio), crisp(x(shape.from + (at + 1) * shape.width) - inset, ratio)];
        // Even a single one is seen.
        const top = crisp(foot - Math.max(tall, 1), ratio);
        if (corner && foot - top > corner) made.roundRect(left, top, right - left, foot - top, [corner, corner, 0, 0]);
        else made.rect(left, top, Math.max(1 / ratio, right - left), foot - top);
      }
      return made;
    };
    if (wholes) {
      // What there would be without the other filters, as a share too: so it's the shape that's compared.
      const all = barsOf(wholes[index], width, shape.from, shape.from + shape.counts.length * shape.width);
      context.globalAlpha = 0.22 * strength;
      context.fillStyle = ink("chart-2");
      const share = Float64Array.from(all.counts, (count) => count / wholes![index].count / all.width);
      if (wholes[index].count !== spreads[index].count) context.fill(path(share, 0));
    }
    const color = ink(told.together && index ? "kind-2" : "kind-1");
    const made = path(glide.now, gap / 2);
    if (told.together && rows === 1 && index) {
      // The second is drawn as its outline, so both can be seen where they're over each other.
      context.globalAlpha = 0.16 * strength;
      context.fillStyle = color;
      context.fill(made);
      context.globalAlpha = strength;
      context.strokeStyle = color;
      context.lineWidth = 2;
      context.lineJoin = "round";
      if (forcedColors()) context.setLineDash([5, 3]);
      context.beginPath();
      let before = foot;
      for (let at = first; at < last; at += 1) {
        const top = foot - glide.now[at] * per;
        const left = x(shape.from + at * shape.width);
        if (at === first) context.moveTo(left, foot);
        if (Math.abs(top - before) > 0.1) {
          context.lineTo(left, before);
          context.lineTo(left, top);
        }
        before = top;
        if (at === last - 1) {
          context.lineTo(x(shape.from + last * shape.width), top);
          context.lineTo(x(shape.from + last * shape.width), foot);
        }
      }
      context.stroke();
      context.setLineDash([]);
    } else {
      context.fillStyle = color;
      if (box && !forcedColors()) {
        // The middle half of them in full, and the quarter on either side a little back.
        context.globalAlpha = 0.5 * strength;
        context.fill(made);
        context.save();
        context.beginPath();
        context.rect(x(box.quarter), -RIM, x(box.three) - x(box.quarter), foot + RIM);
        context.clip();
        context.globalAlpha = strength;
        context.fill(made);
        context.restore();
      } else {
        context.globalAlpha = strength * (told.together && rows === 1 ? 0.55 : 1);
        context.fill(made);
      }
    }
    context.globalAlpha = 1;
  };

  const PLACES = 221;
  let curves: Float64Array[] = [];
  const crest = createFit();
  /** What a density of the curves is in pixels: the highest goes over the row above it. */
  let rise = 0;
  const drawRidge = (layer: Layer, index: number, strength: number) => {
    const { context, ink } = layer;
    const foot = heightOf(index);
    const [from, to] = [view.from, view.to];
    const curve = curves[index];
    const line = new Path2D();
    const at = (place: number) => (place / (PLACES - 1)) * plot.width;
    let [first, last] = [-1, -1];
    for (let place = 0; place < PLACES; place += 1) {
      if (!curve[place]) continue;
      if (first < 0) line.moveTo(at((first = place)), foot - curve[place] * rise * strength);
      else line.lineTo(at(place), foot - curve[place] * rise * strength);
      last = place;
    }
    if (first < 0) return;
    // Where the figures stop, so does the curve, and there's no line down from there.
    const area = new Path2D(line);
    area.lineTo(at(last), foot);
    area.lineTo(at(first), foot);
    area.closePath();
    // What's behind it stops where it begins.
    fade(layer, 0.86 * strength, () => context.fill(area));
    context.fillStyle = ink("kind-1");
    context.globalAlpha = (reading?.row === index ? 0.34 : 0.2) * strength;
    context.fill(area);
    context.globalAlpha = strength;
    context.strokeStyle = ink("kind-1");
    context.lineWidth = 1.5;
    context.lineJoin = "round";
    context.stroke(line);
    const middle = spreads[index].at(0.5);
    const near = curve[Math.round(((middle - from) / (to - from)) * (PLACES - 1))];
    if (near) hairline(layer, "down", x(middle), foot - near * rise * strength, foot, ink("kind-1"), 1.5);
    context.globalAlpha = 1;
  };

  const drawBox = (layer: Layer, index: number, strength: number) => {
    const { context, ink, ratio } = layer;
    const spread = spreads[index];
    if (!spread.count) return;
    const free = narrow && rows > 1 ? row - LINE : row;
    const middle = heightOf(index) - free / 2;
    const box = boxOf(spread);
    const color = ink("kind-1");
    const { sorted } = spread;
    const room = Math.max(3, Math.min(free * 0.42, 30));
    if (sorted) {
      const all = spreads.reduce((sum, each) => sum + each.count, 0) <= DOTS;
      const curve = all ? curveOf(spread, box.low, box.high, 97) : null;
      const top = curve ? Math.max(...curve) : 1;
      const size = Math.max(1.5, Math.min(3, 60 / Math.sqrt(spread.count)));
      const dots = new Path2D();
      let drawn = 0;
      for (let at = 0; at < sorted.length; at += 1) {
        const value = sorted[at];
        if (!all && value >= box.from && value <= box.to) {
          // Straight on to the ones above.
          at = Math.max(at, spread.under(box.to) - 1);
          continue;
        }
        const px = x(value);
        if (px < -2 || px > plot.width + 2 || (drawn += 1) > DOTS) continue;
        // Spread as wide as there are many there, one after the other by the golden cut, so none lies on the next.
        const wide = curve ? (curve[Math.round(((value - box.low) / (box.high - box.low || 1)) * 96)] / top) * room : 3;
        const py = middle + (((at * 0.618034) % 1) * 2 - 1) * wide;
        dots.rect(crisp(px - size / 2, ratio), crisp(py - size / 2, ratio), size, size);
      }
      context.fillStyle = color;
      context.globalAlpha = (all ? 0.34 : 0.5) * strength;
      context.fill(dots);
    }
    context.globalAlpha = strength;
    const [from, quarter, half, three, to] = [box.from, box.quarter, box.middle, box.three, box.to].map((value) => x(value));
    hairline(layer, "across", middle, from, to, ink("ink-3"));
    const tall = Math.min(free * 0.3, 14);
    const [left, right, top] = [crisp(quarter, ratio), crisp(three, ratio), crisp(middle - tall / 2, ratio)];
    context.beginPath();
    context.roundRect(left, top, Math.max(1, right - left), tall, 3);
    fade(layer, 0.8 * strength, () => context.fill());
    context.fillStyle = color;
    context.globalAlpha = (reading?.row === index ? 0.42 : 0.26) * strength;
    context.fill();
    context.globalAlpha = strength;
    context.strokeStyle = color;
    context.lineWidth = 1.5;
    context.stroke();
    context.fillStyle = ink("ink");
    context.fillRect(crisp(half - 1, ratio), top - 2, 2, tall + 4);
    context.globalAlpha = 1;
  };

  const base = (layer: Layer, elapsed: number) => {
    const { context, ratio, ink } = layer;
    const told = latest();
    const all = layer.width - RIM * 2;
    rows = rowsOf(told);
    narrow = all < NARROW;
    const wasQuick = quick;
    const head = topOf(rows);
    const foot = layer.height - RIM * 2 - bottomOf(told.form, Boolean(pull));
    gather(told);
    const font = `400 11px ${ink.family}`;
    const beside = `400 13px ${ink.family}`;
    const picked = stretch ?? told.picked;
    const endings = rows > 1 ? (picked ? told.names.map((_, index) => (spreads[index].count ? told.sayShare(shareIn(index, picked)) : "–")) : spreads.map((each) => (each.count ? told.say(each.at(0.5)) : "–"))) : [];
    const heading = rows > 1 ? (picked ? told.sayStretch(picked.from, picked.to) : told.half) : "";

    // The shape first, since how high it goes says how wide its figures are.
    const height = foot - head;
    row = height / rows;
    const known = bars;
    const holding = "from" in told.source && (told.source.from as Crossfilter).held;
    bars = spreads.map((spread, index) => {
      const reach = wholes?.[index] ?? spread;
      const shape = reach.count ? barsOf(spread, width, reach.low, reach.high) : { from: 0, width, counts: new Float64Array(0) };
      const heights = shape.counts.map((count) => count / (spread.count || 1) / shape.width);
      const before = known[index];
      const glide = before?.glide ?? createGlide(0.065);
      const other = !before || before.shape.width !== shape.width || before.shape.from !== shape.from || before.shape.counts.length !== shape.counts.length;
      if (other && before && !quick) {
        // Bars of another width begin as high as what stood there.
        const was = before.glide.now.slice();
        glide.start(Float64Array.from(heights, (_, at) => {
          const [from, to] = [(shape.from + at * shape.width - before.shape.from) / before.shape.width, (shape.from + (at + 1) * shape.width - before.shape.from) / before.shape.width];
          let sum = 0;
          for (let old = Math.max(0, Math.floor(from)); old < Math.min(was.length, to); old += 1) sum += was[old] * (Math.min(to, old + 1) - Math.max(from, old));
          return sum / (to - from);
        }));
      }
      glide.aim(heights, quick || holding || undefined);
      return { shape, glide, all: spread.count };
    });
    const wants = (["bars", "ridges", "boxes"] as const).map((form) => Number(told.form === form));
    forms.aim(wants, quick || undefined);
    let moving = forms.step(elapsed);
    for (const { glide } of bars) moving = glide.step(elapsed) || moving;
    let top = 0;
    const high = (heights: ArrayLike<number>, { from, width: wide }: Bars) => {
      const [first, last] = [Math.max(0, Math.floor((view.from - from) / wide)), Math.min(heights.length, Math.ceil((view.to - from) / wide))];
      for (let at = first; at < last; at += 1) if (heights[at] > top) top = heights[at];
    };
    bars.forEach(({ shape }, index) => {
      high(shape.counts.map((count) => count / (spreads[index].count || 1) / shape.width), shape);
      if (wholes?.[index].count) high(barsOf(wholes[index], width, shape.from, shape.from + shape.counts.length * width).counts.map((count) => count / wholes![index].count / width), shape);
    });
    fit.aim(0, top || 1);
    // With nothing counted yet there's no height to go on from.
    if (quick || !top) fit.jump();
    moving = fit.step(quick ? 0 : elapsed) || moving;

    const uprightBy = (most: number) => roundTicks(0, fit.high * width * 100, most).filter((each) => each > 0);
    let upright: number[] = [];
    // The roundest may all be higher than the bars are. One figure there has to be, or nothing says how high that is.
    if (rows === 1 && spreads.some((each) => each.count)) for (let most = between(Math.floor(height / 52), 1, 4); !upright.length && most < 9; most += 1) upright = uprightBy(most);
    const fine = decimalsOf(upright);
    const tick = (value: number) => told.sayShare(value / 100, fine);
    const names = rows > 1 && !narrow ? Math.min(all * 0.32, Math.max(...told.names.map((name) => widthOf(beside, name))) + 14) : 0;
    // Among the bars a figure hides one and can't be read itself, so it has a place of its own as long as there's any to give.
    const cramped = rows === 1 && all < SLIM;
    const left = rows > 1 ? names : cramped ? 0 : narrow ? Math.max(24, ...upright.map((value) => widthOf(font, tick(value)))) + 6 : gutterFor(Math.max(0, ...upright.map((value) => tick(value).length)));
    // Where it's narrow, both are on a line over the row, and the plot has all there is.
    const ends = rows > 1 && !narrow ? Math.max(widthOf(`500 13px ${ink.family}`, "0000"), ...endings.map((text) => widthOf(`500 13px ${ink.family}`, text))) + 14 : 0;
    const next = { left: Math.ceil(left), top: head, width: Math.max(1, all - Math.ceil(left) - Math.ceil(ends)), height };
    if (next.width !== plot.width || next.left !== plot.left || next.height !== plot.height || quick) {
      const first = !plot.width;
      plot = next;
      Object.assign(frame.style, { insetInlineStart: `${plot.left}px`, insetInlineEnd: "auto", width: `${plot.width}px`, top: `${plot.top}px`, bottom: "auto", height: `${height}px` });
      // How wide bars are best depends on how wide the plot is.
      if (first) return base(layer, elapsed);
    }
    x = linear(view.from, view.to, 0, plot.width);
    per = (rows > 1 ? (narrow ? row - LINE : row * 0.82) : height * 0.96) / fit.high;

    const [ox, oy] = [crisp(RIM + plot.left, ratio), RIM + plot.top];
    context.translate(ox, oy);
    const said: Label[] = [];
    const ticks = told.widths?.length ? ticksBy(told.widths, view.from, view.to, Math.max(1, Math.floor(plot.width / (told.sayTick(view.to, 0).length * LETTER + 18)))) : undefined;
    const along = alongLabels(x, told.sayTick, { y: plot.top + height + 5, ticks, over: narrow ? 2 : 14 });
    for (const label of along.labels) said.push({ ...label, x: label.x + plot.left });
    // At the end where the bars are lower, when it has to be among them.
    const highest = (from: number, to: number) => bars.reduce((most, { shape, glide }) => {
      for (let at = Math.max(0, Math.floor((x.back(from) - shape.from) / shape.width)); at < Math.min(glide.now.length, Math.ceil((x.back(to) - shape.from) / shape.width)); at += 1) most = Math.max(most, glide.now[at]);
      return most;
    }, 0);
    const far = cramped && highest(plot.width - 40, plot.width) < highest(0, 40);
    context.globalAlpha = 0.75;
    if (rows > 1) for (const value of along.ticks) hairline(layer, "down", x(value), 0, height, ink("line"));
    for (const value of upright) {
      const at = height - (value / 100 / width) * per;
      if (at < 2) continue;
      hairline(layer, "across", at, 0, plot.width, ink("line"));
      said.push({ key: `u${value}`, text: tick(value), x: cramped ? (far ? all : 0) : plot.left - (narrow ? 6 : 10), y: plot.top + at - (cramped ? 15 : 8), align: cramped && !far ? "start" : "end", kind: cramped ? "over" : "" });
    }
    context.globalAlpha = 1;
    context.save();
    context.beginPath();
    context.rect(-0.5, -RIM - head, plot.width + 1, height + RIM + head + 1);
    context.clip();
    const [barsBy, ridgesBy, boxesBy] = forms.now;
    if (ridgesBy > 0.01) {
      curves = spreads.map((spread) => curveOf(spread, view.from, view.to, PLACES));
      const highest = Math.max(...curves.map((curve) => curve.reduce((most, each) => Math.max(most, each), 0)));
      crest.aim(0, highest || 1);
      if (wasQuick || !highest) crest.jump();
      moving = crest.step(wasQuick ? 0 : elapsed) || moving;
      rise = (rows > 1 ? row + (narrow ? -LINE : Math.min(head - 2, row * 0.8)) : height * 0.96) / crest.high;
    } else crest.jump();
    if (barsBy > 0.01) spreads.forEach((_, index) => drawBars(layer, index, barsBy, told));
    if (ridgesBy > 0.01) spreads.forEach((spread, index) => spread.count && drawRidge(layer, index, ridgesBy));
    if (boxesBy > 0.01) spreads.forEach((_, index) => drawBox(layer, index, boxesBy));
    if (picked) {
      const [first, last] = bandOf(picked)![0];
      fade(layer, 0.68, () => {
        context.fillRect(-1, -head, first + 1, height + head);
        context.fillRect(last, -head, plot.width + 1 - last, height + head);
      });
    }
    context.restore();
    if (rows > 1 && told.form !== "boxes") for (let index = 0; index < rows; index += 1) hairline(layer, "across", heightOf(index), 0, plot.width, ink("line"));
    else hairline(layer, "across", height, 0, plot.width, ink("line-strong"));

    if (rows > 1) {
      told.names.forEach((name, index) => {
        const at = plot.top + heightOf(index);
        const y = at - (narrow ? row : told.form === "boxes" ? row / 2 + 10 : 20);
        said.push({ key: `n${index}`, text: name, x: 0, y, kind: "row" }, { key: `e${index}`, text: endings[index], x: all, y, align: "end", kind: "end" });
      });
      said.push({ key: "h", text: heading, x: all, y: 0, align: "end", kind: "tick" });
    } else if (spreads.length === 1 && spreads[0].count > 8 && !picked && told.form === "bars") {
      // The quarters in words, over where they are.
      const { quarter, middle, three } = boxOf(spreads[0]);
      const [low, half, high] = [quarter, middle, three].map((value) => x(value));
      const quarters = [told.quarterUnder(told.say(quarter)), told.quarterOver(told.say(three))].map((text) => ({ text, wide: widthOf(font, text) + 8 }));
      const strong = `500 11px ${ink.family}`;
      const mark = (key: string, at: number, lane: number, text: string, side: "start" | "end" | "over") => {
        if (at < 0 || at > plot.width) return;
        context.globalAlpha = lane ? 0.4 : 0.85;
        hairline(layer, "down", at, side === "over" ? LANE - head + 1 : lane * LANE - head + 1, height, ink("ink"));
        context.globalAlpha = 1;
        // Where there's room on neither side of it, it stands over its line.
        if (side === "over") said.push({ key, text, x: between(plot.left + at, widthOf(strong, text) / 2, all - widthOf(strong, text) / 2), y: -1, align: "middle", kind: "strong" });
        else said.push({ key, text, x: plot.left + at + (side === "end" ? -5 : 5), y: lane * LANE - 1, align: side, kind: lane ? "note" : "strong" });
      };
      // The quarters say it on the outside of their line, and on the inside where there's no room. A word never lies across another's line, and a line that nobody can say anything of isn't drawn.
      const first = low + plot.left >= quarters[0].wide ? "end" : low + quarters[0].wide < half ? "start" : null;
      const last = high + quarters[1].wide <= all - plot.left ? "start" : high - quarters[1].wide > half ? "end" : null;
      const beside = (text: string) => {
        const wide = widthOf(strong, text);
        return half + wide + 5 <= plot.width ? "start" : half + plot.left - wide - 5 >= 0 ? "end" : null;
      };
      const [long, short] = [told.halfUnder(told.say(middle)), `${told.halfShort} ${told.say(middle)}`];
      const text = beside(long) && widthOf(strong, long) < plot.width * 0.45 ? long : short;
      mark("q2", half, 0, text, beside(text) ?? "over");
      if (first && last) {
        mark("q1", low, 1, quarters[0].text, first);
        mark("q3", high, 1, quarters[1].text, last);
      }
    } else if (picked && rows === 1) {
      // What's in the stretch, over it.
      const note = { text: told.sayStretch(picked.from, picked.to), kind: "note" };
      const shares = spreads.map((_, index) => told.sayShare(shareIn(index, picked)));
      const lines: Omit<Label, "x" | "y" | "key">[][] = spreads.length > 1
        ? [[note], spreads.map((_, index) => ({ text: `${told.names[index]}\u2002${shares[index]}`, mark: ink(index ? "kind-2" : "kind-1"), kind: "strong" }))]
        : [[{ text: shares[0], kind: "strong" }, note], [{ text: told.someOf(Math.round(shareIn(0, picked) * spreads[0].count), spreads[0].count), kind: "note" }]];
      const wide = lines.map((line) => line.map(({ text, mark }) => widthOf(`500 11px ${ink.family}`, text) + (mark ? 23 : 6)));
      const at = Math.max(-plot.left, Math.min(between(x(Math.max(picked.from, view.from)), 0, plot.width), all - plot.left - Math.max(...wide.map((line) => line.reduce((sum, each) => sum + each, 0)))));
      lines.forEach((line, lane) => line.forEach((words, index) => said.push({ ...words, key: `p${lane}${index}`, x: plot.left + at + (index ? wide[lane][0] : 0), y: lane * LANE - 1 })));
    } else if (rows === 1 && spreads.length > 1) {
      const strong = `500 11px ${ink.family}`;
      const fits = (at: number, text: string) => Math.max(at + plot.left, all - plot.left - at) >= widthOf(strong, text) + 14;
      const marks = spreads.map((spread, index) => {
        const at = x(spread.at(0.5));
        const half = told.say(spread.at(0.5));
        const whole = `${told.names[index]}\u2002${told.halfUnder(half)}`;
        // The line says that it's the half, where there's no room for the words.
        return { key: `m${index}`, at, text: fits(at, whole) ? whole : fits(at, `${told.names[index]}\u2002${half}`) ? `${told.names[index]}\u2002${half}` : half, mark: ink(index ? "kind-2" : "kind-1") };
      }).filter(({ at }) => at >= 0 && at <= plot.width).sort((one, other) => one.at - other.at);
      const wide = marks.map(({ text }) => widthOf(strong, text) + 14);
      // Each beside its own line, and never across the other's: the first over the second, or the second over the first where they have to go before it.
      const before = marks.map(({ at }, index) => at + wide[index] > all - plot.left);
      const turned = before[marks.length - 1];
      marks.forEach(({ key, at, text, mark }, index) => {
        const lane = turned ? marks.length - 1 - index : index;
        const aside = before[index] || (turned && at - wide[index] >= -plot.left);
        hairline(layer, "down", at, lane * LANE - head + 1, height, mark, 1.5);
        said.push({ key, text, x: plot.left + at + (aside ? -6 : 6), y: lane * LANE - 1, align: aside ? "end" : "start", mark, kind: "strong" });
      });
    }
    // Those past the end of what's shown aren't forgotten.
    const [last, past] = [x.back(plot.width), spreads.reduce((sum, each) => sum + (each.count ? each.count - each.under(view.to) : 0), 0)];
    if (past && view.to < view.whole[1] - width / 2) {
      const text = told.beyond(past, told.say(last));
      // On top of the bars that are there, and not over them.
      const from = x.back(plot.width - widthOf(font, text) - 6);
      let tall = 0;
      if (rows === 1 && told.form === "bars") for (const { shape, glide } of bars) for (let at = Math.max(0, Math.floor((from - shape.from) / shape.width)); at < shape.counts.length; at += 1) tall = Math.max(tall, glide.now[at] * per);
      said.push({ key: "past", text, x: plot.left + plot.width, y: rows > 1 ? 0 : plot.top + height - 17 - between(Math.ceil(tall / 4) * 4, 0, height - 30), align: "end", kind: rows > 1 ? "tick" : "over" });
    }
    words.set(said, quick);
    if (pull) {
      const shown = told.form === "bars" && spreads.some((each) => each.count);
      // From the first edge there is in view.
      const [start, wide] = [Math.max(0, x(Math.ceil(view.from / width - 1e-9) * width)), pulled ?? Math.abs(x(width) - x(0))].map((each) => each.toFixed(1));
      const [move, now] = [`translate(${(plot.left + Number(start)).toFixed(1)}px, ${plot.top + height + TICKS}px)`, told.say(width)];
      askWrite(() => {
        pull.hidden = !shown;
        if (!shown || pull.dataset.now === `${move}${wide}${now}`) return;
        pull.dataset.now = `${move}${wide}${now}`;
        pull.style.transform = move;
        pull.style.setProperty("--wide", `${wide}px`);
        pull.setAttribute("aria-valuenow", String(widths.indexOf(width)));
        pull.setAttribute("aria-valuemax", String(widths.length - 1));
        pull.setAttribute("aria-valuetext", now);
        const text = pull.querySelector("[data-says]");
        if (text) reword(text, now);
        // Past the side of the chart nobody would see how wide it is: then it's said on the inside.
        pull.toggleAttribute("data-turned", plot.left + Number(start) + Number(wide) + 12 + widthOf(font, now) > all);
      });
    }
    quick = false;
    stage.redraw(1);
    return moving;
  };

  const shareIn = (index: number, { from, to }: { from: number; to: number }) => {
    const spread = spreads[index];
    return spread.count ? (spread.under(to === Infinity ? spread.high + 1 : to) - spread.under(from) + (to >= spread.high && to !== Infinity ? spread.count - spread.under(to) : 0)) / spread.count : 0;
  };
  const rowOf = (index: number, from: number, to: number): PileRow => {
    const spread = spreads[index];
    const share = shareIn(index, { from, to });
    return { index, share, count: Math.round(share * spread.count), under: spread.count ? spread.under(from) / spread.count : 0, middle: spread.at(0.5) };
  };

  const over = (layer: Layer) => {
    const { context, ratio, ink } = layer;
    const told = latest();
    if (!plot.width || !bars.length) return facts.say(null);
    context.translate(crisp(RIM + plot.left, ratio), RIM + plot.top);
    const picked = stretch ?? told.picked;
    if (picked) {
      const [left, right] = [between(x(Math.max(picked.from, -1e300)), 0, plot.width), between(x(Math.min(picked.to, 1e300)), 0, plot.width)];
      for (const [edge, value] of [[left, picked.from], [right, picked.to]] as const) {
        if (!Number.isFinite(value)) continue;
        hairline(layer, "down", edge, 0, plot.height, ink("ink-3"));
        if (x(value) >= -1 && x(value) <= plot.width + 1) grip(layer, edge, plot.height / 2);
      }
    }
    const many = rows > 1 || spreads.length > 1;
    const spot = reading && !doing ? barAt(reading.at) : null;
    const within = picked && spot && spot.from + width / 2 >= picked.from && spot.from + width / 2 < picked.to;
    let next: PileFacts | null = null;
    if (spot && !within) {
      const [left, right] = [x(spot.from), x(spot.to)];
      if (told.form === "bars") {
        // The bar itself, in ink.
        context.fillStyle = ink("ink");
        context.globalAlpha = 0.07;
        context.fillRect(left, 0, Math.max(1, right - left), plot.height);
        context.globalAlpha = 1;
      } else hairline(layer, "down", x(reading!.at), 0, plot.height, ink("ink-3"));
      const shown = many && rows > 1 ? [rowOf(reading!.row, spot.from, spot.to)] : spreads.map((_, index) => rowOf(index, spot.from, spot.to));
      next = { kind: "at", ...spot, rows: shown, focus: reading!.row };
    } else if (picked && (spot || doing || keyed)) next = { kind: "stretch", ...picked, rows: spreads.map((_, index) => rowOf(index, picked.from, picked.to)), focus: reading?.row ?? 0 };
    facts.say(next, next ? JSON.stringify(next) : "");
    // Over one plot, what's in a stretch is said above it already, and beside the rows while it's being drawn.
    if (!next || (next.kind === "stretch" && (rows === 1 || doing))) return card.hide();
    const finger = hand?.touch ? hand : null;
    const [from, to] = next.kind === "at" ? [(x(next.from) + x(next.to)) / 2, undefined] : [between(x(Math.max(next.from, -1e300)), 0, plot.width), between(x(Math.min(next.to, 1e300)), 0, plot.width)];
    // With rows it goes along with the hand. Over one plot it stands where it hides least of the bars.
    if (rows > 1 && next.kind === "at") card.place({ from, width: plot.width, height: plot.height + 30, y: heightOf(next.focus) - row / 2, finger });
    else card.place({ from, to, width: plot.width, height: plot.height, finger, busy: (left, right) => {
      let most = 0;
      bars.forEach(({ shape, glide }) => {
        for (let at = Math.max(0, Math.floor((x.back(left) - shape.from) / shape.width)); at < Math.min(glide.now.length, Math.ceil((x.back(right) - shape.from) / shape.width)); at += 1) most = Math.max(most, glide.now[at]);
      });
      return [plot.height - most * per, plot.height];
    } });
  };

  const stage = createStage(picture, [base, over], { onSize: () => void (quick = true) });

  /** The bar a value is in. */
  const barAt = (value: number) => {
    const at = Math.floor(value / width + 1e-9);
    return { from: Number((at * width).toPrecision(12)), to: Number(((at + 1) * width).toPrecision(12)) };
  };
  const rowAt = (y: number) => (rows > 1 ? between(Math.floor(y / row), 0, rows - 1) : 0);
  /** The narrowest there is a difference for: a pixel, or a whole step of what's counted. */
  const pickOf = ([left, right]: readonly [number, number]): { from: number; to: number } | null => {
    const step = tally?.step ?? 10 ** Math.floor(Math.log10((view.to - view.from) / plot.width));
    const round = (value: number) => Number((Math.round(value / step) * step).toPrecision(12));
    // To the end of what's shown at the start takes in those that are further out.
    const [first, last] = [untouched() || view.from <= view.whole[0], untouched() || view.to >= view.whole[1]];
    const [from, to] = [left <= 0.5 && first ? -Infinity : round(x.back(left)), right >= plot.width - 0.5 && last ? Infinity : round(x.back(right))];
    return from < to && !(from === -Infinity && to === Infinity) ? { from, to } : null;
  };
  const bandOf = (picked: { from: number; to: number } | null) => (picked ? [[between(x(Math.max(picked.from, -1e300)), 0, plot.width), between(x(Math.min(picked.to, 1e300)), 0, plot.width)] as const] : null);
  const reachOf = (touch: boolean) => (touch ? 22 : 7);
  const source = () => {
    const { source } = latest();
    return "from" in source ? source.from : null;
  };

  /** Whether nobody has gone closer: then a hand that's drawn across it picks a stretch, and doesn't move it. */
  const untouched = () => view.isWhole || (begunAt !== null && Math.abs(view.from - begunAt[0]) + Math.abs(view.to - begunAt[1]) < (view.to - view.from) / 1000);
  const detach = attachHands(root, {
    x: view,
    plot: () => plot,
    drag(event, rested) {
      const told = latest();
      const touch = event.pointerType === "touch";
      const near = waysAt([down.x - plot.left], bandOf(told.picked), reachOf(touch))[0] !== "new";
      if (near || event.shiftKey) return "stretch";
      // Where charts filter each other a finger draws at once, and reads when it was held still first.
      return untouched() ? (touch && (!source() || rested || !down.sideways(event)) ? "read" : "stretch") : "move";
    },
    onRead(spot) {
      const outside = spot && !spot.touch && (spot.x < -RIM || spot.x > plot.width + RIM || spot.y > plot.height + TICKS);
      hand = outside ? null : spot;
      begun = null;
      keyed = false;
      reading = hand ? { at: x.back(between(hand.x, 0, plot.width - 0.01)), row: rowAt(hand.y) } : null;
      if (spot && !spot.touch) root.style.cursor = cursorOf(waysAt([spot.x], bandOf(latest().picked), reachOf(false)), "");
      if (rows > 1) stage.redraw();
      else stage.redraw(1);
    },
    onStretch(start, now, done) {
      const told = latest();
      const things = source();
      hold ??= takeHold([start.x], bandOf(told.picked), [[0, plot.width]], reachOf(start.touch));
      doing = !done;
      hand = now;
      if (things) things.held = !done;
      const [band] = hold.to(now.x);
      stretch = band[1] - band[0] < 2 ? null : pickOf(band);
      told.onPick(stretch);
      if (done) {
        hold = null;
        if (now.touch) hand = reading = null;
        else reading = { at: x.back(between(now.x, 0, plot.width - 0.01)), row: rowAt(now.y) };
      }
      // Until the page has heard of it, it's drawn from here.
      if (done) queueMicrotask(() => {
        stretch = null;
        stage.redraw();
      });
      stage.redraw();
    },
    onTap(spot) {
      const told = latest();
      if (told.picked && waysAt([spot.x], bandOf(told.picked), 0)[0] === "new") told.onPick(null);
    },
    onBack() {
      if (latest().picked) latest().onPick(null);
      view.home();
    },
    onPass: () => latest().onPass(),
  });

  // The edge of a bar, to be pulled.
  let pulled: number | null = null;
  const pulling = new AbortController();
  if (pull) {
    let from: { x: number; wide: number } | null = null;
    const step = (by: number) => {
      const now = widths.indexOf(width);
      const next = widths[between(now < 0 ? widths.findIndex((each) => each >= width) : now + by, 0, widths.length - 1)];
      if (next !== undefined && next !== width) latest().onWidth(next);
    };
    pull.addEventListener("pointerdown", (event) => {
      if (event.button) return;
      pull.setPointerCapture(event.pointerId);
      from = { x: event.clientX, wide: Math.abs(x(width) - x(0)) };
      pull.dataset.held = "";
    }, pulling);
    pull.addEventListener("pointermove", (event) => {
      if (!from) return;
      pulled = between(from.wide + event.clientX - from.x, 1, plot.width / 2);
      const wanted = pulled / Math.abs(x(1) - x(0));
      const next = widths.reduce((best, each) => (Math.abs(Math.log(each / wanted)) < Math.abs(Math.log(best / wanted)) ? each : best), widths[0]);
      if (next !== width) latest().onWidth(next);
      stage.redraw();
    }, pulling);
    const letGo = () => {
      from = pulled = null;
      delete pull.dataset.held;
      stage.redraw();
    };
    pull.addEventListener("pointerup", letGo, pulling);
    pull.addEventListener("pointercancel", letGo, pulling);
    pull.addEventListener("keydown", (event) => {
      const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, Home: -99, End: 99 }[event.key];
      if (!by) return;
      event.preventDefault();
      step(by);
    }, pulling);
  }

  let heard: Crossfilter | null = null;
  let unhear: (() => void) | undefined;
  const listen = () => {
    const now = source();
    if (now === heard) return;
    unhear?.();
    heard = now;
    unhear = now?.subscribe(() => stage.redraw());
  };
  listen();
  const stops = [view.subscribe(() => stage.redraw())];

  return {
    get facts() { return facts.facts; },
    get keyed() { return keyed; },
    leave() {
      if (!keyed) return;
      keyed = false;
      reading = null;
      stage.redraw();
    },
    bins() {
      const [low, high] = [Math.min(...spreads.map((each) => (each.count ? each.low : Infinity))), Math.max(...spreads.map((each) => (each.count ? each.high : -Infinity)))];
      const shapes = spreads.map((spread) => barsOf(spread, width, low, high));
      return { start: shapes[0]?.from ?? 0, width, counts: shapes.map(({ counts }) => counts), all: spreads.map(({ count }) => count) };
    },
    subscribe: facts.subscribe,
    redraw(anew = false) {
      if (anew) quick = true;
      listen();
      stage.redraw();
    },
    key(event) {
      const told = latest();
      if (event.altKey || !spreads.some((each) => each.count)) return false;
      if (viewKeys(event, view, reading?.at)) return true;
      if (event.ctrlKey || event.metaKey) return false;
      const now = reading ?? null;
      if (event.key === "Escape") {
        if (told.picked) told.onPick(null);
        else if (reading) reading = null;
        else return false;
        keyed = false;
        event.preventDefault();
        event.stopPropagation();
        stage.redraw();
        return true;
      }
      if (event.key === "Enter" && told.picked) {
        event.preventDefault();
        view.go(Math.max(told.picked.from, view.whole[0]), Math.min(told.picked.to, view.whole[1]));
        return true;
      }
      const upright = { ArrowUp: -1, ArrowDown: 1 }[event.key];
      if (upright && rows > 1) {
        event.preventDefault();
        reading = { at: now?.at ?? spreads[0].at(0.5), row: between((now?.row ?? (upright > 0 ? -1 : rows)) + upright, 0, rows - 1) };
      } else {
        const step = { ArrowLeft: -1, ArrowRight: 1, PageUp: 10, PageDown: -10 }[event.key];
        if (step === undefined && event.key !== "Home" && event.key !== "End") return false;
        event.preventDefault();
        const [low, high] = [barAt(view.whole[0] + width / 2).from, barAt(view.whole[1] - width / 2).from];
        const start = now ? barAt(now.at).from : null;
        const to = event.key === "Home" ? low : event.key === "End" ? high : start === null ? barAt(spreads[0].at(0.5)).from : between(start + step! * width, low, high);
        reading = { at: to + width / 2, row: now?.row ?? 0 };
        if (event.shiftKey && start !== null) {
          const from = begun ?? start;
          begun = from;
          told.onPick({ from: Math.min(from, to), to: Math.max(from, to) + width });
        } else begun = null;
        const wide = view.to - view.from;
        if (reading.at < view.from || reading.at > view.to) view.go(reading.at - wide / 2, reading.at + wide / 2, true);
      }
      hand = null;
      keyed = true;
      stage.redraw();
      return true;
    },
    stop() {
      detach();
      down.stop();
      pulling.abort();
      unhear?.();
      stops.forEach((stop) => stop());
      tally?.tally.stop();
      view.reach(me);
      stage.stop();
      card.stop();
      words.clear();
    },
  };
}
