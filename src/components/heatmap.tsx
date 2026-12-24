"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";

import { against, average, dragCells, fromTo, gridKeys, groupAt, inAll, largerMore, manyOfThem, noFigures, onAverage, orderAlike, orderedBy, orderGiven, orderName, orderSize, orLess, orMore, otherwise, scaleFrom, scaleTo, someOf, tapNames } from "../lib/say.js";
import { formatDate, weekStart, type DateString } from "../lib/dates.js";
import { collator, dateFormat, numberFormat } from "../lib/intl.js";
import { formatCompact } from "../lib/numbers.js";
import { dayOf, yearOf } from "../lib/plot/dense/cells.js";
import type { Crossfilter } from "../lib/plot/dense/cross.js";
import { briefly, createGrid, NEAR, type GridFacts, type GridOf, type GridWorks, type Order, type Picked, type Way } from "../lib/plot/dense/grid.js";
import { Shell, useWorks, Zooms } from "../lib/plot/dense/shell.js";
import { TIME_ROWS } from "../lib/plot/axis.js";
import { labelsHtml } from "../lib/plot/labels.js";
import { PlotTable } from "../lib/plot/table.js";
import { clockOf } from "../lib/plot/time.js";
import { createView } from "../lib/plot/view.js";

import { useSettings, useWords } from "./provider.js";
import { Segmented } from "./segmented.js";

export type HeatmapOrder = "given" | "name" | "size" | "likeness";
/** The rows and the columns that are picked, by their places in what was given. null is all of them. */
export type HeatmapPicked = { rows: number[] | null; columns: number[] | null };

export type HeatmapProps = {
  /** What the chart shows, as a sentence: it stands for the picture when there's no picture. */
  label: string;
  /** What each row is called, up to 500. With `from`, the column of the things that says which row. */
  rows?: string[] | string;
  /** What each column is called, up to 2,000, or when they are: `{ start, step, count }` in milliseconds. With `from`, the name of a column of the things. */
  columns?: string[] | { start: number; step: number; count: number } | string;
  /** The figures, row after row, plain or typed. null and NaN are left empty. With `from`, the column to take the average of; without it, it's how many there are. */
  values?: ArrayLike<number | null> | string;
  /** How many each figure is made of. The cells are then squares, the larger the more there are, so an average of three isn't taken for one of three thousand. */
  counts?: ArrayLike<number>;
  /** Things that several charts filter, from useCrossfilter. What's picked here is then a filter for the others. */
  from?: Crossfilter | null;
  /** The day of the first value. The values are then a day each and stand as a calendar: a column for each week. */
  days?: string;
  /** What's neither much nor little. There are two colours then, one for each side of it. */
  middle?: number;
  /** Where the colours begin and end. By default at the least and the most there is. */
  domain?: [number, number];
  /** The order of the rows, and of the columns too: as they came, by name, the largest first, or so that what goes up and down together stands together. */
  order?: "given" | "name" | "size" | "likeness";
  defaultOrder?: "given" | "name" | "size" | "likeness";
  onOrderChange?: (order: "given" | "name" | "size" | "likeness") => void;
  /** Which orders there are to choose from. Without any, there's no choice. By likeness, those that belong together stand apart from the others as groups, when there are any. */
  orders?: ("given" | "name" | "size" | "likeness")[];
  /** Has the columns keep their order when the rows get another. Moments always do. */
  fixed?: boolean;
  /** What the rows are, and the columns: "From" and "To". Said at the corner, in the card and wherever one is read. */
  rowsName?: string;
  columnsName?: string;
  /** Bars along two edges with what each row and each column comes to. */
  edges?: boolean;
  /** A value in words. */
  format?: (value: number) => string;
  picked?: { rows: number[] | null; columns: number[] | null } | null;
  defaultPicked?: { rows: number[] | null; columns: number[] | null } | null;
  onPickedChange?: (picked: { rows: number[] | null; columns: number[] | null } | null) => void;
  /** Where the clock on the wall is, when the columns are moments. "UTC" by default, so a server and a browser say the same. */
  timeZone?: string;
  /** Told the figure under the pointer, and null when it has gone: to point at it on a scale of your own. */
  onPoint?: (value: number | null) => void;
  /** Of all of it but the scale and the buttons, or "fill" for as high as what it's in. */
  height?: number | "fill";
  /** The scale: how many there are of each colour. Dragging over it leaves only a part in colour. */
  legend?: boolean;
  /** The choice of an order, and the buttons. Without them the figures are still there for the keyboard. */
  controls?: boolean;
  className?: string;
};

