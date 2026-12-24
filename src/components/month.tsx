"use client";

import { useSyncExternalStore, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { addDays, formatDate, monthIndex, monthStart, monthWeeks, splitISO, today, type DateString } from "../lib/dates.js";
import { keyboardInitiated } from "../lib/modality.js";

import { useSettings } from "./provider.js";

const never = () => () => {};
/** Today where the reader is. Null on the server, which can't know. */
export const useToday = (): DateString | null => useSyncExternalStore(never, today, () => null);

export type DayFace = "plain" | "chosen" | "open";

/** The letters over a month. */
export function Weekdays({ starts }: { starts: number }) {
  const { locale } = useSettings();
  // A week that began on a Sunday.
  const first = addDays("2026-02-01", starts);
  return (
    <div role="row" className="grid grid-cols-7">
      {Array.from({ length: 7 }, (_, index) => addDays(first, index)).map((day) => (
        <span key={day} role="columnheader" aria-label={formatDate(day, locale, { weekday: "long" })} className="grid h-7 place-items-center text-micro font-medium text-ink-3 uppercase">
          {formatDate(day, locale, { weekday: "narrow" })}
        </span>
      ))}
    </div>
  );
}

export type DaysProps = {
  /** The month, counted. */
  index: number;
  starts: number;
  /** The one the Tab key goes to. */
  at: DateString;
  isOff: (day: DateString) => boolean;
  selected: (day: DateString) => boolean;
  face: (day: DateString) => DayFace;
  onPick: (day: DateString) => void;
  /** Also the days before and after that finish its weeks. */
  outside?: boolean;
  /** Behind a week: its part of a range. */
  behind?: (week: DateString[]) => ReactNode;
  /** The marks on chosen days. */
  children?: ReactNode;
};

/** The days of one month. A day is as wide as its column and its face a little less, so a finger has all of it. */
export function Days({ index, starts, at, isOff, selected, face, onPick, outside = true, behind, children }: DaysProps) {
  const { locale } = useSettings();
  const now = useToday();
  return (
    <div className="relative isolate">
      {children}
      {monthWeeks(index, starts).map((week) => (
        <div key={week[0]} role="row" className="relative grid grid-cols-7">
          {behind?.(week)}
          {week.map((day) => {
            const away = monthIndex(day) !== index;
            if (away && !outside) return <span key={day} className="aspect-square" />;
            const look = face(day);
            const off = isOff(day);
            return (
              <span key={day} role="gridcell" aria-selected={selected(day)} className="aspect-square">
                <button
                  type="button"
                  data-day={day}
                  tabIndex={day === at && !away ? 0 : -1}
                  // Not disabled: the arrows have to get past it.
                  aria-disabled={off || undefined}
                  aria-label={formatDate(day, locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                  aria-current={day === now ? "date" : undefined}
                  onClick={() => off || onPick(day)}
                  className="press group/day size-full cursor-pointer p-0.5 outline-none disabled:cursor-not-allowed aria-disabled:cursor-not-allowed"
                >
                  <span
                    className={cn(
                      "relative grid size-full place-items-center rounded-full text-small tabular-nums transition-[background-color,color] duration-(--bisel-duration-press) group-focus-visible/day:outline-2 group-focus-visible/day:outline-offset-1 group-focus-visible/day:outline-focus group-active/day:duration-0",
                      look === "chosen" ? "font-semibold text-on-accent" : look === "open" ? "font-semibold text-accent-ink" : cn(off ? "text-ink-3/45 line-through forced-colors:text-[GrayText]" : cn(away ? "text-ink-3" : "text-ink", !behind && "group-hover/day:bg-surface-3 group-active/day:bg-line")),
                      day === now && look === "plain" && "font-semibold text-accent-ink after:absolute after:bottom-[14%] after:size-1 after:rounded-full after:bg-accent",
                    )}
                  >
                    {splitISO(day).day}
                  </span>
                </button>
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** Where a day is on its month's page. A day of another month is at the nearest end. */
export function placeOf(day: DateString, index: number, starts: number, outside = true) {
  const weeks = monthWeeks(index, starts);
  const [first, last] = outside ? [weeks[0][0], weeks[weeks.length - 1][6]] : [monthStart(index), addDays(monthStart(index + 1), -1)];
  const near = day < first ? first : day > last ? last : day;
  const row = weeks.findIndex((week) => near <= week[6]);
  return { row, col: weeks[row].indexOf(near), here: near === day };
}

/** The mark on a chosen day. It glides to another day of the month in view. */
export function DayMark({ day, index, starts, outside = true, open = false, live = false }: { day: DateString; index: number; starts: number; outside?: boolean; /** Still being chosen. */ open?: boolean; /** Follows the pointer from day to day. */ live?: boolean }) {
  const { row, col, here } = placeOf(day, index, starts, outside);
  return (
    <span aria-hidden data-live={live || undefined} data-hidden={!here || undefined} data-instant={keyboardInitiated() || undefined} className="bisel-day-mark" style={{ "--col": col, "--row": row } as React.CSSProperties}>
      <span className={cn("absolute inset-0.5 rounded-full", open ? "bg-surface shadow-[inset_0_0_0_1.5px_var(--bisel-accent)]" : "raised-fill")} />
    </span>
  );
}
