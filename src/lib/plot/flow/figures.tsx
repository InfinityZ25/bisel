"use client";

import { useMemo, useState, type ReactNode } from "react";

import { cn } from "../../cn.js";
import { ChevronDown } from "../../icons.js";
import { useRowsInView } from "../rows-in-view.js";

export type FiguresColumn = {
  name: string;
  /** What its rows are sorted by: figures the largest first, and names from A. Without it, it can't be. */
  by?: (row: number) => number | string;
  /** Words, that begin where they're read from. Figures end where the others end. */
  words?: boolean;
};
export type FiguresProps = {
  /** What the figures are of, for its caption. */
  label: string;
  columns: readonly FiguresColumn[];
  count: number;
  /** The cells of one row, its name first. */
  row: (index: number) => readonly ReactNode[];
  /** The column it's sorted by before anybody has pressed one. */
  sort?: number;
  /** The tallest it gets before it scrolls, in pixels. */
  height?: number;
};

/** The figures of a chart as a table that's sorted by pressing the head of a column, and the other way round by pressing it again. Only the rows in view are on the page. */
export function Figures({ label, columns, count, row, sort = 0, height = 290 }: FiguresProps) {
  const [chosen, setChosen] = useState<{ column: number; turned: boolean } | null>(null);
  const { column, turned } = chosen && chosen.column < columns.length ? chosen : { column: sort, turned: false };
  const { by } = columns[column];
  const order = useMemo(() => {
    const all = Array.from({ length: count }, (_, index) => index);
    if (!by) return all;
    const values = all.map(by);
    const way = turned ? -1 : 1;
    return all.sort((one, other) => {
      const [a, b] = [values[one], values[other]];
      return (typeof a === "string" ? a.localeCompare(String(b)) : Number(b) - a) * way || one - other;
    });
  }, [by, turned, count]);
  const { from, to, before, after, scroller } = useRowsInView(count, height);
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={label}
      {...scroller}
      className="focus-ring mt-2 overflow-auto overscroll-contain rounded-item border border-line text-caption tabular-nums"
      style={{ maxHeight: height }}
    >
      <table aria-rowcount={count + 1} className="w-full border-separate border-spacing-0">
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr aria-rowindex={1}>
            {columns.map(({ name, by, words }, index) => {
              const on = count > 0 && index === column && by;
              const mark = <ChevronDown aria-hidden className={cn("size-3 shrink-0 transition-[rotate,opacity] duration-(--bisel-duration-press)", on ? "" : "opacity-0 group-hover:opacity-50", on && turned && "rotate-180")} />;
              const start = !index || words;
              return (
                <th key={index} scope="col" aria-sort={on ? ((typeof by(0) === "string") === turned ? "descending" : "ascending") : undefined} className={cn("sticky top-0 h-7 border-b border-line bg-surface p-0 font-medium whitespace-nowrap text-ink-2", index ? "z-1" : "start-0 z-2", start ? "text-start" : "text-end")}>
                  {by && count
                    ? <button type="button" onClick={() => setChosen({ column: index, turned: Boolean(on) && !turned })} className={cn("group focus-ring relative inline-flex h-7 cursor-pointer items-center gap-0.5 rounded-mark hover:text-ink touch:before:absolute touch:before:inset-x-0 touch:before:-inset-y-2", start ? "ps-3 pe-1" : "ps-1 pe-3", on && "text-ink")}>{!start && mark}{name}{start && mark}</button>
                    : <span className="px-3">{name}</span>}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {from > 0 && <tr aria-hidden><td colSpan={columns.length} style={{ height: before, padding: 0 }} /></tr>}
          {order.slice(from, to).map((index, place) => (
            <tr key={index} aria-rowindex={from + place + 2}>
              {row(index).map((cell, at) => at === 0
                ? <th key={at} scope="row" className="sticky start-0 h-7 bg-surface px-3 text-start font-normal whitespace-nowrap text-ink-2">{cell}</th>
                : <td key={at} className={cn("h-7 px-3 whitespace-nowrap", columns[at]?.words ? "max-w-48 truncate text-start text-ink-2" : "text-end text-ink")}>{cell}</td>)}
            </tr>
          ))}
          {to < count && <tr aria-hidden><td colSpan={columns.length} style={{ height: after, padding: 0 }} /></tr>}
        </tbody>
      </table>
    </div>
  );
}