const NONE: string[] = [];
const EMPTY = new Float64Array(0);
const WORDS = { against, average, dragCells, fromTo, gridKeys, groupAt, inAll, largerMore, manyOfThem, noFigures, onAverage, orderAlike, orderedBy, orderGiven, orderName, orderSize, orLess, orMore, otherwise, scaleFrom, scaleTo, someOf, tapNames };
const never = () => () => {};

/** What's picked comes to this, for as long as it's picked: the card goes when the hand does. */
function Chosen({ works, children }: { works: GridWorks | null; children: (facts: GridFacts | null) => ReactNode }) {
  const facts = useSyncExternalStore(works?.chosen.subscribe ?? never, () => works?.chosen.facts ?? null, () => null);
  return <p className="mb-2 min-h-5 text-small text-ink-3 tabular-nums @max-[28.75rem]:min-h-10">{children(facts)}</p>;
}
/** A bracket beside each group. The keys have a way of their own from one to the next. */
function Groups({ works, name }: { works: GridWorks | null; name: (of: Way, index: number, count: number) => string }) {
  const at = useSyncExternalStore(works?.groups.subscribe ?? never, () => works?.groups.facts ?? null, () => null);
  if (!at) return null;
  return (["rows", "columns"] as const).flatMap((of) => at[of].map(({ from, to, count }, index) => (
    <button
      key={`${of}${index}`}
      type="button"
      tabIndex={-1}
      data-of={of}
      aria-label={name(of, index, count)}
      onClick={() => works!.take(of, index)}
      onPointerEnter={() => works!.light({ of, index })}
      onPointerLeave={() => works!.light(null)}
      className="bisel-bunch"
      style={of === "rows" ? { left: at.left + at.width, top: at.top + from, height: to - from } : { left: at.left + from, bottom: `calc(100% - ${at.top}px)`, width: to - from }}
    />
  )));
}

/**
 * A lot of figures as colours: hours by days, stations by stations, a year as a
 * calendar. Rows and columns are read along both edges with what they come to,
 * and can be put in an order where what behaves alike stands together. Drag
 * over the scale to see only the hottest, and over the cells to take the
 * average of a part.
 */
