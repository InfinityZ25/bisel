"use client";

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { average, changeSince, chartKeys, closer, figures as figuresWord, further, highest, lineCount, linesAround, logScale, lowest, measure as measureWord, noFigures, remove, shownFrom, shownTo, when, wholeChange, wholeView, zoomHow, zoomTo } from "../lib/say.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { ChevronDown, ChevronsLeftRight, Minus, Plus, Ruler, X } from "../lib/icons.js";
import { numberFormat } from "../lib/intl.js";
import { formatCompact } from "../lib/numbers.js";
import { TIME_ROWS, timeLabels, valueLabels } from "../lib/plot/axis.js";
import { asColumns, type ColumnData, type Columns } from "../lib/plot/columns.js";
import { useChartLink, useRange, useSaid, type ChartLink } from "../lib/plot/hooks.js";
import { KINDS, kindToken } from "../lib/plot/ink.js";
import { labelsHtml } from "../lib/plot/labels.js";
import { createLines, gutterFor, headFor, namesAt, reachOf, uprightOf, type Facts, type Lines, type LinesOf, type TimeBand, type TimeEvent, type ValueLimit } from "../lib/plot/lines.js";
import { linear, log } from "../lib/plot/scale.js";
import { Strip } from "../lib/plot/strip.js";
import { PlotTable } from "../lib/plot/table.js";
import { clockOf, type Clock } from "../lib/plot/time.js";
import { createTrace, type Trace } from "../lib/plot/trace.js";
import type { Range, View } from "../lib/plot/view.js";

import { IconButton } from "./button.js";
import { useSettings, useWords } from "./provider.js";

export type TimeSeries = {
  name: string;
  /** Fills what's under the line. The scale then starts at zero, since an area cut short says something that isn't so. */
  area?: boolean;
  /** Grey: it's there to compare with. */
  muted?: boolean;
};

export type TimeChartProps = {
  /** What the chart shows, as a sentence: it stands for the picture when there's no picture. */
  label: string;
  /** One to forty. Up to eight have a colour each. More are all grey, and whichever is pointed at or picked has one. */
  series: TimeSeries[];
  /**
   * The figures by column: a row of times in milliseconds, or `{ start, step }`
   * when they're evenly apart, and a row of values for each series, plain or
   * typed. null and NaN are gaps. Make them with `columns(times, values)` and
   * `add` to them when more will come. null while they're on their way.
   */
  data: ColumnData | null;
  /** Of the plot. What's under it comes on top. */
  height?: number;
  /** A value in words. For the scale it's given how many decimals tell one line from the next. */
  format?: (value: number, decimals?: number) => string;
  /** "log" makes twice as much always as far, for what grows by factors. Nothing at zero or under it can be shown on one. */
  scale?: "linear" | "log";
  /** Draws each as how much it has changed: since what's at the start of the view, or since a moment. It's how things of different sizes are compared. */
  change?: boolean | number;
  /** Starts the scale at zero. By default it starts where the figures do, so that small ups and downs are seen. */
  zero?: boolean;
  /** Stretches of time with a name. */
  bands?: TimeBand[];
  /** Heights with a name. With a `side`, the part of a single line that's past one is drawn in its tone. */
  limits?: ValueLimit[];
  /** Moments with a name. */
  events?: TimeEvent[];
  /** Two points further apart than this, in milliseconds, aren't joined. By default only null and NaN are gaps. */
  gap?: number;
  /** Where the clock on the wall is. "UTC" by default, so a server and a browser say the same. */
  timeZone?: string;
  /** Shares what's shown and what's being read with other charts: give all of them the same one, from useChartLink. */
  link?: ChartLink;
  /** What's shown at first, in milliseconds. Everything, by default. */
  start?: Range;
  /** The names of the lines that stand out. The rest go grey. */
  picked?: string[];
  defaultPicked?: string[];
  onPickedChange?: (picked: string[]) => void;
  /** The whole of it in small, under the chart. */
  strip?: boolean;
  /** What's shown in words, and the buttons. Without them the figures are still there for the keyboard. */
  controls?: boolean;
  className?: string;
};

