"use client";

import { memo, useCallback, useEffect, useId, useImperativeHandle, useRef, useState, useSyncExternalStore, type ReactNode, type Ref } from "react";

import { cn } from "../lib/cn.js";
import { asBefore, barClose, barHigh, barLetters, barLow, barOpen, closer, figures as figuresWord, fillWindow as fillWindowWord, further, heightOf, hideIt, indicatorCount, indicatorShort, leaveWindow, moveDown, moveUp, noFigures, plotName, priceKeys, priceScale, remove, scaleAuto, scaleAutoHow, scaleLog, scalePercent, settingsFor, showIt, toLatest, traded, when, wholeChange, zoomHow, barCount } from "../lib/say.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { ArrowRight, ArrowUp, ChevronDown, ChevronsLeftRight, Eye, EyeOff, Maximize2, Minimize2, Minus, Plus, X } from "../lib/icons.js";
import { numberFormat } from "../lib/intl.js";
import { morph } from "../lib/morph.js";
import { formatCompact } from "../lib/numbers.js";
import { askDraw } from "../lib/plot/frame.js";
import { fillWindow } from "../lib/plot/full.js";
import { useRange, useSaid } from "../lib/plot/hooks.js";
import { kindToken } from "../lib/plot/ink.js";
import { asBars, type BarData, type Bars } from "../lib/plot/market/bars.js";
import type { Drawing } from "../lib/plot/market/drawings.js";
import { colorsOf, keysOf, knownOf, type Indicator } from "../lib/plot/market/kinds.js";
import { createMarket, firstLook, LEAST, type Look, type Mark, type Market, type PriceLine, type PriceScale, type StudyOf, type Told } from "../lib/plot/market/market.js";
import { PlotTable } from "../lib/plot/table.js";
import { clockOf, type Clock } from "../lib/plot/time.js";
import { reword } from "../lib/reword.js";
import { cover, mindScrollbar, uncover } from "../lib/scrollbar.js";

import { IconButton } from "./button.js";
import { Menu, MenuItem, MenuSeparator } from "./menu.js";
import { Popover } from "./popover.js";
import type * as Kit from "./price-chart-tools.js";
import type { IndicatorSettings } from "./price-chart-settings.js";
import { useSettings, useWords } from "./provider.js";

export type PriceChartHandle = {
  /** All that was between two moments. With `still` it's there at once and exactly that, to go along with another chart. */
  show: (from: number, to: number, how?: { still?: boolean }) => void;
  /** From when to when that is now, or null until it's drawn. */
  shown: () => readonly [from: number, to: number] | null;
  /** Puts the crosshair at a moment, and at a price if there's one. null takes it away. A hand on the chart comes first. */
  point: (at: number | null, price?: number | null) => void;
  /** Along to the last bar, as close as it is. */
  latest: () => void;
  /** Back to how it began: bars of the usual width, and a scale that fits. */
  home: () => void;
};

export type PriceChartProps = {
  /** What it's the price of. */
  label: string;
  /**
   * The bars: a list, oldest first and with times in milliseconds, or a column of each figure, which is quicker for a lot of them.
   * For prices that keep coming, make them once with `bars(…)` and call its
   * `update` and `prepend`: nothing is worked out again but what's new. null
   * while they load.
   */
  bars: Bars | BarData | null;
  /** All of it, from the first price down to the words under it, in pixels. "fill" is as tall as what holds it. */
  height?: number | "fill";
  /** How the prices are drawn. */
  look?: Look;
  defaultLook?: Look;
  onLookChange?: (look: Look) => void;
  /** "log" makes twice as much always as far. "percent" counts from the bar at the left edge. */
  scale?: PriceScale;
  defaultScale?: PriceScale;
  onScaleChange?: (scale: PriceScale) => void;
  /** How many decimals a price has. */
  decimals?: number;
  /** A price in words, when it isn't a plain figure. */
  format?: (price: number, decimals: number) => string;
  /** How much changed hands, along the bottom of the prices. */
  volume?: boolean;
  /**
   * What's worked out from the prices, as plain data: `{ kind: "ema", length: 50 }`.
   * One of your own is a function in `kind`.
   */
  indicators?: readonly Indicator[];
  defaultIndicators?: readonly Indicator[];
  onIndicatorsChange?: (indicators: Indicator[]) => void;
  /** Others to hold it against. All of them are then drawn as how much they've changed since the left edge. */
  compare?: readonly { name: string; bars: Bars | BarData }[];
  /** Trades, news, dividends and figures, each at its moment. */
  marks?: readonly Mark[];
  /** Prices that mean something: an order, a stop, an alert. They're dragged up and down unless they're `fixed`. */
  lines?: readonly PriceLine[];
  defaultLines?: readonly PriceLine[];
  /** While one is dragged as well. */
  onLinesChange?: (lines: PriceLine[]) => void;
  /** One has been let go of at its new price. */
  onLineCommit?: (line: PriceLine) => void;
  /** The price has just gone through one of them. */
  onCross?: (line: PriceLine, price: number) => void;
  /** Somebody has moved it, from one moment to another. Another chart's `show` with `still` goes along. What `show` does isn't told. */
  onView?: (from: number, to: number) => void;
  /** The moment and the price being read, for another chart's `point`. The price is null in the parts below, and both are once nothing is read. */
  onPoint?: (at: number | null, price: number | null) => void;
  /** The least room the figures at the side have, in pixels. With the same for charts over one another, a moment is at the same place in all of them. */
  side?: number;
  /** How much of it its own figures need. Give each of them the most that any has said. */
  onSide?: (wide: number) => void;
  /** When trading begins and ends each day, on the wall: `["08:00", "16:30"]`. What's outside is shaded. */
  hours?: readonly [begins: string, ends: string];
  /** What a "baseline" look is above or below of. The bar at the left edge, if it isn't said. */
  baseline?: number;
  /** Whether prices are still coming in: the last one then counts down to its bar's close. Give a clock of your own if it isn't today's. */
  live?: boolean | (() => number);
  /** What's shown at first: the last so many bars, or from one moment to another. A function is asked as the chart is first drawn, such as another chart's `shown`. */
  start?: number | readonly [from: number, to: number] | (() => readonly [from: number, to: number] | null | undefined);
  /** The hand is coming near the first bar. Fetch what was before it and call `bars.prepend`. It's asked once each time. */
  onEarlier?: () => void | Promise<unknown>;
  /** The tools round it: how it's drawn, indicators, everything to draw with, and playing it again. They're fetched once the page has settled. */
  tools?: boolean;
  /** Beside the tools, before all of them: what it's of, how long a bar is. */
  lead?: ReactNode;
  /** What's been drawn on it, as plain data to be kept. It belongs to moments and prices. */
  drawings?: readonly Drawing[];
  defaultDrawings?: readonly Drawing[];
  onDrawingsChange?: (drawings: Drawing[]) => void;
  /** Nothing after this moment is shown, to go through it again. null is everything. */
  replay?: number | null;
  defaultReplay?: number | null;
  onReplayChange?: (until: number | null) => void;
  /** Whether the crosshair and what's drawn catch on open, high, low and close. */
  magnet?: boolean;
  /** Buttons for so much of the end: `[{ label: "1M", long: 30 * 86_400_000 }]`. */
  spans?: readonly { label: string; long: number }[];
  /** "market" is green and red. "accent" is the theme's own colour and grey, for a page where that isn't good and bad. */
  tones?: "market" | "accent";
  /** Where the clock on the wall is. "UTC" by default, so a server and a browser say the same. */
  timeZone?: string;
  /** Names and what they come to, at the top left. Without them a small one is only its shape. */
  legend?: boolean;
  /** What's shown in words, the scale, and the buttons under it: closer, further, and the whole window. */
  controls?: boolean;
  ref?: Ref<PriceChartHandle>;
  className?: string;
};

