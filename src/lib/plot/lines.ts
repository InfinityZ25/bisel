import { keepApart } from "../curve.js";
import { keyboardInitiated } from "../modality.js";
import { between } from "../steps.js";

import { TIME_ROWS, timeLabels, valueLabels } from "./axis.js";
import { createCard } from "./card.js";
import type { Columns } from "./columns.js";
import { bead, dashes, hairline, wash } from "./draw.js";
import { createFit, roomy } from "./fit.js";
import { askDraw } from "./frame.js";
import { attachHands, viewKeys, type Spot } from "./hands.js";
import type { ChartLink } from "./hooks.js";
import { forcedColors, kindDash } from "./ink.js";
import { createLabels, placeWords, type Label, type Word } from "./labels.js";
import { crisp, linear, log, type Scale } from "./scale.js";
import { createStage, type Layer } from "./stage.js";
import type { Clock } from "./time.js";
import { createTrace, type Trace } from "./trace.js";
import { widthOf } from "./widths.js";

/*
 * The works of a chart of lines over time: what TimeChart draws and answers
 * with. It's outside React, which only gives it what to draw and is told what's
 * being read; everything that moves moves here.
 */

export type Tone = "neutral" | "accent" | "good" | "warn" | "bad";
/** A stretch of time that has a name: a flood, a shift, a strike. */
export type TimeBand = { from: number; to: number; label: string; tone?: Tone };
/** A moment that has a name. */
export type TimeEvent = { at: number; label: string; tone?: Tone };
/** A height that means something. `side` says which side of it is the wrong one, and what's there is drawn in its tone. */
export type ValueLimit = { value: number; label: string; tone?: Tone; side?: "over" | "under" };

export type LinesOf = {
  columns: Columns | null;
  /** How each series is drawn: a token, whether it stands out from the rest, and whether what's under it is filled. */
  looks: { color: string; on: boolean; area: boolean; name: string }[];
  /** More than there are colours: they're all grey, but for those that are picked and the one that's pointed at. */
  many: boolean;
  /** What that one is drawn in. */
  next: string;
  log: boolean;
  zero: boolean;
  /** Drawn as so many times what each was at a moment: the one on the left, or one that's given. */
  change: boolean | number;
  bands: readonly TimeBand[];
  limits: readonly ValueLimit[];
  events: readonly TimeEvent[];
  gap: number;
  clock: Clock;
  /** A value in words, and one of the scale's, with as many decimals as tell it from the next. */
  say: (value: number) => string;
  sayTick: (value: number, decimals: number) => string;
  sayShare: (share: number, decimals?: number) => string;
  /** Whether dragging picks out a stretch, whatever's shown. */
  measuring: boolean;
  onPick: (series: number) => void;
  onClear: () => boolean;
  onPass: () => void;
};

export type Read = { index: number; value: number; low: number; high: number; /** What it has changed by, when that's what is drawn. */ share: number | null };
export type Change = { index: number; by: number; share: number | null; low: number; high: number; average: number };
/** What's being read, for the card and for a screen reader. */
export type Facts =
  | { kind: "at"; at: number; /** How much time one place stands for. */ step: number; rows: Read[]; /** The series nearest to the hand, or -1. */ focus: number; above: number; below: number; notes: string[] }
  | { kind: "stretch"; from: number; to: number; rows: Change[] }
  | null;

export type LinesParts = {
  /** Holds everything and has the hands on it. */
  root: HTMLElement;
  /** What the canvases go in, as large as `root`. */
  picture: HTMLElement;
  /** Exactly over the plot: names of things, and the card. */
  frame: HTMLElement;
  /** For the figures up the side and the words along the bottom. */
  figures: HTMLElement;
  times: HTMLElement;
  notes: HTMLElement;
  card: HTMLElement;
  /** The names at the ends of the lines, one for each series by data-name, if there are any. */
  names: HTMLElement | null;
  /** Something under the chart that should be as wide as the plot. */
  under: HTMLElement | null;
};

export type Lines = {
  /** Something it's told is different. With `anew`, so different that it isn't to be followed there. */
  redraw: (anew?: boolean) => void;
  readonly facts: Facts;
  subscribe: (listener: () => void) => () => void;
  /** Whether it was a key for the chart. */
  key: (event: KeyboardEvent | React.KeyboardEvent) => boolean;
  /** Brings one line forward while its name is pointed at. */
  point: (series: number | null) => void;
  stop: () => void;
};