export function Heatmap({ label, rows, columns, values, counts, from = null, days, middle, domain, order: chosenOrder, defaultOrder = "given", onOrderChange, orders = NONE as HeatmapOrder[], fixed = false, rowsName = "", columnsName = "", edges, format, picked: chosenPick, defaultPicked = null, onPickedChange, timeZone = "UTC", onPoint, height: given, legend = true, controls = true, className }: HeatmapProps) {
  const { locale } = useSettings();
  const t = useWords(WORDS);
  const scale = useRef<HTMLDivElement>(null);
  const [across] = useState(() => createView());
  const [up] = useState(() => createView());
  const clock = clockOf(locale, timeZone);
  const firstDay = weekStart(locale);

  const year = useMemo(() => (days && values && typeof values !== "string" ? yearOf(days, values.length, firstDay) : null), [days, values, firstDay]);
  const matrix = useMemo(() => {
    if (typeof values === "string" || !values) return EMPTY;
    if (!year) return values;
    const placed = new Float64Array(7 * year.weeks).fill(Number.NaN);
    for (let day = 0; day < values.length; day += 1) {
      const [row, column] = year.at(day);
      placed[row * year.weeks + column] = values[day] ?? Number.NaN;
    }
    return placed;
  }, [values, year]);

  const [inRows, inColumns, ofValues] = [typeof rows === "string" ? rows : null, typeof columns === "string" ? columns : null, typeof values === "string" ? values : null];
  // The third of January 2021 was a Sunday.
  const week = useMemo(() => Array.from({ length: 7 }, (_, index) => dateFormat(locale, { weekday: "short", timeZone: "UTC" }).format(Date.UTC(2021, 0, 3 + ((index + firstDay) % 7)))), [locale, firstDay]);
  const named = year ? week : from && inRows ? (from.column(inRows).names ?? NONE) : Array.isArray(rows) ? rows : NONE;
  const headed = year ? Array.from({ length: year.weeks }, () => "") : from && inColumns ? (from.column(inColumns).names ?? NONE) : typeof columns === "object" ? columns : NONE;
  const [tall, wide] = [named.length, "step" in headed ? headed.count : headed.length];

  const [mineOrder, setOrder] = useState<Order>(defaultOrder);
  const order = chosenOrder ?? mineOrder;
  const [minePick, setPick] = useState<Picked | null>(defaultPicked);
  const barred = edges ?? !year;
  // Until there's a single figure there's nothing to draw, nor to choose from.
  const known = useMemo(() => {
    if (from) return true;
    for (let index = 0; index < matrix.length; index += 1) if (matrix[index] !== null && matrix[index] === matrix[index]) return true;
    return false;
  }, [from, matrix]);
  const empty = !known || !tall || !wide;
  const folds = Boolean(year) && given === undefined && !barred && year!.weeks > 18;

  const say = (value: number) => (value !== value ? "–" : format ? format(value) : Math.abs(value) >= 100_000 ? formatCompact(value, locale) : numberFormat(locale, { maximumSignificantDigits: 3 }).format(value));
  const sayCount = (count: number) => numberFormat(locale).format(count);
  const of = (axis: string, name: string) => (axis && name ? `${axis} ${name}` : name);
  const plainRow = (row: number) => named[row] ?? "";
  const plainColumn = (column: number) => ("step" in headed ? clock.moment(headed.start + column * headed.step, headed.step) : (headed[column] ?? ""));
  const [sayRow, sayColumn] = [(row: number) => of(rowsName, plainRow(row)), (column: number) => of(columnsName, plainColumn(column))];
  const sayDay = (row: number, column: number) => {
    const day = year!.day(row, column);
    return day < 0 ? "" : formatDate(dayOf(days as DateString, day), locale, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  };

  const told: GridOf = {
    source: from && inRows && inColumns ? { from, rows: inRows, columns: inColumns, values: ofValues } : { values: matrix, counts: counts ?? null },
    rows: named,
    columns: headed,
    year: year && { ...year, month: (index) => formatDate(year.months[index].date, locale, { month: "short" }), folds },
    rowsName: year ? "" : rowsName, columnsName: year || "step" in headed ? "" : columnsName,
    order, both: !fixed && !("step" in headed) && !year,
    compare: collator(locale, { numeric: true, sensitivity: "base" }).compare,
    middle: middle ?? null, domain: domain ?? null, edges: barred, clock, say,
    // What both end in is said once: "613 to 858 kW".
    sayPart(from, to) {
      const [one, other] = [say(from), say(to)];
      const unit = /\s*[^\d\s.,]+$/.exec(other)?.[0];
      return t.fromTo(unit && one.endsWith(unit) ? one.slice(0, -unit.length) : one, other);
    },
    sayEnd: (value, beyond) => (beyond === "over" ? t.orMore(say(value)) : beyond === "under" ? t.orLess(say(value)) : say(value)),
    // What's filtered can change without this being drawn again, so it's looked up.
    get picked() {
      if (chosenPick !== undefined) return chosenPick;
      if (!from || !inRows || !inColumns) return minePick;
      const [one, other] = [from.filters.get(inRows), from.filters.get(inColumns)].map((filter) => (filter && "only" in filter ? [...filter.only] : null));
      return one || other ? { rows: one, columns: other } : null;
    },
    onPick(next) {
      if (from && inRows && inColumns) {
        from.filter(inRows, next?.rows ? { only: next.rows } : null);
        from.filter(inColumns, next?.columns ? { only: next.columns } : null);
      } else setPick(next);
      onPickedChange?.(next);
    },
    onPass: () => standing.onPass(),
  };
  const again = useMemo(() => ({}), [matrix, counts, order, chosenPick, minePick, middle, `${domain}|${fixed}|${barred}|${label}|${given}|${rowsName}|${columnsName}`]);
  const standing = useWorks<GridOf, GridFacts, GridWorks>((parts, latest) => createGrid({ ...parts, legend: scale.current }, latest, across, up), told, {
    life: `${legend}|${empty}`,
    anew: `${from ? `${inRows}|${inColumns}|${ofValues}` : ""}|${named.join("\n")}|${wide}|${days}|${locale}`,
    again,
  });
  const { works } = standing;

  // A row as high as is good to read, until there are too many.
  const [top, bottom] = [barred ? 32 : rowsName && !year ? 20 : 2, "step" in headed ? TIME_ROWS : 20];
  const height = given ?? top + bottom + (year ? (empty ? 7 * 15 : 0) : Math.max(120, Math.min(tall <= NEAR.rows ? 460 : 400, tall * (tall <= 12 ? 28 : tall <= 24 ? 20 : 13))));
  // Seven squares high, however wide the weeks make them. A year goes along one strip where there's room for it, and along two or three where there isn't.
  const weeks = (most: number, name: number) => ({ [`--per-${name}`]: Math.min(most, Math.max(18, year!.weeks)), [`--strips-${name}`]: Math.ceil(year!.weeks / Math.min(most, Math.max(18, year!.weeks))) });
  const square = empty || !year || given !== undefined ? undefined : folds ? ({ height: undefined, ...weeks(53, 1), ...weeks(27, 2), ...weeks(18, 3) } as CSSProperties) : { height: `calc((100cqw - 2.5rem) / ${Math.max(18, year.weeks)} * 7 + ${top + bottom}px)`, minHeight: 15 * 7 + top + bottom };

  const [html] = useState(() => {
    if (typeof height !== "number") return "";
    const gutter = Math.min(200, Math.max(0, ...named.map((name) => name.length)) * 6.2 + 9);
    const step = Math.max(1, Math.ceil(15 / ((height - top - bottom) / Math.max(1, tall))));
    return year ? "" : labelsHtml(named.flatMap((name, row) => (row % step ? [] : [{ key: `r${row}`, text: name, align: "end" as const, kind: "tick", left: `${gutter - 8}px`, top: `${(top + ((row + 0.5) * (height - top - bottom)) / tall - 8).toFixed(1)}px` }])));
  });

  const ends = (all: number[], say: (index: number) => string) => (all.length > 1 ? t.fromTo(say(all[0]), say(all[all.length - 1])) : say(all[0]));
  /** From when to when, as short as people write it. */
  const when = (facts: GridFacts) => {
    if ("step" in headed) return clock.stretch(headed.start + facts.columns[0] * headed.step, headed.start + facts.columns[facts.columns.length - 1] * headed.step);
    const found = facts.columns.flatMap((column) => facts.rows.map((row) => year!.day(row, column))).filter((day) => day >= 0);
    const [first, last] = [Math.min(...found), Math.max(...found)].map((day) => Date.parse(`${dayOf(days as DateString, day)}T00:00Z`));
    return found.length ? dateFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).formatRange(first, last) : "";
  };
  const only = from !== null && ofValues === null;
  const sums = only ? t.inAll : t.average;
  const title = (facts: GridFacts) => {
    if (year && facts.kind === "cell") return sayDay(facts.rows[0], facts.columns[0]);
    const [some, part] = [facts.rows.length < tall || facts.kind === "cell", facts.columns.length < wide || facts.kind === "cell"];
    return [some && of(rowsName, ends(facts.rows, plainRow)), part && (year || ("step" in headed && facts.columns.length > 1) ? when(facts) : of(columnsName, ends(facts.columns, plainColumn)))].filter(Boolean).join(" · ");
  };
  /** What a box comes to, set against all the others. Of a group it's what sets it apart. */
  const tell = (facts: GridFacts): [what: string, said: string] => {
    const { group } = facts;
    if (group?.apart.length) {
      const [rowwise, count] = [group.of === "rows", facts[group.of].length];
      return [t.someOf(sayCount(count), sayCount(rowwise ? tall : wide)), group.apart.map(({ index, mine, rest }) => `${(rowwise ? plainColumn : plainRow)(index)} ${t.against(say(mine), say(rest))}`).join(", ")];
    }
    const value = facts.value === facts.value ? say(facts.value) : t.noFigures;
    return [title(facts), only ? value : `${t.onAverage(value)}, ${t.manyOfThem(sayCount(facts.count))}${facts.rest === facts.rest ? `. ${t.otherwise(say(facts.rest))}` : ""}`];
  };
  const card = (facts: GridFacts) => (
    <div className="tabular-nums">
      <p className="text-ink-3">{title(facts)}</p>
      <p className="flex flex-wrap items-baseline gap-x-2 whitespace-nowrap">
        <bdi className="text-small font-semibold text-ink">{facts.value === facts.value ? say(facts.value) : t.noFigures}</bdi>
        {facts.kind === "box" && !only && <span className="text-ink-2">{t.average}</span>}
        {!only && facts.count > 1 && <span className="text-ink-3">{t.manyOfThem(sayCount(facts.count))}</span>}
      </p>
      {facts.kind === "cell" && barred && (
        <dl className="mt-1 grid grid-cols-[auto_auto] gap-x-3 border-t border-line pt-1 text-ink-3">
          <dt className="truncate">{sums}, {sayRow(facts.rows[0])}</dt><dd className="text-end text-ink-2">{say(facts.row)}</dd>
          <dt className="truncate">{sums}, {"step" in headed ? briefly(clock, headed, facts.columns[0]) : sayColumn(facts.columns[0])}</dt><dd className="text-end text-ink-2">{say(facts.column)}</dd>
        </dl>
      )}
    </div>
  );
  const aloud = (facts: GridFacts) => (!works?.keyed ? "" : facts.kind === "box" ? tell(facts).join(": ") : `${title(facts)}: ${facts.value === facts.value ? say(facts.value) : t.noFigures}${!only && facts.count > 1 ? `, ${t.manyOfThem(sayCount(facts.count))}` : ""}`);

  const table = () => {
    const now = works?.figures();
    if (!now) return null;
    const cell = (row: number, column: number) => {
      const value = now.values[row * wide + column];
      return value === null || value === undefined || value !== value ? "–" : say(value);
    };
    if (year) return <PlotTable className="mt-2" label={label} columns={[label, ""]} count={(values as ArrayLike<number>).length} row={(day) => [formatDate(dayOf(days as DateString, day), locale), cell(...year.at(day))]} />;
    const corner = [rowsName, columnsName].filter(Boolean).join(" / ");
    // As it's seen, the other way round when it's wide, and one under the other when it's both.
    if (wide <= 60) return <PlotTable className="mt-2" label={label} columns={[corner, ...Array.from({ length: wide }, (_, place) => plainColumn(now.columns[place]))]} count={tall} row={(place) => [plainRow(now.rows[place]), ...Array.from({ length: wide }, (_, column) => cell(now.rows[place], now.columns[column]))]} />;
    if (tall <= 60) return <PlotTable className="mt-2" label={label} columns={[[columnsName, rowsName].filter(Boolean).join(" / "), ...Array.from({ length: tall }, (_, place) => plainRow(now.rows[place]))]} count={wide} row={(place) => [plainColumn(now.columns[place]), ...Array.from({ length: tall }, (_, row) => cell(now.rows[row], now.columns[place]))]} />;
    return <PlotTable className="mt-2" label={label} columns={[rowsName, columnsName, ""]} count={tall * wide} row={(index) => [plainRow(now.rows[Math.floor(index / wide)]), plainColumn(now.columns[index % wide]), cell(now.rows[Math.floor(index / wide)], now.columns[index % wide])]} />;
  };

  useEffect(() => (works && onPoint ? works.subscribe(() => onPoint(works.facts && works.facts.value === works.facts.value ? works.facts.value : null)) : undefined), [works, onPoint]);

  const zooms = tall > NEAR.rows || wide > NEAR.columns;
  const called: Record<Order, string> = { given: t.orderGiven, name: t.orderName, size: t.orderSize, likeness: t.orderAlike };
  return (
    <Shell
      label={label}
      keys={t.gridKeys}
      standing={standing}
      height={height}
      style={square}
      plotClass={folds && !empty ? "bisel-year" : undefined}
      empty={empty}
      plot={{ start: 0, end: 0, top, bottom }}
      html={html}
      card={card}
      aloud={aloud}
      onLeave={() => works?.leave()}
      className={className}
      head={controls && (
        <Chosen works={works}>
          {(facts) => {
            if (!facts) return <><span className="touch:hidden">{t.dragCells}</span><span className="hidden touch:inline">{t.tapNames}</span></>;
            const [what, said] = tell(facts);
            return <>{what}: <span className="text-ink">{said}</span></>;
          }}
        </Chosen>
      )}
      inside={<Groups works={works} name={(of, index, count) => `${t.groupAt(sayCount(index + 1))}, ${t.someOf(sayCount(count), sayCount(of === "rows" ? tall : wide))}`} />}
      after={legend && (
        <div className="mt-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-2 text-micro text-ink-3 tabular-nums">
          <div ref={scale} dir="ltr" className="bisel-measure relative h-13 w-full max-w-64 min-w-0 cursor-crosshair touch-pan-y select-none">
            <div data-pane aria-hidden className="pointer-events-none absolute -inset-2" />
            {[t.scaleFrom, t.scaleTo].map((name, index) => <div key={name} data-grip role="slider" tabIndex={0} aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={index * 100} className="bisel-measure-grip focus-ring absolute start-0 top-0" />)}
          </div>
          {(counts || (from && ofValues)) && <p className="text-caption">{t.largerMore}</p>}
        </div>
      )}
      controls={controls ? (
        <>
          {orders.length > 1 && <Segmented size="sm" label={t.orderedBy} value={order} onValueChange={(next) => {
            setOrder(next);
            onOrderChange?.(next);
          }} options={orders.map((value) => ({ value, label: called[value] }))} />}
          {zooms && <Zooms views={[across, up]} />}
        </>
      ) : undefined}
      cursor="cursor-crosshair"
      table={table}
    />
  );
}