const NONE: never[] = [];
const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
/** A minus as wide as a plus, so figures under one another line up. */
const minus = (text: string) => text.replace("-", "−");

/** What a page keeps, or the chart by itself when the page doesn't. */
function useKept<T>(given: T | undefined, first: T, tell?: (value: T) => void): [T, (next: T) => void] {
  const [own, setOwn] = useState(first);
  return [given === undefined ? own : given, (next) => {
    setOwn(() => next);
    tell?.(next);
  }];
}

/** A figure that changes with the hand. The chart writes it itself, and React isn't asked. */
const Cell = memo(function Cell({ name, first = "" }: { name: string; first?: string }) {
  const [text] = useState(first);
  return <span data-cell={name} suppressHydrationWarning>{text}</span>;
});
const Key = ({ color, className }: { color: string; className?: string }) => <span aria-hidden className={cn("h-0.5 w-2 shrink-0 rounded-full", className)} style={{ background: `var(--bisel-${color})` }} />;

/** Something about what's being read. It's asked for on every bar the hand goes over, so only what's asked for has anything drawn again. */
const useSeen = <T,>(market: Market | null, read: (market: Market) => T | null) => useSyncExternalStore(market?.subscribe ?? (() => () => {}), () => market && read(market), () => null);

type Saying = Pick<Told, "clock" | "say" | "sayMuch" | "sayShare"> & { bars: Bars | null; marks: readonly Mark[] };

/** What happened at the marks a hand is on. */
function Happened({ market, marks, clock, say, bars }: Saying & { market: Market | null }) {
  const seen = useSeen(market, ({ seen: { marks: held } }) => held?.join() ?? null);
  // On its way out it still says what it said.
  const [last, setLast] = useState("");
  if (seen && seen !== last) setLast(seen);
  return last.split(",").filter(Boolean).map(Number).map((which) => {
    const mark = marks[which];
    return mark && (
      <div key={which} className="not-first:mt-1.5">
        <p className="text-ink-3">{clock.moment(mark.at, bars?.step)}</p>
        <p className="font-medium text-ink">{mark.label}{mark.price !== undefined && <bdi className="ms-1.5 tabular-nums">{say(mark.price)}</bdi>}</p>
        {mark.text && <p className="text-ink-2">{mark.text}</p>}
      </div>
    );
  });
}

/** What the keys are reading, aloud. */
function Spoken({ market, marks, clock, say, sayMuch, sayShare, bars, studies }: Saying & { market: Market | null; studies: readonly StudyOf[] }) {
  const t = useWords({ barClose, barHigh, barLow, barOpen, traded, wholeChange });
  const [said, speak] = useSaid();
  const seen = useSeen(market, (now) => (now.seen.keyed ? now.seen : null));
  useEffect(() => {
    if (!seen || seen.index === null || !bars || !market) return speak("");
    const { index } = seen;
    const known = studies.filter((study) => !study.hidden && study.known.plots.length).map((study) => {
      const values = study.known.plots.map((_, plot) => market.valueOf(study.key, plot, index)).filter((value) => value === value);
      return values.length ? `${study.known.name} ${values.map((value) => say(value)).join(", ")}` : "";
    });
    speak([
      `${clock.moment(bars.time[index], bars.step)}: ${t.barClose} ${say(bars.close[index])}`,
      index > 0 && `${t.wholeChange} ${sayShare(bars.close[index] / bars.close[index - 1] - 1)}`,
      `${t.barOpen} ${say(bars.open[index])}`, `${t.barHigh} ${say(bars.high[index])}`, `${t.barLow} ${say(bars.low[index])}`,
      bars.traded && `${t.traded} ${sayMuch(bars.volume[index])}`,
      ...known, ...(seen.marks ?? []).map((which) => marks[which]?.label),
    ].filter(Boolean).join(", "));
  }, [seen]);
  return <p role="status" className="sr-only">{said}</p>;
}

/** Which bars are in view, by their numbers. One whose middle is right at the edge is, whatever the last decimals say. */
const inView = (market: Market, bars: Bars): [first: number, last: number] => [Math.max(0, Math.ceil(market.view.from - bars.origin - 1e-6)), Math.min(market.known, Math.floor(market.view.to - bars.origin + 1e-6) + 1) - 1];

