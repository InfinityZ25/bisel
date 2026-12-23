"use client";

import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown } from "lucide-react";
import { useState, type ReactNode } from "react";

import { cn } from "../lib/cn.js";

import { GroupButton, ButtonGroup, buttonClass } from "./button.js";
import { Checkbox } from "./choice.js";
import { useBisel } from "./provider.js";

export type Sort = { column: string; direction: "asc" | "desc" };

export type TableColumn<Row> = {
  id: string;
  header: string;
  cell: (row: Row) => ReactNode;
  /** Figures go to the end and line up by digit. */
  numeric?: boolean;
  /** Given, the header sorts by it. */
  sortBy?: (row: Row) => string | number | null | undefined;
  /** Leaves when the table itself, not the window, gets narrower than this: 576, 768 or 1024 pixels. */
  hideBelow?: "sm" | "md" | "lg";
  /** Under the column, at the bottom: a total. */
  footer?: ReactNode;
  width?: string;
};

export type TableProps<Row> = {
  /** What the table lists. Read aloud; not shown. */
  label: string;
  columns: TableColumn<Row>[];
  rows: Row[];
  rowId: (row: Row) => string;
  /** Opens the row. The first column becomes the link, stretched over the whole row. */
  href?: (row: Row) => string;
  onOpen?: (row: Row) => void;
  /** Shows checkboxes. The ids of the chosen rows. */
  selected?: string[];
  onSelectedChange?: (selected: string[]) => void;
  rowLabel?: (row: Row) => string;
  /** Controlled sorting, for rows sorted elsewhere. Left out, the table sorts what it has. */
  sort?: Sort | null;
  defaultSort?: Sort;
  onSortChange?: (sort: Sort) => void;
  /** How a row looks when the table is narrower than 576 pixels: a small card says more than a squeezed grid. */
  narrow?: (row: Row) => ReactNode;
  /** In place of the rows when there are none. */
  empty?: ReactNode;
  className?: string;
};

