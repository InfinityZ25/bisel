"use client";

import { useMemo, useState, type CSSProperties } from "react";

import { numberFormat } from "../lib/intl.js";
import type { Crossfilter } from "../lib/plot/dense/cross.js";
import { Shell, useWorks, Zooms } from "../lib/plot/dense/shell.js";
import { Figures } from "../lib/plot/flow/figures.js";
import { useChartLink, type ChartLink } from "../lib/plot/hooks.js";
import { kindColor } from "../lib/plot/ink.js";
import { lanesOf, type SpanColumns } from "../lib/plot/shapes/lanes.js";
import { createSpans, type SpansFacts, type SpansOf, type SpansWorks } from "../lib/plot/shapes/spans.js";
import { clockOf } from "../lib/plot/time.js";
import { asLongAs, fromTo, laneIn, letGo, nameOfPart, nothingThen, numberOf, orderedBy, spansKeys, startsAt, whatItIs } from "../lib/say.js";

import { Button } from "./button.js";
import { useSettings, useWords } from "./provider.js";
import { Segmented } from "./segmented.js";

export type SpansColumns = SpanColumns;
export type SpansOrder = {
  /** What it's called on its button: "By when it began". */
  name: string;
  /** A figure for each lane, the least first. Without it they're as they came. */
  by?: ArrayLike<number>;
};
export type SpansMark = {
  at: number;
  /** Until when. Without it, it's a moment. */
  to?: number;
  name: string;
};

export type SpansProps = {
  /** What the chart shows, as a sentence: it stands for the picture when there's no picture. */
  label: string;
  /** The stretches in columns, plain or typed: whose lane each is in, counted from 0, from when to when in milliseconds, and of which kind. */
  spans: SpansColumns;
  /** What the lanes are called, or how many there are when they've no name. By default as many as the stretches speak of. */
  lanes?: readonly string[] | number;
  /** What the kinds are called. Up to eight have a colour of their own. */
  kinds?: readonly string[];
  /** The orders there are to choose from. What lines up in one of them is what's worth knowing. */
  orders?: readonly SpansOrder[];
  /** The order they're in, by its name. The first of them, if it isn't said. */
  order?: string;
  defaultOrder?: string;
  onOrderChange?: (order: string) => void;
  /** Things that several charts filter, from useCrossfilter, of which each is a lane here, in the same order. Only those that pass are shown. */
  from?: Crossfilter | null;
  /** With `from`, the column that a stretch drawn here is a filter on. */
  picks?: string;
  /** The stretch of time that's picked. */
  picked?: { from: number; to: number } | null;
  defaultPicked?: { from: number; to: number } | null;
  onPickedChange?: (picked: { from: number; to: number } | null) => void;
  /** The lane that's settled on, by its place. */
  marked?: number | null;
  /** A lane was pressed, or let go of. */
  onPick?: (lane: number | null) => void;
  /** Moments and stretches that mean something for all the lanes, with a name over them. */
  marks?: readonly SpansMark[];
  /** What several charts share, from useChartLink: they move together and point at the same moment. */
  link?: ChartLink;
  /** A moment in words, when it isn't a date: hours since something began. The scale then goes by tens. */
  format?: (time: number, decimals?: number) => string;
  /** Where the clock on the wall is. "UTC" by default, so a server and a browser say the same. */
  timeZone?: string;
  /** Of the lanes and the times under them, or "fill" for as high as what it's in. However many there are, all of them share it. */
  height?: number | "fill";
  /** The kinds over it, and under it the choice of an order and the buttons. Without them the figures are still there for the keyboard. */
  controls?: boolean;
  className?: string;
};

const NONE: readonly never[] = [];

/**
 * Stretches of time, a lane for each thing that has them: jobs, visits, or
 * thousands of people who fell ill. All of them are always in view, however
 * many there are. Put them in another order, and what they have in common
 * lines up.
 */
