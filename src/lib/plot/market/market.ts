import { keyboardInitiated } from "../../modality.js";
import { reword } from "../../reword.js";
import { prefersReducedMotion } from "../../spring.js";
import { between } from "../../steps.js";
import { valueLabels } from "../axis.js";
import { createCard } from "../card.js";
import { dashes, hairline } from "../draw.js";
import { createFit, type Fit } from "../fit.js";
import { askMove } from "../frame.js";
import { attachHands, viewKeys, type Spot } from "../hands.js";
import { createLabels, labelsHtml, type Label } from "../labels.js";
import { createPyramid, type Pyramid } from "../pyramid.js";
import { linear, log, type Scale } from "../scale.js";
import { createStage, type Layer } from "../stage.js";
import type { Clock } from "../time.js";
import { createView, type View } from "../view.js";

import { alongside, averaged, farthestOf, type Averaged, type BarRows, type Bars, type BarsChange } from "./bars.js";
import type { Drawer } from "./drawer.js";
import { createEcho } from "./echo.js";
import { isThere, lastThere, withoutGaps, type Solid } from "./gaps.js";
import type * as Reckoning from "./indicators.js";
import { anchorOf, type Known, type Plot } from "./kinds.js";
import { areaThrough, between2, boxesOf, candles, columnsOf, createBoxes, lineThrough, stems, type BarInks, type Rise } from "./paint.js";
import { airOf, barStrokes, barTicks, beginnings, framed, holding, outward, shapeOf, slotsOf, whole, WIDEST, type BarTick, type Slots } from "./slots.js";
import { placeTags, type Tag, type Tagged } from "./tags.js";

/*
 * The works of a price chart: what PriceChart draws and answers with. It's
 * outside React, which gives it what to draw and the elements to move. Along
 * the bottom it goes by bars, up the side by price, and everything that stands
 * on whole pixels is reckoned in the screen's own.
 */

export type Look = "candles" | "hollow" | "averaged" | "bars" | "line" | "area" | "baseline";
export type PriceScale = "linear" | "log" | "percent";
/** Something that happened: to the price, to the company, or by your own hand. */
export type Mark = { at: number; kind: "buy" | "sell" | "news" | "dividend" | "figures"; /** What it was, in a few words. */ label: string; /** And in a few more. */ text?: string; /** What was paid. */ price?: number };
/** A price that means something to somebody: an order that waits, where to get out, when to be told. */
export type PriceLine = { id: string; price: number; label: string; kind?: "order" | "stop" | "alert" | "level"; /** Whether it stays where it is. */ fixed?: boolean; /** Without how far it is from the price now, for one that's over: what was paid. */ away?: boolean };

export type StudyOf = { key: string; known: Known; color: string; hidden: boolean; height?: number };
export type Told = {
  /** What it's of. When that's the same and the bars are others, it's the same place that's shown. */
  label: string;
  bars: Bars | null;
  look: Look;
  scale: PriceScale;
  clock: Clock;
  decimals: number;
  /** A price, a volume, and a change as a share, in words. */
  say: (price: number, decimals?: number) => string;
  sayMuch: (value: number) => string;
  sayShare: (change: number, decimals?: number) => string;
  sayBars: (count: number) => string;
  sayTraded: (value: number) => string;
  studies: readonly StudyOf[];
  volume: boolean;
  others: readonly { name: string; bars: Bars; color: string }[];
  marks: readonly Mark[];
  lines: readonly PriceLine[];
  /** Minutes of the day trading begins and ends at. What's outside is shaded. */
  hours: readonly [number, number] | null;
  /** The height a baseline chart is above or below of. */
  baseline: number | undefined;
  /** Nothing after this moment is known yet. */
  until: number | null;
  magnet: boolean;
  /** The time now, if prices are still coming in. */
  now: (() => number) | null;
  /** What's shown at first: so many bars, from one moment to another, or what another chart shows by then. */
  start: number | readonly [number, number] | (() => readonly [number, number] | null | undefined) | undefined;
  onEarlier: (() => void | Promise<unknown>) | undefined;
  onLine: (id: string, price: number, done: boolean) => void;
  onAuto: (auto: boolean) => void;
  onPass: () => void;
  /** A hand has moved it, so it's no longer the stretch that was asked for. */
  onFree: () => void;
  /** The least room for the figures at the side. */
  side: number;
  onSide: ((wide: number) => void) | undefined;
  onView: ((from: number, to: number) => void) | undefined;
  onPoint: ((at: number | null, price: number | null) => void) | undefined;
};

export type MarketParts = {
  /** Holds everything. */
  root: HTMLElement;
  /** Has the hands on it, as large as that. What's to be pressed stands beside it, and not in it. */
  hands: HTMLElement;
  picture: HTMLElement;
  figures: HTMLElement;
  times: HTMLElement;
  notes: HTMLElement;
  card: HTMLElement;
  /** The price as it stands, and where the hand is: up the side and along the bottom. */
  last: HTMLElement;
  cross: HTMLElement;
  moment: HTMLElement;
  /** Over the two scales, to be dragged. */
  side: HTMLElement;
  foot: HTMLElement;
};

/** What a hand or the keys are on. */
export type Seen = { /** The bar, or null when it's only the last that's shown. */ index: number | null; /** The marks there, by their numbers. */ marks: readonly number[] | null; /** Whether it's the keys that read, which has it said aloud. */ keyed: boolean; edition: number };

export type Market = {
  readonly view: View;
  redraw: (anew?: boolean) => void;
  readonly seen: Seen;
  /** The keys have gone elsewhere, and what they read is let go. */
  leave: () => void;
  /** Whether the price scale follows what's in view. */
  readonly auto: boolean;
  setAuto: () => void;
  /** Back to the last bars, at the width they began with. */
  home: () => void;
  /** Along to the last bar, as close as it is now. */
  latest: () => void;
  /** Shows what was between two moments, all of it, with bars of whole pixels. At once with `still`, and then exactly that, for a chart that keeps up with another. */
  show: (from: number, to: number, still?: boolean) => void;
  /** From when to when that is, for another chart's `show`. null before it's drawn. */
  shown: () => readonly [number, number] | null;
  /** Puts the crosshair there, or takes it away. */
  point: (at: number | null, price?: number | null) => void;
  /** Does what somebody other than its own hands and buttons asked for, and doesn't tell of it. */
  asked: (work: () => void) => void;
  /** Shows so much of the end, in milliseconds: the last month, or the last five years. */
  span: (long: number) => void;
  zoom: (times: number) => void;
  /** Whether it can't show any more of it, or get any closer. */
  readonly end: "all" | "closest" | null;
  key: (event: KeyboardEvent | React.KeyboardEvent) => boolean;
  subscribe: (listener: () => void) => () => void;
  /** How tall a pane is now. */
  tallOf: (id: string) => number;
  /** Makes one so tall, until its indicator says otherwise. The one above it gives way. */
  pull: (id: string, tall: number) => void;
  /** What draws and moves the lines people put on it, once it has been fetched. */
  setDrawer: (drawer: Drawer | null) => void;
  readonly ground: Ground;
  /** What an indicator comes to at a bar. */
  valueOf: (key: string, plot: number, index: number) => number;
  /** How many bars are known. Fewer than there are while something's played again. */
  readonly known: number;
  stop: () => void;
};

/** Where things are on the price's own part of the chart, for what's drawn on it by hand. In the page's pixels, from its top left corner. */
export type Ground = {
  readonly width: number;
  readonly height: number;
  readonly bars: Bars | null;
  /** Where a moment and a price are. */
  x: (at: number) => number;
  y: (price: number) => number;
  /** And what's at a place. With the magnet, the nearest price the bar there had. */
  at: (x: number) => number;
  price: (y: number) => number;
  hold: (spot: { x: number; y: number }, free?: boolean) => { at: number; price: number };
  say: Told["say"];
  sayShare: Told["sayShare"];
  /** So many bars, and so much changed hands, in words. */
  sayBars: Told["sayBars"];
  sayTraded: Told["sayTraded"];
  clock: Clock;
  /** The nearest price it could have. */
  tick: (price: number) => number;
  /** Puts the crosshair there, as a hand would. */
  point: (spot: { x: number; y: number } | null) => void;
  /** Keeps a finger for the chart alone, and doesn't let it scroll the page. */
  keep: (kept: boolean) => void;
  redraw: () => void;
};

type Pane = {
  id: string;
  study: Study | null;
  top: number;
  tall: number;
  fit: Fit;
  /** Where somebody has put its scale. Until they do it follows what's in view. */
  held: [number, number] | null;
  /** What the scale shows, in powers of ten where it's a log one, and pixels for each one of it. */
  low: number;
  per: number;
  above: number;
  below: number;
  log: boolean;
};
type Study = StudyOf & {
  /** What it comes to, bar by bar. */
  rows: Float64Array[];
  /** The same as it was worked out, with what it keeps for itself. Another only where bars are missing: then it's of those there are. */
  raw: Float64Array[];
  /** From which bar on it's to be worked out again, and from which it's to be put back beside all of them. */
  from: number;
  spread: number;
  pyramids: Map<number, Pyramid>;
};

/** Under the plot: a row of words. */
export const FOOT = 26;
/** How much further than the words the scale goes, on both sides. */
const EDGE = 8;
const LETTER = 6.6;
/** Below this many pixels a chart is on a phone. */
export const NARROW = 520;
/** The usual width of a bar, in the page's pixels. */
export const usualIn = (width: number) => (width < NARROW - 60 ? 4 : 7);
/** The least a pane is tall, and the price's own. */
export const LEAST = 56;
const LEAST_PRICE = 140;
/** No figure is longer than this. One that would be is a scale that has gone wrong, and the plot keeps its room. */
const LONGEST = 14;
export const sideFor = (letters: number) => Math.ceil(Math.min(letters, LONGEST) * LETTER) + EDGE * 2;

/** How long a bar lasts on average, with the nights and weekends that are left out. */
const pace = ({ length, time, step }: Bars) => (length > 1 ? (time[length - 1] - time[0]) / (length - 1) : step);
/** How long one bar lasts. The night after the last hour and the weekend after a Friday are no part of it. */
const lasts = ({ length, time, step }: Bars, index: number) => (index < length - 1 ? Math.min(step, time[index + 1] - time[index]) : step);
/**
 * When it is at a place along the scale, and the other way. A bar's place
 * begins with the bar, so a day and its hours are over one another in two
 * charts. Past the ends a bar lasts as long as they do on average, and then
 * both leave as much empty.
 */
export function timeAt(bars: Bars, place: number): number {
  const { length, origin, time } = bars;
  const at = place + 0.5 - origin;
  const index = Math.floor(at);
  if (index < 0) return time[0] + at * pace(bars);
  return index < length ? time[index] + (at - index) * lasts(bars, index) : time[length - 1] + bars.step + (at - length) * pace(bars);
}
export function placeAt(bars: Bars, moment: number): number {
  const { length, origin, time } = bars;
  const index = bars.before(moment);
  const past = moment - time[length - 1] - bars.step;
  return origin - 0.5 + (index < 0 ? (moment - time[0]) / pace(bars) : past > 0 ? length + past / pace(bars) : index + Math.min(1, (moment - time[index]) / lasts(bars, index)));
}

/** The heights of all the panes: each what it asks for, and the price what's left. If that's too little, all of them give some. */
export function heightsOf(all: number, asked: readonly number[]): number[] {
  const most = Math.max(0, all - Math.min(LEAST_PRICE, all * 0.55));
  const wanted = asked.reduce((sum, each) => sum + Math.max(LEAST, each), 0);
  const share = wanted > most ? most / wanted : 1;
  const others = asked.map((each) => Math.round(Math.max(LEAST, each) * share));
  return [all - others.reduce((sum, each) => sum + each, 0), ...others];
}

/** Where a view is, whatever its bars are: a moment, how far across it is, how wide a bar is, and what's past the last one if it's in view. */
type Place = { moment: number; share: number; step: number; ends: number | null };

/** Charts that begin as another one is, when that one hadn't been drawn yet: which of them comes first is the browser's to say. They ask again each time one has. */
const waiting = new Set<() => void>();