/** What's shown, in words, all the way there. It's written past React, which would be asked on every frame of a drag. */
function Shown({ market, bars, clock, until }: { market: Market; bars: Bars; clock: Clock; until: number | null }) {
  const t = useWords({ barCount });
  const { locale } = useSettings();
  const line = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    let was = "";
    const write = () => {
      const [first, last] = inView(market, bars);
      if (`${first} ${last} ${bars.origin}` === was || !line.current) return;
      was = `${first} ${last} ${bars.origin}`;
      const [stretch, count] = line.current.children;
      reword(stretch, last > first ? clock.stretch(bars.time[first], bars.time[last]) : "");
      reword(count, last > first ? t.barCount(last - first + 1).replace(/\d+/, (many) => numberFormat(locale).format(Number(many))) : "");
    };
    // Ten times a second is as fast as anybody reads a date, and the last one is always said.
    let [timer, again] = [0, false];
    const ask = () => {
      again = timer > 0;
      if (again) return;
      void askDraw(write);
      timer = window.setTimeout(() => {
        timer = 0;
        if (again) ask();
      }, 100);
    };
    ask();
    const stops = [market.view.subscribe(ask), bars.subscribe(ask), () => clearTimeout(timer)];
    return () => stops.forEach((stop) => stop());
    // How much of it is known changes when it's played again.
  }, [market, bars, clock, locale, t, until]);
  return <p ref={line} className="flex min-w-0 flex-wrap gap-x-2 tabular-nums"><bdi /><bdi className="text-ink-3" /></p>;
}

/** Every figure in what's shown. */
function Figures({ label, market, bars, studies, clock, say, sayMuch }: Saying & { label: string; market: Market; bars: Bars; studies: readonly StudyOf[] }) {
  const t = useWords({ barClose, barHigh, barLow, barOpen, plotName, traded, when });
  useSyncExternalStore(bars.subscribe, () => bars.edition, () => 0);
  useRange(market.view);
  const [first, last] = inView(market, bars);
  const plots = studies.flatMap((study) => study.known.plots.map((plot, index) => ({ study, index, name: plot.name && study.known.plots.length > 1 ? `${study.known.name}, ${t.plotName(plot.name)}` : study.known.name })));
  return (
    <PlotTable
      className="mt-2"
      label={label}
      columns={[t.when, t.barOpen, t.barHigh, t.barLow, t.barClose, ...(bars.traded ? [t.traded] : []), ...plots.map((plot) => plot.name)]}
      count={Math.max(0, last - first + 1)}
      row={(row) => {
        const index = first + row;
        return [clock.moment(bars.time[index], bars.step), say(bars.open[index]), say(bars.high[index]), say(bars.low[index]), say(bars.close[index]), ...(bars.traded ? [sayMuch(bars.volume[index])] : []), ...plots.map(({ study, index: plot }) => {
          const value = market.valueOf(study.key, plot, index);
          return value === value ? (study.known.kind === "volume" || study.known.kind === "obv" ? sayMuch(value) : say(value)) : "–";
        })];
      }}
    />
  );
}

type RowActs = { set: (next: Indicator) => void; hide: () => void; remove: () => void; up?: () => void; down?: () => void };
const actClass = "focus-ring grid size-6 cursor-pointer place-items-center rounded-mark text-ink-3 hover:bg-surface-3 hover:text-ink [&>svg]:size-3";

/** An indicator's name and what it comes to. Pressing the name opens everything there is to set. */
function Study({ study, given, acts }: { study: StudyOf; given: Indicator; acts: RowActs }) {
  const t = useWords({ hideIt, moveDown, moveUp, plotName, remove, settingsFor, showIt });
  const { known, hidden, color, key } = study;
  // One line in two colours, by which way it goes: whichever there is.
  const plots = known.kind === "supertrend" ? known.plots.slice(0, 1) : known.plots;
  const [Panel, setPanel] = useState<typeof IndicatorSettings | null>(null);
  // It's on its way before it's asked for.
  const fetch = () => void import("./price-chart-settings.js").then((made) => setPanel(() => made.IndicatorSettings));
  return (
    <div className="bisel-market-row">
      <div className="bisel-market-name pointer-events-auto relative flex items-center" onPointerEnter={fetch} onFocus={fetch}>
        <Popover
          label={t.settingsFor(known.name)}
          className="over:w-64 over:p-3"
          trigger={
            <button type="button" aria-label={t.settingsFor(known.name)} className={cn("focus-ring relative flex h-6 cursor-pointer items-center gap-1.5 rounded-mark font-medium hover:text-ink touch:before:absolute touch:before:-inset-2", hidden ? "text-ink-3" : "text-ink-2")}>
              <Key color={color} className={hidden ? "opacity-35" : undefined} />
              {known.name}
            </button>
          }
        >
          {({ close }) => Panel && <Panel given={given} known={known} acts={acts} close={close} />}
        </Popover>
        <span className="bisel-market-acts">
          <button type="button" aria-label={hidden ? t.showIt(known.name) : t.hideIt(known.name)} onClick={acts.hide} className={actClass}>{hidden ? <EyeOff /> : <Eye />}</button>
          {acts.up && <button type="button" aria-label={t.moveUp(known.name)} onClick={acts.up} className={actClass}><ArrowUp /></button>}
          {acts.down && <button type="button" aria-label={t.moveDown(known.name)} onClick={acts.down} className={actClass}><ArrowUp className="rotate-180" /></button>}
          <button type="button" aria-label={t.remove(known.name)} onClick={acts.remove} className={actClass}><X /></button>
        </span>
      </div>
      {!hidden && plots.map((plot, index) => (
        <span key={index} className={cn("flex items-center gap-1", index > 0 && "@max-[16rem]:hidden")}>
          {plots.length > 1 && plot.token && <Key color={plot.token} className="@max-[32.5rem]:hidden" />}
          {plots.length > 1 && plot.name && <span className="@max-xl:hidden">{t.plotName(plot.name)}</span>}
          <Cell name={plots === known.plots ? `${key}|${index}` : `${key}|any`} />
        </span>
      ))}
    </div>
  );
}