const NONE: never[] = [];
const useLines = (lines: Lines | null): Facts => useSyncExternalStore(lines?.subscribe ?? (() => () => {}), () => lines?.facts ?? null, () => null);

/** A short piece of the line itself, for a key. */
const Line = ({ token }: { token: string }) => <span aria-hidden data-kind={token} className="bisel-plot-key h-0.5 w-3 shrink-0 rounded-full" style={{ background: `var(--bisel-${token})` }} />;

type Told = { series: TimeSeries[]; /** What each is drawn in now, by token. */ tokens: string[]; clock: Clock; say: (value: number) => string; percent: (share: number) => string };
/** A minus as wide as a plus, so figures under one another line up. */
const minus = (text: string) => text.replace("-", "−");
const signed = (say: (value: number) => string, value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${say(Math.abs(value))}`;

/** What's being read, in the card. It's drawn again as the hand moves, and nothing round it is. */
function Reading({ lines, series, tokens, clock, say, percent }: Told & { lines: Lines | null }) {
  const t = useWords({ average, highest, lowest, linesAround, wholeChange });
  const facts = useLines(lines);
  // On its way out it still says what it said.
  const [last, setLast] = useState(facts);
  if (facts && facts !== last) setLast(facts);
  const now = facts ?? last;
  if (!now) return null;
  if (now.kind === "at") {
    const many = series.length > KINDS;
    return (
      <>
        <p className="text-ink-3">{clock.moment(now.at, now.step)}</p>
        {now.notes.map((note, index) => <p key={index} className="font-medium text-ink">{note}</p>)}
        <div className={cn("mt-0.5 items-center gap-x-2", series.length > 1 ? "grid grid-cols-[auto_auto_minmax(0,1fr)]" : "flex")}>
          {now.rows.map(({ index, value, low, high, share }) => (
            <div key={index} className="contents">
              {series.length > 1 && <Line token={tokens[index]} />}
              <bdi className="text-end font-semibold text-ink tabular-nums">{share === null ? say(value) : percent(share)}</bdi>
              <span className="truncate text-ink-2 tabular-nums">
                {series.length > 1 ? series[index].name : share !== null ? say(value) : high > low ? `${say(low)} – ${say(high)}` : ""}
                {series.length > 1 && share !== null && <span className="text-ink-3"> {say(value)}</span>}
              </span>
            </div>
          ))}
        </div>
        {many && now.focus >= 0 && <p className="mt-0.5 text-ink-3 tabular-nums">{t.linesAround(series[now.focus].name, now.above, now.below)}</p>}
      </>
    );
  }
  const { rows } = now;
  const single = rows.length === 1 ? rows[0] : null;
  const change = (by: number, share: number | null) => (
    <>
      <bdi className="font-semibold text-ink">{signed(say, by)}</bdi>
      {share !== null && <bdi className="ms-1 text-ink-2">{percent(share)}</bdi>}
    </>
  );
  return (
    <>
      <p className="flex flex-wrap gap-x-2 text-ink-3"><bdi>{clock.stretch(now.from, now.to)}</bdi><bdi>{clock.length(now.to - now.from)}</bdi></p>
      {single ? (
        <div className="tabular-nums">
          <p className="flex items-center gap-2 text-small">
            {series.length > 1 && <Line token={tokens[single.index]} />}
            <span>{change(single.by, single.share)}</span>
            {series.length > 1 && <span className="truncate text-ink-2">{series[single.index].name}</span>}
          </p>
          <dl className="mt-1 grid grid-cols-3 gap-x-4 border-t border-line pt-1">
            {([[t.lowest, single.low], [t.average, single.average], [t.highest, single.high]] as const).map(([name, value]) => (
              <div key={name}><dt className="text-ink-3">{name}</dt><dd className="font-medium text-ink">{say(value)}</dd></div>
            ))}
          </dl>
        </div>
      ) : (
        <table className="mt-1 tabular-nums">
          <thead>
            <tr className="text-ink-3">
              <td />
              {[t.wholeChange, t.lowest, t.average, t.highest].map((name, index) => <th key={name} scope="col" className={cn("ps-3 text-end font-normal", index && "@max-md:hidden")}>{name}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ index, by, share, low, high, average: middle }) => (
              <tr key={index}>
                <th scope="row" className="max-w-36 text-start font-normal text-ink-2"><span className="flex items-center gap-2"><Line token={tokens[index]} /><span className="truncate">{series[index].name}</span></span></th>
                <td className="ps-3 text-end whitespace-nowrap">{change(by, share)}</td>
                {[low, middle, high].map((value, at) => <td key={at} className="ps-3 text-end whitespace-nowrap text-ink @max-md:hidden">{say(value)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

/** What the keys are reading, aloud. */
function Spoken({ lines, link, series, clock, say, percent }: Told & { lines: Lines | null; link: ChartLink }) {
  const t = useWords({ average, highest, lowest, linesAround });
  const [said, speak] = useSaid();
  const facts = useLines(lines);
  useEffect(() => {
    if (!link.reading.keyed || !facts) return speak("");
    const name = (index: number) => (series.length > 1 ? `${series[index].name} ` : "");
    if (facts.kind === "stretch") return speak(`${clock.stretch(facts.from, facts.to)}: ${facts.rows.slice(0, 4).map((row) => `${name(row.index)}${signed(say, row.by)}${row.share === null ? "" : ` ${percent(row.share)}`}, ${t.lowest} ${say(row.low)}, ${t.average} ${say(row.average)}, ${t.highest} ${say(row.high)}`).join("; ")}`);
    const row = facts.rows.find(({ index }) => index === facts.focus) ?? facts.rows[0];
    const others = series.length > KINDS && row ? [t.linesAround(series[row.index].name, facts.above, facts.below)] : facts.rows.filter((each) => each !== row).slice(0, 3).map((each) => `${name(each.index)}${say(each.value)}`);
    speak([`${clock.moment(facts.at, facts.step)}: ${row ? `${name(row.index)}${say(row.value)}${row.share === null ? "" : ` ${percent(row.share)}`}` : ""}`, ...others, ...facts.notes].join(", "));
  }, [facts]);
  return <p role="status" className="sr-only">{said}</p>;
}

/** What's shown, in words, all the way there. */
function Shown({ view, clock }: { view: View; clock: Clock }) {
  const [from, to] = useRange(view, true);
  if (to - from <= 1) return null;
  return <p className="flex min-w-0 flex-wrap gap-x-2 tabular-nums"><bdi>{clock.stretch(from, to)}</bdi><bdi className="text-ink-3">{clock.length(to - from)}</bdi></p>;
}

function Zooms({ link, measuring, onMeasure }: { link: ChartLink; measuring: boolean; onMeasure: () => void }) {
  const t = useWords({ closer, further, measure: measureWord, wholeView, zoomTo });
  useRange(link.view);
  const stretch = useSyncExternalStore(link.reading.subscribe, () => link.reading.stretch, () => null);
  const { view, reading } = link;
  const zoom = (times: number) => {
    if (times < 1 && stretch) {
      view.go(Math.min(...stretch), Math.max(...stretch));
      reading.pick(null);
    } else view.zoom(times, undefined, true);
  };
  return (
    <div className="ms-auto flex">
      <IconButton size="sm" label={t.measure} aria-pressed={measuring} onClick={onMeasure} className="aria-pressed:bg-accent-soft aria-pressed:text-accent-ink"><Ruler /></IconButton>
      <IconButton size="sm" label={t.further} disabled={view.isWhole} onClick={() => zoom(2)}><Minus /></IconButton>
      <IconButton size="sm" label={stretch ? t.zoomTo : t.closer} onClick={() => zoom(0.5)}><Plus /></IconButton>
      <IconButton size="sm" label={t.wholeView} disabled={view.isWhole} onClick={() => view.home()}><ChevronsLeftRight /></IconButton>
    </div>
  );
}

/** Every figure in what's shown. */
function Figures({ label, columns, series, view, clock, say }: { label: string; columns: Columns; series: TimeSeries[]; view: View; clock: Clock; say: (value: number) => string }) {
  const t = useWords({ when });
  const [from, to] = useRange(view);
  useSyncExternalStore(columns.subscribe, () => columns.edition, () => 0);
  const first = Math.max(0, columns.before(from - 1) + 1);
  const count = Math.max(0, columns.before(to) - first + 1);
  return (
    <PlotTable
      className="mt-2"
      label={label}
      columns={[t.when, ...series.map((each) => each.name)]}
      count={count}
      row={(index) => [clock.moment(columns.time(first + index), columns.step), ...series.map((_, column) => {
        const value = columns.value(column, first + index);
        return value === value ? say(value) : "–";
      })]}
    />
  );
}

/**
 * How things have gone, by the minute and for years: one line or forty, with a
 * hundred thousand points each. Drag to go along, pinch or scroll with Ctrl or
 * Cmd to get closer, and drag across it with everything in view, or with Shift,
 * to measure a stretch. The whole of it stays in the strip below.
 */
export function TimeChart({ label, series, data, height = 260, format, scale = "linear", change = false, zero = false, bands = NONE, limits = NONE, events = NONE, gap = Number.POSITIVE_INFINITY, timeZone = "UTC", link: given, start, picked: chosen, defaultPicked = NONE, onPickedChange, strip = true, controls = true, className }: TimeChartProps) {
  const { locale } = useSettings();
  const t = useWords({ changeSince, chartKeys, figures: figuresWord, lineCount, logScale, noFigures, remove, shownFrom, shownTo, zoomHow });
  const id = useId();
  const own = useChartLink({ start });
  const link = given ?? own;
  const { view } = link;
  const columns = data && asColumns(data);
  const clock = clockOf(locale, timeZone);
  const many = series.length > KINDS;

  const say = format ?? ((value: number, decimals?: number) => (decimals === undefined ? numberFormat(locale, { maximumSignificantDigits: 5 }) : numberFormat(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })).format(value));
  const sayOnScale = (value: number, decimals = 0) => (format ? format(value, decimals) : Math.abs(value) >= 10_000 ? formatCompact(value, locale) : say(value, decimals));
  const percent = (share: number) => minus(numberFormat(locale, { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" }).format(share));
  const sayShare = (share: number, decimals = 0) => minus(numberFormat(locale, { style: "percent", minimumFractionDigits: decimals, maximumFractionDigits: decimals, signDisplay: "exceptZero" }).format(share));

  const [mine, setMine] = useState<string[]>(defaultPicked);
  const picked = (chosen ?? mine).filter((name) => series.some((each) => each.name === name));
  const pick = (names: string[]) => {
    setMine(names);
    onPickedChange?.(names);
  };
  const toggle = (name: string) => pick(picked.includes(name) ? picked.filter((each) => each !== name) : many && picked.length >= KINDS ? picked : [...picked, name]);
  // Among many, each that's picked takes the first colour that's free, and keeps it for as long as it's picked.
  const [slots, setSlots] = useState<ReadonlyMap<string, number>>(new Map());
  if (many && (slots.size !== picked.length || picked.some((name) => !slots.has(name)))) {
    const next = new Map([...slots].filter(([name]) => picked.includes(name)));
    for (const name of picked) if (!next.has(name)) next.set(name, freeOf(next));
    setSlots(next);
  }
  const tokens = series.map((each, index) => (each.muted ? "chart-2" : many ? (slots.has(each.name) ? kindToken(slots.get(each.name)!) : "chart-2") : kindToken(series.slice(0, index).filter((before) => !before.muted).length)));
  const spare = kindToken(freeOf(slots));
  const looks = series.map((each, index) => ({ name: each.name, color: tokens[index], area: Boolean(each.area), on: picked.length ? picked.includes(each.name) : !many }));

  const [measuring, setMeasuring] = useState(false);
  const [hint, setHint] = useState({ words: "", open: false });
  const [open, setOpen] = useState(false);

  const root = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const figuresAt = useRef<HTMLDivElement>(null);
  const times = useRef<HTMLDivElement>(null);
  const notes = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const names = useRef<HTMLDivElement>(null);
  const under = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<Lines | null>(null);

  const told: LinesOf = {
    columns, looks, many, next: spare, log: scale === "log", zero, change, bands, limits, events, gap, clock, say, sayTick: sayOnScale, sayShare, measuring,
    onPick: (index) => toggle(series[index].name),
    onClear: () => {
      if (picked.length) pick([]);
      return picked.length > 0;
    },
    onPass: () => hintOnce(() => setHint({ words: t.zoomHow(/Mac|iP(?:hone|ad)/.test(navigator.platform) ? "⌘" : "Ctrl"), open: true })),
  };
  const latest = useRef(told);
  useIsomorphicLayoutEffect(() => {
    latest.current = told;
  });
  useEffect(() => {
    const made = createLines({ root: root.current!, picture: picture.current!, frame: frame.current!, figures: figuresAt.current!, times: times.current!, notes: notes.current!, card: card.current!, names: names.current, under: under.current }, () => latest.current, link);
    setLines(made);
    return () => {
      made.stop();
      setLines(null);
    };
  }, [link]);
  const named = series.length > 1 && !many;
  // Something altogether else is there at once. What only stands out more, or is measured another way, is followed.
  const about = `${series.map((each) => each.name).join("\n")}|${locale}|${timeZone}`;
  useEffect(() => lines?.redraw(true), [lines, columns, about]);
  const drawn = JSON.stringify([looks, scale, zero, change, bands, limits, events, gap]);
  useEffect(() => lines?.redraw(), [lines, drawn, format]);
  useEffect(() => {
    if (!hint.open) return;
    const timer = setTimeout(() => setHint({ ...hint, open: false }), 2600);
    return () => clearTimeout(timer);
  }, [hint]);

  // What can be known before there's a browser: how high the scale goes, and roughly where the words along the bottom are.
  const [first] = useState(() => {
    // Names as wide as so many letters are at 13 pixels, and the line before them.
    const ends = series.length > 1 && !many ? Math.ceil(Math.max(...series.map((each) => each.name.length)) * 6.8) + 30 : 0;
    if (!columns?.length) return { figures: "", times: "", gutter: 44, ends, names: series.map((_, index) => index * 24) };
    const range = given && !given.view.isWhole ? ([given.view.from, given.view.to] as const) : (start ?? columns.range);
    const isLog = scale === "log";
    const bases = change === false ? null : series.map((_, index) => columns.value(index, Math.max(0, columns.before(change === true ? range[0] : change))) || 1);
    const [low, high] = uprightOf(reachOf(columns, range[0], range[1], bases, isLog), isLog, zero || (!isLog && !bases && series.some((each) => each.area)));
    const head = headFor(bands.length + events.length, height);
    const y = isLog ? log(10 ** low, 10 ** high, height, head) : linear(bases ? low - 1 : low, bases ? high - 1 : high, height, head);
    const upright = valueLabels(y, (value, decimals) => (bases ? sayShare(isLog ? value - 1 : value, Math.max(0, decimals - 2)) : sayOnScale(value, decimals)), { most: Math.min(8, Math.max(2, Math.floor((height - head) / 44))), x: 0 });
    const room = 600;
    const along = timeLabels(clock, linear(range[0], range[1], 0, room));
    return {
      ends,
      names: namesAt(series.map((_, index) => {
        const last = columns.value(index, Math.max(0, columns.before(range[1])));
        const at = y(last / (bases?.[index] ?? 1) - (bases && !isLog ? 1 : 0));
        return Number.isFinite(at) ? at : height;
      }), height),
      gutter: gutterFor(Math.max(0, ...upright.labels.map((each) => each.text.length))),
      figures: labelsHtml(upright.labels.map((each) => ({ ...each, left: "calc(var(--gutter) - 10px)", top: `${each.y}px` }))),
      times: labelsHtml(along.labels.map((each) => ({ ...each, left: `${(each.x / room) * 100}%`, top: `${each.y}px` }))),
    };
  });

  const traces = useMemo<Trace[]>(() => (columns ? Array.from({ length: columns.width }, (_, index) => createTrace(columns, index)) : []), [columns]);
  const telling = { ...told, series, tokens: tokens.map((token, index) => (looks[index].on ? token : many ? spare : "chart-2")), percent };

  const tags = [change !== false && t.changeSince(change === true ? "" : clock.moment(change, 86_400_000)), scale === "log" && t.logScale].filter(Boolean) as string[];
  const name = (each: TimeSeries, index: number, className: string, down?: number): ReactNode => {
    const on = picked.includes(each.name);
    const { point } = lines ?? {};
    return (
      <button key={each.name} type="button" data-name={index} style={down === undefined ? undefined : { transform: `translateY(${down.toFixed(1)}px)` }} aria-pressed={on} onClick={() => toggle(each.name)} onPointerEnter={(event) => event.pointerType === "mouse" && point?.(index)} onPointerLeave={() => point?.(null)} className={cn("focus-ring inline-flex min-w-0 cursor-pointer items-center gap-1.5 rounded-mark transition-opacity duration-(--bisel-duration-press)", picked.length > 0 && !on && "opacity-55", on ? "font-medium text-ink" : "text-ink-2 hover:text-ink", className)}>
        <Line token={tokens[index]} />
        <span className="truncate">{each.name}</span>
      </button>
    );
  };

  return (
    <figure className={cn("bisel-chart @container min-w-0", className)}>
      {(named || many || tags.length > 0) && (
        <div className={cn("mb-1.5 flex min-h-5 flex-wrap items-center gap-x-4 gap-y-1.5 text-small touch:gap-y-3", !many && !tags.length && "@min-[28.75rem]:hidden")}>
          {named && <div className="contents @min-[28.75rem]:hidden">{series.map((each, index) => name(each, index, "relative h-5 touch:before:absolute touch:before:-inset-x-1.5 touch:before:-inset-y-2"))}</div>}
          {many && (picked.length ? picked.map((each) => (
            <button key={each} type="button" aria-label={t.remove(each)} onClick={() => toggle(each)} className="group focus-ring relative inline-flex h-5 cursor-pointer items-center gap-1.5 rounded-mark font-medium text-ink touch:before:absolute touch:before:-inset-x-1.5 touch:before:-inset-y-2">
              <Line token={tokens[series.findIndex((one) => one.name === each)]} />
              {each}
              <X aria-hidden className="size-3 text-ink-3 group-hover:text-ink" />
            </button>
          )) : <p className="text-ink-3">{t.lineCount(series.length)}</p>)}
          {tags.length > 0 && <p className={cn("text-caption text-ink-3", many && "ms-auto")}>{tags.join(" · ")}</p>}
        </div>
      )}
      <div
        ref={root}
        role="application"
        aria-label={label}
        aria-describedby={`${id}keys`}
        tabIndex={0}
        onKeyDown={(event) => event.target === event.currentTarget && lines?.key(event)}
        onBlur={(event) => link.reading.keyed && !event.currentTarget.contains(event.relatedTarget) && link.reading.read(null)}
        className="focus-ring relative cursor-default touch-pan-y rounded-item text-micro text-ink-3 tabular-nums select-none"
        style={{ height: height + TIME_ROWS, "--gutter": `${first.gutter}px`, "--ends": `${first.ends}px` } as React.CSSProperties}
      >
        <div ref={picture} aria-hidden className="pointer-events-none absolute -inset-2" />
        <div ref={figuresAt} aria-hidden className="pointer-events-none absolute inset-0" dangerouslySetInnerHTML={{ __html: first.figures }} suppressHydrationWarning />
        <div ref={frame} className="absolute start-(--gutter) end-(--ends) top-0 @max-[28.75rem]:start-0 @max-[28.75rem]:end-0" style={{ height }}>
          <div ref={times} aria-hidden className="pointer-events-none absolute inset-x-0 top-full" dangerouslySetInnerHTML={{ __html: first.times }} suppressHydrationWarning />
          <div ref={notes} aria-hidden className="pointer-events-none absolute inset-0" />
          {named && <div ref={names} className="absolute start-full top-0 ms-2.5 hidden w-max max-w-40 text-small @min-[28.75rem]:block">{series.map((each, index) => name(each, index, "absolute start-0 top-0 h-6 max-w-40", first.names[index]))}</div>}
          {columns && !columns.length && <p className="absolute inset-0 grid place-items-center text-small">{t.noFigures}</p>}
          <div ref={card} aria-hidden className="bisel-plot-card floating-surface pointer-events-none absolute w-max max-w-[min(26rem,calc(100%-0.75rem))] rounded-item px-2.5 py-1.5 text-caption">
            <Reading lines={lines} {...telling} />
          </div>
          <p aria-hidden data-open={hint.open || undefined} className="bisel-plot-hint floating-surface pointer-events-none absolute top-1/2 left-1/2 w-max max-w-full rounded-full px-3 py-1.5 text-caption text-ink">{hint.words}</p>
        </div>
      </div>
      <div ref={under}>{strip && columns && columns.length > 1 && (
        <Strip
          className="mt-2"
          view={view}
          from={t.shownFrom}
          to={t.shownTo}
          say={(at) => clock.moment(at, columns.step)}
          watch={`${drawn}|${lines ? 1 : 0}`}
          draw={(layer, x) => {
            const isLog = scale === "log";
            const bases = change === false ? null : series.map((_, index) => columns.value(index, Math.max(0, columns.before(change === true ? view.whole[0] : change))) || 1);
            const [low, high] = uprightOf(reachOf(columns, view.whole[0], view.whole[1], bases, isLog), isLog, zero);
            const y = isLog ? log(10 ** low, 10 ** high, layer.height - 3, 3) : linear(low, high, layer.height - 3, 3);
            const { context, ink } = layer;
            for (const band of bands) {
              context.fillStyle = ink(band.tone && band.tone !== "neutral" ? band.tone : "ink");
              context.globalAlpha = 0.12;
              const [a, b] = [x(band.from), x(band.to)];
              context.fillRect(Math.min(a, b), 0, Math.max(1, Math.abs(b - a)), layer.height);
            }
            context.lineJoin = "round";
            for (const index of looks.map((_, at) => at).reverse().sort((a, b) => Number(looks[a].on) - Number(looks[b].on))) {
              const line = traces[index]?.(x, y, { fine: 1.2, gap, base: bases?.[index] });
              if (!line) continue;
              context.globalAlpha = looks[index].on ? 0.9 : many ? 0.35 : 0.5;
              context.strokeStyle = ink(looks[index].on ? looks[index].color : "chart-2");
              context.lineWidth = 1;
              context.stroke(line.line);
            }
          }}
        />
      )}</div>
      {controls && (
        <div className="mt-1.5 -me-1.5 flex flex-wrap items-center gap-x-1 text-small text-ink-2">
          <div className="min-w-0 flex-1 basis-24">{columns && <Shown view={view} clock={clock} />}</div>
          <button type="button" aria-expanded={open} aria-controls={`${id}figures`} onClick={() => setOpen(!open)} className="focus-ring press inline-flex h-control-sm cursor-pointer items-center gap-1 rounded-control px-2 text-ink-2 hover:bg-surface-3 hover:text-ink">
            {t.figures}
            <ChevronDown aria-hidden className={cn("size-3.5 transition-[transform] duration-(--bisel-duration-press)", open && "[transform:rotate(180deg)]")} />
          </button>
          <Zooms link={link} measuring={measuring} onMeasure={() => setMeasuring(!measuring)} />
        </div>
      )}
      {!controls && <button type="button" aria-expanded={open} aria-controls={`${id}figures`} onClick={() => setOpen(!open)} className="focus-ring sr-only rounded-control text-small focus-visible:not-sr-only">{t.figures}</button>}
      <div id={`${id}figures`}>{open && columns && <Figures label={label} columns={columns} series={series} view={view} clock={clock} say={(value) => say(value)} />}</div>
      <p id={`${id}keys`} hidden>{t.chartKeys}</p>
      <Spoken lines={lines} link={link} {...telling} />
    </figure>
  );
}

/** The first colour nobody has. */
function freeOf(slots: ReadonlyMap<string, number>) {
  const taken = new Set(slots.values());
  for (let slot = 0; slot < KINDS; slot += 1) if (!taken.has(slot)) return slot;
  return KINDS;
}

let hinted = false;
/** Once on a page is enough, however many charts there are. */
function hintOnce(show: () => void) {
  if (!hinted) show();
  hinted = true;
}
