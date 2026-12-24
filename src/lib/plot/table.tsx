"use client";

import type { ReactNode } from "react";

import { cn } from "../cn.js";

import { useRowsInView } from "./rows-in-view.js";

export type PlotTableProps = {
  /** What the figures are of, for its caption. */
  label: string;
  /** The head of each column, that of the rows' own names first. */
  columns: readonly string[];
  /** How many rows there are. There may be a hundred thousand: only those in view are on the page. */
  count: number;
  /** The cells of one of them, its name first. */
  row: (index: number) => readonly ReactNode[];
  /** The tallest it gets before it scrolls, in pixels. */
  height?: number;
  className?: string;
};

/** The figures of a chart as a table: every one of them, to be read, searched by a screen reader and copied. */
export function PlotTable({ label, columns, count, row, height = 260, className }: PlotTableProps) {
  const { from, to, before, after, scroller } = useRowsInView(count, height);
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={label}
      {...scroller}
      className={cn("focus-ring overflow-auto overscroll-contain rounded-item border border-line text-caption tabular-nums", className)}
      style={{ maxHeight: height }}
    >
      <table aria-rowcount={count + 1} className="w-full border-separate border-spacing-0">
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr aria-rowindex={1}>
            {columns.map((name, index) => <th key={index} scope="col" className={cn("sticky top-0 h-7 border-b border-line bg-surface px-3 font-medium whitespace-nowrap text-ink-2", index ? "z-1 text-end" : "start-0 z-2 text-start")}>{name}</th>)}
          </tr>
        </thead>
        <tbody>
          {from > 0 && <tr aria-hidden><td colSpan={columns.length} style={{ height: before, padding: 0 }} /></tr>}
          {Array.from({ length: to - from }, (_, index) => from + index).map((index) => (
            <tr key={index} aria-rowindex={index + 2}>
              {row(index).map((cell, column) => column === 0
                ? <th key={column} scope="row" className="sticky start-0 h-7 bg-surface px-3 text-start font-normal whitespace-nowrap text-ink-2">{cell}</th>
                : <td key={column} className="h-7 px-3 text-end whitespace-nowrap text-ink">{cell}</td>)}
            </tr>
          ))}
          {to < count && <tr aria-hidden><td colSpan={columns.length} style={{ height: after, padding: 0 }} /></tr>}
        </tbody>
      </table>
    </div>
  );
}