const nothing = () => () => {};
/** Closer and further. One that would do nothing says so, and keeps the focus. */
function Closer({ market, bars }: { market: Market | null; bars: Bars | null }) {
  const t = useWords({ closer, further });
  const listen = useCallback((heard: () => void) => {
    const stops = [market?.view.subscribe(heard), bars?.subscribe(heard)];
    return () => stops.forEach((stop) => stop?.());
  }, [market, bars]);
  const end = useSyncExternalStore(market ? listen : nothing, () => market?.end ?? null, () => null);
  const face = "aria-disabled:opacity-40 aria-disabled:hover:bg-transparent";
  return (
    <>
      <IconButton size="sm" label={t.further} aria-disabled={end === "all" || undefined} onClick={() => end !== "all" && market?.zoom(1.6)} className={face}><Minus /></IconButton>
      <IconButton size="sm" label={t.closer} aria-disabled={end === "closest" || undefined} onClick={() => end !== "closest" && market?.zoom(1 / 1.6)} className={face}><Plus /></IconButton>
    </>
  );
}

const toneOf = { order: "accent", stop: "down", alert: "highlight", level: "ink-3" };

/**
 * The price of something, bar by bar, as whoever trades it wants to see it.
 * Drag to go along, scroll with Ctrl or Cmd to get closer; drag the figures at
 * the side to stretch them and press twice to have them fit again. Give it
 * `tools` to draw on it, to add indicators and to play it again.
 */
