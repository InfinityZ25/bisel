"use client";

import { useEffect, useMemo, useState, useSyncExternalStore, type CSSProperties } from "react";

import { cn } from "../lib/cn.js";
import { average, fromTo, highest, latest, manyOfThem, noFigures, oddTimes, orderedBy, orderGiven, orderName, orderOdd, orderSize, orLess, orMore, rowKeys, shutAll, usual } from "../lib/say.js";
import { collator, numberFormat } from "../lib/intl.js";
import { formatCompact } from "../lib/numbers.js";
import { asColumns, type ColumnData, type Columns } from "../lib/plot/columns.js";
import type { Crossfilter } from "../lib/plot/dense/cross.js";
import { createRows, headOf, narrowRow, type RowFacts, type RowOrder, type RowsOf, type RowsWorks } from "../lib/plot/dense/rows.js";
import { alongHtml, Shell, useWorks, Zooms } from "../lib/plot/dense/shell.js";
import { TIME_ROWS, timeLabels } from "../lib/plot/axis.js";
import { useChartLink, type ChartLink } from "../lib/plot/hooks.js";
import { linear } from "../lib/plot/scale.js";
import { PlotTable } from "../lib/plot/table.js";
import { clockOf } from "../lib/plot/time.js";

import { Button } from "./button.js";
import { useSettings, useWords } from "./provider.js";
import { Segmented } from "./segmented.js";

export type HorizonOrder = "given" | "name" | "odd" | "size";

export type HorizonProps = {
  /** What the chart shows, as a sentence: it stands for the picture when there's no picture. */
  label: string;
  /** What each series is called, up to two hundred. With `from`, the column of the things that says which it is. */
  series: string[] | string;
  /** The figures by column, as for TimeChart: times in milliseconds or `{ start, step }`, and a row of values for each series. Evenly apart. null while they're on their way. */
  data?: ColumnData | null;
  /** Things that several charts filter, from useCrossfilter. A stretch that's drawn here and the rows that are open are then filters for the others. */
  from?: Crossfilter | null;
  /** With `from`, the column that says when each was, in milliseconds. */
  times?: string;
  /** With `from`, the column to take the average of. */
  values?: string;
  /** With `from`, how long each step is, in milliseconds. A day by default. */
  step?: number;
  /** What the folds are counted from: a value that's the same for all, or what's usual for each, which is its median. */
  base?: number | "usual";
  /** How much one of the three folds holds. By default so that nearly all fits in them. */
  fold?: number;
  /** The order of the rows: as they came, by name, by their average, or with those first that do what the others don't, in the part that's shown. */
  order?: "given" | "name" | "odd" | "size";
  defaultOrder?: "given" | "name" | "odd" | "size";
  onOrderChange?: (order: "given" | "name" | "odd" | "size") => void;
  /** Which orders there are to choose from. Without any, there's no choice. */
  orders?: ("given" | "name" | "odd" | "size")[];
  /** Those that are opened into a full chart, by name. */
  open?: string[];
  defaultOpen?: string[];
  onOpenChange?: (open: string[]) => void;
  /** What stands at the end of each row while nobody points: its average over what's shown, or over the stretch that's picked; the last figure; or the highest. By default the average with `from`, and the last without. While somebody points it's the figure under the line. */
  figure?: "average" | "latest" | "highest";
  /** Of all of it but the row of buttons, or "fill" for as high as what it's in. The rows then share that, and make room for one that's open. Without it each is 24 pixels, and it grows when one is opened. */
  height?: number | "fill";
  /** Told what's under the pointer, and null when it has gone: to point at it on a scale of your own. */
  onPoint?: (value: number | null) => void;
  /** What several charts share, from useChartLink: they move together and point at the same moment. */
  link?: ChartLink;
  /** A value in words. For the scale of an open row it's given how many decimals tell one line from the next. */
  format?: (value: number, decimals?: number) => string;
  /** Where the clock on the wall is. "UTC" by default, so a server and a browser say the same. */
  timeZone?: string;
  /** What the colours stand for, the choice of an order and the buttons. Without them the figures are still there for the keyboard. */
  controls?: boolean;
  className?: string;
};