/** Under this the figures stand in the plot, and names over it. */
export const NARROW = 460;
/** How much further than the plot the canvas goes, so a bead at its edge is whole. */
const RIM = 8;
/** A row of words over the lines. */
const LANE = 17;
/** Where the names beside the lines begin, 24 pixels high each: as far apart as something to press has to be, where there's room for that. */
export const namesAt = (ends: readonly number[], height: number) => keepApart(ends, between(height / ends.length, LANE, 24), height).map((spot) => spot - 12);
/** The width of the gutter for figures so long, at 11 pixels. */
export const gutterFor = (letters: number) => Math.ceil(letters * 6.4) + 12;
export const inksOf: Record<Tone, string> = { neutral: "ink-3", accent: "accent", good: "good", warn: "warn", bad: "bad" };

/** Rows over the plot for the names of bands and events. As many whether they're in view or not, or the lines would jump. */
export const headFor = (words: number, height: number) => (words ? (words > 2 && height >= 200 ? 2 : 1) * LANE + 5 : 0);

/** The lowest and highest of some series in a stretch, as they're drawn. */
export function reachOf(columns: Columns, from: number, to: number, bases: readonly number[] | null, positive: boolean): [number, number] {
  const [first, last] = [Math.max(0, columns.before(from)), columns.before(to) + 2];
  let [low, high] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
  for (let series = 0; series < columns.width; series += 1) {
    const seen = columns.pyramid(series).read(first, last);
    if (!seen.count) continue;
    const base = bases?.[series] ?? 1;
    // A log scale has no place for what's at zero or under it. A thousandth of the highest is as low as it goes for them.
    const least = positive && seen.low <= 0 ? seen.high / 1000 : seen.low;
    if (positive && !(least > 0)) continue;
    low = Math.min(low, least / base, seen.high / base);
    high = Math.max(high, least / base, seen.high / base);
  }
  return [low, high];
}

/** The scale up the side for a lowest and a highest, before anything has moved. */
export function uprightOf(reach: readonly [number, number], isLog: boolean, zero: boolean): [number, number] {
  if (!isLog) return roomy(reach[0], reach[1], zero);
  if (!(reach[1] >= reach[0])) return [0, 1];
  const [low, high] = [Math.log10(reach[0]), Math.log10(reach[1])];
  const air = (high - low) * 0.07 || 0.1;
  return [low - air, high + air];
}

/** What a series was at a moment, or the first time after that there was something. */
function baseOf(columns: Columns, series: number, at: number) {
  const first = Math.max(0, columns.before(at));
  for (let index = first; index < Math.min(columns.length, first + 4000); index += 1) {
    const value = columns.value(series, index);
    if (value > 0 || value < 0) return value;
  }
  return 1;
}

/** In a theme where things are lit, so is a line: its own colour round it, wide and faint and then nearer. */
function shine(context: CanvasRenderingContext2D, line: Path2D, thick: number, glow: number) {
  for (const [more, much] of [[14, 0.07], [7, 0.12], [3, 0.2]]) {
    context.globalAlpha = Math.min(0.5, much * glow);
    context.lineWidth = thick + more * Math.min(1.4, glow);
    context.stroke(line);
  }
  context.globalAlpha = 1;
}