export function PriceChart({
  label, bars: data, height = 420, look: givenLook, defaultLook = "candles", onLookChange, scale: givenScale, defaultScale = "linear", onScaleChange, decimals = 2, format, volume = true,
  indicators: givenIndicators, defaultIndicators = NONE, onIndicatorsChange, compare = NONE, marks = NONE, lines: givenLines, defaultLines = NONE, onLinesChange, onLineCommit, onCross, onView, onPoint, side: least = 0, onSide,
  hours, baseline, live = false, start, onEarlier, tools = false, lead, drawings: givenDrawings, defaultDrawings = NONE, onDrawingsChange, replay: givenReplay, defaultReplay = null, onReplayChange, magnet: firstMagnet = false,
  spans = NONE, tones = "market", timeZone = "UTC", legend = true, controls = true, ref, className,
}: PriceChartProps) {
  const { locale } = useSettings();
  const t = useWords({ asBefore, barCount, barLetters, figures: figuresWord, fillWindow: fillWindowWord, heightOf, indicatorCount, indicatorShort, leaveWindow, noFigures, priceKeys, priceScale, scaleAuto, scaleAutoHow, scaleLog, scalePercent, toLatest, traded, zoomHow });
  const id = useId();
  const bars = data && asBars(data);
  const clock = clockOf(locale, timeZone);

  const [look, setLook] = useKept(givenLook, defaultLook, onLookChange);
  const [scale, setScale] = useKept(givenScale, defaultScale, onScaleChange);
  const [indicators, setIndicators] = useKept<readonly Indicator[]>(givenIndicators, defaultIndicators, (next) => onIndicatorsChange?.([...next]));
  const [lines, setLines] = useKept<readonly PriceLine[]>(givenLines, defaultLines, (next) => onLinesChange?.([...next]));
  const [drawings, setDrawings] = useKept<readonly Drawing[]>(givenDrawings, defaultDrawings, (next) => onDrawingsChange?.([...next]));
  const [replay, setReplay] = useKept(givenReplay, defaultReplay, onReplayChange);
  const [magnet, setMagnet] = useState(firstMagnet);
  const [auto, setAuto] = useState(true);
  const [open, setOpen] = useState(false);
  /** The stretch that was asked for by its button, until a hand moves the chart. */
  const [span, setSpan] = useState<string | null>(null);
  /** How tall it was in the page, while it fills the window. */
  const [full, setFull] = useState<number | null>(null);
  const [folded, setFolded] = useState<boolean | null>(null);
  const [hint, setHint] = useState({ words: "", open: false });

  // A bar that's missing has no price, and that's said the same way everywhere.
  const known = (value: number, words: () => string) => (value === value ? minus(words()) : "–");
  const say = (price: number, places = decimals) => known(price, () => (format ? format(price, places) : numberFormat(locale, { minimumFractionDigits: places, maximumFractionDigits: places }).format(price)));
  const sayMuch = (value: number) => known(value, () => formatCompact(value, locale));
  const sayShare = (change: number, places = 2) => known(change, () => numberFormat(locale, { style: "percent", minimumFractionDigits: places, maximumFractionDigits: places, signDisplay: "exceptZero" }).format(change));

  const keys = keysOf(indicators);
  const colors = colorsOf(indicators);
  const studies = indicators.map((each, index): StudyOf => ({ key: keys[index], known: knownOf(each, t.indicatorShort), color: kindToken(colors[index]), hidden: each.hidden ?? false, height: each.height }));
  // As unlike the price's own as there are, and one another.
  const others = compare.map((other, index) => ({ name: other.name, bars: asBars(other.bars), color: kindToken([4, 2, 1, 5, 7, 6, 3][index % 7]) }));
  /** Tells the page of a change with everything said, so that what stays keeps its colour whatever goes. */
  const reindicate = (change: (all: Indicator[]) => Indicator[]) => setIndicators(change(indicators.map((each, index) => ({ ...each, id: keys[index], color: colors[index] }))));

  const figure = useRef<HTMLElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const hands = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  const figuresAt = useRef<HTMLDivElement>(null);
  const times = useRef<HTMLDivElement>(null);
  const notes = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const last = useRef<HTMLDivElement>(null);
  const cross = useRef<HTMLDivElement>(null);
  const moment = useRef<HTMLDivElement>(null);
  const side = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  const [market, setMarket] = useState<Market | null>(null);

  const moveLine = (which: string, price: number, done: boolean) => {
    const next = lines.map((line) => (line.id === which ? { ...line, price } : line));
    setLines(next);
    if (done) onLineCommit?.(next.find((line) => line.id === which)!);
  };
  const told: Told = {
    label, bars, look, scale: others.length ? "percent" : scale, clock, decimals, say, sayMuch, sayShare, sayBars: (count) => minus(t.barCount(count)), sayTraded: (value) => `${t.traded} ${sayMuch(value)}`, studies, volume, others, marks, lines,
    hours: hours ? [minutesOf(hours[0]), minutesOf(hours[1])] : null, baseline, until: replay, magnet, now: live === true ? Date.now : live || null, start, onEarlier,
    onLine: moveLine,
    onAuto: setAuto,
    onFree: () => setSpan(null),
    onView, onPoint, side: least, onSide,
    onPass: () => hintOnce(() => setHint({ words: t.zoomHow(/Mac|iP(?:hone|ad)/.test(navigator.platform) ? "⌘" : "Ctrl"), open: true })),
  };
  const latest = useRef(told);
  useIsomorphicLayoutEffect(() => {
    latest.current = told;
  });
  useEffect(() => {
    const made = createMarket({ root: frame.current!, hands: hands.current!, picture: picture.current!, figures: figuresAt.current!, times: times.current!, notes: notes.current!, card: card.current!, last: last.current!, cross: cross.current!, moment: moment.current!, side: side.current!, foot: foot.current! }, () => latest.current);
    setMarket(made);
    return () => {
      made.stop();
      setMarket(null);
    };
  }, []);
  // What the page asks for isn't told back to it.
  useImperativeHandle(ref, () => ({
    show: (from, to, how) => market?.asked(() => market.show(from, to, how?.still)),
    shown: () => market?.shown() ?? null,
    point: (at, price) => market?.point(at, price),
    latest: () => market?.asked(market.latest),
    home: () => market?.asked(market.home),
  }), [market]);
  // Of something else, or in other words, it's there at once.
  useEffect(() => market?.redraw(true), [market, bars, locale, timeZone, decimals]);
  useEffect(() => market?.redraw(), [market, format]);
  const over = studies.filter((study) => study.known.over);
  // Four lines of figures over the first candles are more than anybody reads at once.
  const isFolded = folded ?? over.length > 3;
  const drawn = JSON.stringify([label, legend, isFolded, look, scale, volume, studies.map(({ known, ...study }) => [study, known.settings, known.name]), others.map((other) => other.name), marks, lines, hours, baseline, replay, magnet, Boolean(live), least]);
  useEffect(() => market?.redraw(), [market, drawn]);
  useEffect(() => {
    if (!hint.open) return;
    const timer = setTimeout(() => setHint({ ...hint, open: false }), 2600);
    return () => clearTimeout(timer);
  }, [hint]);
  const crossed = useRef({ lines, onCross });
  useIsomorphicLayoutEffect(() => {
    crossed.current = { lines, onCross };
  });
  useEffect(() => {
    if (!bars) return;
    let before = bars.close[bars.length - 1];
    return bars.subscribe(() => {
      const now = bars.close[bars.length - 1];
      for (const line of crossed.current.lines) if (line.price > Math.min(before, now) - 1e-12 && line.price <= Math.max(before, now) && line.price !== before) crossed.current.onCross?.(line, now);
      before = now;
    });
  }, [bars]);

  const [kit, setKit] = useState<typeof Kit | null>(null);
  const wanted = tools || drawings.length > 0;
  useEffect(() => {
    if (wanted) void import("./price-chart-tools.js").then(setKit);
  }, [wanted]);
  const [pencil, setPencil] = useState<Kit.Pencil | null>(null);
  const drawing: Kit.PencilOf = { drawings, onChange: setDrawings };
  const latestDrawing = useRef(drawing);
  useIsomorphicLayoutEffect(() => {
    latestDrawing.current = drawing;
  });
  useEffect(() => {
    if (!kit || !market) return;
    const made = kit.createPencil(market, () => latestDrawing.current);
    setPencil(made);
    return () => {
      made.stop();
      setPencil(null);
    };
  }, [kit, market]);
  useEffect(() => pencil?.renew(), [pencil, drawings]);

  const isFull = full !== null;
  const fill = (on: boolean) => {
    if (on) mindScrollbar();
    morph(() => setFull(on ? figure.current!.offsetHeight : null));
  };
  const back = useRef<HTMLElement>(null);
  const filler = useRef<HTMLButtonElement>(null);
  useIsomorphicLayoutEffect(() => {
    if (!isFull) {
      // Not as the last one is undone: React puts the focus back where it was after that.
      back.current?.focus({ preventScroll: true });
      back.current = null;
      return;
    }
    const element = figure.current!;
    const undo = fillWindow(element);
    cover(element, "window");
    // Safari gives a button that's pressed no focus, and then it's still the button that is gone back to.
    back.current = figure.current!.contains(document.activeElement) ? (document.activeElement as HTMLElement) : filler.current;
    // In the whole window the keys and the wheel are the chart's from the first moment.
    hands.current?.focus({ preventScroll: true });
    const leave = (event: KeyboardEvent) => {
      // Whatever is open over the chart is closed first, and what's held is let go of.
      if (event.key !== "Escape" || event.defaultPrevented || figure.current?.querySelector(':popover-open:not([role="tooltip"])')) return;
      event.preventDefault();
      setFull(null);
    };
    document.addEventListener("keydown", leave);
    return () => {
      document.removeEventListener("keydown", leave);
      uncover(element);
      undo();
    };
  }, [isFull]);

  // What can be known before there's a browser.
  const [first] = useState(() => firstLook(told, typeof height === "number" ? height : 480));

  const below = studies.filter((study) => !study.known.over);
  const swap = (key: string, by: number) => {
    const order = below.map((study) => study.key);
    const at = order.indexOf(key);
    const other = at < 0 ? undefined : order[at + by];
    if (!other) return undefined;
    return () => reindicate((all) => all.map((each) => (each.id === key ? all.find((one) => one.id === other)! : each.id === other ? all.find((one) => one.id === key)! : each)));
  };
  const actsOf = (key: string): RowActs => ({
    set: (next) => reindicate((all) => all.map((each) => (each.id === key ? next : each))),
    hide: () => reindicate((all) => all.map((each) => (each.id === key ? { ...each, hidden: !each.hidden } : each))),
    remove: () => {
      reindicate((all) => all.filter((each) => each.id !== key));
      // What had the focus is gone, and the chart is what it was part of.
      if (frame.current?.contains(document.activeElement)) hands.current?.focus({ preventScroll: true });
    },
    up: swap(key, -1),
    down: swap(key, 1),
  });
  const row = (study: StudyOf) => <Study key={study.key} study={study} given={{ ...indicators[keys.indexOf(study.key)], id: study.key, color: colors[keys.indexOf(study.key)] }} acts={actsOf(study.key)} />;

  const plain = look === "line" || look === "area" || look === "baseline";
  const letters = t.barLetters.split(" ");
  const tall = height === "fill" || isFull;
  // In a panel there's no room for both, and the figures are there in its place. The whole window has room.
  const instead = open && tall && !isFull;
  const toggle = "focus-ring press inline-flex h-control-sm cursor-pointer items-center justify-center touch:min-w-11 rounded-control px-2 text-ink-2 hover:bg-surface-3 hover:text-ink aria-pressed:text-accent-ink disabled:pointer-events-none";
  const telling = { bars, marks, clock, say, sayMuch, sayShare };
  const [tray, setTray] = useState(false);
  const percent = others.length > 0 || scale === "percent";
  // A price of nothing has no place on a scale of times as much.
  const logs = !others.length && !(bars?.length && bars.lows.read(0, bars.length).low <= 0);
  const scales = [
    { name: t.scalePercent, short: "%", on: percent, off: others.length > 0, press: () => setScale(scale === "percent" ? "linear" : "percent") },
    { name: t.scaleLog, on: logs && scale === "log", off: !logs, press: () => setScale(scale === "log" ? "linear" : "log") },
    { name: t.scaleAuto, on: auto, off: false, press: () => market?.setAuto(), how: t.scaleAutoHow },
  ];
  const figuresPressed = () => setOpen(!open);
  const value = (name: "open" | "high" | "low" | "close", letter: string, className?: string) => <span className={cn("flex gap-1", className)}><span className={name === "close" ? "@max-[32.5rem]:hidden" : undefined}>{letter}</span><Cell name={name} first={first.cells[name]} /></span>;
  const set = { tray, setTray, look, setLook, reindicate, replay, setReplay, magnet, setMagnet, bars, clock };

  return (
    <>
    <figure ref={figure} data-full={isFull || undefined} className={cn("bisel-chart bisel-market @container min-w-0", tall && "flex h-full flex-col", className)} data-tones={tones}>
      {(tools || lead) && (
        <div className="mb-1.5 flex min-h-control-sm flex-wrap items-center gap-x-1 gap-y-1.5 text-small">
          {lead}
          {tools && kit && market && pencil && <kit.Actions market={market} pencil={pencil} {...set} />}
        </div>
      )}
      <div className={instead ? "hidden" : cn("flex", tall && "min-h-0 flex-1")}>
        {tools && <div className="me-1.5 w-8 shrink-0 @max-[32.5rem]:hidden">{kit && pencil && <kit.Rail pencil={pencil} magnet={magnet} setMagnet={setMagnet} />}</div>}
        <div ref={frame} dir="ltr" className="bisel-market-plot relative min-w-0 flex-1 text-micro text-ink-3 tabular-nums select-none" style={{ height: tall ? undefined : height, "--side": `${first.side}px` } as React.CSSProperties}>
          <div
            ref={hands}
            role="application"
            aria-label={label}
            aria-describedby={`${id}keys`}
            tabIndex={0}
            onKeyDown={(event) => event.target === event.currentTarget && market?.key(event)}
            onBlur={(event) => market?.seen.keyed && !event.currentTarget.contains(event.relatedTarget) && market.leave()}
            className="bisel-market-hands focus-ring absolute inset-0 touch-pan-y rounded-item"
          >
            <div ref={picture} aria-hidden className="pointer-events-none absolute inset-0" />
            <div ref={figuresAt} aria-hidden className="pointer-events-none absolute inset-0" dangerouslySetInnerHTML={{ __html: first.figures }} suppressHydrationWarning />
            <div ref={times} aria-hidden className="pointer-events-none absolute inset-0 overflow-clip" dangerouslySetInnerHTML={{ __html: first.times }} suppressHydrationWarning />
            <div ref={notes} aria-hidden className="pointer-events-none absolute start-0 top-0 overflow-clip" />
            <div ref={side} data-own-hands className="bisel-market-side absolute" />
            <div ref={foot} data-own-hands className="bisel-market-foot absolute" />
            <div ref={last} aria-hidden className="bisel-market-tag bisel-market-last raised-fill"><span><span data-digits /><span data-digits /></span><span data-left className="font-normal" /></div>
            <div ref={moment} aria-hidden className="bisel-market-tag bisel-market-cross bisel-market-moment" />
          </div>
          {bars && !bars.length && <p className="pointer-events-none absolute inset-0 grid place-items-center text-small">{t.noFigures}</p>}

          {legend && <div className="bisel-market-pane" data-pane="price" style={{ height: first.heights[0] }}>
            <div className="bisel-market-row bisel-market-first mt-1">
              <span className={cn("contents @max-[32.5rem]:flex @max-[32.5rem]:max-w-full @max-[32.5rem]:items-center @max-[32.5rem]:gap-x-2", !others.length && "@max-[16rem]:flex-wrap")}>
                {/* With very little room the name has a row of its own. It wouldn't be a name for long beside the figures. */}
                <span className={cn("flex min-w-0 items-center gap-1.5 font-medium text-ink", !others.length && "@max-[16rem]:basis-full")}>{others.length > 0 && <Key color="chart-1" />}<span className="@max-[32.5rem]:truncate">{label}</span></span>
                {others.length ? <Cell key="since" name="since" /> : <>{plain ? <Cell name="close" first={first.cells.close} /> : value("close", letters[3], "order-2 @max-[32.5rem]:order-none")}<span className="order-3 flex gap-1.5"><span className="@max-[32.5rem]:hidden"><Cell name="change" first={first.cells.change} /></span><Cell name="share" first={first.cells.share} /></span></>}
                {over.length > 1 && (
                  <button type="button" aria-expanded={!isFolded} aria-label={t.indicatorCount(over.length)} onClick={() => setFolded(!isFolded)} className="focus-ring pointer-events-auto relative order-5 flex h-5 cursor-pointer items-center gap-0.5 rounded-mark px-1 text-ink-3 hover:bg-surface-3 hover:text-ink touch:before:absolute touch:before:-inset-3">
                    {isFolded && over.length}
                    <ChevronDown aria-hidden className={cn("size-3 transition-[transform] duration-(--bisel-duration-press)", !isFolded && "[transform:rotate(180deg)]")} />
                  </button>
                )}
              </span>
              {others.length === 0 && (!plain || volume) && (
                // One row on a phone. What there's no room for in it is gone whole, and the opening goes first.
                <span data-quiet className="contents @max-[32.5rem]:flex @max-[32.5rem]:h-5 @max-[32.5rem]:max-w-full @max-[32.5rem]:flex-row-reverse @max-[32.5rem]:flex-wrap @max-[32.5rem]:justify-end @max-[32.5rem]:gap-x-2 @max-[32.5rem]:overflow-y-clip">
                  {!plain && <>{value("open", letters[0], "order-1 @max-[32.5rem]:order-3")}{value("high", letters[1], "order-1 @max-[32.5rem]:order-2")}{value("low", letters[2], "order-1")}</>}
                  {volume && bars?.traded && <span className="order-4 flex gap-1 @max-[32.5rem]:hidden"><span>{t.traded}</span><Cell name="volume" first={first.cells.volume} /></span>}
                </span>
              )}
            </div>
            {others.map((other, index) => <div key={index} className="bisel-market-row bisel-market-other"><span className="flex min-w-0 items-center gap-1.5"><Key color={other.color} /><span className="truncate font-medium text-ink-2">{other.name}</span></span><Cell name={`other|${index}`} /></div>)}
            {!isFolded && over.map(row)}
          </div>}
          {below.map((study, index) => (
            <div key={study.key} className="contents">
              <div className="bisel-market-pane pt-1" data-pane={study.key} style={{ top: first.tops[index + 1], height: first.heights[index + 1] }}>{legend && row(study)}</div>
              <div
                role="separator"
                tabIndex={0}
                aria-orientation="horizontal"
                aria-label={t.heightOf(study.known.name)}
                aria-valuemin={LEAST}
                aria-valuenow={Math.round(study.height ?? first.heights[index + 1])}
                aria-valuemax={999}
                data-split={study.key}
                style={{ top: first.tops[index + 1] }}
                className="bisel-market-split outline-none"
                onPointerDown={(event) => market && pull(event, market, study.key, (heights) => reindicate((all) => all.map((each) => (heights.has(each.id!) ? { ...each, height: heights.get(each.id!) } : each))), below.map((each) => each.key))}
                onKeyDown={(event) => {
                  const by = { ArrowUp: 12, ArrowDown: -12 }[event.key];
                  if (!by || !market) return;
                  event.preventDefault();
                  market.pull(study.key, market.tallOf(study.key) + by);
                  const height = Math.max(LEAST, market.tallOf(study.key) + by);
                  reindicate((all) => all.map((each) => (each.id === study.key ? { ...each, height } : each)));
                }}
                onDoubleClick={() => reindicate((all) => all.map((each) => (each.id === study.key ? { ...each, height: undefined } : each)))}
              />
            </div>
          ))}

          {lines.map((line) => (
            <span
              key={line.id}
              role={line.fixed ? undefined : "slider"}
              tabIndex={line.fixed ? undefined : 0}
              data-line={line.id}
              data-fixed={line.fixed || undefined}
              aria-label={line.label}
              aria-orientation={line.fixed ? undefined : "vertical"}
              aria-valuenow={line.fixed ? undefined : line.price}
              aria-valuemin={line.fixed ? undefined : 0}
              aria-valuemax={line.fixed ? undefined : line.price * 2}
              aria-valuetext={line.fixed ? undefined : say(line.price)}
              style={{ "--tone": `var(--bisel-${toneOf[line.kind ?? "level"]})` } as React.CSSProperties}
              className="bisel-market-tag bisel-market-line focus-ring raised font-medium text-ink"
              onPointerDown={(event) => market && !line.fixed && carry(event, market, line, (...moved) => latest.current.onLine(...moved))}
              onKeyDown={(event) => {
                const by = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[event.key];
                if (!by || line.fixed) return;
                event.preventDefault();
                moveLine(line.id, Number((line.price + by * (event.shiftKey ? 10 : 1) * 10 ** -decimals).toFixed(decimals)), true);
              }}
            >
              {say(line.price)}
              {!line.fixed && <span aria-hidden />}
            </span>
          ))}
          <div ref={cross} aria-hidden className="bisel-market-tag bisel-market-cross" />
          {pencil && kit && <kit.Writing pencil={pencil} />}
          <div className="bisel-market-latest">
            <IconButton size="sm" variant="secondary" label={t.toLatest} onClick={() => market?.latest()}><ArrowRight /></IconButton>
          </div>
          <div ref={card} aria-hidden className="bisel-plot-card floating-surface pointer-events-none absolute w-max max-w-[min(18rem,calc(100%-0.75rem))] rounded-item px-2.5 py-1.5 text-caption">
            <Happened market={market} {...telling} />
          </div>
          <p aria-hidden data-open={hint.open || undefined} className="bisel-plot-hint floating-surface pointer-events-none absolute top-1/2 left-1/2 w-max max-w-full rounded-full px-3 py-1.5 text-caption text-ink">{hint.words}</p>
        </div>
      </div>
      {tools && kit && pencil && <kit.Tray pencil={pencil} open={tray} magnet={magnet} setMagnet={setMagnet} />}
      {controls && (
        <div className={cn("mt-1.5 -me-1.5 flex flex-wrap items-center gap-x-1 text-small text-ink-2", instead && "order-1")}>
          {spans.length > 0 && (
            <div className="-ms-2 flex">
              {spans.map(({ label: name, long }) => (
                <button key={name} type="button" aria-pressed={span === name} onClick={() => {
                  market?.span(long);
                  setSpan(name);
                }} className={toggle}>{name}</button>
              ))}
            </div>
          )}
          <div className={cn("min-w-0 flex-1 basis-24 @max-[32.5rem]:text-caption", spans.length > 0 ? "ps-1 @min-[32.5rem]:@max-3xl:hidden @max-[32.5rem]:order-2 @max-[32.5rem]:basis-20 @max-[32.5rem]:ps-0 @max-[16rem]:order-1 @max-[16rem]:basis-full" : "@max-[32.5rem]:basis-full")}>{bars && market && <Shown market={market} bars={bars} clock={clock} until={replay} />}</div>
          <button type="button" aria-expanded={open} aria-controls={`${id}figures`} onClick={figuresPressed} className={cn(toggle, "ms-auto gap-1 @max-[32.5rem]:hidden")}>
            {t.figures}
            <ChevronDown aria-hidden className={cn("size-3.5 transition-[transform] duration-(--bisel-duration-press)", open && "[transform:rotate(180deg)]")} />
          </button>
          <div className="flex @max-[32.5rem]:hidden">
            {scales.map(({ name, short, on, off, how, press }) => <button key={name} type="button" aria-pressed={on} aria-label={short && name} title={how} disabled={off} onClick={press} className={toggle}>{short ?? name}</button>)}
          </div>
          <div className={cn("@min-[32.5rem]:hidden", spans.length > 0 ? "order-1 ms-auto @max-[16rem]:order-2 @max-[16rem]:-ms-2" : "-ms-2")}>
            <Menu label={t.priceScale} align="end" trigger={<button type="button" className={cn(toggle, "gap-1 aria-expanded:bg-surface-3 aria-expanded:text-ink")}>{t.priceScale}<ChevronDown aria-hidden className="size-3.5" /></button>}>
              {scales.map(({ name, on, off, press }) => <MenuItem key={name} checked={on} disabled={off} onSelect={press}>{name}</MenuItem>)}
              <MenuSeparator />
              <MenuItem checked={open} onSelect={figuresPressed}>{t.figures}</MenuItem>
              <MenuItem onSelect={() => market?.home()}>{t.asBefore}</MenuItem>
            </Menu>
          </div>
          {/* On a phone what's shown and what moves it are a row of their own. */}
          {spans.length > 0 && <span aria-hidden className="order-1 hidden basis-full @max-[32.5rem]:block" />}
          <div className="flex @max-[32.5rem]:order-3 @max-[32.5rem]:ms-auto">
            <Closer market={market} bars={bars} />
            <IconButton size="sm" label={t.asBefore} onClick={() => market?.home()} className="@max-[32.5rem]:hidden"><ChevronsLeftRight /></IconButton>
            <IconButton ref={filler} size="sm" label={isFull ? t.leaveWindow : t.fillWindow} onClick={() => fill(!isFull)}>{isFull ? <Minimize2 /> : <Maximize2 />}</IconButton>
          </div>
        </div>
      )}
      <div id={`${id}figures`} className={instead ? "bisel-figures-instead" : undefined}>{open && bars && market && <Figures label={label} market={market} studies={studies} {...telling} bars={bars} />}</div>
      <p id={`${id}keys`} hidden>{t.priceKeys}</p>
      <Spoken market={market} studies={studies} {...telling} />
    </figure>
    {/* The page keeps its place for it, or everything after it would move up and be somewhere else afterwards. */}
    {isFull && <div aria-hidden className={cn("min-w-0", className)} style={{ height: full }} />}
    </>
  );
}