const NONE: string[] = [];
const NOTHING: ColumnData = { times: { start: 0, step: 1 }, values: [] };
const ROW = 24;
const OPENED = 176;
const DAY = 86_400_000;
const WORDS = { average, fromTo, noFigures, oddTimes, orderedBy, orderGiven, orderName, orderOdd, orderSize, rowKeys, shutAll, usual, highest, latest, manyOfThem, orLess, orMore };
const never = () => () => {};

/** What each fold is worth, from the most under to the most over. The words are beside it: a figure under a narrow strip would touch the next. */
function Folds({ works, say, none, orLess, orMore }: { works: RowsWorks | null; say: (value: number) => string; none: string; orLess: (value: string) => string; orMore: (value: string) => string }) {
  const scale = useSyncExternalStore(works?.scaled ?? never, () => works?.scale ?? null, () => null);
  if (!scale) return null;
  const { base, band, up, down, over, under } = scale;
  // Nothing goes up or down: one colour, and what it stands for.
  const flat = !up && !down;
  const steps = flat ? [1] : [...(down ? [-3, -2, -1] : []), ...(up ? [1, 2, 3] : [])];
  const token = (step: number) => (down ? `split-${step + 4}` : `ramp-${step * 2 + 1}`);
  const foot = base === null ? none : say(base);
  const end = (step: number) => (base === null ? `${step < 0 ? "−" : "+"}${say(Math.abs(step) * band)}` : say(base + step * band));
  const [low, high] = [under ? orLess(end(-3)) : end(-3), over ? orMore(end(3)) : end(3)];
  return (
    <div className="flex min-w-0 grow items-start gap-2 text-micro whitespace-nowrap text-ink-3 tabular-nums" aria-hidden>
      <bdi>{down ? low : foot}</bdi>
      <span className={cn("relative flex min-w-0 grow pt-0.75", flat ? "max-w-4" : "max-w-52")}>
        {steps.map((step) => <i key={step} className="bisel-fold h-2.5 grow" style={{ background: `var(--bisel-${token(step)})` }} />)}
        {down && up && <bdi className="absolute start-1/2 top-4 -translate-x-1/2 rtl:translate-x-1/2">{foot}</bdi>}
      </span>
      {!flat && <bdi>{up ? high : foot}</bdi>}
    </div>
  );
}

/** Whether there's a figure in any of them. One is enough, so most of the time it's the first. */
const anyIn = (columns: Columns) => Array.from({ length: columns.width }).some((_, series) => columns.pyramid(series).read(0, columns.length).count > 0);

/**
 * A whole fleet on a screen: up to two hundred series one under the other, each
 * folded into 24 pixels. What's far from usual is dark, whichever row it's in,
 * and the ones that do what no other does can be put first. Press a row and it
 * opens into a full chart where it stands.
 */
