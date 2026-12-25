"use client";

import { memo, useMemo, useRef, useState, type ChangeEvent, type ComponentProps, type PointerEvent, type ReactNode, type RefObject } from "react";

import { swallowClick } from "../lib/click.js";
import { cn } from "../lib/cn.js";
import { useQuiet } from "../lib/comings.js";
import * as say from "../lib/say.js";
import { beneath, glideMoved, holdCursor, placeKeeper, still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { ArrowUp, ChevronDown, ChevronLeft, ChevronRight, ChevronsUpDown } from "../lib/icons.js";
import { collator } from "../lib/intl.js";
import { followPress } from "../lib/press.js";
import { springEasing } from "../lib/spring.js";
import { useSteady } from "../lib/steady.js";

import { ButtonGroup, GroupButton, QuietIconButton, buttonClass } from "./button.js";
import { Checkbox } from "./choice.js";
import { AutoSize, Glide, Rearrange } from "./motion.js";
import { useSettings, useWords } from "./provider.js";
import { Ticker } from "./ticker.js";

export type Sort = { column: string; direction: "asc" | "desc" };

export type TableColumn<Row> = {
  id: string;
  header: string;
  cell: (row: Row) => ReactNode;
  /** Figures go to the end and line up by digit. */
  numeric?: boolean;
  /** For a column that explains itself, such as one of buttons: its name is read aloud, not shown. */
  hideHeader?: boolean;
  /** Given, the header sorts by it. */
  sortBy?: (row: Row) => string | number | null | undefined;
  /** Leaves when the table itself, not the window, gets narrower than this: 576, 768 or 1024 pixels. In a column 720 wide, "md" is never there. */
  hideBelow?: "sm" | "md" | "lg";
  /** Under the column, at the bottom: a total. */
  footer?: ReactNode;
  width?: string;
};

export type TableProps<Row> = Omit<ComponentProps<"div">, "children"> & {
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
  /** Shows one page of the rows, from 1, once they're sorted. Put a Pagination under it, and go back to 1 in onSortChange. */
  page?: number;
  /** How many go on a page. */
  pageSize?: number;
  /** What goes under the first column, in place of the others, when the table is narrower than 576 pixels: a small card says more than a squeezed grid. */
  narrow?: (row: Row) => ReactNode;
  /** In place of the rows when there are none. */
  empty?: ReactNode;
  /** The most room the rows take: "24rem". Past it they scroll, and the headings and totals stay. */
  maxHeight?: string;
  className?: string;
};

/** More rows than this and a change is simply made: nobody can follow them all. */
const FOLLOWED = 60;
/** A few rows coming or going open and close. More of them are another list. */
const FEW = 8;

type Place = { top: number; height: number; widths: number[] };

/** What the table lies on. */
function groundOf(element: HTMLElement) {
  for (let at: HTMLElement | null = element; at; at = at.parentElement) {
    const { backgroundColor } = getComputedStyle(at);
    if (!/^(transparent|rgba\(.*, 0\))$/.test(backgroundColor)) return backgroundColor;
  }
  return "transparent";
}

/**
 * After every change: rows still here glide to their new places, new ones open
 * where they belong, and the ones that left close up as pictures of themselves.
 */
function useRowMotion(body: RefObject<HTMLTableSectionElement | null>) {
  const seen = useRef<Map<HTMLTableRowElement, Place> | "many" | null>(null);
  const [keeper] = useState(placeKeeper);
  useIsomorphicLayoutEffect(() => keeper.stop, [keeper]);
  useIsomorphicLayoutEffect(() => {
    const element = body.current;
    if (!element) {
      seen.current = null;
      return;
    }
    // Nothing here will move, so there's nothing to measure, and the browser can lay it out in its own time.
    if (element.rows.length > FOLLOWED) {
      seen.current = "many";
      return keeper.stop();
    }
    const rows = [...element.rows];
    const many = seen.current === "many";
    const before = seen.current instanceof Map ? seen.current : new Map<HTMLTableRowElement, Place>();
    const now = new Map<HTMLTableRowElement, Place>();
    /** Where the rows are, and how wide their cells, in case they have to be drawn again. */
    const measure = () => {
      for (const row of rows) now.set(row, { top: row.offsetTop, height: row.offsetHeight, widths: [...row.cells].map((cell) => cell.offsetWidth) });
    };
    measure();
    seen.current = now;
    const quiet = many || still();
    const came = rows.filter((row) => !before.has(row));
    const went = [...before.keys()].filter((row) => !now.has(row));
    const another = came.length === rows.length || went.length === before.size || came.length + went.length > FEW;
    // Rows that make room do it in step with the table, which grows and shrinks with them.
    const options = { duration: came.length || went.length ? 360 : 440, easing: springEasing };
    glideMoved(rows, { instant: quiet || another, duration: options.duration });
    if (!quiet && !another) {
      // On the way each is a sheet of its own, the ones going up over the ones going down, so no words cross.
      const ground = groundOf(element);
      for (const [row, { top }] of now) {
        const was = before.get(row)?.top ?? top;
        const sheet = { backgroundColor: ground, zIndex: was > top ? 1 : 0 };
        if (was !== top) row.animate([sheet, sheet], options.duration);
      }
      // The table is already as short as it will be, and the ones closing up are still below its edge.
      const scroller = element.closest<HTMLElement>("[data-wide]")!;
      if (went.length && scroller.scrollWidth <= scroller.clientWidth) scroller.animate([{ overflow: "visible" }, { overflow: "visible" }], options.duration);
      const end = (places: Map<HTMLTableRowElement, Place>) => Math.max(0, ...[...places.values()].map((place) => place.top + place.height));
      /** Where a row is while it takes no room: against the next one that's in both. */
      const closed = (row: HTMLTableRowElement, order: HTMLTableRowElement[], there: Map<HTMLTableRowElement, Place>) => there.get(order.slice(order.indexOf(row)).find((each) => there.has(each))!)?.top ?? end(there);
      for (const row of came) {
        const from = closed(row, rows, before) - now.get(row)!.top;
        row.animate([{ clipPath: "inset(0 0 100% 0)", translate: `0 ${from}px`, opacity: 0 }, { clipPath: "inset(0 0 0% 0)", translate: "0 0", opacity: 1 }], options);
      }
      const order = [...before.keys()];
      for (const row of went) {
        const place = before.get(row)!;
        shut(element, row, place, closed(row, order, now) - place.top, options);
      }
    }
    keeper.keep(element, rows, measure);
  });
}

/** A row that's gone, drawn once more in a table of its own while the ones below come up over it. */
function shut(body: HTMLTableSectionElement, row: HTMLTableRowElement, { top, height, widths }: Place, by: number, options: KeyframeAnimationOptions) {
  const table = body.parentElement!;
  const copy = table.cloneNode(false) as HTMLTableElement;
  const picture = row.cloneNode(true) as HTMLTableRowElement;
  picture.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
  [...picture.cells].forEach((cell, index) => Object.assign(cell.style, { width: `${widths[index]}px`, height: `${height}px` }));
  copy.append(document.createElement("tbody"));
  copy.tBodies[0].append(picture);
  copy.inert = true;
  copy.setAttribute("aria-hidden", "true");
  Object.assign(copy.style, { position: "absolute", top: `${table.offsetTop + top}px`, insetInlineStart: "0", width: `${table.offsetWidth}px`, tableLayout: "fixed", pointerEvents: "none" });
  table.after(copy);
  const done = () => copy.remove();
  copy.animate([{ clipPath: "inset(0 0 0% 0)", translate: "0 0", opacity: 1 }, { clipPath: "inset(0 0 100% 0)", translate: `0 ${by}px`, opacity: 0 }], { ...options, fill: "forwards" }).finished.then(done, done);
}

const pad = "px-2 first:ps-5 last:pe-5 @md:px-3 @md:first:ps-5 @md:last:pe-5";
/** The line under a row. The last has none, and nor do rows inside a block of chosen ones. */
const line = "border-b border-line group-last/row:border-0 group-data-[run=first]/row:border-transparent group-data-[run=middle]/row:border-transparent";

type RowActs<Row> = {
  open: (row: Row) => void;
  sweep: (event: PointerEvent, id: string) => void;
  hold: (shift: boolean) => void;
  tick: (id: string, on: boolean) => void;
};
type RowProps<Row> = {
  row: Row;
  id: string;
  columns: TableColumn<Row>[];
  acts: RowActs<Row>;
  opens: boolean;
  href?: string;
  /** Whether it's chosen, where rows can be. */
  on?: boolean;
  /** Neighbours that are chosen are one block: where in it this one is. */
  run?: string;
  name: string;
};

function Tick<Row>({ id, name, on, acts, className }: Pick<RowProps<Row>, "id" | "name" | "on" | "acts"> & { className: string }) {
  return (
    <label onPointerDown={(event) => acts.sweep(event, id)} onKeyDown={(event) => acts.hold(event.shiftKey)} onMouseDown={(event) => event.shiftKey && event.preventDefault()} className={cn("relative z-1 flex cursor-pointer", className)}>
      <Checkbox aria-label={name} checked={on} onChange={(event: ChangeEvent<HTMLInputElement>) => acts.tick(id, event.target.checked)} />
    </label>
  );
}
function Main<Row>({ row, href, opens, acts, children }: Pick<RowProps<Row>, "row" | "href" | "opens" | "acts"> & { children: ReactNode }) {
  const { Link } = useSettings();
  const stretched = "cursor-pointer rounded-mark text-start font-medium text-ink outline-none after:absolute after:inset-0";
  return href !== undefined ? <Link data-row-open href={href} className={stretched}>{children}</Link> : opens ? <button data-row-open type="button" onClick={() => acts.open(row)} className={stretched}>{children}</button> : <span className="font-medium text-ink">{children}</span>;
}

/* A row is drawn again when something about it changes: not because another was chosen. */
const WideRow = memo(function WideRow<Row>({ columns, ...props }: RowProps<Row>) {
  const { row, id, on, run, opens } = props;
  const picks = on !== undefined;
  const face = <span aria-hidden className="bisel-row-face" />;
  return (
    <tr data-row={id} data-run={run} data-opens={opens || undefined} aria-selected={on} className="bisel-row group/row relative">
      {picks && <td className={cn("p-0", line)}>{face}<Tick {...props} className="h-full min-h-11 items-center ps-5" /></td>}
      {columns.map((column, index) => (
        <td key={column.id} data-hide-below={column.hideBelow} className={cn("h-12 py-3 text-ink-2", line, pad, column.numeric && "text-end whitespace-nowrap tabular-nums")}>
          {!picks && index === 0 && face}
          {index === 0 ? <Main {...props}>{column.cell(row)}</Main> : column.cell(row)}
        </td>
      ))}
    </tr>
  );
}) as <Row>(props: RowProps<Row>) => ReactNode;

const NarrowRow = memo(function NarrowRow<Row>({ columns, narrow, ...props }: RowProps<Row> & { narrow: (row: Row) => ReactNode }) {
  const { row, id, on, run, opens } = props;
  const picks = on !== undefined;
  return (
    <li data-row={id} data-run={run} data-opens={opens || undefined} className="bisel-row relative flex items-start border-b border-line pe-5 last:border-0 data-[run=first]:border-transparent data-[run=middle]:border-transparent">
      <span aria-hidden className="bisel-row-face" />
      {picks && <Tick {...props} className="-me-1 items-start self-stretch ps-5 pe-3 pt-3.5" />}
      <div className={cn("min-w-0 flex-1 py-3", !picks && "ps-5")}>
        <Main {...props}>{columns[0].cell(row)}</Main>
        {narrow(row)}
      </div>
    </li>
  );
}) as <Row>(props: RowProps<Row> & { narrow: (row: Row) => ReactNode }) => ReactNode;

const tableWords = { reverseOrder: say.reverseOrder, selectAll: say.selectAll, sort: say.sort, sortRows: say.sortRows };

/** Records to compare. It answers to the room it has, so it works as well in a side panel as across a page. */
export function Table<Row>({ label, columns, rows, rowId, href, onOpen, selected, onSelectedChange, rowLabel, sort, defaultSort, onSortChange, page, pageSize = 20, narrow, empty, maxHeight, className, ...props }: TableProps<Row>) {
  const { locale } = useSettings();
  const t = useWords(tableWords);
  const [own, setOwn] = useState<Sort | null>(defaultSort ?? null);
  const current = sort === undefined ? own : sort;
  const by = sort === undefined ? columns.find((column) => column.id === current?.column)?.sortBy : undefined;
  const way = current?.direction === "desc" ? -1 : 1;
  const inOrder = useMemo(() => {
    if (!by) return rows;
    const order = collator(locale, { numeric: true, sensitivity: "base" });
    return rows
      .map((row) => ({ row, key: by(row) }))
      .sort(({ key: one }, { key: other }) => {
        // What's missing goes last, whichever way it's sorted.
        if (one == null || other == null) return Number(one == null) - Number(other == null);
        return way * (typeof one === "number" && typeof other === "number" ? one - other : order.compare(String(one), String(other)));
      })
      .map(({ row }) => row);
  }, [rows, by, way, locale]);
  const sorted = page ? inOrder.slice((page - 1) * pageSize, page * pageSize) : inOrder;
  const change = (column: TableColumn<Row>) => {
    const next: Sort = { column: column.id, direction: current?.column === column.id ? (current.direction === "asc" ? "desc" : "asc") : column.numeric ? "desc" : "asc" };
    setOwn(next);
    onSortChange?.(next);
  };
  const sorts = columns.filter((column) => column.sortBy);
  const now = sorts.find((column) => column.id === current?.column);
  const picks = Boolean(selected);
  const chosen = new Set(selected);
  const ids = sorted.map(rowId);
  const all = ids.length > 0 && ids.every((id) => chosen.has(id));
  const some = !all && ids.some((id) => chosen.has(id));
  const put = (which: string[], on: boolean, from = selected ?? []) => onSelectedChange?.(on ? [...new Set([...from, ...which])] : from.filter((id) => !which.includes(id)));
  const between = (one: string, other: string) => {
    const [from, to] = [ids.indexOf(one), ids.indexOf(other)].sort((a, b) => a - b);
    return from < 0 ? [other] : ids.slice(from, to + 1);
  };
  /** The last one ticked, where a range with Shift starts. */
  const anchor = useRef<string | null>(null);
  const shift = useRef(false);
  const tick = (id: string, on: boolean) => {
    put(shift.current && anchor.current ? between(anchor.current, id) : [id], on);
    anchor.current = id;
  };
  /** Pressed on one box and drawn down the others, a mouse ticks them all. */
  const sweep = (event: PointerEvent, id: string) => {
    shift.current = event.shiftKey;
    if (event.pointerType !== "mouse" || event.button !== 0 || event.shiftKey) return;
    const from = selected ?? [];
    const on = !chosen.has(id);
    let last = id;
    let letGoCursor: (() => void) | null = null;
    const over = (moved: globalThis.PointerEvent) => {
      const row = beneath(moved.clientX, moved.clientY)?.closest<HTMLElement>("[data-row]");
      const to = row && body.current?.contains(row) ? row.dataset.row! : last;
      if (to === last) return;
      letGoCursor ??= holdCursor("default");
      last = to;
      put(between(id, to), on, from);
    };
    const end = () => {
      unfollow();
      if (!letGoCursor) return;
      letGoCursor();
      anchor.current = last;
      swallowClick();
    };
    const unfollow = followPress(event, over, end);
  };
  /** Neighbours that are chosen are one block: where in it a row is. */
  const run = (index: number) => {
    if (!picks || !chosen.has(ids[index])) return undefined;
    const [above, below] = [chosen.has(ids[index - 1]), chosen.has(ids[index + 1])];
    return above ? (below ? "middle" : "last") : below ? "first" : "only";
  };

  /** Whether what's chosen last changed from the keyboard. */
  const quiet = useQuiet(ids.filter((id) => chosen.has(id)).join("\n"));
  const body = useRef<HTMLTableSectionElement>(null);
  useRowMotion(body);
  const stays = maxHeight ? "sticky z-2" : "";
  const acts = useSteady<RowActs<Row>>({ open: (row) => onOpen?.(row), sweep, tick, hold: (held) => (shift.current = held) });
  const about = (row: Row, at: number): RowProps<Row> => ({ row, id: ids[at], columns, acts, opens: Boolean(href || onOpen), href: href?.(row), on: picks ? chosen.has(ids[at]) : undefined, run: run(at), name: rowLabel?.(row) ?? ids[at] });

  return (
    <AutoSize data-instant={quiet || undefined} className={cn("bisel-table-box min-w-0", className)} {...props}>
      {!rows.length && empty ? <div className="bisel-appear">{empty}</div> : (
        <>
          <div data-wide={maxHeight ? "tall" : ""} className={cn("relative overscroll-x-contain", maxHeight ? "overflow-auto [scrollbar-width:thin]" : "overflow-x-auto")} style={{ maxHeight }}>
            <table className="w-full border-separate border-spacing-0 text-body">
              <caption className="sr-only">{label}</caption>
              <thead>
                <tr>
                  {picks && (
                    <th scope="col" className={cn("w-10 border-b border-line p-0", stays, stays && "top-0 bg-surface")}>
                      <label className="flex h-10 cursor-pointer items-center ps-5 touch:h-11"><Checkbox aria-label={t.selectAll} checked={all} indeterminate={some} onCheckedChange={() => put(ids, !all)} /></label>
                    </th>
                  )}
                  {columns.map((column) => {
                    const on = current?.column === column.id;
                    return (
                      <th key={column.id} scope="col" data-hide-below={column.hideBelow} aria-sort={on ? (current.direction === "asc" ? "ascending" : "descending") : undefined} style={{ width: column.width }} className={cn("h-10 border-b border-line text-small font-medium whitespace-nowrap text-ink-3", pad, stays, stays && "top-0 bg-surface", column.numeric ? "text-end" : "text-start")}>
                        {column.sortBy ? (
                          <button type="button" onClick={() => change(column)} aria-label={t.sort(column.header)} className={cn("bisel-sort focus-ring group/sort relative -mx-1.5 inline-flex touch:before:absolute touch:before:-inset-y-2 touch:before:inset-x-0 h-7 cursor-pointer items-center gap-1 rounded-item px-1.5 transition-colors duration-(--bisel-duration-press) hover:bg-surface-3 hover:text-ink active:bg-line active:duration-0", column.numeric && "flex-row-reverse", on ? "font-semibold text-ink" : "font-medium")}>
                            {/* Holds the width of the heavier weight, so no column moves when the order does. */}
                            <span data-text={column.header} className="grid after:invisible after:h-0 after:overflow-hidden after:font-semibold after:content-[attr(data-text)]">{column.header}</span>
                            <span aria-hidden className="bisel-swap size-3 place-items-center">
                              <span data-hidden={!on || undefined} className="grid"><ArrowUp className={cn("bisel-sort-arrow icon-strong size-3", (on ? current.direction === "desc" : column.numeric) && "[transform:rotate(180deg)]")} /></span>
                              <span data-hidden={on || undefined} className="grid"><ChevronsUpDown className="icon-strong size-3 opacity-0 transition-opacity group-hover/sort:opacity-60 group-focus-visible/sort:opacity-60 touch:opacity-60" /></span>
                            </span>
                          </button>
                        ) : column.hideHeader ? <span className="sr-only">{column.header}</span> : column.header}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody ref={body}>
                {sorted.map((row, at) => <WideRow key={ids[at]} {...about(row, at)} />)}
              </tbody>
              {columns.some((column) => column.footer !== undefined) && (
                <tfoot>
                  <tr>
                    {picks && <td className={cn("border-t border-line-strong bg-surface-2", stays, stays && "bottom-0")} />}
                    {columns.map((column) => <td key={column.id} data-hide-below={column.hideBelow} className={cn("h-11 border-t border-line-strong bg-surface-2 font-semibold text-ink", pad, stays, stays && "bottom-0", "whitespace-nowrap", column.numeric && "text-end tabular-nums")}>{column.footer}</td>)}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          {/* With the headings gone, this is what sorts. */}
          {narrow && sorts.length > 0 && rows.length > 1 && (
            <div data-narrow className="border-b border-line py-1 ps-5 pe-2.5 text-end text-small">
              <span className="relative inline-flex h-8 max-w-[calc(100%-2.25rem)] items-center gap-1 rounded-item px-2 align-middle font-medium text-ink-2 has-focus-visible:outline-2 has-focus-visible:outline-focus touch:h-10">
                <span aria-hidden className="truncate">{now ? t.sort(now.header) : t.sortRows}</span>
                <ChevronDown aria-hidden className="size-3.5 shrink-0 text-ink-3" />
                <select aria-label={t.sortRows} value={now?.id ?? ""} onChange={(event) => change(sorts.find((column) => column.id === event.target.value)!)} className="absolute inset-0 size-full cursor-pointer appearance-none text-field text-ink opacity-0 [&>option]:bg-surface">
                  {!now && <option value="" disabled>{t.sortRows}</option>}
                  {sorts.map((column) => <option key={column.id} value={column.id}>{t.sort(column.header)}</option>)}
                </select>
              </span>
              {now && <QuietIconButton size="sm" label={t.reverseOrder} onClick={() => change(now)} className="align-middle"><ArrowUp aria-hidden className={cn("bisel-sort-arrow", current!.direction === "desc" && "[transform:rotate(180deg)]")} /></QuietIconButton>}
            </div>
          )}
          {narrow && (
            <Rearrange as="ul" data-narrow aria-label={label}>
              {sorted.map((row, at) => <NarrowRow key={ids[at]} {...about(row, at)} narrow={narrow} />)}
            </Rearrange>
          )}
        </>
      )}
    </AutoSize>
  );
}

export type PaginationProps = Omit<ComponentProps<"nav">, "children"> & {
  /** From 1. */
  page: number;
  pageSize: number;
  total: number;
  onPageChange?: (page: number) => void;
  /** Pages with an address of their own. */
  hrefFor?: (page: number) => string;
  className?: string;
};

const offClass = "aria-disabled:cursor-not-allowed aria-disabled:text-ink-3/50 aria-disabled:hover:bg-transparent aria-disabled:active:bg-transparent aria-disabled:[&>span]:scale-100";
const GAP = 0;
/** Seven places and never more or fewer, so nothing moves as the pages go by: the first, the last, and the ones around this one. */
function slots(page: number, pages: number): number[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, index) => index + 1);
  if (page <= 4) return [1, 2, 3, 4, 5, GAP, pages];
  if (page >= pages - 3) return [1, GAP, pages - 4, pages - 3, pages - 2, pages - 1, pages];
  return [1, GAP, page - 1, page, page + 1, GAP, pages];
}

const paginationWords = { nextPage: say.nextPage, page: say.page, pagination: say.pagination, previousPage: say.previousPage, showing: say.showing };

/** Which part of a long list this is, and the way to the rest. Where there's little room, only the way back and on. */
export function Pagination({ page, pageSize, total, onPageChange, hrefFor, className, ...props }: PaginationProps) {
  const { Link } = useSettings();
  const t = useWords(paginationWords);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const step = (to: number, name: string, icon: ReactNode) => {
    const off = to < 1 || to > pages;
    // At the end it's still there, and the same element, so the focus of whoever got there with it doesn't fall to the page.
    return hrefFor ? (
      <Link href={hrefFor(off ? page : to)} aria-label={name} aria-disabled={off || undefined} rel={off ? undefined : to < page ? "prev" : "next"} onClick={(event) => off && event.preventDefault()} className={buttonClass("ghost", "sm", cn("over:rounded-none over:first:rounded-s-control over:last:rounded-e-control", offClass))}>{icon}</Link>
    ) : (
      <GroupButton size="sm" aria-label={name} aria-disabled={off || undefined} onClick={() => !off && onPageChange?.(to)}>{icon}</GroupButton>
    );
  };
  const slot = (to: number, index: number) => {
    if (to === GAP) return <span key={index} aria-hidden className="grid h-control-sm w-(--slot) place-items-center">…</span>;
    const on = to === page;
    const shared = {
      "aria-label": t.page(to, pages),
      "aria-current": on ? ("page" as const) : undefined,
      className: cn("focus-ring relative grid h-control-sm w-(--slot) cursor-pointer place-items-center rounded-control font-medium transition-colors duration-(--bisel-duration-press) select-none active:duration-0", on ? "raised text-ink in-data-thumb:border-0 in-data-thumb:bg-transparent in-data-thumb:bg-none in-data-thumb:shadow-none" : "text-ink-2 hover:bg-surface-3 hover:text-ink active:bg-line"),
    };
    const figure = <Ticker>{to}</Ticker>;
    return hrefFor ? <Link key={index} href={hrefFor(to)} {...shared}>{figure}</Link> : <button key={index} type="button" onClick={() => !on && onPageChange?.(to)} {...shared}>{figure}</button>;
  };
  return (
    <nav aria-label={t.pagination} className={cn("@container w-full text-small text-ink-3", className)} {...props}>
      <div className="flex items-center gap-3">
        <p role="status" className="me-auto"><Ticker>{t.showing(total ? (page - 1) * pageSize + 1 : 0, Math.min(total, page * pageSize), total)}</Ticker></p>
        {pages > 1 && (
          <div className="relative isolate hidden gap-0.5 @lg:flex touch:@max-xl:hidden" style={{ "--slot": `max(var(--bisel-control-sm), calc(${String(pages).length}ch + 1.125rem))` } as React.CSSProperties}>
            <Glide watch={page} className="raised -z-1 rounded-control" />
            {slots(page, pages).map(slot)}
          </div>
        )}
        <ButtonGroup label={t.page(page, pages)}>
          {step(page - 1, t.previousPage, <ChevronLeft aria-hidden className="rtl:-scale-x-100" />)}
          {step(page + 1, t.nextPage, <ChevronRight aria-hidden className="rtl:-scale-x-100" />)}
        </ButtonGroup>
      </div>
    </nav>
  );
}