export function createLines(parts: LinesParts, latest: () => LinesOf, link: ChartLink): Lines {
  const { root, picture, frame } = parts;
  const { view, reading, edges } = link;
  const me = {};
  const fit = createFit();
  const figures = createLabels(parts.figures);
  const times = createLabels(parts.times);
  const notes = createLabels(parts.notes);
  const card = createCard(parts.card);
  const listeners = new Set<() => void>();
  let traces: Trace[] = [];
  let traced: Columns | null = null;
  let facts: Facts = null;
  let known = "";
  /** What this chart needs before the plot, and what it has: charts that are linked begin at the same place. */
  let needs = 0;
  let gutter = 0;
  let turned = false;
  let plot = { left: 0, top: 0, width: 0, height: 0 };
  let head = 0;
  let x: Scale = linear(0, 1, 0, 1);
  let y: Scale = linear(0, 1, 1, 0);
  let bases: number[] | null = null;
  let pointed: number | null = null;
  let focus = -1;
  let hand: Spot | null = null;
  let quick = true;
  let placed = "";
  /** Where along its line each limit has its name, as a share. */
  const spotOf = new Map<string, number>();

  /** Whether a pixel stands for several points, and how many. */
  const crowd = (columns: Columns) => {
    const { from, to } = x;
    return (columns.before(to) - Math.max(0, columns.before(from))) / Math.max(1, plot.width);
  };
  const heightOf = (series: number, value: number) => y(value / (bases?.[series] ?? 1));
  /** What a series is at a moment: the point there, or where a pixel holds many, all that's in it. */
  const readAt = (columns: Columns, series: number, at: number, crowded: boolean): Read => {
    const base = bases?.[series];
    if (crowded) {
      const half = (x.to - x.from) / Math.max(1, plot.width);
      const { low, high, sum, count } = columns.pyramid(series).read(Math.max(0, columns.before(at - half) + 1), columns.before(at + half) + 1);
      const value = count ? sum / count : Number.NaN;
      return { index: series, value, low, high, share: base ? value / base - 1 : null };
    }
    const value = columns.value(series, columns.nearest(at));
    return { index: series, value, low: value, high: value, share: base ? value / base - 1 : null };
  };

  /** From what height to what height the lines go, between two places along the plot. With forty it's those that stand out. */
  const seenBetween = (columns: Columns, left: number, right: number, only?: readonly number[]): [number, number] | null => {
    const { looks, many, log: isLog } = latest();
    const [a, b] = [x.back(left), x.back(right)].sort((one, other) => one - other);
    let [top, bottom] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
    looks.forEach((look, index) => {
      if (only ? !only.includes(index) : many && !look.on) return;
      const { low, high, count } = columns.pyramid(index).read(Math.max(0, columns.before(a)), columns.before(b) + 1);
      if (!count) return;
      const [one, other] = [heightOf(index, isLog ? Math.max(low, y.from) : low), heightOf(index, high)];
      top = Math.min(top, one, other);
      bottom = Math.max(bottom, one, other);
    });
    return bottom >= top ? [top, bottom] : null;
  };

  /** The line nearest to a height. It doesn't jump from one to another that's as near. */
  const nearTo = (height: number, all: readonly { index: number; high: number }[]) => {
    let best = all.find(({ index }) => index === focus) ?? null;
    for (const each of all) if (!best || Math.abs(each.high - height) < Math.abs(best.high - height) - (best.index === focus ? 3 : 0)) best = each;
    return best?.index ?? -1;
  };

  const geometry = ({ width: all, height: full, ink }: Layer, told: LinesOf, letters: number) => {
    const width = all - RIM * 2;
    const inside = width < NARROW;
    needs = inside ? 0 : Math.max(needs, gutterFor(letters));
    const longest = parts.names && !inside ? Math.max(0, ...told.looks.map((look) => widthOf(`500 13px ${ink.family}`, look.name))) : 0;
    const { before, after: ends } = edges.ask(me, needs, longest ? Math.min(Math.ceil(longest) + 30, Math.round(width * 0.26)) : 0);
    gutter = before;
    const height = full - RIM * 2 - TIME_ROWS;
    plot = { left: turned ? ends : gutter, top: 0, width: Math.max(1, width - gutter - ends), height };
    const at = `${plot.left}|${plot.width}|${height}`;
    if (at !== placed) {
      placed = at;
      Object.assign(frame.style, { left: `${plot.left}px`, width: `${plot.width}px`, height: `${height}px`, right: "auto" });
      if (parts.under) Object.assign(parts.under.style, { marginLeft: `${plot.left}px`, marginRight: `${width - plot.left - plot.width}px` });
    }
    return inside;
  };

  const base = (layer: Layer, elapsed: number) => {
    const { context, ratio, ink } = layer;
    const told = latest();
    const { columns, looks, many, clock } = told;
    const width = layer.width - RIM * 2;
    if (!columns?.length) {
      geometry(layer, told, 0);
      context.translate(RIM, RIM);
      hairline(layer, "across", plot.height, 0, width, ink("line"));
      return;
    }
    if (columns !== traced) {
      traced = columns;
      traces = Array.from({ length: columns.width }, (_, series) => createTrace(columns, series));
      fit.jump();
    }
    const { from, to } = view;
    const isLog = told.log;
    const changing = told.change !== false;
    const pivot = told.change === true ? from : (told.change as number);
    bases = changing ? traces.map((_, series) => baseOf(columns, series, pivot)) : null;
    const area = !changing && !isLog && looks.some((look) => look.area);
    fit.aim(...uprightOf(reachOf(columns, from, to, bases, isLog), isLog, area || told.zero));
    if (quick) fit.jump();
    const moving = fit.step(quick ? 0 : elapsed);
    const height = layer.height - RIM * 2 - TIME_ROWS;
    const some = told.bands.length + told.events.length;
    head = headFor(some, height);
    y = (isLog ? log : linear)(isLog ? 10 ** fit.low : fit.low, isLog ? 10 ** fit.high : fit.high, height, head);
    const narrow = width < NARROW;
    const figure = changing ? (value: number, decimals: number) => told.sayShare(value - 1, Math.max(0, decimals - 2)) : told.sayTick;
    const upright = valueLabels(changing && !isLog ? linear(y.from - 1, y.to - 1, y.start, y.end) : y, changing && !isLog ? (value, decimals) => told.sayShare(value, Math.max(0, decimals - 2)) : figure, { most: between(Math.floor((height - head) / 44), 2, 8), x: 0, inside: narrow });
    const inside = geometry(layer, told, Math.max(0, ...upright.labels.map((label) => label.text.length)));
    x = turned ? linear(from, to, plot.width, 0) : linear(from, to, 0, plot.width);
    const near = turned ? layer.width - RIM * 2 : 0;
    const limits = changing ? [] : told.limits.map((limit) => ({ limit, at: isLog && limit.value <= 0 ? height + 1 : y(limit.value) })).sort((one, other) => one.at - other.at);
    const spots = keepApart(limits.map(({ at }) => between(at - 9, head + 8, height - 9)), 15, height);
    // In a narrow chart the figures stand in the plot, and the words of a limit, which say its own, take their place.
    const covered = (label: Label) => inside && spots.some((spot) => Math.abs(spot - 8 - label.y) < 14);
    figures.set(upright.labels.filter((label) => label.y > (inside ? -2 : -12) && !covered(label)).map((label) => ({ ...label, x: inside ? near : turned ? layer.width - RIM * 2 - gutter + 10 : gutter - 10, align: turned === inside ? "end" : "start" })), quick);
    figures.leaving((key) => ({ x: inside ? near : turned ? layer.width - RIM * 2 - gutter + 10 : gutter - 10, y: y(Number(key) + (changing && !isLog ? 1 : 0)) - (inside ? 15 : 8) }));

    const [ox, oy] = [crisp(RIM + plot.left, ratio), RIM];
    context.translate(ox, oy);
    const heightAt = (value: number) => y(changing && !isLog ? value + 1 : value);
    for (const value of upright.ticks) hairline(layer, "across", Math.min(heightAt(value), height), 0, plot.width, value === 0 ? ink("line-strong") : ink("line"));
    const axis = timeLabels(clock, x, { over: inside ? 2 : 14 });
    times.set(axis.labels, quick);
    times.leaving((key) => ({ x: x(Number(key.slice(1))), y: key[0] === "t" ? 6 : 22 }));
    context.globalAlpha = 0.6;
    for (const line of axis.lines) if (line.big) hairline(layer, "down", line.x, head ? head - 2 : 0, height, ink("line"));
    context.globalAlpha = 1;
    hairline(layer, "across", height, 0, plot.width, ink("line"));

    const words: Word[] = [];
    const wide = (text: string) => widthOf(`400 11px ${ink.family}`, text) + 13;
    context.save();
    context.beginPath();
    context.rect(0, -RIM, plot.width, height + RIM + 2);
    context.clip();
    told.bands.forEach((band, index) => {
      const [a, b] = [x(band.from), x(band.to)].sort((one, other) => one - other);
      if (b < 0 || a > plot.width) return;
      const tone = band.tone ?? "neutral";
      const [left, right] = [crisp(a, ratio), Math.max(crisp(b, ratio), crisp(a, ratio) + 1)];
      context.fillStyle = ink(tone === "neutral" ? "ink" : inksOf[tone]);
      context.globalAlpha = tone === "neutral" ? 0.045 : 0.09;
      context.fillRect(left, head - 3, right - left, height - head + 3);
      context.globalAlpha = tone === "neutral" ? 0.3 : 0.75;
      context.fillRect(left, head - 3, right - left, 2);
      context.globalAlpha = 1;
      words.push({ key: `b${index}`, at: a, until: b, width: wide(band.label), weight: (b - a > 60 ? 2 : 1) + (tone === "neutral" ? 0 : 1) });
    });
    let drawnAt = Number.NEGATIVE_INFINITY;
    told.events.forEach((event, index) => {
      const at = x(event.at);
      if (at < -1 || at > plot.width + 1) return;
      words.push({ key: `e${index}`, at: at - 3, width: wide(event.label), weight: event.tone && event.tone !== "neutral" ? 2.5 : 1.5 });
      if (Math.abs(at - drawnAt) < 3) return;
      drawnAt = at;
      context.globalAlpha = 0.7;
      dashes(layer, "down", at, head - 3, height, ink(inksOf[event.tone ?? "neutral"]), 1, [2, 3]);
      context.globalAlpha = 1;
    });

    // The lines: those that stand back first, and the first of all last, over the others.
    // On the way there's always another frame, so a slow machine makes a few of them anew in each and moves on.
    const hurry = { left: view.moving ? 1 : 5 };
    let rough = false;
    const order = looks.map((_, index) => index).reverse().sort((one, other) => Number(looks[one].on || one === pointed) - Number(looks[other].on || other === pointed));
    const crowded = crowd(columns);
    const alone = looks.filter((look) => look.on).length === 1;
    // The more there are, and the more of them in a pixel, the fainter: where many go shows, and so does the one that goes elsewhere.
    const grey = many ? between(3.6 / Math.sqrt(looks.length), 0.3, 0.75) * (crowded > 4 ? 0.55 : 1) : 0.5;
    const bare = !many && looks.length > 1 && forcedColors();
    context.lineJoin = "round";
    context.lineCap = bare ? "butt" : "round";
    for (const series of order) {
      const look = looks[series];
      const front = pointed === null ? look.on : series === pointed;
      const drawn = traces[series](x, y, { fine: many ? 1.5 : 0.9, gap: told.gap, base: bases?.[series], hurry, area: area && look.area });
      if (!drawn) continue;
      rough ||= drawn.rough;
      const color = ink(front ? (look.on ? look.color : told.next) : "chart-2");
      if (drawn.area && (front || pointed === null)) wash(layer, drawn.area, color, head, y(Math.max(0, y.from)), front ? (looks.length > 2 ? 0.12 : 0.18) : 0.08);
      context.globalAlpha = front ? 1 : grey;
      context.strokeStyle = color;
      const thick = front ? (crowded > 1.5 ? 1.5 : 2) : many ? 1 : 1.5;
      if (front && ink.glow) shine(context, drawn.line, thick, ink.glow);
      context.lineWidth = thick;
      // Without colours of its own, a line is known by its dashes.
      if (bare) context.setLineDash(kindDash(Number(look.color.slice(5)) - 1));
      context.stroke(drawn.line);
      if (bare) context.setLineDash([]);
      context.globalAlpha = 1;
      if (front && !changing && alone)
        for (const limit of told.limits) {
          if (!limit.side || !limit.tone) continue;
          const at = y(limit.value);
          context.save();
          context.beginPath();
          if (limit.side === "over") context.rect(0, -RIM, plot.width, at + RIM);
          else context.rect(0, at, plot.width, height - at + 2);
          context.clip();
          context.strokeStyle = ink(inksOf[limit.tone]);
          context.stroke(drawn.line);
          context.restore();
        }
      // From close by, each point there is.
      if (front && !many && crowded < 1 / 14)
        for (let index = Math.max(0, columns.before(from)); index <= Math.min(columns.length - 1, columns.before(to) + 1); index += 1) {
          const value = columns.value(series, index);
          if (value === value) bead(layer, x(columns.time(index)), heightOf(series, value), color, true, 2);
        }
    }
    context.restore();

    const said: Label[] = [];
    const lanes = placeWords(words, plot.width, { lanes: Math.max(1, Math.round((head - 5) / LANE)) });
    for (const [key, { x: at, lane, before }] of lanes) {
      const index = Number(key.slice(1));
      const { label, tone = "neutral" } = key[0] === "b" ? told.bands[index] : told.events[index];
      said.push({ key: `${key}${label}`, text: label, x: at, y: lane * LANE - 2, align: before ? "end" : "start", mark: ink(inksOf[tone]), kind: "note" });
    }
    if (limits.length) {
      limits.forEach(({ limit, at }, index) => {
        const out = at < head ? "↑" : at > height ? "↓" : "";
        if (!out) dashes(layer, "across", at, 0, plot.width, ink(limit.tone && limit.tone !== "neutral" ? inksOf[limit.tone] : "ink-2"), 1.5);
        const text = `${limit.label}, ${told.say(limit.value)}${out && ` ${out}`}`;
        const room = Math.max(0, plot.width - wide(text));
        // Where no line goes through it, and there for as long as none does.
        const free = (place: number) => {
          const left = 4 + place * (room - 8);
          const [top, bottom] = seenBetween(columns, left - 6, left + wide(text)) ?? [0, 0];
          return bottom < spots[index] - 8 || top > spots[index] + 8;
        };
        const tries = [spotOf.get(limit.label) ?? 0, ...(inside ? [1, 0.5, 0.75, 0.25] : [0, 1, 0.5, 0.25, 0.75])];
        const place = moving ? tries[0] : (tries.find(free) ?? tries[0]);
        spotOf.set(limit.label, place);
        said.push({ key: `l${limit.label}${place}`, text, x: 4 + place * (room - 8), y: spots[index] - 8, kind: "note" });
      });
    }
    // Where each line is by the end: a bead at its last point, and its name.
    const lastOf = looks.map((_, series) => {
      const end = Math.min(columns.length - 1, columns.before(to));
      for (let index = end; index > Math.max(-1, end - 400); index -= 1) {
        const value = columns.value(series, index);
        if (value === value && !(isLog && value <= 0)) return { index, value, y: between(heightOf(series, value), 0, height) };
      }
      return null;
    });
    looks.forEach((look, series) => {
      const last = lastOf[series];
      if (!last || (many && !look.on) || last.index < columns.length - 1) return;
      const at = x(columns.time(last.index));
      if (at >= -1 && at <= plot.width + RIM - 2) bead(layer, at, heightOf(series, last.value), ink(look.on ? look.color : "chart-2"), true, 3);
    });
    if (many) {
      const named = looks.map((look, series) => ({ look, last: lastOf[series], series })).filter(({ look, last }) => look.on && last).sort((one, other) => one.last!.y - other.last!.y);
      const spots = keepApart(named.map(({ last }) => between(last!.y - 12, head + 8, height - 9)), 15, height);
      named.forEach(({ look, series }, index) => said.push({ key: `p${series}`, text: look.name, x: turned ? 6 : plot.width - 6, y: spots[index] - 8, align: turned ? "start" : "end", mark: ink(look.color), kind: "name" }));
    } else if (parts.names && !inside) {
      const spots = namesAt(lastOf.map((last) => last?.y ?? height), height);
      looks.forEach((_, series) => {
        const name = parts.names!.querySelector<HTMLElement>(`[data-name="${series}"]`);
        if (!name) return;
        name.style.transform = `translateY(${spots[series].toFixed(1)}px)`;
        name.style.visibility = lastOf[series] ? "" : "hidden";
      });
    }
    notes.set(said, quick);
    quick = false;
    if (moving || rough) stage.redraw(1);
    return moving || rough;
  };

  const over = (layer: Layer) => {
    const { context, ratio, ink } = layer;
    const told = latest();
    const { columns, looks, many } = told;
    const { at, stretch } = reading;
    if (!columns?.length || !plot.width) return publish(null);
    context.translate(crisp(RIM + plot.left, ratio), RIM);
    const { height } = plot;
    const crowded = crowd(columns) >= 3;
    const [start, end] = columns.range;
    const inView = (time: number) => x(time) >= -0.5 && x(time) <= plot.width + 0.5;

    if (stretch) {
      const [a, b] = [x(stretch[0]), x(stretch[1])].sort((one, other) => one - other);
      const [left, right] = [between(a, 0, plot.width), between(b, 0, plot.width)];
      // The rest steps back, and the stretch stays as it is.
      context.fillStyle = ink("surface");
      context.globalAlpha = 0.6;
      context.fillRect(0, head, left, height - head - 1);
      context.fillRect(right, head, plot.width - right, height - head - 1);
      context.fillStyle = ink("ink");
      context.globalAlpha = 0.035;
      context.fillRect(left, head, right - left, height - head);
      context.globalAlpha = 1;
      for (const edge of stretch) if (inView(edge)) hairline(layer, "down", x(edge), head, height, ink("ink-3"));
    }
    const readable = at !== null && at >= start - columns.step && at <= end + columns.step && inView(at) ? columns.time(columns.nearest(at)) : null;
    const crowdedStep = crowded ? Math.max(columns.step, ((x.to - x.from) / plot.width) * 2) : columns.step;
    let next: Facts = null;
    const beads = (time: number, rows: readonly Read[]) => {
      for (const { index, value } of rows) {
        const high = heightOf(index, value);
        if (value !== value || !(high >= -RIM && high <= height + RIM)) continue;
        bead(layer, x(time), high, ink(looks[index].on ? looks[index].color : many && index === focus ? told.next : "chart-2"));
      }
    };
    if (readable !== null) {
      const all = looks.map((_, series) => readAt(columns, series, readable, crowded)).filter((row) => row.value === row.value && !(told.log && row.value <= 0));
      const ordered = all.map((row) => ({ row, high: heightOf(row.index, row.value) })).sort((one, other) => one.high - other.high);
      if (hand && (reading.by === me || focus < 0)) focus = nearTo(hand.y, ordered.map(({ row, high }) => ({ index: row.index, high })));
      if (!ordered.some(({ row }) => row.index === focus)) focus = ordered[0]?.row.index ?? -1;
      const place = ordered.findIndex(({ row }) => row.index === focus);
      const rows = ordered.filter(({ row }) => !many || row.index === focus || looks[row.index].on).map(({ row }) => row);
      if (many && focus >= 0 && !looks[focus].on) {
        const drawn = traces[focus](x, y, { fine: 1.5, gap: told.gap, base: bases?.[focus], hurry: { left: 2 } });
        if (drawn) {
          context.save();
          context.beginPath();
          context.rect(0, -RIM, plot.width, height + RIM + 2);
          context.clip();
          context.lineJoin = context.lineCap = "round";
          context.strokeStyle = ink("surface");
          context.lineWidth = 4;
          context.globalAlpha = 0.8;
          context.stroke(drawn.line);
          context.globalAlpha = 1;
          context.strokeStyle = ink(told.next);
          context.lineWidth = 2;
          context.stroke(drawn.line);
          context.restore();
        }
      }
      // An end of the stretch has a line and beads of its own.
      if (!stretch?.includes(readable)) {
        context.globalAlpha = 0.35;
        hairline(layer, "down", x(readable), head, height, ink("ink"));
        context.globalAlpha = 1;
        beads(readable, rows);
      }
      const half = Math.max(crowdedStep / 2, ((x.to - x.from) / plot.width) * 4);
      const about = [...told.bands.filter((band) => readable >= band.from && readable <= band.to), ...told.events.filter((event) => Math.abs(event.at - readable) <= half)].map((each) => each.label);
      next = { kind: "at", at: readable, step: crowdedStep, rows, focus, above: place, below: ordered.length - 1 - place, notes: about };
    }
    // Over a stretch that's been picked out, it's the stretch that's spoken of.
    if (stretch && (readable === null || (readable >= Math.min(...stretch) && readable <= Math.max(...stretch)))) {
      const [from, to] = [Math.min(...stretch), Math.max(...stretch)];
      const [first, last] = [columns.nearest(from), columns.nearest(to)];
      const chosen = looks.map((look, index) => ({ look, index })).filter(({ look, index }) => (many ? look.on || (index === focus && !looks.some((each) => each.on)) : look.on));
      const rows = chosen.map(({ index }): Change | null => {
        const { low, high, sum, count } = columns.pyramid(index).read(first, last + 1);
        if (!count) return null;
        let [a, b] = [first, last];
        while (a < b && !Number.isFinite(columns.value(index, a))) a += 1;
        while (b > a && !Number.isFinite(columns.value(index, b))) b -= 1;
        const [was, is] = [columns.value(index, a), columns.value(index, b)];
        return { index, by: is - was, share: was ? (is - was) / Math.abs(was) : null, low, high, average: sum / count };
      }).filter((row) => row !== null).sort((one, other) => heightOf(one.index, columns.value(one.index, last)) - heightOf(other.index, columns.value(other.index, last)) || 0);
      next = { kind: "stretch", from, to, rows };
      for (const edge of stretch) if (inView(edge)) beads(edge, rows.map(({ index }) => readAt(columns, index, edge, false)));
    }
    publish(next);
    if (!facts) return card.hide();
    const finger = hand?.touch ? hand : null;
    const shown = facts.rows.map(({ index }) => index);
    const busy = (left: number, right: number) => seenBetween(columns, left, right, shown);
    if (facts.kind === "at") card.place({ from: x(facts.at), width: plot.width, height, top: head, finger, busy });
    else card.place({ from: x(facts.from), to: x(facts.to), width: plot.width, height, top: head, finger: reading.by === me && doing ? finger : null, busy });
  };

  const publish = (next: Facts) => {
    const key = next === null ? "" : next.kind === "at" ? `${next.at}|${next.focus}|${next.step}|${next.notes.join()}|${next.rows.map((row) => `${row.index}:${row.value}:${row.share}`).join()}` : `${next.from}|${next.to}|${next.rows.map((row) => `${row.index}:${row.by}:${row.average}`).join()}`;
    if (key === known) return;
    known = key;
    facts = next;
    listeners.forEach((listener) => listener());
  };

  const stage = createStage(picture, [base, over], {
    onSize() {
      turned = getComputedStyle(root).direction === "rtl";
      quick = true;
      placed = "";
    },
  });

  const reached = () => {
    const { columns } = latest();
    view.reach(me, columns?.length ? columns.range : undefined, columns?.length ? columns.step * 6 : undefined);
  };
  let fed: (() => void) | undefined;
  let from: Columns | null = null;
  const feed = () => {
    const { columns } = latest();
    if (columns !== from) {
      fed?.();
      from = columns;
      fed = columns?.subscribe(() => {
        reached();
        stage.redraw();
      });
    }
    reached();
  };
  feed();

  /** The moment of the point nearest to where a hand is. */
  const momentAt = (spot: Spot) => {
    const { columns } = latest();
    return columns?.length ? columns.time(columns.nearest(between(x.back(between(spot.x, 0, plot.width)), x.from, x.to))) : null;
  };
  let doing = false;
  let tapped: Spot | null = null;
  const detach = attachHands(root, {
    x: view,
    plot: () => plot,
    mirrored: () => turned,
    drag: (event) => (latest().measuring || event.shiftKey ? "stretch" : view.isWhole ? (event.pointerType === "touch" ? "read" : "stretch") : "move"),
    onRead(spot) {
      // Beside the plot there's nothing to read.
      const outside = spot && !spot.touch && (spot.x < -RIM || spot.x > plot.width + RIM || spot.y > plot.height + TIME_ROWS);
      hand = outside ? null : spot;
      if (!hand && reading.by !== me && reading.at !== null) return;
      reading.read(hand && momentAt(hand), hand ? me : null);
      stage.redraw(1);
    },
    onStretch(start, end, done) {
      doing = !done;
      const [a, b] = [momentAt(start), momentAt(end)];
      hand = end;
      if (a === null || b === null || a === b) reading.pick(null);
      else reading.pick([a, b], me);
      reading.read(done && end.touch ? null : b, me);
      if (done && end.touch) hand = null;
    },
    onTap(spot) {
      const { columns, looks } = latest();
      if (reading.stretch) return reading.pick(null, me);
      if (!columns?.length || looks.length < 2) return;
      // A finger reads first. The same line touched again is meant.
      const again = !spot.touch || (tapped !== null && Math.hypot(spot.x - tapped.x, spot.y - tapped.y) < 32);
      tapped = again ? null : spot;
      if (!again) return;
      const crowded = crowd(columns) >= 3;
      const all = looks.map((_, index) => ({ index, high: heightOf(index, readAt(columns, index, momentAt(spot)!, crowded).value) })).filter(({ high }) => Math.abs(high - spot.y) < 24);
      const series = nearTo(spot.y, all);
      if (series >= 0) latest().onPick(series);
    },
    onPass: () => latest().onPass(),
  });

  const stops = [
    view.subscribe(() => stage.redraw()),
    edges.subscribe(() => stage.redraw()),
    reading.subscribe(() => stage.redraw(1)),
  ];

  return {
    redraw(anew = false) {
      if (anew) {
        quick = true;
        needs = 0;
        fit.jump();
      }
      feed();
      stage.redraw();
    },
    get facts() { return facts; },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    point(series) {
      if (pointed === series) return;
      pointed = series;
      stage.redraw();
    },
    key(event) {
      const told = latest();
      const { columns, looks } = told;
      if (!columns?.length || event.altKey) return false;
      const { at, stretch } = reading;
      if (viewKeys(event, view, at ?? undefined)) return true;
      if (event.ctrlKey || event.metaKey) return false;
      const forward = turned ? -1 : 1;
      if (event.key === "Escape") {
        if (stretch) reading.pick(null, me, true);
        else if (at !== null) reading.read(null);
        else if (!told.onClear()) return false;
        hand = null;
        event.preventDefault();
        event.stopPropagation();
        return true;
      }
      if (event.key === "Enter") {
        if (stretch) {
          view.go(Math.min(...stretch), Math.max(...stretch));
          reading.pick(null, me, true);
        } else if (at !== null && looks.length > 1) {
          // Whose it is comes out when it's drawn, and a quick hand doesn't wait for that.
          if (focus >= 0) told.onPick(focus);
          else askDraw(() => void (focus >= 0 && latest().onPick(focus)));
        } else return false;
        event.preventDefault();
        return true;
      }
      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        if (looks.length < 2) return false;
        event.preventDefault();
        hand = null;
        const time = at ?? columns.time(columns.nearest((view.from + view.to) / 2));
        const order = looks.map((_, series) => ({ series, high: heightOf(series, readAt(columns, series, time, crowd(columns) >= 3).value) })).filter(({ high }) => high === high).sort((one, other) => one.high - other.high).map(({ series }) => series);
        const place = order.indexOf(focus);
        focus = order[at === null ? 0 : between(place + (event.key === "ArrowDown" ? 1 : -1), 0, order.length - 1)] ?? -1;
        reading.read(time, me, true);
        // The moment is the same: what's new is whose it is.
        stage.redraw(1);
        return true;
      }
      const [start, end] = view.goal;
      const [first, last] = [Math.max(0, columns.before(start)), columns.before(end)];
      const page = Math.max(1, Math.round((last - first) / 10));
      const single = Math.max(1, Math.round((last - first) / Math.max(1, plot.width / 3)));
      const step = { ArrowRight: forward * single, ArrowLeft: -forward * single, PageUp: page, PageDown: -page }[event.key];
      if (step === undefined && event.key !== "Home" && event.key !== "End") return false;
      event.preventDefault();
      hand = null;
      const now = at === null ? null : columns.nearest(at);
      let to = event.key === "Home" ? 0 : event.key === "End" ? columns.length - 1 : now === null ? (step! > 0 ? columns.nearest(start) : columns.nearest(end)) : between(now + step!, 0, columns.length - 1);
      // Once inside what's shown when it wasn't.
      if (now === null && step !== undefined) to = between(to, 0, columns.length - 1);
      const time = columns.time(to);
      const begun = stretch ? stretch[0] : now === null ? time : columns.time(now);
      // Back where it was begun there's nothing to measure.
      if (event.shiftKey && begun !== time) reading.pick([begun, time], me, true);
      else if (stretch) reading.pick(null, me, true);
      const width = end - start;
      if (time < start || time > end) view.go(time < start ? time - width * 0.1 : time - width * 0.9, time < start ? time + width * 0.9 : time + width * 0.1, keyboardInitiated());
      reading.read(time, me, true);
      return true;
    },
    stop() {
      detach();
      stops.forEach((stop) => stop());
      fed?.();
      view.reach(me);
      edges.leave(me);
      if (reading.by === me) {
        reading.pick(null);
        reading.read(null);
      }
      stage.stop();
      card.stop();
      figures.clear();
      times.clear();
      notes.clear();
    },
  };
}