export function Spans({ label, spans, lanes: given, kinds = NONE, orders = NONE, order: chosenOrder, defaultOrder, onOrderChange, from = null, picks, picked: chosenPick, defaultPicked = null, onPickedChange, marked = null, onPick, marks = NONE, link: shared, format, timeZone = "UTC", height = 360, controls = true, className }: SpansProps) {
  const { locale } = useSettings();
  const t = useWords({ asLongAs, fromTo, laneIn, letGo, nameOfPart, nothingThen, numberOf, orderedBy, spansKeys, startsAt, whatItIs });
  const own = useChartLink();
  const link = shared ?? own;
  const clock = format ? null : clockOf(locale, timeZone);
  const names = typeof given === "object" ? given : null;
  const count = names?.length ?? (typeof given === "number" ? given : 0);
  const lanes = useMemo(() => lanesOf(spans, count), [spans.lane, spans.from, spans.to, count]);
  const [mineOrder, setOrder] = useState(defaultOrder);
  const order = orders.find(({ name }) => name === (chosenOrder ?? mineOrder)) ?? orders[0];
  const [minePick, setPick] = useState(defaultPicked);
  const number = (value: number, decimals?: number) => numberFormat(locale, decimals === undefined ? { maximumSignificantDigits: 4 } : { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value);
  const say = (time: number, decimals?: number) => (format ? format(time, decimals) : clock!.moment(time));
  const long = (time: number) => (clock ? clock.length(time) : say(time));
  const nameOf = (lane: number) => names?.[lane] ?? "";
  const choose = (next: { from: number; to: number } | null) => {
    if (from && picks) from.filter(picks, next);
    else setPick(next);
    onPickedChange?.(next);
  };
  const turn = (name: string) => {
    setOrder(name);
    onOrderChange?.(name);
  };

  const latest: SpansOf = {
    spans, lanes, nameOf, named: names !== null, kinds, by: order?.by ?? null, from,
    // What's filtered can change without this being drawn again, so it's looked up.
    get stretch() {
      if (chosenPick !== undefined) return chosenPick;
      const filter = from && picks ? from.filters.get(picks) : null;
      return from && picks ? (filter && "from" in filter ? filter : null) : minePick;
    },
    onStretch: choose,
    onTurn: () => orders.length > 1 && turn(orders[(orders.indexOf(order!) + 1) % orders.length].name),
    marks, clock, say, picked: marked, onPick,
    onPass: () => standing.onPass(),
  };
  const standing = useWorks<SpansOf, SpansFacts, SpansWorks>((parts, now) => createSpans(parts, now, link), latest, { life: link, anew: `${locale}|${timeZone}`, again: useMemo(() => ({}), [spans, lanes, order, from, marks, marked, chosenPick, minePick, kinds, label]) });
  const { works } = standing;
  const whole = (facts: Extract<SpansFacts, { place: number }>) => t.numberOf(number(facts.place), number(facts.of));
  const stretch = (since: number, until: number) => (clock ? clock.stretch(since, until) : t.fromTo(say(since), say(until)));

  return (
    <Shell
      className={className}
      plotClass="bisel-spans"
      label={label}
      keys={t.spansKeys}
      standing={standing}
      height={height}
      plot={{ start: 0, end: 0, top: marks.length ? 20 : 4, bottom: 38 }}
      empty={!lanes.of.length}
      html=""
      plain={false}
      onLeave={() => works?.leave()}
      head={controls && kinds.length > 1 && (
        <p className="mb-1.5 flex flex-wrap gap-x-3.5 gap-y-1 text-small text-ink-2">
          {kinds.map((name, kind) => <span key={name} className="inline-flex items-center gap-1.5"><span aria-hidden className="bisel-kind-dot" data-square style={{ "--kind": kindColor(kind) } as CSSProperties} />{name}</span>)}
        </p>
      )}
      card={(facts) => (
        <div className="max-w-64 min-w-28 tabular-nums">
          {facts.kind === "stretch"
            ? <><p className="text-ink-3">{stretch(facts.from, facts.to)}</p><p className="font-medium text-ink">{t.laneIn(number(facts.lanes), number(facts.of))}</p></>
            : (
              <>
                {names && <p className="font-medium text-ink">{nameOf(facts.lane)}</p>}
                {facts.kind === "span"
                  ? <><p>{kinds[facts.what] && <span className="me-1.5">{kinds[facts.what]}</span>}<bdi className="font-semibold text-ink">{long(facts.to - facts.from)}</bdi></p><p className="text-ink-2">{stretch(facts.from, facts.to)}</p></>
                  : <p className="text-ink-2">{t.nothingThen}</p>}
                <p className="text-ink-3">{whole(facts)}</p>
              </>
            )}
        </div>
      )}
      aloud={(facts) => {
        if (!works?.keyed) return "";
        if (facts.kind === "stretch") return `${stretch(facts.from, facts.to)}: ${t.laneIn(number(facts.lanes), number(facts.of))}`;
        return [nameOf(facts.lane), whole(facts), ...(facts.kind === "span" ? [kinds[facts.what], stretch(facts.from, facts.to), long(facts.to - facts.from)] : [t.nothingThen])].filter(Boolean).join(", ");
      }}
      table={() => (
        <Figures
          label={label}
          columns={[
            { name: t.nameOfPart, by: (row) => (names ? nameOf(spans.lane[row]) : spans.lane[row]) },
            ...(kinds.length ? [{ name: t.whatItIs, by: (row: number) => kinds[spans.kind?.[row] ?? 0] ?? "", words: true }] : []),
            { name: t.startsAt, by: (row) => spans.from[row] },
            { name: t.asLongAs, by: (row) => spans.to[row] - spans.from[row] },
          ]}
          sort={kinds.length ? 3 : 2}
          count={spans.lane.length}
          row={(row) => [names ? nameOf(spans.lane[row]) : number(spans.lane[row] + 1), ...(kinds.length ? [kinds[spans.kind?.[row] ?? 0] ?? "–"] : []), spans.from[row] === spans.from[row] ? say(spans.from[row]) : "–", spans.to[row] >= spans.from[row] ? long(spans.to[row] - spans.from[row]) : "–"]}
        />
      )}
      controls={controls ? (
        <>
          {orders.length > 1 && <Segmented size="sm" label={t.orderedBy} value={order!.name} onValueChange={turn} options={orders.map(({ name }) => ({ value: name, label: name }))} />}
          <Zooms views={[link.view]} />
          {onPick && marked !== null && <Button size="sm" variant="ghost" onClick={() => onPick(null)}>{t.letGo}</Button>}
        </>
      ) : undefined}
    />
  );
}