export function Horizon({ label, series, data = null, from = null, times = "", values = "", step = DAY, base = "usual", fold, order: chosenOrder, defaultOrder = "given", onOrderChange, orders = NONE as HorizonOrder[], open: chosenOpen, defaultOpen = NONE, onOpenChange, figure = from ? "average" : "latest", height: chosenHeight, onPoint, link: given, format, timeZone = "UTC", controls = true, className }: HorizonProps) {
  const { locale } = useSettings();
  const t = useWords(WORDS);
  const own = useChartLink();
  const link = given ?? own;
  const clock = clockOf(locale, timeZone);
  const column = typeof series === "string" ? series : null;
  const names = column ? (from?.column(column).names ?? NONE) : (series as string[]);
  const columns = useMemo(() => asColumns(data ?? NOTHING), [data]);

  // More of it may come while it's on the page.
  const known = useSyncExternalStore(columns.subscribe, () => anyIn(columns), () => anyIn(columns));
  const empty = from ? !names.length : !known;

  const [mineOrder, setOrder] = useState<RowOrder>(defaultOrder);
  const order = chosenOrder ?? mineOrder;
  const [mineOpen, setMineOpen] = useState(defaultOpen);
  // What's filtered can change without this being drawn again, so it's listened to.
  const filtered = useSyncExternalStore(from?.subscribe ?? never, () => (from && column ? (from.filters.get(column) ?? null) : null), () => null);
  const only = useMemo(() => (filtered && "only" in filtered ? filtered.only.map((index) => names[index]) : NONE), [filtered, names]);
  const open = chosenOpen ?? (from ? only : mineOpen);
  const setOpen = (next: string[]) => {
    if (from && column) from.filter(column, next.length ? { only: next.map((name) => names.indexOf(name)) } : null);
    else setMineOpen(next);
    onOpenChange?.(next);
  };
  const toggle = (name: string) => setOpen(open.includes(name) ? open.filter((each) => each !== name) : [...open, name]);

  const say = (value: number, decimals?: number) => (value !== value ? "–" : format ? format(value, decimals) : numberFormat(locale, decimals === undefined ? { maximumSignificantDigits: 3 } : { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value));
  const sayTick = (value: number, decimals: number) => (!format && Math.abs(value) >= 10_000 ? formatCompact(value, locale) : say(value, decimals));

  const told: RowsOf = {
    source: from && column ? { from, times, series: column, values, step } : { columns },
    names, order, base, band: fold ?? null, row: ROW, opened: OPENED, fixed: chosenHeight !== undefined, figure, heading: { average: t.average, latest: t.latest, highest: t.highest }[figure], averaged: figure === "highest" ? t.highest : t.average, open,
    picked: from && only.length ? only.map((name) => names.indexOf(name)) : null,
    get stretch() {
      const filter = from?.filters.get(times);
      return filter && "from" in filter ? filter : null;
    },
    compare: collator(locale, { numeric: true, sensitivity: "base" }).compare,
    clock, say: (value) => say(value), sayTick,
    onOpen: (index) => toggle(names[index]),
    onStretch: from ? (stretch) => from.filter(times, stretch) : null,
    onPass: () => standing.onPass(),
  };
  const standing = useWorks<RowsOf, RowFacts, RowsWorks>((parts, latest) => createRows(parts, latest, link), told, {
    life: link,
    anew: `${from ? `${times}|${column}|${values}|${step}` : ""}|${names.join("\n")}|${locale}|${timeZone}|${base}|${fold}`,
    again: useMemo(() => ({}), [columns, from, order, open.join("\n"), only, label, figure, chosenHeight]),
  });
  const { works } = standing;

  // Pointing is told from the works, which know it before anything is drawn again here.
  useEffect(() => (works && onPoint ? works.subscribe(() => onPoint(works.facts?.kind === "at" && works.facts.value === works.facts.value ? works.facts.value : null)) : undefined), [works, onPoint]);

  const top = headOf(names.length);
  const heightOf = (row: number) => top + names.length * row + TIME_ROWS;
  const [height, narrow] = chosenHeight === undefined ? [heightOf(ROW), heightOf(narrowRow(names.length))] : [chosenHeight, undefined];
  // What the server can know: the names, and the times along the edges.
  const gutter = Math.min(190, Math.max(0, ...names.map((name) => name.length)) * 6.2 + 16);
  const [html] = useState(() => {
    if (from || !columns.length) return "";
    const { labels } = timeLabels(clock, linear(columns.range[0], columns.range[1], 0, 640), { over: 14 });
    return typeof height === "number" ? alongHtml(labels.map((each) => ({ ...each, y: each.y + height - TIME_ROWS - 2 })), 640, { start: gutter, end: 58 }) : "";
  });

  // Two days next to each other are said as days: the shorter way would give their hours.
  const apart = from ? step : columns.step;
  const stretch = ({ from: since, to: until }: Extract<RowFacts, { kind: "stretch" }>) => (apart >= DAY && until - since < 2 * DAY ? t.fromTo(clock.moment(since, apart), clock.moment(until, apart)) : clock.stretch(since, until));
  const far = (odd: number | null) => (odd !== null && odd >= 1.95 ? t.oddTimes(numberFormat(locale, { maximumFractionDigits: odd < 10 ? 1 : 0 }).format(odd)) : "");
  const many = (count: number) => t.manyOfThem(numberFormat(locale).format(count));
  const card = (facts: RowFacts) => (
    <div className="tabular-nums">
      <p className="flex justify-between gap-3 text-ink-3">{facts.kind === "at" ? clock.moment(facts.at, facts.step) : stretch(facts)}{facts.kind === "at" && facts.count !== null && facts.count > 0 && <span>{many(facts.count)}</span>}</p>
      <p className="flex items-baseline gap-3">
        <span className="min-w-0 truncate text-ink-2">{names[facts.index]}</span>
        <bdi className="text-small font-semibold text-ink">{facts.kind === "at" ? (facts.value === facts.value ? say(facts.value) : t.noFigures) : t.fromTo(say(facts.low), say(facts.high))}</bdi>
      </p>
      {facts.kind === "stretch" ? <p className="text-ink-3">{t.average} <bdi className="text-ink-2">{say(facts.average)}</bdi></p> : far(facts.odd) && <p className="text-ink-3">{far(facts.odd)}</p>}
    </div>
  );
  const aloud = (facts: RowFacts) =>
    !works?.keyed ? "" : facts.kind === "stretch" ? `${names[facts.index]}, ${stretch(facts)}: ${t.fromTo(say(facts.low), say(facts.high))}, ${t.average} ${say(facts.average)}` : `${names[facts.index]}, ${clock.moment(facts.at, facts.step)}: ${facts.value === facts.value ? say(facts.value) : t.noFigures}${facts.count ? `, ${many(facts.count)}` : ""}${far(facts.odd) ? `, ${far(facts.odd)}` : ""}`;

  const table = () => {
    const now = works?.columns;
    if (!now?.length) return null;
    const rows = works!.order();
    const when = (index: number) => clock.moment(now.time(index), now.step);
    if (rows.length <= 60) return <PlotTable className="mt-2" label={label} columns={["", ...rows.map((row) => names[row])]} count={now.length} row={(index) => [when(index), ...rows.map((row) => say(now.value(row, index)))]} />;
    return <PlotTable className="mt-2" label={label} columns={["", "", ""]} count={now.length * rows.length} row={(index) => {
      const [row, at] = [rows[Math.floor(index / now.length)], index % now.length];
      return [names[row], when(at), say(now.value(row, at))];
    }} />;
  };

  const called: Record<RowOrder, string> = { given: t.orderGiven, name: t.orderName, odd: t.orderOdd, size: t.orderSize };
  return (
    <Shell
      label={label}
      keys={t.rowKeys}
      standing={standing}
      height={height}
      narrow={narrow}
      style={{ "--top": top, "--wide": ROW, "--slim": narrowRow(names.length) } as CSSProperties}
      plot={{ start: gutter, end: 58, top, bottom: TIME_ROWS }}
      empty={empty}
      html={html}
      card={card}
      aloud={aloud}
      plain={false}
      onLeave={() => works?.leave()}
      className={className}
      inside={names.map((name, index) => (
        <button key={name} type="button" data-row={index} tabIndex={-1} aria-expanded={open.includes(name)} onClick={() => toggle(name)} className="bisel-row-name absolute start-0 top-0 max-w-[calc(min(28%,11.875rem)-0.5rem)] cursor-pointer truncate text-start text-ink-2 @max-[28.75rem]:max-w-[calc(100%-4rem)]" style={{ "--at": index } as CSSProperties}>
          {name}
        </button>
      ))}
      after={controls && (
        // Always as high, so nothing moves when a row is opened.
        <div className="mt-2 flex h-control-sm items-start justify-between gap-3">
          <Folds works={works} say={(value) => say(value)} none={t.usual} orLess={t.orLess} orMore={t.orMore} />
          {open.length > 0 && <Button size="sm" variant="ghost" className="shrink-0" onClick={() => setOpen([])}>{t.shutAll}</Button>}
        </div>
      )}
      controls={controls ? (
        <>
          {orders.length > 1 && <Segmented size="sm" label={t.orderedBy} value={order} onValueChange={(next) => {
            setOrder(next);
            onOrderChange?.(next);
          }} options={orders.map((value) => ({ value, label: called[value] }))} />}
          <Zooms views={[link.view]} />
        </>
      ) : undefined}
      cursor="cursor-default"
      table={table}
    />
  );
}