/** Records to compare. It answers to the room it has, so it works as well in a side panel as across a page. */
export function Table<Row>({ label, columns, rows, rowId, href, onOpen, selected, onSelectedChange, rowLabel, sort, defaultSort, onSortChange, narrow, empty, className }: TableProps<Row>) {
  const { t, locale, Link } = useBisel();
  const [own, setOwn] = useState<Sort | null>(defaultSort ?? null);
  const current = sort === undefined ? own : sort;
  const by = sort === undefined ? columns.find((column) => column.id === current?.column)?.sortBy : undefined;
  const order = new Intl.Collator(locale, { numeric: true, sensitivity: "base" });
  const sorted = by
    ? rows.toSorted((a, b) => {
        const [one, other] = [by(a), by(b)];
        // What's missing goes last, whichever way it's sorted.
        if (one == null || other == null) return Number(one == null) - Number(other == null);
        const result = typeof one === "number" && typeof other === "number" ? one - other : order.compare(String(one), String(other));
        return current?.direction === "desc" ? -result : result;
      })
    : rows;
  const change = (column: TableColumn<Row>) => {
    const next: Sort = { column: column.id, direction: current?.column === column.id ? (current.direction === "asc" ? "desc" : "asc") : column.numeric ? "desc" : "asc" };
    setOwn(next);
    onSortChange?.(next);
  };
  const picks = Boolean(selected);
  const ids = rows.map(rowId);
  const all = picks && ids.length > 0 && ids.every((id) => selected!.includes(id));
  const some = picks && !all && ids.some((id) => selected!.includes(id));
  const toggle = (id: string) => onSelectedChange?.(selected!.includes(id) ? selected!.filter((each) => each !== id) : [...selected!, id]);
  const opens = Boolean(href || onOpen);
  const pad = "px-3 first:ps-5 last:pe-5";
  const main = (row: Row, content: ReactNode) => {
    const stretched = "cursor-pointer rounded-mark text-start font-medium text-ink outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent";
    return href ? <Link href={href(row)} className={stretched}>{content}</Link> : onOpen ? <button type="button" onClick={() => onOpen(row)} className={stretched}>{content}</button> : <span className="font-medium text-ink">{content}</span>;
  };

  if (!rows.length && empty) return <>{empty}</>;
  return (
    <div className={cn("bisel-table-box min-w-0", className)}>
      <div data-wide className="overflow-x-auto overscroll-x-contain">
        <table className="w-full border-separate border-spacing-0 text-body">
          <caption className="sr-only">{label}</caption>
          <thead>
            <tr>
              {picks && (
                <th scope="col" className="w-10 border-b border-line ps-5">
                  <Checkbox aria-label={t.selected(selected!.length)} checked={all} indeterminate={some} onCheckedChange={() => onSelectedChange?.(all ? selected!.filter((id) => !ids.includes(id)) : [...new Set([...selected!, ...ids])])} className="grid" />
                </th>
              )}
              {columns.map((column) => {
                const on = current?.column === column.id;
                const Arrow = on ? (current.direction === "asc" ? ArrowUp : ArrowDown) : ChevronsUpDown;
                return (
                  <th key={column.id} scope="col" data-hide-below={column.hideBelow} aria-sort={on ? (current.direction === "asc" ? "ascending" : "descending") : undefined} style={{ width: column.width }} className={cn("h-10 border-b border-line text-small font-medium whitespace-nowrap text-ink-3", pad, column.numeric ? "text-end" : "text-start")}>
                    {column.sortBy ? (
                      <button type="button" onClick={() => change(column)} aria-label={t.sort(column.header)} className={cn("focus-ring group/sort -mx-1.5 inline-flex h-7 cursor-pointer items-center gap-1 rounded-item px-1.5 font-medium transition-colors duration-(--bisel-duration-press) hover:bg-surface-3 hover:text-ink", column.numeric && "flex-row-reverse", on && "text-ink")}>
                        {column.header}
                        <Arrow aria-hidden className={cn("icon-strong size-3", !on && "opacity-0 transition-opacity group-hover/sort:opacity-60 group-focus-visible/sort:opacity-60 touch:opacity-60")} />
                      </button>
                    ) : column.header}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sorted.map((row) => {
              const id = rowId(row);
              const on = selected?.includes(id);
              return (
                <tr key={id} aria-selected={picks ? on : undefined} className={cn("group/row relative", opens && "transition-colors hover:bg-surface-2 has-[a:active,button:active]:bg-surface-3", on && "bg-accent-soft hover:bg-accent-soft")}>
                  {picks && (
                    <td className="border-b border-line ps-5 group-last/row:border-0">
                      <Checkbox aria-label={rowLabel?.(row) ?? id} checked={on} onCheckedChange={() => toggle(id)} className="relative z-1 grid" />
                    </td>
                  )}
                  {columns.map((column, index) => (
                    <td key={column.id} data-hide-below={column.hideBelow} className={cn("h-12 border-b border-line py-2 text-ink-2 group-last/row:border-0", pad, column.numeric && "text-end tabular-nums")}>
                      {index === 0 ? main(row, column.cell(row)) : column.cell(row)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
          {columns.some((column) => column.footer !== undefined) && (
            <tfoot>
              <tr>
                {picks && <td className="border-t border-line-strong bg-surface-2" />}
                {columns.map((column) => <td key={column.id} data-hide-below={column.hideBelow} className={cn("h-11 border-t border-line-strong bg-surface-2 font-semibold text-ink", pad, column.numeric && "text-end tabular-nums")}>{column.footer}</td>)}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {narrow && (
        <ul data-narrow aria-label={label} className="divide-y divide-line">
          {sorted.map((row) => (
            <li key={rowId(row)} className={cn("relative flex items-start gap-3 px-4 py-3", opens && "has-[a:active,button:active]:bg-surface-3", selected?.includes(rowId(row)) && "bg-accent-soft")}>
              {picks && <Checkbox aria-label={rowLabel?.(row) ?? rowId(row)} checked={selected!.includes(rowId(row))} onCheckedChange={() => toggle(rowId(row))} className="relative z-1 mt-0.5" />}
              <div className="min-w-0 flex-1">
                {main(row, columns[0].cell(row))}
                {narrow(row)}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export type PaginationProps = {
  /** From 1. */
  page: number;
  pageSize: number;
  total: number;
  onPageChange?: (page: number) => void;
  /** Pages with an address of their own. */
  hrefFor?: (page: number) => string;
  className?: string;
};

/** Which part of a long list this is, and the way to the rest. */
export function Pagination({ page, pageSize, total, onPageChange, hrefFor, className }: PaginationProps) {
  const { t, Link } = useBisel();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const step = (to: number, name: string, icon: ReactNode) => {
    const off = to < 1 || to > pages;
    return hrefFor && !off ? (
      <Link href={hrefFor(to)} aria-label={name} rel={to < page ? "prev" : "next"} className={buttonClass("ghost", "sm", "rounded-none px-3 first:rounded-s-control last:rounded-e-control")}>{icon}</Link>
    ) : (
      <GroupButton size="sm" aria-label={name} disabled={off} onClick={() => onPageChange?.(to)}>{icon}</GroupButton>
    );
  };
  return (
    <nav aria-label={t.pagination} className={cn("flex items-center justify-between gap-3 text-small text-ink-3", className)}>
      <p role="status" className="tabular-nums">{t.showing(total ? (page - 1) * pageSize + 1 : 0, Math.min(total, page * pageSize), total)}</p>
      <ButtonGroup label={t.page(page, pages)}>
        {step(page - 1, t.previousPage, <ChevronLeft aria-hidden />)}
        {step(page + 1, t.nextPage, <ChevronRight aria-hidden />)}
      </ButtonGroup>
    </nav>
  );
}