/** The line over a pane in a hand. The chart follows it at once, and the page is told where it was let go. */
function pull(event: React.PointerEvent<HTMLElement>, market: Market, key: string, done: (heights: Map<string, number>) => void, order: readonly string[]) {
  if (event.button !== 0) return;
  event.preventDefault();
  const line = event.currentTarget;
  line.setPointerCapture(event.pointerId);
  line.dataset.held = "";
  const [from, tall] = [event.clientY, market.tallOf(key)];
  const over = new AbortController();
  let moved = false;
  line.addEventListener("pointermove", (next: PointerEvent) => {
    if (next.pointerId !== event.pointerId) return;
    moved = true;
    market.pull(key, tall + from - next.clientY);
  }, { signal: over.signal });
  for (const type of ["pointerup", "pointercancel"] as const)
    line.addEventListener(type, () => {
      over.abort();
      delete line.dataset.held;
      const above = order[order.indexOf(key) - 1];
      if (moved) done(new Map([key, above].filter(Boolean).map((each) => [each, market.tallOf(each)])));
    }, over);
}

/** A price in a hand, by its tag. */
function carry(event: React.PointerEvent<HTMLElement>, market: Market, line: PriceLine, move: (id: string, price: number, done: boolean) => void) {
  if (event.button !== 0) return;
  event.preventDefault();
  const tag = event.currentTarget;
  tag.focus({ preventScroll: true });
  tag.setPointerCapture(event.pointerId);
  const from = event.clientY - market.ground.y(line.price);
  const at = (next: PointerEvent) => market.ground.tick(market.ground.price(next.clientY - from));
  const over = new AbortController();
  let latest = line.price;
  tag.addEventListener("pointermove", (next: PointerEvent) => next.pointerId === event.pointerId && move(line.id, (latest = at(next)), false), over);
  for (const type of ["pointerup", "pointercancel"] as const)
    tag.addEventListener(type, () => {
      over.abort();
      if (latest !== line.price) move(line.id, latest, true);
    }, over);
}

let hinted = false;
/** Once on a page is enough, however many charts there are. */
function hintOnce(show: () => void) {
  if (!hinted) show();
  hinted = true;
}