export function createMarket(parts: MarketParts, latest: () => Told): Market {
  const { root, hands } = parts;
  const me = {};
  let told = latest();
  const count = () => (told.bars ? (told.until === null ? told.bars.length : told.bars.before(told.until) + 1) : 0);
  let known = count();
  let [plot, tall, ratio, side] = [0, 0, 1, 0];
  /** The room its own figures need at the side. It has more where another chart needs it. */
  let needs = 0;
  /** What was last told of that. */
  let needed = 0;
  /** The plot's width in pixels of the screen. */
  let wide = 1;
  /** How wide a bar is with all of them in view. The few that wouldn't fill the plot are as wide as usual. */
  const fullest = () => holding(wide, Math.max(known * 1.06, wide / usualIn(plot) / ratio));
  const view = createView({
    start: [-100, 8],
    room(width) {
      const most = wide / fullest();
      // The nearer to all of it, the less there is to go past, until all of it is all there is.
      const free = known > wide / usualIn(plot) / ratio ? between(2 - (2 * width) / most, 0, 1) : 1;
      return [Math.max(0, width - known - airOf(width), width * 0.3 * free), Math.max(airOf(width), width * 0.6 * free)];
    },
    most: () => wide / fullest(),
    creep: 0.02,
  });

  const figures = createLabels(parts.figures);
  const times = createLabels(parts.times);
  const notes = createLabels(parts.notes);
  const card = createCard(parts.card);
  const listeners = new Set<() => void>();
  const boxes = createBoxes();
  const volumes = createFit(0.06);
  const panes = new Map<string, Pane>();
  const studies = new Map<string, Study>();
  const others = new Map<Bars, { row: Float64Array; from: number; stop: () => void }>();
  let order: Pane[] = [];
  let maths: typeof Reckoning | null = null;
  let averages: Averaged | null = null;
  /** The bars there are, when some are missing. */
  let solid: Solid | null = null;
  /** The last of those that are known and there: what the price is now. */
  let tail = -1;
  let begins: Uint8Array = new Uint8Array(0);
  let beginsFrom = 0;
  let slots: Slots = slotsOf(0, 1, 1);
  let ticks: BarTick[] = [];
  let quick = true;
  let placed = "";
  let hand: (Spot & { pane: number }) | null = null;
  /** Somebody else has put the crosshair there: another chart beside this one. */
  let pointed: { price: number | null } | null = null;
  /** The bar being read, by its position, so it stays the same one when more are put in front. */
  let at: number | null = null;
  let keyed = false;
  let seen: Seen = { index: null, marks: null, keyed: false, edition: 0 };
  let drawer: Drawer | null = null;
  let moving: { id: string; from: number; price: number } | null = null;
  let scaling = 0;
  /** Heights in a hand, that nobody has been told of yet. */
  const pulls = new Map<string, number>();
  /** Which bars the view was made for, what they were of, and whether it has been put where it begins. */
  let from: Bars | null = null;
  let of = "";
  let begun = false;
  /** What was in view of the bars before these, to be found again in them. */
  let kept: Place | null = null;
  /** The same until a hand moves it, so from days to weeks and back is back where it was, though there may be no more weeks than fit. */
  let lastPlace: Place | null = null;
  /** The stretch that was asked for: a year up to now, the last hundred bars, or from one day to another. It's that until a hand moves it, however wide the plot gets. */
  let chosen: { from: number; to: number } | { long: number } | { count: number } | null = null;
  let asked = false;

  /** Whether a hand holds it now. */
  let gripped = false;
  const seenFrom = createEcho<readonly [number, number]>((range) => latest().onView?.(...range));
  const read = createEcho<readonly [number | null, number | null]>((spot) => latest().onPoint?.(...spot));
  const send = () => {
    const { bars } = told;
    if (!bars) return;
    if (latest().onView) seenFrom.tell([timeAt(bars, view.from), timeAt(bars, view.to)], !view.moving && !gripped);
    if (latest().onPoint) read.tell(at === null || pointed ? [null, null] : [bars.moment(at), hand ? (hand.pane ? null : tick(valueAt(price(), caughtAt(hand, at - bars.origin), own()))) : bars.close[at - bars.origin] ?? null], true);
  };
  /** Before the next picture, so the others are in it. What moves by itself moves once a frame already. */
  const sendSoon = () => (view.moving ? send() : void askMove(send));
  /** A hand has moved it, a key or a button: it's no longer what was asked for, and whoever goes with it is told. */
  const moved = () => {
    seenFrom.own();
    waiting.delete(asAnother);
    lastPlace = null;
    if (!chosen) return;
    chosen = null;
    latest().onFree();
  };

  const price = () => panes.get("price")!;
  const paneOf = (id: string, study: Study | null): Pane => {
    let pane = panes.get(id);
    if (!pane) panes.set(id, (pane = { id, study, top: 0, tall: 0, fit: createFit(0.055), held: null, low: 0, per: 1, above: 0, below: 0, log: false }));
    pane.study = study;
    return pane;
  };
  paneOf("price", null);

  /** What everything's divided by when it's drawn as change: its price at the left edge. */
  let bases: { own: number; others: number[] } | null = null;
  const into = (pane: Pane, value: number) => (pane.log ? Math.log10(value) : value);
  /** Where a value is in a pane, in pixels of the screen from the pane's top. */
  const riseOf = (pane: Pane, base = 1): Rise => {
    const floor = (pane.tall - pane.below) * ratio;
    const per = pane.per * ratio;
    const { low } = pane;
    if (pane.log) return (value) => floor - (Math.log10(value / base) - low) * per;
    return (value) => floor - (value / base - low) * per;
  };
  const heightOf = (pane: Pane, value: number, base = 1) => pane.top + pane.tall - pane.below - (into(pane, value / base) - pane.low) * pane.per;
  const valueAt = (pane: Pane, height: number, base = 1) => {
    const value = pane.low + (pane.top + pane.tall - pane.below - height) / pane.per;
    return (pane.log ? 10 ** value : value) * base;
  };
  /** The nearest price there is, without what dividing leaves behind: 38.10 and not 38.1000000004. */
  const tick = (value: number) => Number(value.toFixed(told.decimals));
  /** What the prices themselves are divided by. */
  const own = () => bases?.own ?? 1;

  /** What the price's scale counted in when it was last drawn, and from what. */
  let counted: { in: "price" | "log" | "share"; base: number } | null = null;
  /** Counted in something else, it still shows the same prices: from what they were in the one to what they are in the other. */
  const recount = (pane: Pane) => {
    const next = { in: pane.log ? "log" : bases ? "share" : "price", base: own() } as const;
    if (counted && counted.in !== next.in) {
      const was = counted;
      const [low, high] = (pane.held ?? [pane.fit.low, pane.fit.high]).map((value) => into(pane, ((was.in === "log" ? 10 ** value : value) * was.base) / next.base));
      const holds = Number.isFinite(low) && Number.isFinite(high) && high > low;
      if (holds) pane.fit = refit([low, high]);
      else pane.fit.jump();
      if (pane.held) {
        pane.held = holds ? [low, high] : null;
        if (!holds) latest().onAuto(true);
      }
    }
    counted = next;
  };
  const rowsNow = (): BarRows => (told.look === "averaged" ? (averages ??= averaged(told.bars!)) : told.bars!);

  /** Brings every indicator up to the last bar. Only what's different is worked out. */
  const catchUp = () => {
    const { bars } = told;
    if (!bars || !maths) return;
    const source = solid?.bars ?? bars;
    if (beginsFrom < source.length && [...studies.values()].some((study) => study.known.kind === "vwap")) {
      begins = beginnings(source, told.clock, begins, beginsFrom);
      beginsFrom = Number.POSITIVE_INFINITY;
    }
    for (const study of studies.values()) {
      if (study.known.kind === "profile" || study.hidden) continue;
      if (study.from < source.length) {
        const room = source.time.length;
        if ((study.raw[0]?.length ?? -1) < room)
          study.raw = Array.from({ length: study.known.plots.length + study.known.keeps }, (_, index) => {
            const next = new Float64Array(room);
            if (study.from && study.raw[index]) next.set(study.raw[index]);
            return next;
          });
        try {
          maths.reckon(study.known, { bars: source, begins }, study.raw, study.from, source.length);
        } catch (error) {
          // One of the reader's own that fails doesn't take the chart with it.
          reportError(error);
        }
        if (!solid) study.rows = study.raw;
        study.pyramids.forEach((pyramid, index) => (!solid && study.from >= bars.length - 1 ? pyramid.renew(study.rows[index], bars.length) : study.pyramids.delete(index)));
        study.from = Number.POSITIVE_INFINITY;
      }
      if (solid && study.spread < bars.length) {
        study.rows = study.known.plots.map((_, index) => {
          const kept = study.rows[index];
          const row = kept && kept !== study.raw[index] && kept.length >= bars.time.length ? kept : new Float64Array(bars.time.length);
          solid!.spread(study.raw[index], row, row === kept ? study.spread : 0);
          return row;
        });
        study.pyramids.clear();
        study.spread = Number.POSITIVE_INFINITY;
      }
    }
  };
  const changed = (change: BarsChange) => {
    const { from: first, before } = change;
    const bars = told.bars!;
    let since = first;
    if (solid) {
      solid.catchUp(change);
      since = solid.at(Math.min(first, bars.length - 1));
    } else if (before || !isThere(bars, bars.length - 1) || !isThere(bars, first)) {
      solid = withoutGaps(bars);
      if (solid) since = 0;
    }
    const least = (now: number, from: number) => (before ? 0 : Math.min(now, from));
    beginsFrom = least(beginsFrom, since);
    if (before) begins = new Uint8Array(0);
    for (const study of studies.values()) [study.from, study.spread] = [least(study.from, since), least(study.spread, solid && !since ? 0 : first)];
    for (const other of others.values()) other.from = least(other.from, first);
    averages?.catchUp({ from: first, before });
  };

  /** The lowest and highest of a row in view. Past `many` they're asked for and not looked for. */
  const reachRow = (row: Float64Array, shift: number, pyramid?: () => Pyramid, many = 2000): [number, number] => {
    const [first, end] = [Math.max(0, slots.from - shift), Math.min(known, slots.to - shift)];
    if (end - first > many && pyramid) {
      const { low, high } = pyramid().read(first, end);
      return [low, high];
    }
    let [low, high] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
    for (let index = first; index < end; index += 1) {
      const value = row[index];
      if (value < low) low = value;
      if (value > high) high = value;
    }
    return [low, high];
  };
  const pyramidOf = (study: Study, index: number) => {
    let pyramid = study.pyramids.get(index);
    if (!pyramid) study.pyramids.set(index, (pyramid = createPyramid(study.rows[index], told.bars!.length)));
    return pyramid;
  };
  const reachOf = (study: Study): [number, number] => {
    let [low, high] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
    study.known.plots.forEach((each, index) => {
      if (!study.rows[index] || each.draw === "none") return;
      const [least, most] = reachRow(study.rows[index], each.shift ?? 0, () => pyramidOf(study, index));
      low = Math.min(low, least, each.draw === "columns" ? 0 : low);
      high = Math.max(high, most, each.draw === "columns" ? 0 : high);
    });
    return [low, high];
  };

  /** What a scale has to show, for what's in view. */
  const aims = (pane: Pane): [number, number] | null => {
    const { bars } = told;
    if (!bars) return null;
    if (pane.study) {
      let [low, high] = reachOf(pane.study);
      const { levels, range } = pane.study.known;
      if (range || levels.length) [low, high] = [Math.min(low, ...levels), Math.max(high, ...levels)];
      return high >= low ? [low, high] : null;
    }
    const rows = rowsNow();
    const plain = told.look === "line" || told.look === "area" || told.look === "baseline";
    // Those of the bars are there already, but they aren't quite a line's or an average's.
    const many = plain || told.look === "averaged" ? 20_000 : 500;
    let [low, high] = plain ? reachRow(rows.close, 0, () => bars.lows, many) : [reachRow(rows.low, 0, () => bars.lows, many)[0], reachRow(rows.high, 0, () => bars.highs, many)[1]];
    if (!(high >= low)) return null;
    const base = own();
    [low, high] = [low / base, high / base];
    // What lies over the prices is shown too, as long as they still fill most of the height themselves.
    const most = (high - low) * 0.35;
    let [least, highest] = [low, high];
    for (const study of studies.values()) {
      if (!study.known.over || study.hidden || !study.rows.length) continue;
      const [one, other] = reachOf(study);
      if (other >= one) [least, highest] = [Math.min(least, one / base), Math.max(highest, other / base)];
    }
    [low, high] = [Math.max(least, low - most), Math.min(highest, high + most)];
    told.others.forEach(({ bars: other }, index) => {
      const [one, two] = reachRow(others.get(other)!.row, 0);
      const by = bases?.others[index] ?? 1;
      if (two >= one) [low, high] = [Math.min(low, one / by), Math.max(high, two / by)];
    });
    if (pane.log) return low > 0 ? [Math.log10(low), Math.log10(high)] : null;
    return [low, high];
  };

  const scaleOf = (pane: Pane): Scale => {
    const [bottom, top] = [pane.top + pane.tall, pane.top];
    const [low, high] = [pane.low - pane.below / pane.per, pane.low + (pane.tall - pane.below) / pane.per];
    return pane.log ? log(10 ** low, 10 ** high, bottom, top) : linear(low, high, bottom, top);
  };

  /** What the words up the side of a pane are, and at what heights. */
  const wordsOf = (pane: Pane): { labels: Label[]; ticks: number[]; letters: number } => {
    const scale = scaleOf(pane);
    const share = bases && !pane.study;
    const most = Math.max(1, Math.floor(pane.tall / 38));
    const { study } = pane;
    const said = (value: number, decimals: number) =>
      share ? told.sayShare(value, Math.max(0, decimals - 2)) : study ? (study.known.kind === "volume" || study.known.kind === "obv" ? told.sayMuch(value) : told.say(value, study.known.range ? 0 : Math.max(decimals, 0))) : told.say(value, Math.max(told.decimals, decimals));
    const shown = share ? linear(scale.from - 1, scale.to - 1, scale.start, scale.end) : scale;
    const { labels, ticks: values } = study?.known.range && study.known.levels.length ? { labels: study.known.levels.map((value): Label => ({ key: String(value), text: said(value, 0), x: 0, y: scale(value) - 8 })), ticks: study.known.levels } : valueLabels(shown, said, { most, x: 0 });
    // Nothing has ever cost less than nothing, so there's no figure for that.
    const real = study || told.bars!.lows.read(0, known).low < 0 ? () => true : (value: number) => (share ? value + 1 : value) > -1e-9;
    const inside = labels.filter(({ key, y }) => real(Number(key)) && y > pane.top - 1 && y < pane.top + pane.tall - 15);
    return { ticks: values.filter(real).map((value) => (share ? value + 1 : value)).filter((value) => scale(value) - 8 > pane.top - 1 && scale(value) + 7 < pane.top + pane.tall), labels: inside.map((label) => ({ ...label, key: `${pane.id}|${label.key}` })), letters: Math.max(0, ...inside.map(({ text }) => text.length)) };
  };

  /** Which spacing a step nearer or further is, on whole pixels. */
  const allowed = (step: number) => (step <= fullest() * 1.001 ? fullest() : between(whole(step), fullest(), Math.round(WIDEST * ratio)));
  const stepOf = ([start, end]: readonly [number, number]) => wide / (end - start);
  const near = (one: number, other: number) => Math.abs(one - other) < one * 1e-5;
  /** A spacing that isn't one of those, and is meant: a year exactly, or as another chart has it. */
  let meant = 0;
  let settling: ReturnType<typeof setTimeout> | undefined;
  const settle = (about?: number) => {
    const [step, width] = [stepOf(view.goal), view.goal[1] - view.goal[0]];
    const next = allowed(step);
    moved();
    if (!near(step, next)) view.zoom(wide / next / width, about ?? (view.goal[0] + view.goal[1]) / 2, true);
  };
  const ends = (): readonly [number, number] => [told.bars!.origin - 0.5, told.bars!.origin + known - 0.5];
  /** A step out is about where the hand is, unless there are bars to be seen on one side and none on the other. */
  const aboutOf = (range: readonly [number, number], times: number, about: number) => {
    const width = range[1] - range[0];
    const by = Math.min(times, wide / fullest() / width);
    if (!(by > 1 + 1e-9) || !known) return about;
    return (range[0] * by - outward(range, by, about, ends(), airOf(width * by))) / (by - 1);
  };
  /** The view as hands have it: wherever they leave it, a bar is a whole number of pixels wide. */
  const inHand: View = Object.create(view, {
    zoom: {
      value(times: number, about = (view.goal[0] + view.goal[1]) / 2, smoothly = false) {
        clearTimeout(settling);
        moved();
        if (!smoothly) {
          view.zoom(times, aboutOf([view.from, view.to], times, about));
          settling = setTimeout(() => settle(about), 140);
          return;
        }
        const step = stepOf(view.goal);
        let next = allowed(step / times);
        // One notch is always a step.
        if (near(step, next)) next = allowed(step >= 1 ? (times < 1 ? Math.floor(step + 1e-6) + 1 : step <= 1.01 ? step - 0.4 : Math.ceil(step - 1e-6) - 1) : 1 / (1 / step + (times < 1 ? -1 : 1)));
        view.zoom(step / next, aboutOf(view.goal, step / next, about), true);
      },
    },
    pan: {
      value(by: number, smoothly?: boolean) {
        moved();
        view.pan(by, smoothly);
      },
    },
    hold: {
      value(from: number, to: number) {
        moved();
        view.hold(from, to);
      },
    },
    release: {
      value(speed?: number) {
        const step = stepOf([view.from, view.to]);
        // One that was only moved is as wide as it was, and nothing is to be put right.
        if (near(step, allowed(step)) || near(step, meant)) return view.release(speed);
        view.release(0);
        settle();
      },
    },
  });

  const around = (first: number, last: number) => {
    const { range, step } = framed(first, last, ends()[1] - 0.5, wide, [fullest(), WIDEST * ratio]);
    meant = step;
    return range;
  };
  const rangeOf = (asked: NonNullable<typeof chosen>): [number, number] => {
    const bars = told.bars!;
    const [begins, end] = [bars.origin, bars.origin + known - 1];
    if ("count" in asked) return around(end + 1 - asked.count, end);
    if ("long" in asked) return around(between(Math.floor(bars.place(bars.time[known - 1] - asked.long) + 1e-9), begins, end), end);
    const [first, last] = [Math.floor(bars.place(asked.from) + 1e-9), Math.ceil(bars.place(asked.to) - 1e-9)];
    // Nothing was before the first bar, so there's nothing to show of it.
    return around(last > begins ? Math.max(first, begins) : first, last);
  };
  const exactly = ([start, end]: readonly [number, number]): [number, number] => {
    const range: [number, number] = [placeAt(told.bars!, start), placeAt(told.bars!, end)];
    meant = stepOf(range);
    return range;
  };
  const asAnother = () => {
    const start = begun && typeof told.start === "function" && told.start();
    if (!start) return;
    waiting.delete(asAnother);
    view.go(...exactly(start), true);
  };
  const usualRange = (): [number, number] => {
    if (!told.bars) return [0, 1];
    const end = ends()[1];
    chosen = null;
    const start = typeof told.start === "function" ? told.start() : told.start;
    if (typeof start === "number") return rangeOf((chosen = { count: start }));
    // As another chart has it, to the pixel.
    if (start && start !== told.start) return exactly(start);
    if (typeof told.start === "function") waiting.add(asAnother);
    if (start) return rangeOf((chosen = { from: start[0], to: start[1] }));
    const width = wide / allowed(Math.max(1, Math.round(usualIn(plot) * ratio)));
    return [end + airOf(width) - width, end + airOf(width)];
  };
  /** What was in view, found again among other bars of the same: the last of them if it was at the end, and otherwise the same moment at the same place. */
  const again = ({ moment, share, step, ends: past }: NonNullable<typeof kept>): [number, number] => {
    const width = wide / allowed(step);
    const [begins, end] = ends();
    if (past !== null) return [end + Math.min(past, width / 2) - width, end + Math.min(past, width / 2)];
    const place = told.bars!.place(moment);
    return place < begins || place > end ? usualRange() : [place - share * width, place + (1 - share) * width];
  };
  const reached = () => {
    const { bars } = told;
    view.reach(me, bars ? [bars.origin - 0.5, bars.origin + Math.max(1, known) - 0.5] : [0, 1], wide / (WIDEST * ratio));
  };

  const layOut = (layer: Layer, letters: number) => {
    // It only gets wider, or the plot would jump each time a figure gets shorter.
    needs = Math.max(needs, sideFor(letters));
    side = Math.max(needs, told.side);
    const before = wide;
    ratio = layer.ratio;
    wide = Math.max(1, Math.round((layer.width - side) * ratio));
    plot = wide / ratio;
    tall = Math.round((layer.height - FOOT) * ratio) / ratio;
    order = [price(), ...told.studies.filter((each) => !each.known.over).map((each) => paneOf(each.key, studies.get(each.key)!))];
    const heights = heightsOf(tall, told.studies.filter((each) => !each.known.over).map((each) => pulls.get(each.key) ?? each.height ?? (layer.height > 520 ? 112 : 84)));
    let top = 0;
    order.forEach((pane, index) => {
      pane.top = Math.round(top * ratio) / ratio;
      pane.tall = Math.round(heights[index] * ratio) / ratio;
      top += heights[index];
      const plain = pane.study !== null;
      pane.above = plain ? Math.min(20, pane.tall * 0.2) : Math.max(18, pane.tall * 0.09);
      pane.below = plain ? 10 : told.volume && told.bars?.traded && pane.tall > 180 ? pane.tall * 0.2 : 12;
      // Only what's more than nothing has a place on such a scale.
      pane.log = !plain && told.scale === "log" && !told.others.length && Boolean(known) && told.bars!.lows.read(0, known).low > 0;
    });
    const key = `${plot}|${layer.height}|${side}|${order.map((pane) => `${pane.id}${pane.top}`).join()}`;
    if (key !== placed) {
      placed = key;
      root.style.setProperty("--side", `${side}px`);
      Object.assign(parts.notes.style, { width: `${plot}px`, height: `${price().tall}px` });
      order.forEach((pane, index) => {
        const frame = root.querySelector<HTMLElement>(`[data-pane="${CSS.escape(pane.id)}"]`);
        if (frame) Object.assign(frame.style, { top: `${pane.top}px`, height: `${pane.tall}px` });
        const split = index ? root.querySelector<HTMLElement>(`[data-split="${CSS.escape(pane.id)}"]`) : null;
        if (split) split.style.top = `${pane.top}px`;
      });
      root.dataset.ready = "";
    }
    if (!begun && known) {
      reached();
      view.go(...(chosen ? rangeOf(chosen) : kept ? again(kept) : usualRange()), true);
    } else if (before !== wide && begun) {
      // Of another width it shows more bars or fewer. They stay as wide as they were, and the last ones where they were. A stretch that was asked for is still all there.
      const step = before / (view.goal[1] - view.goal[0]);
      reached();
      view.go(...(chosen ? rangeOf(chosen) : ([view.goal[1] - wide / (near(step, meant) ? step : allowed(step)), view.goal[1]] as const)), true);
    }
  };

  const colors = (ink: Layer["ink"]): BarInks => ({ up: ink("up"), down: ink("down"), upBody: ink("up-body"), upFaint: ink("up-faint"), downFaint: ink("down-faint"), surface: ink("surface") });
  const paneInks = (study: Study, each: Plot, ink: Layer["ink"]) => ink(each.token ?? study.color);

  /** In a theme where things are lit, so is the line. */
  const stroke = (layer: Layer, path: Path2D, color: string, width: number, lit = false) => {
    const { context, ink } = layer;
    context.strokeStyle = color;
    if (lit && ink.glow)
      for (const [more, much] of [[14, 0.07], [7, 0.12], [3, 0.2]]) {
        context.globalAlpha = Math.min(0.5, much * ink.glow);
        context.lineWidth = (width + more * Math.min(1.4, ink.glow)) * ratio;
        context.stroke(path);
        context.globalAlpha = 1;
      }
    context.lineWidth = width * ratio;
    context.stroke(path);
  };

  const plots = (layer: Layer, pane: Pane, study: Study, part: "under" | "over") => {
    const { context, ink } = layer;
    const { plots: all, levels } = study.known;
    const rise = riseOf(pane, pane.study ? 1 : own());
    const shape = shapeOf(slots.step, ratio);
    const least = study.known.kind === "vwap" ? anchorOf(study.known.settings.anchor as string, told.bars!.step) : 0;
    const cut = least ? (index: number) => begins[solid ? solid.at(index) : index] >= least : undefined;
    if (part === "under") {
      all.forEach((each, index) => {
        if (each.to === undefined || !study.rows[index]) return;
        const { over, under } = between2(study.rows[index], study.rows[each.to], slots, rise, each.shift ?? 0, known, cut);
        context.globalAlpha = each.fill === "way" ? 0.13 : 0.07;
        context.fillStyle = ink(each.fill === "way" ? "up" : study.color);
        context.fill(over);
        context.fillStyle = ink(each.fill === "way" ? "down" : study.color);
        context.fill(under);
        context.globalAlpha = 1;
      });
      return;
    }
    const floor = (pane.tall - pane.below + pane.low * pane.per) * ratio;
    if (levels.length === 2) {
      const [one, other] = levels.map((value) => Math.round(rise(value)));
      context.fillStyle = ink("ink");
      context.globalAlpha = 0.03;
      context.fillRect(0, Math.min(one, other), wide, Math.abs(other - one));
      context.globalAlpha = 1;
    }
    all.forEach((each, index) => {
      const row = study.rows[index];
      if (!row || each.draw === "none") return;
      const color = paneInks(study, each, ink);
      if (each.draw === "columns") {
        const trades = study.known.kind === "volume";
        const { open, close } = told.bars!;
        const inks = trades ? [ink("up-soft"), ink("down-soft")] : [color, `color-mix(in srgb, ${color} 45%, transparent)`];
        // Growing is strong, giving way is faint. Which side it's on is seen.
        columnsOf(context, { ...slots, to: Math.min(slots.to, known) }, shape, row, rise, floor, trades ? (bar) => (close[bar] >= open[bar] ? 0 : 1) : (bar) => (bar && Math.abs(row[bar]) < Math.abs(row[bar - 1]) ? 1 : 0), inks);
        return;
      }
      const path = new Path2D();
      lineThrough(path, row, slots, rise, each.shift ?? 0, known, cut, slots.each > 24 ? pyramidOf(study, index) : undefined);
      if (each.dash) context.setLineDash(each.dash.map((dash) => dash * ratio));
      context.globalAlpha = each.faint ? 0.75 : 1;
      stroke(layer, path, color, each.faint ? 1 : 1.5, !each.faint);
      context.globalAlpha = 1;
      if (each.dash) context.setLineDash([]);
    });
  };

  const profile = (layer: Layer, pane: Pane, study: Study) => {
    if (!maths || !told.bars) return;
    const { context, ink } = layer;
    const { low, high } = { low: told.bars.lows.read(slots.from, Math.min(known, slots.to)).low, high: told.bars.highs.read(slots.from, Math.min(known, slots.to)).high };
    if (!(high > low)) return;
    const rows = Math.min(Number(study.known.settings.rows), Math.max(4, Math.floor(((high - low) / own()) * pane.per / 3) || 4));
    const seen = maths.profileOf(told.bars, slots.from, Math.min(known, slots.to), rows, [low, high]);
    const rise = riseOf(pane, own());
    const most = wide * (plot < NARROW ? 0.24 : 0.17);
    for (let row = 0; row < rows; row += 1) {
      const [bottom, top] = [Math.round(rise(seen.low + row * seen.tall)), Math.round(rise(seen.low + (row + 1) * seen.tall)) + 1];
      const [up, down] = [seen.up[row], seen.down[row]].map((value) => Math.round((value / seen.most) * most));
      const held = row >= seen.from && row <= seen.to;
      context.globalAlpha = held ? 0.3 : 0.13;
      context.fillStyle = ink("up");
      context.fillRect(wide - up, top, up, Math.max(1, bottom - top));
      context.fillStyle = ink("down");
      context.fillRect(wide - up - down, top, down, Math.max(1, bottom - top));
    }
    context.globalAlpha = 1;
    // The height most of it changed hands at.
    const middle = Math.round(rise(seen.low + (seen.busiest + 0.5) * seen.tall));
    context.fillStyle = ink(study.color);
    context.globalAlpha = 0.6;
    context.fillRect(0, middle, wide, Math.max(1, Math.floor(ratio)));
    context.globalAlpha = 1;
  };

  const prices = (layer: Layer, pane: Pane) => {
    const { context, ink } = layer;
    const bars = told.bars!;
    const rows = rowsNow();
    const rise = riseOf(pane, own());
    const shape = shapeOf(slots.step, ratio);
    const inks = colors(ink);
    const inView = { ...slots, to: Math.min(slots.to, known) };
    if (told.look === "line" || told.look === "area" || told.look === "baseline") {
      const path = new Path2D();
      lineThrough(path, rows.close, inView, rise, 0, known);
      const color = ink("chart-1");
      const floor = pane.tall * ratio;
      const first = slots.from;
      if (told.look === "baseline") {
        const middle = Math.round(rise(told.baseline ?? rows.close[firstThere(first + 1)]));
        const under = areaThrough(rows.close, inView, rise, middle, known);
        for (const way of ["up", "down"] as const) {
          context.save();
          context.beginPath();
          if (way === "up") context.rect(0, 0, wide, middle);
          else context.rect(0, middle, wide, floor);
          context.clip();
          context.fillStyle = ink(way);
          context.globalAlpha = 0.13;
          context.fill(under);
          context.globalAlpha = 1;
          stroke(layer, path, ink(way), 1.75, true);
          context.restore();
        }
        context.fillStyle = ink("ink-3");
        for (let x = 0; x < wide; x += 6 * ratio) context.fillRect(x, middle, 3 * ratio, Math.max(1, Math.floor(ratio)));
        return;
      }
      if (told.look === "area") {
        const fade = context.createLinearGradient(0, pane.above * ratio, 0, floor);
        fade.addColorStop(0, `color-mix(in srgb, ${color} 26%, transparent)`);
        fade.addColorStop(1, `color-mix(in srgb, ${color} 3%, transparent)`);
        context.fillStyle = fade;
        context.fill(areaThrough(rows.close, inView, rise, floor, known));
      }
      stroke(layer, path, color, 1.75, true);
      return;
    }
    boxesOf(boxes, inView, rows, rise, bars);
    if (told.look === "bars") stems(context, boxes, shape, inks);
    else candles(context, boxes, shape, inks, told.look === "hollow");
  };

  const volume = (layer: Layer, pane: Pane, elapsed: number) => {
    const bars = told.bars!;
    if (!told.volume || !bars.traded || pane.tall <= 180) return false;
    const end = Math.min(known, slots.to);
    let most = 0;
    for (let index = slots.from, jump = Math.max(1, Math.floor((end - slots.from) / 20_000)); index < end; index += jump) if (bars.volume[index] > most) most = bars.volume[index];
    if (quick) volumes.jump();
    volumes.aim(0, most || 1);
    const more = volumes.step(quick ? 0 : elapsed);
    const floor = pane.tall * ratio;
    const per = (pane.tall * 0.16 * ratio) / volumes.high;
    const { open, close } = bars;
    columnsOf(layer.context, { ...slots, to: end }, shapeOf(slots.step, ratio), bars.volume, (value) => floor - value * per, floor, (bar) => (close[bar] >= open[bar] ? 0 : 1), [layer.ink("up-soft"), layer.ink("down-soft")]);
    return more;
  };

  const nights = (layer: Layer) => {
    const { bars, hours, clock } = told;
    if (!bars || !hours || bars.step >= 3_600_000 * 6) return;
    const { context, ink } = layer;
    const end = Math.min(known, slots.to);
    if ((end - slots.from) / slots.each > 4000) return;
    context.fillStyle = ink("ink");
    context.globalAlpha = 0.035;
    let begins = -1;
    for (let index = slots.from; index <= end; index += slots.each) {
      const minute = index < end ? minuteOf(clock, bars.time[index]) : hours[0];
      const outside = index < end && (minute < hours[0] || minute >= hours[1]);
      if (outside && begins < 0) begins = index;
      else if (!outside && begins >= 0) {
        context.fillRect(slots.edge(begins), 0, slots.edge(index) - slots.edge(begins), tall * ratio);
        begins = -1;
      }
    }
    context.globalAlpha = 1;
  };
  const midnights = new Map<number, number>();
  const minuteOf = (clock: Clock, time: number) => {
    const day = Math.floor(time / 86_400_000);
    let next = midnights.get(day);
    if (next === undefined) midnights.set(day, (next = clock.next(day * 86_400_000, "day")));
    return (((time - next) / 60_000) % 1440 + 1440) % 1440;
  };

  /** Where each mark is, those that would touch as one. */
  let spots: { x: number; y: number; marks: number[]; index: number }[] = [];
  const marks = (layer: Layer, pane: Pane) => {
    spots = [];
    const { bars } = told;
    if (!bars || !told.marks.length) return;
    const { context, ink } = layer;
    const floor = pane.top + pane.tall - 14;
    told.marks.forEach((mark, which) => {
      const index = lastThere(bars, bars.before(mark.at));
      if (index < slots.from || index >= Math.min(known, slots.to)) return;
      const x = slots.at(index) / ratio;
      const trade = mark.kind === "buy" || mark.kind === "sell";
      const near = spots.findLast((spot) => Math.abs(spot.x - x) < 17 && (told.marks[spot.marks[0]].kind === "buy" || told.marks[spot.marks[0]].kind === "sell" ? trade && told.marks[spot.marks[0]].kind === mark.kind && Math.abs(spot.x - x) < 9 : !trade));
      if (near) return void near.marks.push(which);
      const y = !trade ? floor : mark.kind === "buy" ? heightOf(pane, bars.low[index], own()) + 13 : heightOf(pane, bars.high[index], own()) - 13;
      spots.push({ x, y, marks: [which], index });
    });
    const middle = Math.floor(ratio) % 2 ? 0.5 : 0;
    for (const { x, y, marks: held } of spots) {
      const { kind } = told.marks[held[0]];
      const [cx, cy] = [Math.round(x * ratio) + middle, Math.round((y - pane.top) * ratio)];
      const unit = ratio;
      if (kind === "buy" || kind === "sell") {
        const way = kind === "buy" ? -1 : 1;
        // An arrow with a rim of the page, so it's read over anything.
        context.beginPath();
        context.moveTo(cx, cy + way * 6 * unit);
        context.lineTo(cx + 5.5 * unit, cy - way * 3 * unit);
        context.lineTo(cx - 5.5 * unit, cy - way * 3 * unit);
        context.closePath();
        context.lineJoin = "round";
        context.lineWidth = 3 * unit;
        context.strokeStyle = ink("surface");
        context.stroke();
        context.fillStyle = ink(kind === "buy" ? "up" : "down");
        context.fill();
        continue;
      }
      context.beginPath();
      context.arc(cx, cy, 8 * unit, 0, Math.PI * 2);
      context.fillStyle = ink("surface");
      context.fill();
      context.lineWidth = Math.max(1, Math.floor(unit));
      context.strokeStyle = ink("line-field");
      context.stroke();
      context.fillStyle = ink("ink-2");
      const box = (left: number, top: number, width: number, height: number) => context.fillRect(Math.round(cx + left * unit), Math.round(cy + top * unit), Math.max(1, Math.round(width * unit)), Math.max(1, Math.round(height * unit)));
      if (held.length > 1) {
        context.font = `600 ${10 * unit}px ${ink.family}`;
        context.textAlign = "center";
        context.textBaseline = "alphabetic";
        context.fillText(String(held.length), cx, cy + 3.6 * unit);
      } else if (kind === "news") [-3, -0.5, 2].forEach((top, row) => box(-3.5, top, row === 2 ? 4.5 : 7, 1));
      else if (kind === "figures") [3, 5, 7].forEach((height, column) => box(-3.5 + column * 2.75, 3.5 - height, 1.75, height));
      else {
        context.beginPath();
        context.arc(cx, cy, 3 * unit, 0, Math.PI * 2);
        context.lineWidth = 1.25 * unit;
        context.strokeStyle = ink("ink-2");
        context.stroke();
        box(-0.6, -0.6, 1.2, 1.2);
      }
    }
  };

  const base = (layer: Layer, elapsed: number): boolean | void => {
    const { context, ink } = layer;
    const { bars } = told;
    catchUp();
    layOut(layer, needs ? 0 : 3);
    if (!bars || !known) {
      hairline(layer, "across", tall, 0, layer.width, ink("line"));
      publish();
      return;
    }
    slots = slotsOf(view.from - bars.origin, view.to - bars.origin, wide);
    const first = between(Math.ceil(view.from - bars.origin), 0, known - 1);
    tail = lastThere(bars, known - 1);
    bases = told.scale === "percent" || told.others.length ? { own: bars.close[firstThere(first)] || 1, others: [] } : null;
    told.others.forEach(({ bars: other }) => {
      const kept = others.get(other)!;
      if (kept.from < bars.length || kept.row.length < bars.time.length) {
        kept.row = alongside(bars, other, kept.row, Math.min(kept.from, bars.length));
        kept.from = Number.POSITIVE_INFINITY;
      }
      let start = first;
      while (start < known - 1 && !(kept.row[start] > 0)) start += 1;
      bases!.others.push(kept.row[start] || 1);
    });
    const [wasCounted, { held, fit }] = [counted, price()];
    recount(price());

    let more = false;
    let letters = 0;
    const sides: Label[] = [];
    const lines: { pane: Pane; ticks: number[] }[] = [];
    for (const pane of order) {
      const aim = aims(pane);
      if (aim) {
        const [low, high] = aim[0] === aim[1] ? [aim[0] - Math.abs(aim[0]) * 0.01 - 1e-6, aim[1] + Math.abs(aim[1]) * 0.01 + 1e-6] : aim;
        // It jumps to the next thing it's aimed at.
        if (quick) pane.fit.jump();
        pane.fit.aim(low, pane.study ? high : clear(pane, low, high));
        if (pane.fit.step(quick ? 0 : elapsed)) more = true;
      }
      const [low, high] = pane.held ?? [pane.fit.low, pane.fit.high];
      pane.low = low;
      pane.per = Math.max(1, pane.tall - pane.above - pane.below) / (high - low || 1);
      const words = wordsOf(pane);
      letters = Math.max(letters, words.letters);
      sides.push(...words.labels);
      lines.push({ pane, ticks: words.ticks });
    }
    const beside = besides(price());
    // Whatever has a stroke of its colour before it needs a little more room than its letters.
    letters = Math.max(letters, tail < 0 ? 0 : tagOf(bars.close[tail]).length + (told.others.length ? 2 : 0), ...told.lines.map((line) => told.say(line.price).length + 1), ...beside.map(({ label }) => (label ? label.text.length + 2 : 0)));
    if (sideFor(letters) > needs) {
      // Another figure to a price: the scale takes the room, and this is drawn again before anybody sees it.
      layOut(layer, letters);
      // Another width may begin at another bar, and then what it's counted from is another price.
      counted = wasCounted;
      Object.assign(price(), { held, fit });
      return base(layer, 0);
    }
    // Only now is it known how wide the plot is, and it begins where that has it begin.
    if (!begun) setTimeout(() => waiting.forEach((ask) => ask()));
    [begun, kept] = [true, null];
    if (needs !== needed) latest().onSide?.((needed = needs));

    context.setTransform(1, 0, 0, 1, 0, 0);
    context.lineJoin = "round";
    context.lineCap = "round";
    context.save();
    context.beginPath();
    context.rect(0, 0, wide, Math.round(tall * ratio));
    context.clip();
    nights(layer);
    const thin = Math.max(1, Math.floor(ratio));
    const apart = Math.max(1, (56 * ratio) / slots.step) * slots.each;
    // Dates are shorter to say than hours, so they stand nearer one another.
    const dates = (apart * 42) / 56;
    ticks = barTicks(bars, told.clock, view.from - bars.origin, view.to - bars.origin, apart, dates);
    context.fillStyle = ink("line");
    context.globalAlpha = 0.75;
    for (const { index, rank } of ticks) if (rank && index < known) context.fillRect(slots.edge(index) - (thin >> 1), 0, thin, tall * ratio);
    context.globalAlpha = 1;
    for (const { pane, ticks: values } of lines) {
      const [top, height] = [Math.round(pane.top * ratio), Math.round(pane.tall * ratio)];
      context.save();
      context.beginPath();
      context.rect(0, top, wide, height);
      context.clip();
      context.translate(0, top);
      context.fillStyle = ink("line");
      context.globalAlpha = 0.6;
      const rise = riseOf(pane);
      for (const value of values) context.fillRect(0, Math.round(rise(value)), wide, thin);
      context.globalAlpha = 1;
      if (pane.study) {
        plots(layer, pane, pane.study, "under");
        plots(layer, pane, pane.study, "over");
      } else {
        const over = told.studies.map((each) => studies.get(each.key)!).filter((study) => study.known.over && !study.hidden);
        if (volume(layer, pane, elapsed)) more = true;
        for (const study of over) study.known.kind === "profile" ? profile(layer, pane, study) : plots(layer, pane, study, "under");
        prices(layer, pane);
        for (const study of over) if (study.known.kind !== "profile") plots(layer, pane, study, "over");
        told.others.forEach(({ bars: other, color }, index) => {
          const path = new Path2D();
          lineThrough(path, others.get(other)!.row, slots, riseOf(pane, bases!.others[index]), 0, known);
          stroke(layer, path, ink(color), 1.5, true);
        });
        marks(layer, pane);
        farthest(layer, pane);
        now(layer, pane);
      }
      context.restore();
    }
    context.restore();
    // Between the plot and its scales, and between one pane and the next.
    context.fillStyle = ink("line");
    const floor = Math.round(tall * ratio);
    context.fillRect(0, floor, Math.round(layer.width * ratio), thin);
    for (const pane of order.slice(1)) context.fillRect(0, Math.round(pane.top * ratio), Math.round(layer.width * ratio), thin);
    // Under every word a stroke, and a fainter one for each of the next smaller thing: a bar is counted from the nearest.
    const stand = (x: number, long: number) => {
      if (x >= 0 && x < wide) context.fillRect(x, floor, thin, Math.round(long * ratio));
    };
    context.fillStyle = ink("line-field");
    for (const index of barStrokes(bars, told.clock, view.from - bars.origin, view.to - bars.origin, apart, dates, apart / 9)) stand(Math.round(slots.at(index)) - (thin >> 1), 3);
    context.fillStyle = ink("ink-3");
    // A day, a month or a year begins between two bars, where its line is.
    for (const { index, rank } of ticks) stand((rank ? slots.edge(index) : Math.round(slots.at(index))) - (thin >> 1), 5);

    stood(layer, beside);
    // Half a figure looking out from under a tag is read as another figure, so one that would be isn't there.
    const taken = [...tagged].map(([key, { y }]) => [y - 17, y + (key === "last" && left?.textContent ? 32 : 17)]);
    for (const each of order) for (const label of each.study ? valueOn(each, each.study) : []) {
      sides.push(label);
      taken.push([label.y - 9, label.y + 25]);
    }
    words.sides = [...sides.filter(({ kind, y }) => kind === "value" || !taken.some(([top, bottom]) => y + 8 > top && y + 8 < bottom)).map((label): Label => (label.kind === "value" ? label : { ...label, x: plot + side - EDGE, align: "end" })), ...beside.flatMap(({ key, label }): Label[] => {
      const place = tagged.get(key);
      return label && place ? [{ ...label, x: plot + 2, y: place.y - 8, kind: place.way ? `${label.kind} ${place.way}` : label.kind }] : [];
    })];
    words.times = ticks.map(({ index, text, rank }): Label => ({ key: `${index + bars.origin}`, text, x: (rank ? slots.edge(index) : slots.at(index)) / ratio, y: tall + 6, align: "middle", kind: rank ? "loud" : "" })).filter(({ x, text }) => x > (text.length * LETTER) / 2 - 2 && x < plot - (text.length * LETTER) / 2 + 2);
    words.shown = "";
    root.toggleAttribute("data-away", view.goal[1] < bars.origin + known - 1);
    if (told.onEarlier && !asked && begun && view.from < bars.origin + (view.to - view.from) * 0.6) {
      // Asked once, and again when something has come. When nothing has, there's no more.
      asked = true;
      void latest().onEarlier!();
    }
    quick = false;
    // What lies over it stands on the same scales, whichever of the two was asked for.
    stage.redraw(1);
    return more;
  };

  /** The figures at the side and the words along the bottom, before what the crosshair says takes the place of some. */
  const words = { sides: [] as Label[], times: [] as Label[], shown: "" };

  /** The bar a pixel's worth of the plot from the left goes up to, and what's highest until there. */
  const highestTo = (across: number) => {
    const bars = told.bars!;
    const end = Math.min(known, Math.ceil(view.from - bars.origin + (across / plot) * (view.to - view.from) + 0.5));
    let high = end > slots.from ? bars.highs.read(slots.from, end).high / own() : Number.NaN;
    told.others.forEach(({ bars: other }, index) => {
      const { row } = others.get(other)!;
      for (let bar = slots.from; bar < end; bar += 1) if (!(row[bar] / bases!.others[index] <= high)) high = row[bar] / bases!.others[index];
    });
    return high;
  };
  /** The rows at the top left, each as wide and as far down as it is. Asked of the browser once, when they may have changed. */
  let rows: { wide: number; up: number; down: number }[] | null = null;
  /** The bars that would be under what's said at the top left have the scale give way a little, so nothing has to be read through anything. */
  const clear = (pane: Pane, low: number, high: number) => {
    if (!rows) {
      write(at === null ? tail : at - told.bars!.origin);
      rows = [...root.querySelectorAll<HTMLElement>('[data-pane="price"] .bisel-market-row')].map((row) => ({ wide: row.offsetLeft + row.offsetWidth, up: row.offsetTop, down: row.offsetTop + row.offsetHeight }));
    }
    const room = pane.tall - pane.above - pane.below;
    const per = room / (high - low);
    let next = per;
    for (const { wide: across, down } of rows) {
      const top = into(pane, highestTo(across + 6));
      if (top > low) next = Math.min(next, (pane.tall - pane.below - down - 4) / (top - low));
    }
    // It's the prices that are being looked at, and they keep most of the height whatever is said.
    return low + room / Math.max(next, per * 0.62);
  };

  /** Which of an indicator's plots is what it comes to, when it's to be said in one figure. */
  const mainOf = ({ key, known: { kind, over, plots } }: StudyOf) => {
    if (kind === "volume") return 0;
    // Five lines that cross one another aren't one figure.
    if (over && kind === "ichimoku") return -1;
    return plots.findIndex((plot, index) => (plot.draw ?? "line") === "line" && !plot.faint && valueOf(key, index, tail) === valueOf(key, index, tail));
  };
  const valueWords = ({ known: { kind, range } }: StudyOf, value: number) => (kind === "volume" || kind === "obv" ? told.sayMuch(value) : told.say(value, range ? 0 : undefined));
  const valueOn = (pane: Pane, study: Study): Label[] => {
    const which = study.hidden || tail < 0 ? -1 : mainOf(study);
    if (which < 0) return [];
    const value = valueOf(study.key, which, tail);
    const y = heightOf(pane, value);
    if (y < pane.top + 8 || y > pane.top + pane.tall - 8) return [];
    return [{ key: `value|${study.key}`, text: valueWords(study, value), mark: `var(--bisel-${study.known.plots[which].token ?? study.color})`, kind: "value", x: plot + 2, y: y - 8 }];
  };

  /** Where everything at the side of the prices has gone, by its key. */
  let tagged: ReadonlyMap<string, Tagged> = new Map();
  type Beside = Tag & { color: string; label: Pick<Label, "key" | "text" | "mark" | "kind"> | null };
  /** What stands at the side beside the last price: what's to be moved, what it's held against, and what its averages have come to. */
  const besides = (pane: Pane): Beside[] => {
    const lines = told.lines.map((line): Beside => ({ key: `line|${line.id}`, y: heightOf(pane, line.price, own()), half: 10, color: LINE[line.kind ?? "level"], label: null }));
    const ends = told.others.flatMap(({ name, bars: other, color }, index): Beside[] => {
      const { row } = others.get(other)!;
      let last = known - 1;
      while (last > 0 && row[last] !== row[last]) last -= 1;
      const base = bases!.others[index];
      const key = `end|${name}`;
      return row[last] === row[last] ? [{ key, y: heightOf(pane, row[last], base), half: 9, color, label: { key, text: told.sayShare(row[last] / base - 1), mark: `var(--bisel-${color})`, kind: "beside" } }] : [];
    });
    const over = told.studies.filter((each) => each.known.over && !each.hidden && each.known.kind !== "profile");
    // What's to be pressed and what was asked for come first. The averages are said if there's still room to see the scale itself.
    const room = Math.floor((pane.tall * 0.55) / 20) - lines.length - ends.length - 1;
    const values = over.length > room ? [] : over.flatMap((study): Beside[] => {
      const which = tail < 0 ? -1 : mainOf(study);
      const value = valueOf(study.key, which, tail);
      const y = heightOf(pane, value, own());
      if (which < 0 || !(y > pane.top && y < pane.top + pane.tall)) return [];
      const [key, color] = [`value|${study.key}`, study.known.plots[which].token ?? study.color];
      return [{ key, y, half: 8, color, label: { key, text: bases ? told.sayShare(value / own() - 1) : valueWords(study, value), mark: `var(--bisel-${color})`, kind: "value" } }];
    });
    return [...lines, ...ends, ...values];
  };
  /** Puts them all where there's room, and leads from each that has had to move to where it's about. */
  const stood = (layer: Layer, beside: readonly Beside[]) => {
    const pane = price();
    const last = tail < 0 ? null : { key: "last", y: heightOf(pane, told.bars!.close[tail], own()), half: 9 };
    tagged = placeTags(last, beside, pane.top + 1, pane.top + pane.tall - 1, left?.textContent ? 15 : 0);
    const { context, ink } = layer;
    const thin = Math.max(1, Math.floor(ratio));
    for (const { key, y, color } of beside) {
      const { y: now, way } = tagged.get(key)!;
      if (way || Math.abs(now - y) < 2) continue;
      context.fillStyle = ink(color);
      context.fillRect(Math.round(plot * ratio), Math.round(Math.min(now, y) * ratio), thin, Math.round(Math.abs(now - y) * ratio));
    }
    if (!last) return;
    const { y, way } = tagged.get("last")!;
    parts.last.style.transform = `translateY(${y.toFixed(1)}px)`;
    leads(parts.last, way);
  };
  /** Which way to go for what isn't in view. */
  const leads = (tag: HTMLElement, way: Tagged["way"]) => (way ? (tag.dataset.out = way) : delete tag.dataset.out);

  /** The highest and the lowest in view, each with its price beside it: what's asked first of any chart. */
  let extremes: Label[] = [];
  const farthest = (layer: Layer, pane: Pane) => {
    extremes = [];
    const bars = told.bars!;
    if (!rows?.length || told.others.length || pane.tall < 180) return;
    const [first, end] = [between(Math.ceil(view.from - bars.origin), 0, known), between(Math.floor(view.to - bars.origin) + 1, 0, known)];
    if (end - first < 8) return;
    const plain = told.look === "line" || told.look === "area" || told.look === "baseline";
    const { context, ink } = layer;
    for (const way of ["high", "low"] as const) {
      const best = farthestOf(plain ? bars.close : bars[way], first, end, way === "high", plain ? undefined : way === "high" ? bars.highs : bars.lows);
      if (best < 0) continue;
      const value = plain ? bars.close[best] : bars[way][best];
      const [x, y] = [slots.at(best) / ratio, heightOf(pane, value, own())];
      const text = told.say(value);
      // Towards where there's more room, and not over the words at the top left.
      const right = x < plot / 2;
      const to = x + (right ? 22 : -22);
      const width = text.length * LETTER;
      if (y < pane.top + 9 || y > pane.top + pane.tall - 9 || rows.some(({ wide: across, down }) => y - 9 < down && (right ? to : to - width) < across + 4)) continue;
      context.fillStyle = ink("ink-3");
      context.fillRect(Math.round(Math.min(x, to) * ratio), Math.round((y - pane.top) * ratio), Math.round(22 * ratio), Math.max(1, Math.floor(ratio)));
      // A price of somebody's that's as low would strike it out.
      const struck = told.lines.map((line) => heightOf(pane, line.price, own())).find((height) => Math.abs(height - y) < 8);
      extremes.push({ key: `far|${way}`, text, x: to + (right ? 4 : -4), y: struck === undefined ? y - 8 : struck < y || (struck === y && way === "low") ? struck + 1 : struck - 17, align: right ? "start" : "end", kind: "far" });
    }
  };

  /** The price as it stands: a line across, and its tag at the side. */
  let priced: number | null = null;
  const now = (layer: Layer, pane: Pane) => {
    if (tail < 0) return;
    const bars = told.bars!;
    const close = bars.close[tail];
    const y = heightOf(pane, close, own());
    const { context, ink } = layer;
    const height = Math.round((y - pane.top) * ratio);
    context.fillStyle = ink(told.others.length ? "chart-1" : rose(close) ? "up" : "down");
    context.globalAlpha = 0.8;
    const thin = Math.max(1, Math.floor(ratio));
    for (let x = slots.at(tail) + slots.step; x < wide; x += 4 * thin) context.fillRect(Math.max(0, Math.round(x)), height, 2 * thin, thin);
    context.globalAlpha = 1;
    parts.last.toggleAttribute("data-among", told.others.length > 0);
    // Counted from the left edge it's another figure as that moves, though the price is the same.
    if (priced !== close || shared || told.scale === "percent") turn(close, rose(close));
  };
  /** Whether it's up: against the close before, as every list of prices has it, and as the line at the top says. Counted from the left edge, against that. */
  const rose = (close: number) => {
    const bars = told.bars!;
    const before = lastThere(bars, tail - 1);
    return close >= (bases ? own() : before < 0 ? bars.open[tail] : bars.close[before]);
  };
  const tagOf = (close: number) => (bases && told.scale === "percent" ? told.sayShare(close / own() - 1) : told.say(close));
  /** Whether it says how much it has changed, and not what it is. */
  let shared = false;
  const turn = (close: number, up: boolean) => {
    const tag = parts.last;
    shared = told.scale === "percent";
    const [still, turns] = tag.querySelectorAll<HTMLElement>("[data-digits]");
    const text = tagOf(close);
    const was = still.textContent! + turns.textContent!;
    if (was === text && tag.dataset.way === (up ? "up" : "down")) return void (priced = close);
    let same = 0;
    while (same < text.length - 1 && text[same] === was[same] && text.length === was.length) same += 1;
    reword(still, text.slice(0, same));
    reword(turns, text.slice(same));
    tag.dataset.way = up ? "up" : "down";
    // Only the figures that are others move, the way the price went.
    if (priced !== null && priced !== close && !quick && tag.isConnected) {
      turns.animate([{ opacity: 0.2, transform: prefersReducedMotion() ? "none" : `translateY(${close > priced ? 45 : -45}%)` }, { opacity: 1, transform: "none" }], { duration: 200, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
    }
    priced = close;
  };
  let counting: ReturnType<typeof setInterval> | undefined;
  const left = parts.last.querySelector<HTMLElement>("[data-left]");
  /** How long until the bar closes. */
  const countDown = () => {
    const { bars } = told;
    if (!left) return;
    if (!bars || !told.now || told.until !== null) return reword(left, "");
    const rest = Math.max(0, bars.time[bars.length - 1] + bars.step - told.now()) / 1000;
    const [hours, minutes, seconds] = [Math.floor(rest / 3600), Math.floor(rest / 60) % 60, Math.floor(rest) % 60];
    const words = hours > 47 ? "" : `${hours ? `${hours}:${String(minutes).padStart(2, "0")}` : minutes}:${String(seconds).padStart(2, "0")}`;
    if (left.textContent !== words) reword(left, words);
  };

  /** The first bar with prices from one on. */
  const firstThere = (from: number) => {
    const bars = told.bars!;
    let index = between(from, 0, known - 1);
    while (index < known - 1 && bars.close[index] !== bars.close[index]) index += 1;
    return index;
  };

  /** Writes what every line at the top says, for the bar that's read or the last one. */
  let cells: HTMLElement[] | null = null;
  const wrote = new WeakMap<HTMLElement, string>();
  const write = (index: number) => {
    const bars = told.bars!;
    cells ??= [...root.querySelectorAll<HTMLElement>("[data-cell]")];
    const last = lastThere(bars, index - 1);
    const before = last < 0 ? bars.open[index] : bars.close[last];
    for (const cell of cells) {
      const [name, plotted] = cell.dataset.cell!.split("|");
      let text = "";
      if (name === "open" || name === "high" || name === "low" || name === "close") text = told.say(bars[name][index]);
      else if (name === "change" || name === "share") {
        const by = bars.close[index] - before;
        text = name === "share" ? told.sayShare(by / before) : signed(told, by);
        cell.dataset.way = by >= 0 ? "up" : by < 0 ? "down" : "";
      } else if (name === "since") text = bases ? told.sayShare(bars.close[index] / bases.own - 1) : "";
      else if (name === "volume") text = told.sayMuch(bars.volume[index]);
      else if (name === "other") {
        const other = told.others[Number(plotted)];
        const row = other && others.get(other.bars)?.row;
        text = row && row[index] === row[index] && bases ? told.sayShare(row[index] / bases.others[Number(plotted)] - 1) : "–";
      } else {
        const study = studies.get(name);
        const value = plotted === "any" ? (study?.known.plots.map((_, plot) => valueOf(name, plot, index)).find((each) => each === each) ?? Number.NaN) : valueOf(name, Number(plotted), index);
        text = value !== value ? "–" : study?.known.kind === "volume" || study?.known.kind === "obv" ? told.sayMuch(value) : told.say(value, study?.known.range ? 1 : undefined);
      }
      if (wrote.get(cell) === text) continue;
      wrote.set(cell, text);
      reword(cell, text);
    }
  };
  const valueOf = (key: string, which: number, index: number) => {
    const study = studies.get(key);
    const from = index - (study?.known.plots[which]?.shift ?? 0);
    return from >= 0 && from < known ? (study?.rows[which]?.[from] ?? Number.NaN) : Number.NaN;
  };

  const over = (layer: Layer) => {
    const { context, ink } = layer;
    const { bars } = told;
    if (!bars || !known) return;
    const origin = bars.origin;
    const index = at === null ? null : at - origin;
    const shown = index === null ? Math.max(0, tail) : between(index, 0, known - 1);
    write(shown);

    context.save();
    context.beginPath();
    context.rect(0, 0, plot, price().tall);
    context.clip();
    noted.length = 0;
    noted.push(...extremes);
    for (const line of told.lines) priceLine(layer, line);
    drawer?.draw(layer);
    context.restore();
    if (drawer) noted.push(...drawer.words());
    notes.set(noted, true);
    drawer?.veil(layer, tall);

    const along = index === null ? null : slots.at(index) / ratio;
    const [crossTag, momentTag] = [parts.cross, parts.moment];
    const inView = along !== null && along >= 0 && along <= plot;
    momentTag.toggleAttribute("data-on", inView);
    let height: number | null = null;
    /** What the moment says takes this much of the bottom. */
    let [middle, half] = [Number.NEGATIVE_INFINITY, 0];
    if (inView) {
      const thin = 1;
      context.globalAlpha = 0.42;
      hairline(layer, "down", along, 0, tall, ink("ink"), thin);
      context.globalAlpha = 1;
      const text = told.clock.moment(bars.moment(at!), bars.step);
      if (momentTag.textContent !== text) reword(momentTag, text);
      half = (text.length * LETTER) / 2 + 8;
      middle = between(along, Math.min(half, plot / 2), Math.max(plot / 2, plot + side - half));
      momentTag.style.transform = `translate(${middle.toFixed(1)}px, ${tall + 4}px) translateX(-50%)`;
      const pane = hand ? order[hand.pane] : price();
      const read = hand ? caughtAt(hand, index!) : pointed ? (pointed.price === null ? Number.NaN : heightOf(pane, pointed.price, own())) : heightOf(pane, bars.close[lastThere(bars, shown)], own());
      if (pane && read === read) {
        height = between(read, pane.top, pane.top + pane.tall);
        context.globalAlpha = 0.42;
        hairline(layer, "across", height, 0, plot, ink("ink"), thin);
        context.globalAlpha = 1;
        const value = valueAt(pane, height, own());
        const { study } = pane;
        const said = study ? (study.known.kind === "volume" || study.known.kind === "obv" ? told.sayMuch(value) : told.say(value, study.known.range ? 1 : undefined)) : bases ? told.sayShare(value / own() - 1) : told.say(value);
        if (crossTag.textContent !== said) reword(crossTag, said);
        crossTag.style.transform = `translateY(${between(height, pane.top + 9, pane.top + pane.tall - 9).toFixed(1)}px)`;
      }
    }
    crossTag.toggleAttribute("data-on", height !== null);
    // What the crosshair says stands over figures of the scales. One that's half under it isn't there.
    const free = { sides: height === null ? words.sides : words.sides.filter(({ y }) => Math.abs(y + 8 - height!) > 16), times: inView ? words.times.filter(({ x, text }) => Math.abs(x - middle) > half + (text.length * LETTER) / 2 + 3) : words.times };
    const now = `${free.sides.length} ${free.times.length} ${free.sides[0]?.key} ${free.times[0]?.key} ${height === null ? "" : words.sides.findIndex(({ y }) => Math.abs(y + 8 - height!) <= 16)}`;
    if (now !== words.shown) {
      words.shown = now;
      figures.set(free.sides, true);
      times.set(free.times, true);
    }

    const mark = markAt(index);
    publish(index === null || index >= known || index < 0 ? null : index, mark === null ? null : spots[mark].marks);
    if (mark === null) card.hide();
    else {
      const spot = spots[mark];
      card.place({ from: spot.x, width: plot, height: price().tall, y: spot.y, finger: hand?.touch ? hand : null });
    }
  };
  /** The marks a hand is on, or that belong to the bar the keys are on. */
  const markAt = (index: number | null) => {
    if (!spots.length || index === null || moving) return null;
    const found = hand ? spots.findIndex((spot) => Math.hypot(spot.x - hand!.x, spot.y - hand!.y) < (hand!.touch ? 22 : 12)) : keyed ? spots.findIndex((spot) => spot.index === index) : -1;
    return found < 0 ? null : found;
  };
  const nearest = (index: number, value: number) => {
    const { open, high, low, close } = told.bars!;
    return [open[index], high[index], low[index], close[index]].reduce((best, each) => (Math.abs(each - value) < Math.abs(best - value) ? each : best));
  };
  /** How high the hand is, or the price it's caught on. */
  const caughtAt = (spot: Spot & { pane: number }, index: number) => {
    const pane = order[spot.pane];
    return pane && !pane.study && told.magnet && index >= 0 && index < known && isThere(told.bars!, index) ? heightOf(pane, nearest(index, valueAt(pane, spot.y, own())), own()) : spot.y;
  };

  /** Words over the prices: what a line is, and what has been written on them. They're the page's, since a canvas takes longer over a rim of letters than over all the bars. */
  const noted: Label[] = [];
  /** Which of its places each line's words are in. */
  const seats = new Map<string, number>();
  const LINE = { order: "accent", stop: "down", alert: "highlight", level: "ink-2" };
  const priceLine = (layer: Layer, line: PriceLine) => {
    const pane = price();
    const { context, ink } = layer;
    const y = heightOf(pane, line.price, own());
    const color = ink(LINE[line.kind ?? "level"]);
    const held = moving?.id === line.id || hovered === line.id;
    const tag = root.querySelector<HTMLElement>(`[data-line="${CSS.escape(line.id)}"]`);
    const out = y < pane.top - 1 || y > pane.top + pane.tall + 1;
    const place = tagged.get(`line|${line.id}`);
    if (tag && place) {
      tag.style.transform = `translateY(${place.y.toFixed(1)}px)`;
      leads(tag, place.way);
    }
    if (out) return;
    context.globalAlpha = held ? 1 : 0.85;
    // Never through the names and their figures: it begins after them.
    const from = Math.max(0, ...(rows ?? []).filter(({ up, down }) => y > up && y < down).map((row) => row.wide + 8));
    if (line.kind === "stop") hairline(layer, "across", y, from, plot, color, held ? 1.5 : 1);
    else dashes(layer, "across", y, from, plot, color, held ? 1.5 : 1, line.kind === "alert" ? [2, 3] : [6, 4]);
    context.globalAlpha = 1;
    // Beside its line: at the far end of it from the last bars, which are what's being looked at, or past what's said at the top left, or at the near end.
    const last = told.bars!.close[Math.max(0, tail)];
    const text = line.away === false ? line.label : `${line.label}  ${told.sayShare(line.price / last - 1)}`;
    const wide = 8 + text.length * LETTER;
    /** Where the words at the top left end, as low as `top`. */
    const past = (top: number) => Math.max(0, ...(rows ?? []).filter(({ down }) => top < down).map((row) => row.wide + 16));
    const spots = [() => 8, past, () => plot - wide].flatMap((where, column) => [y - 18, y + 2].map((top, under) => ({ x: where(top), y: top, as: column * 2 + under }))).filter(({ x }) => x > 0 && x + wide <= plot);
    /** Clear of the panel's edges, of the words at the top left, of the highest price and the lowest, and of what other lines say. */
    const fits = ({ x, y: top }: (typeof spots)[number]) =>
      top > pane.top + 2 && top < pane.top + pane.tall - 18 &&
      !rows?.some(({ wide: across, down }) => top < down && x < across) &&
      !noted.some((other) => {
        const width = other.text.length * LETTER + 4;
        const start = other.align === "end" ? other.x - width : other.x;
        return Math.abs(other.y - top) < 14 && start < x + wide && x < start + width;
      });
    /** And of the bars. */
    const open = ({ x, y: top }: (typeof spots)[number]) => {
      const a = (view.to - view.from) / plot;
      const [from, to] = [slots.from + Math.floor(x * a), slots.from + Math.ceil((x + wide) * a) + 1].map((each) => between(each, 0, known));
      return to <= from || top > heightOf(pane, told.bars!.lows.read(from, to).low, own()) || top + 16 < heightOf(pane, told.bars!.highs.read(from, to).high, own());
    };
    // It stays where it is for as long as it can: prices that keep coming would have it hop about.
    const fitting = spots.filter(fits);
    const before = fitting.find((each) => each.as === seats.get(line.id));
    const best = (before && open(before) ? before : fitting.find(open)) ?? before ?? fitting[0];
    if (best) seats.set(line.id, best.as);
    // With no room anywhere it's said when it's pointed at. Its tag at the side has the price meanwhile.
    const spot = best ?? (held ? { x: 8, y: y + 2 } : null);
    if (spot) noted.push({ key: `line|${line.id}`, text, x: spot.x, y: spot.y, align: "start", kind: held ? "name" : "note" });
  };

  const publish = (index: number | null = null, marks: readonly number[] | null = null) => {
    const edition = told.bars?.edition ?? 0;
    if (seen.index === index && seen.marks?.join() === marks?.join() && seen.keyed === keyed && (seen.edition === edition || index === null)) return;
    seen = { index, marks, keyed, edition };
    listeners.forEach((listener) => listener());
  };

  const stage = createStage(parts.picture, [base, over], {
    onSize() {
      quick = true;
      placed = "";
      rows = null;
    },
  });

  const paneAt = (y: number) => Math.max(0, order.findLastIndex((pane) => y >= pane.top));
  const lineAt = (spot: { x: number; y: number }, touch: boolean) => {
    const pane = price();
    if (spot.y > pane.tall) return null;
    let [best, near] = [null as PriceLine | null, touch ? 14 : 5];
    for (const line of told.lines) {
      const away = Math.abs(heightOf(pane, line.price, own()) - spot.y);
      if (!line.fixed && away <= near) [best, near] = [line, away];
    }
    return best;
  };
  let hovered: string | null = null;
  let grip: { pane: Pane; low: number; high: number } | null = null;
  /** The pane a drag began in. */
  let pulled: Pane | null = null;
  /** The upright scale in a hand: it only goes along once somebody has taken it off following. */
  const upright: View = Object.assign(Object.create(null) as View, {
    from: 0, to: 1, goal: [0, 1] as const, whole: [0, 1] as const, moving: false, isWhole: true,
    reach() {}, go() {}, home() {}, zoom() {}, pan() {},
    grab() {
      grip = pulled?.held ? { pane: pulled, low: pulled.held[0], high: pulled.held[1] } : null;
    },
    hold(start: number) {
      if (!grip) return;
      const by = (start * tall) / grip.pane.per;
      grip.pane.held = [grip.low + by, grip.high + by];
      stage.redraw();
    },
    release: () => void (grip = pulled = null),
    subscribe: () => () => {},
  });
  const look = (spot: Spot | null) => {
    const inside = spot && (spot.touch || (spot.x >= 0 && spot.x <= plot && spot.y >= 0 && spot.y <= tall));
    hand = inside ? { ...spot, x: between(spot.x, 0, plot), y: between(spot.y, 0, tall), pane: paneAt(spot.y) } : null;
    keyed = false;
    if (hand) pointed = null;
    if (hand || !pointed) read.own();
    // At the very edge it's the first bar whose middle is there to be crossed, and not the one that's half gone.
    if (!pointed) at = hand && told.bars ? between(Math.round(view.from + (hand.x / plot) * (view.to - view.from)), Math.ceil(view.from), Math.floor(view.to)) : null;
    const line = hand && !hand.touch && !drawer?.busy ? lineAt(hand, false) : null;
    hovered = line?.id ?? null;
    hands.style.cursor = !hand ? "" : (drawer?.over(hand) ?? (line ? "ns-resize" : "crosshair"));
    sendSoon();
    stage.redraw(1);
  };
  const detach = attachHands(hands, {
    x: inHand,
    y: upright,
    plot: () => ({ left: 0, top: 0, width: plot, height: tall }),
    drag(event, rested) {
      const touch = event.pointerType === "touch";
      const box = root.getBoundingClientRect();
      // A finger that's quick hasn't read anything yet.
      const spot = hand ?? { x: event.clientX - box.left, y: event.clientY - box.top, touch };
      pulled = order[paneAt(spot.y)] ?? null;
      if (drawer?.wants(spot, event, rested || !touch)) return "stretch";
      // An order isn't moved by a thumb that was on its way down the page. It has to be held first.
      const line = rested || !touch ? lineAt(spot, touch) : null;
      if (!line) return "move";
      moving = { id: line.id, from: spot.y, price: line.price };
      return "stretch";
    },
    onRead: look,
    onHold(held) {
      gripped = held;
      root.toggleAttribute("data-held", held);
      if (!held) sendSoon();
    },
    onStretch(start, end, done) {
      if (moving) {
        const pane = price();
        const y = heightOf(pane, moving.price, own()) + end.y - moving.from;
        latest().onLine(moving.id, tick(valueAt(pane, between(y, pane.top, pane.top + pane.tall), own())), done);
        if (done) moving = null;
        look(done && end.touch ? null : end);
        return;
      }
      look(end);
      drawer?.stretch(start, end, done);
      if (done && end.touch) look(null);
    },
    onTap(spot) {
      if (spot.x > plot || spot.y > tall) return;
      drawer?.tap(spot);
      stage.redraw(1);
    },
    onBack() {
      if (!drawer?.busy && !drawer?.holds) self.home();
    },
    onPass: () => latest().onPass(),
  });

  /** Dragging a scale stretches it, and a double click lets it follow again. */
  const strips = new AbortController();
  const stretch = (strip: HTMLElement, begin: (event: PointerEvent) => (event: PointerEvent) => void, ended?: () => void) =>
    strip.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      strip.setPointerCapture(event.pointerId);
      const move = begin(event);
      const all = new AbortController();
      strip.addEventListener("pointermove", (next) => next.pointerId === event.pointerId && move(next), all);
      for (const type of ["pointerup", "pointercancel"] as const)
        strip.addEventListener(type, () => {
          all.abort();
          ended?.();
        }, all);
    }, strips);
  const topOf = () => root.getBoundingClientRect().top;
  const hold = (pane: Pane, low: number, high: number) => {
    const was = price().held !== null;
    pane.held = [low, high];
    if (!pane.study && !was) latest().onAuto(false);
    stage.redraw();
  };
  const loosen = (pane: Pane) => {
    if (!pane.held) return;
    // From where it is to where it would be, and not from where it was before.
    [pane.fit, pane.held] = [refit(pane.held), null];
    if (!pane.study) latest().onAuto(true);
    stage.redraw();
  };
  const refit = ([low, high]: [number, number]) => {
    const fit = createFit(0.055);
    fit.aim(low, high);
    return fit;
  };
  stretch(parts.side, (event) => {
    const pane = order[paneAt(event.clientY - topOf())];
    const [low, high] = pane.held ?? [pane.fit.low, pane.fit.high];
    const give = pane.tall * 0.2;
    const from = pane.top + pane.tall - (event.clientY - topOf());
    return (next) => {
      const now = pane.top + pane.tall - (next.clientY - topOf());
      if (Math.abs(next.clientY - event.clientY) < 2 && !pane.held) return;
      const times = Math.max(0.05, (Math.max(0, from) + give) / (Math.max(0, now) + give));
      const middle = (low + high) / 2;
      hold(pane, middle - ((high - low) / 2) * times, middle + ((high - low) / 2) * times);
    };
  });
  parts.side.addEventListener("dblclick", (event) => {
    event.stopPropagation();
    loosen(order[paneAt(event.clientY - topOf())]);
  }, strips);
  stretch(parts.foot, (event) => {
    const box = root.getBoundingClientRect();
    const from = between(box.left + plot - event.clientX, 12, plot);
    const [start, end] = [view.from, view.to];
    view.grab();
    scaling = end - start;
    return (next) => {
      const now = between(box.left + plot - next.clientX, 12, plot);
      const width = between((end - start) * (now / from), wide / (WIDEST * ratio), wide / fullest());
      inHand.hold(end - width, end);
    };
  }, () => {
    if (!scaling) return;
    scaling = 0;
    inHand.release(0);
  });
  parts.foot.addEventListener("dblclick", (event) => {
    event.stopPropagation();
    self.home();
  }, strips);

  let fed: (() => void) | undefined;
  const feed = () => {
    const before = told;
    told = latest();
    pulls.clear();
    const { bars } = told;
    // Per cents are shorter to say than most prices, and the plot has what they leave.
    if (before.scale !== told.scale || !before.others.length !== !told.others.length) needs = 0;
    if (bars !== from) {
      fed?.();
      const same = begun && known > 0 && from !== null && bars !== null && of === told.label;
      if (same && from) {
        const [start, end] = view.goal;
        const last = from.origin + known - 1;
        const about = at !== null && at > start && at < end ? at : (start + end) / 2;
        kept = lastPlace ??= { moment: from.moment(about), share: (about - start) / (end - start), step: stepOf(view.goal), ends: end >= last ? end - last - 0.5 : null };
      } else kept = lastPlace = null;
      // A year is a year of whatever it is, and two days were days of what was here before.
      if (chosen && "from" in chosen && !same) chosen = null;
      const lasts = same && from!.origin === bars!.origin && from!.step === bars!.step && from!.time[0] === bars!.time[0];
      [from, of] = [bars, told.label];
      [averages, priced, at, pointed, asked, tail] = [null, null, null, null, false, -1];
      begins = new Uint8Array(0);
      beginsFrom = 0;
      solid = bars && withoutGaps(bars);
      for (const study of studies.values()) [study.from, study.spread, study.rows, study.raw] = [0, 0, [], []];
      for (const other of others.values()) [other.from, other.row] = [0, new Float64Array(0)];
      // The same bars and some more of them, as whoever asks for all of it again each minute has them: nothing moves.
      if (!lasts) {
        [begun, quick, counted] = [false, true, null];
        volumes.jump();
        if (price().held) told.onAuto(true);
        for (const pane of panes.values()) {
          pane.fit.jump();
          pane.held = null;
        }
      }
      fed = bars?.subscribe((change) => {
        changed(change);
        known = count();
        if (change.before) asked = false;
        if (told.until === null || change.before) reached();
        stage.redraw();
      });
    }
    if (told.look === "averaged") averages ??= bars && averaged(bars);
    else averages = null;
    // Indicators that are gone, those that are new, and those that are set otherwise.
    const wanted = new Set(told.studies.map(({ key }) => key));
    for (const key of studies.keys()) if (!wanted.has(key)) {
      studies.delete(key);
      if (key !== "price") panes.delete(key);
    }
    for (const each of told.studies) {
      const known = studies.get(each.key);
      const same = known && known.known.own === each.known.own && JSON.stringify([known.known.settings, known.known.plots]) === JSON.stringify([each.known.settings, each.known.plots]);
      const anew = () => ({ rows: [], raw: [], from: 0, spread: 0, pyramids: new Map<number, Pyramid>() });
      if (known) Object.assign(known, each, same ? undefined : anew());
      else studies.set(each.key, { ...each, ...anew() });
    }
    const beside = new Set(told.others.map((other) => other.bars));
    for (const [other, kept] of others) if (!beside.has(other)) {
      kept.stop();
      others.delete(other);
    }
    for (const other of beside) if (!others.has(other)) {
      const kept = { row: new Float64Array(0), from: 0, stop: () => {} };
      kept.stop = other.subscribe((change) => {
        kept.from = change.before ? 0 : Math.min(kept.from, Math.max(0, told.bars!.before(other.time[change.from])));
        stage.redraw();
      });
      others.set(other, kept);
    }
    const many = known;
    known = count();
    if (begun && many !== known) reached();
    if (told.studies.length && !maths)
      void import("./indicators.js").then((made) => {
        maths = made;
        [rows, quick] = [null, true];
        stage.redraw();
      });
    clearInterval(counting);
    if (told.now) counting = setInterval(countDown, 1000);
    countDown();
  };

  const ground: Ground = {
    get width() { return plot; },
    get height() { return price().tall; },
    get bars() { return told.bars; },
    x: (moment) => ((told.bars!.place(moment) - view.from) / (view.to - view.from)) * plot,
    y: (value) => heightOf(price(), value, own()),
    at: (x) => told.bars!.moment(Math.round(view.from + (x / plot) * (view.to - view.from))),
    // On a scale of per cents a price is what it's a share of.
    price: (y) => valueAt(price(), y, own()),
    hold(spot, free = false) {
      const position = Math.round(view.from + (spot.x / plot) * (view.to - view.from));
      const index = position - told.bars!.origin;
      const value = valueAt(price(), spot.y, own());
      const caught = told.magnet !== free && index >= 0 && index < known ? nearest(index, value) : null;
      return { at: told.bars!.moment(position), price: caught ?? tick(value) };
    },
    say: (value, decimals) => told.say(value, decimals),
    sayShare: (share) => told.sayShare(share),
    sayBars: (many) => told.sayBars(many),
    sayTraded: (value) => told.sayTraded(value),
    get clock() { return told.clock; },
    tick,
    point: (spot) => look(spot && { ...spot, touch: false }),
    keep: (kept) => void (hands.style.touchAction = kept ? "none" : ""),
    redraw: () => stage.redraw(1),
  };

  feed();
  const following = view.subscribe(() => {
    // What the hand is on is what's there now.
    if (hand && told.bars) {
      at = Math.round(view.from + (hand.x / plot) * (view.to - view.from));
      read.own();
    }
    sendSoon();
    stage.redraw();
  });

  const self: Market = {
    view,
    redraw(anew = false) {
      cells = rows = null;
      if (anew) {
        quick = true;
        needs = 0;
        priced = null;
        volumes.jump();
      }
      placed = "";
      feed();
      stage.redraw();
    },
    get seen() { return seen; },
    get auto() { return price().held === null; },
    setAuto: () => loosen(price()),
    home() {
      loosen(price());
      for (const pane of order) if (pane.held) loosen(pane);
      moved();
      view.go(...usualRange());
    },
    latest() {
      const width = view.goal[1] - view.goal[0];
      moved();
      view.go(ends()[1] + airOf(width) - width, ends()[1] + airOf(width));
    },
    show(start, end, still = false) {
      const { bars } = told;
      if (!bars || !known || gripped || !(end > start)) return;
      if (still && begun) {
        const now = [timeAt(bars, view.from), timeAt(bars, view.to)];
        // It's there already: whoever tells every chart tells the one it came from too.
        if (Math.abs(start - now[0]) + Math.abs(end - now[1]) < (end - start) * 1e-6) return;
        moved();
        return view.go(...exactly([start, end]), true);
      }
      moved();
      chosen = { from: start, to: end };
      if (begun) view.go(...rangeOf(chosen));
    },
    shown: () => (told.bars && begun ? [timeAt(told.bars, view.goal[0]), timeAt(told.bars, view.goal[1])] : null),
    span(long) {
      if (!told.bars || !known) return;
      moved();
      view.go(...rangeOf((chosen = { long })));
    },
    point(moment, height = null) {
      const { bars } = told;
      // Whoever has a hand on it reads what's under that.
      if (!bars || hand) return;
      let index = moment === null ? -1 : bars.before(moment);
      // Midnight is in no bar of the hours, and the day that begins then is the one after it.
      if (index >= 0 && index < bars.length - 1 && moment! >= bars.time[index] + bars.step) index += 1;
      if (index >= known) index = -1;
      [at, keyed, pointed] = index < 0 ? [null, false, null] : [bars.origin + index, false, { price: height }];
      stage.redraw(1);
    },
    asked(work) {
      seenFrom.told(() => {
        const was = view.goal;
        work();
        return view.goal !== was;
      });
    },
    zoom(times) {
      if (!told.bars || !known) return;
      // Beside the last bar it's that one that stays, and otherwise the middle.
      const [, end] = ends();
      inHand.zoom(times, at ?? (view.goal[1] >= end ? end : undefined), true);
    },
    get end() {
      const step = stepOf(view.goal);
      return step <= fullest() * 1.001 ? "all" : step >= Math.round(WIDEST * ratio) * 0.999 ? "closest" : null;
    },
    key(event) {
      const { bars } = told;
      if (!bars || !known) return false;
      if (drawer?.key(event)) {
        stage.redraw(1);
        return true;
      }
      if (event.altKey || event.ctrlKey || event.metaKey) return false;
      const last = bars.origin + known - 1;
      if (event.key === "0") {
        self.home();
        event.preventDefault();
        return true;
      }
      if (viewKeys(event, inHand, at ?? (view.goal[1] >= last ? last + 0.5 : undefined))) return true;
      if (event.key === "Escape") {
        if (at === null) return false;
        [at, hand, pointed] = [null, null, null];
        read.own();
        sendSoon();
        stage.redraw(1);
        event.preventDefault();
        event.stopPropagation();
        return true;
      }
      const width = view.goal[1] - view.goal[0];
      const page = Math.max(1, Math.round(width / 10));
      const single = Math.max(1, Math.round((3 * width) / plot));
      const by = { ArrowRight: single, ArrowLeft: -single, PageUp: -page, PageDown: page }[event.key];
      if (by === undefined && event.key !== "Home" && event.key !== "End") return false;
      event.preventDefault();
      if (hand && at === null) hand = null;
      const inView = at !== null && at >= view.goal[0] && at <= view.goal[1];
      at = event.key === "Home" ? bars.origin : event.key === "End" ? last : between(inView ? at! + by! : Math.min(last, Math.floor(view.goal[1])), bars.origin, last);
      [hand, pointed, keyed] = [null, null, true];
      read.own();
      sendSoon();
      if (at < view.goal[0] + 1 || at > view.goal[1] - 1) {
        const start = at < view.goal[0] + 1 ? at - width * 0.1 : at - width * 0.9;
        moved();
        view.go(start, start + width, keyboardInitiated());
      }
      stage.redraw(1);
      return true;
    },
    leave() {
      [at, keyed] = [null, false];
      read.own();
      sendSoon();
      stage.redraw(1);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    tallOf: (id) => panes.get(id)?.tall ?? 0,
    pull(id, height) {
      const index = order.findIndex((pane) => pane.id === id);
      if (index < 1) return;
      const [above, below] = [order[index - 1], order[index]];
      const both = above.tall + below.tall;
      const next = between(height, LEAST, both - (index === 1 ? LEAST_PRICE : LEAST));
      if (!(next >= LEAST)) return;
      pulls.set(id, next);
      if (above.study) pulls.set(above.id, both - next);
      quick = true;
      stage.redraw();
    },
    setDrawer(next) {
      drawer = next;
      stage.redraw(1);
    },
    ground,
    valueOf,
    get known() { return known; },
    stop() {
      detach();
      strips.abort();
      following();
      fed?.();
      for (const other of others.values()) other.stop();
      clearInterval(counting);
      clearTimeout(settling);
      waiting.delete(asAnother);
      stage.stop();
      card.stop();
      figures.clear();
      times.clear();
      notes.clear();
    },
  };
  return self;
}

/** What a chart shows before there's a browser to draw it: the figures up the side, the words along the bottom from its right edge, and what the last bar says. */
export function firstLook(told: Told, height: number) {
  const { bars, studies } = told;
  const tall = height - FOOT;
  const heights = heightsOf(tall, studies.filter((each) => !each.known.over).map((each) => each.height ?? (height > 520 ? 112 : 84)));
  const tops = heights.map((_, index) => heights.slice(0, index).reduce((sum, each) => sum + each, 0));
  const empty = { figures: "", times: "", side: sideFor(6), heights, tops, cells: {} as Record<string, string> };
  if (!bars?.length) return empty;
  const last = lastThere(bars, told.until === null ? bars.length - 1 : bars.before(told.until));
  if (last < 0) return empty;
  // What another chart shows isn't known yet.
  told = { ...told, start: typeof told.start === "function" ? undefined : told.start };
  const many = typeof told.start === "number" ? told.start : 130;
  const ends = Array.isArray(told.start) ? Math.min(last, bars.before(told.start[1])) : last;
  const from = Math.max(0, Array.isArray(told.start) ? bars.before(told.start[0]) : ends - many);
  const [low, high] = [bars.lows.read(from, ends + 1).low, bars.highs.read(from, ends + 1).high];
  const share = told.scale === "percent" || told.others.length > 0;
  const base = share ? bars.close[Math.max(0, lastThere(bars, from))] || 1 : 1;
  const above = Math.max(18, heights[0] * 0.09);
  const below = told.volume && bars.traded && heights[0] > 180 ? heights[0] * 0.2 : 12;
  const per = (high - low || 1) / (heights[0] - above - below);
  const [bottom, top] = [low - below * per, high + above * per].map((value) => (share ? value / base - 1 : value));
  const upright = valueLabels((told.scale === "log" && !share && bottom > 0 ? log : linear)(bottom, top, heights[0], 0), (value, decimals) => (share ? told.sayShare(value, Math.max(0, decimals - 2)) : told.say(value, Math.max(told.decimals, decimals))), { most: Math.max(1, Math.floor(heights[0] / 38)), x: 0 });
  const letters = Math.max((share ? told.sayShare(bars.close[last] / base - 1) : told.say(bars.close[last])).length, ...told.lines.map((line) => told.say(line.price).length + 1), ...upright.labels.map(({ text }) => text.length));
  const before = lastThere(bars, last - 1);
  const change = bars.close[last] - (before < 0 ? bars.open[last] : bars.close[before]);
  return {
    ...empty,
    side: sideFor(letters),
    figures: labelsHtml(upright.labels.filter(({ y }) => y > 0 && y < heights[0] - 15).map((label) => ({ ...label, key: `price|${label.key}`, align: "end", left: `calc(100% - ${EDGE}px)`, top: `${label.y}px` }))),
    // At the usual width of a bar, which the styles know, everything is so far from the right however wide it turns out to be.
    times: many === 130 && ends === last && !Array.isArray(told.start) ? labelsHtml(barTicks(bars, told.clock, last - 360, last, 56 / 7, 42 / 7).map(({ index, text, rank }) => ({ key: String(index + bars.origin), text, align: "middle", kind: rank ? "loud" : "", left: `calc(min((100% - var(--side)) * 0.955, 100% - var(--side) - 3 * var(--bar)) - ${last - index + (rank ? 1 : 0.5)} * var(--bar))`, top: `${tall + 6}px` }))) : "",
    cells: { open: told.say(bars.open[last]), high: told.say(bars.high[last]), low: told.say(bars.low[last]), close: told.say(bars.close[last]), change: signed(told, change), share: told.sayShare(change / (bars.close[last] - change)), volume: told.sayMuch(bars.volume[last]) },
  };
}
const signed = (told: Told, by: number) => `${by > 0 ? "+" : by < 0 ? "−" : ""}${told.say(Math.abs(by))}`;
