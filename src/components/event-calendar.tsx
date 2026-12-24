"use client";

import { useState, type ComponentProps, type CSSProperties, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { addDays, addMonths, daysBetween, formatDate, formatRange, monthIndex, monthStart, monthWeeks, splitISO, weekStart, type DateString } from "../lib/dates.js";
import * as say from "../lib/say.js";
import { ChevronLeft, ChevronRight } from "../lib/icons.js";

import { Button, IconButton } from "./button.js";
import { useToday } from "./month.js";
import { Swap } from "./motion.js";
import { Pager } from "./pager.js";
import { Popover } from "./popover.js";
import { useSettings, useWords } from "./provider.js";

export type CalendarEvent = {
  id: string;
  date: DateString;
  /** Its last day, when it runs for several. */
  end?: DateString;
  title: string;
  /** Colours the mark. The title says the rest. */
  tone?: "neutral" | "accent" | "highlight" | "good" | "warn" | "bad";
  detail?: ReactNode;
  /** More for its card, under the title and the date: who, where, a button. */
  card?: ReactNode;
  /** Does this instead of opening its card. */
  onSelect?: () => void;
};

export type EventCalendarProps = Omit<ComponentProps<"section">, "children"> & {
  events: CalendarEvent[];
  month?: DateString;
  weekStartsOn?: number;
  /** Before the arrows: a filter, a button to add one. */
  actions?: ReactNode;
};

const colours = { neutral: "--bisel-ink-3", accent: "--bisel-accent", highlight: "--bisel-highlight", good: "--bisel-good", warn: "--bisel-warn", bad: "--bisel-bad" };
const toneOf = (event: CalendarEvent) => ({ "--event": `var(${colours[event.tone ?? "neutral"]})` }) as CSSProperties;
const lastOf = (event: CalendarEvent) => (event.end && event.end > event.date ? event.end : event.date);

type Bar = { event: CalendarEvent; col: number; span: number; lane: number; begins: boolean; ends: boolean };

/** The part of each long event that falls in a week, in the first line with room for all of it. */
function lay(events: CalendarEvent[], week: DateString[]): Bar[] {
  const lanes: number[] = [];
  return events
    .filter((event) => lastOf(event) > event.date && event.date <= week[6] && lastOf(event) >= week[0])
    .map((event) => {
      const col = Math.max(0, daysBetween(week[0], event.date));
      return { event, col, span: Math.min(6, daysBetween(week[0], lastOf(event))) - col + 1, begins: event.date >= week[0], ends: lastOf(event) <= week[6] };
    })
    .sort((a, b) => a.col - b.col || b.span - a.span)
    .map((bar) => {
      const free = lanes.findIndex((taken) => taken <= bar.col);
      const lane = free < 0 ? lanes.length : free;
      lanes[lane] = bar.col + bar.span;
      return { ...bar, lane };
    });
}

/** What an event says, and the button that opens it where it is. */
function Entry({ event, begins = true, ends = true, bar = false, className, style }: { event: CalendarEvent; begins?: boolean; ends?: boolean; bar?: boolean; className?: string; style?: CSSProperties }) {
  const { locale } = useSettings();
  const when = formatRange(event.date, lastOf(event), locale, { weekday: event.date === lastOf(event) ? "long" : undefined, day: "numeric", month: "long" });
  const button = (
    <button
      type="button"
      onClick={event.onSelect}
      className={cn("focus-ring-inset cursor-pointer text-start text-caption", bar ? "bisel-event-bar z-1 min-w-0 px-1.5 font-medium text-ink" : "bisel-event flex min-w-0 items-start gap-1.5 rounded-mark px-1.5 py-0.5", bar && begins && "ms-1 rounded-s-mark", bar && ends && "me-1 rounded-e-mark", className)}
      style={{ ...toneOf(event), ...style }}
    >
      {bar ? (
        <span className="block truncate">{event.title}</span>
      ) : (
        <>
          <span aria-hidden className="mt-[0.3125rem] size-1.5 shrink-0 rounded-full bg-(--event)" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium text-ink">{event.title}</span>
            {event.detail && <span className="block truncate text-ink-3">{event.detail}</span>}
          </span>
        </>
      )}
    </button>
  );
  if (event.onSelect) return button;
  return (
    <Popover label={event.title} trigger={button}>
      <div className="flex gap-2.5">
        <span aria-hidden className="mt-2 size-2 shrink-0 rounded-full bg-(--event)" style={toneOf(event)} />
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-ink wrap-anywhere">{event.title}</p>
          <p className="text-small text-ink-3 first-letter:uppercase">{when}</p>
          {event.detail && <div className="mt-1.5 text-body text-ink-2">{event.detail}</div>}
          {event.card && <div className="mt-3">{event.card}</div>}
        </div>
      </div>
    </Popover>
  );
}

const eventCalendarWords = { nextMonth: say.nextMonth, noResults: say.noResults, previousMonth: say.previousMonth, today: say.today };

/**
 * A month with what happens in it. An event opens a card from where it is, and
 * one that runs for days is one bar from the first to the last. A finger swipes
 * to the next month. In a narrow column it becomes a list of the days that have
 * something.
 */
export function EventCalendar({ events, month, weekStartsOn, actions, className, ...props }: EventCalendarProps) {
  const { locale } = useSettings();
  const t = useWords(eventCalendarWords);
  const now = useToday();
  const [cursor, setCursor] = useState<DateString | null>(month ?? null);
  const at = cursor ?? now ?? "2000-01-01";
  const index = monthIndex(at);
  const starts = weekStartsOn ?? weekStart(locale);
  const [shown, setShown] = useState({ index, way: 0 as 1 | 0 | -1 });
  if (shown.index !== index) setShown({ index, way: index > shown.index ? 1 : -1 });
  const title = formatDate(at, locale, { month: "long", year: "numeric" });
  const turn = (months: number) => setCursor(addMonths(monthStart(index), months));

  const grid = (which: number) =>
    monthWeeks(which, starts).map((week, row) => {
      const bars = lay(events, week);
      const lanes = Math.max(0, ...bars.map((bar) => bar.lane + 1));
      return (
        // The last line takes what's left of the row, so the bars stay together at the top.
        <ol key={week[0]} className={cn("grid min-h-24 grid-cols-7", row > 0 && "border-t border-line")} style={{ gridTemplateRows: `${"auto ".repeat(lanes + 1)}minmax(0, 1fr)` }}>
          {week.map((day, col) => {
            const inside = monthIndex(day) === which;
            const single = events.filter((event) => event.date === day && lastOf(event) === day);
            const under = Math.max(0, ...bars.filter((bar) => bar.col <= col && bar.col + bar.span > col).map((bar) => bar.lane + 1));
            return (
              <li key={day} className="contents">
                <span aria-hidden className={cn("pointer-events-none", col > 0 && "border-s border-line", !inside && "bg-surface-2")} style={{ gridArea: `1 / ${col + 1} / -1 / span 1` }} />
                <time dateTime={day} aria-current={day === now ? "date" : undefined} className={cn("m-1 mb-0.5 grid size-6 place-items-center rounded-full text-caption tabular-nums", day === now ? "bg-accent font-semibold text-on-accent" : inside ? "text-ink-2" : "text-ink-3")} style={{ gridArea: `1 / ${col + 1}` }}>
                  {splitISO(day).day}
                </time>
                {bars.filter((bar) => bar.col === col).map(({ event, lane, span, begins, ends }) => (
                  <Entry key={event.id} bar event={event} begins={begins} ends={ends} className="mb-0.5 h-5" style={{ gridArea: `${lane + 2} / ${col + 1} / span 1 / span ${span}` }} />
                ))}
                {single.length > 0 && (
                  <div className="flex min-w-0 flex-col px-1 pb-1" style={{ gridArea: `${under + 2} / ${col + 1} / -1 / span 1` }}>
                    {single.map((event) => <Entry key={event.id} event={event} />)}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      );
    });

  const list = (which: number) => {
    const first = monthStart(which);
    const last = addDays(monthStart(which + 1), -1);
    const days = new Map<DateString, CalendarEvent[]>();
    for (const event of events.toSorted((a, b) => a.date.localeCompare(b.date))) {
      if (event.date > last || lastOf(event) < first) continue;
      const day = event.date < first ? first : event.date;
      days.set(day, [...(days.get(day) ?? []), event]);
    }
    if (!days.size) return <p className="p-6 text-center text-small text-ink-3">{t.noResults}</p>;
    return (
      <ol>
        {[...days].sort(([a], [b]) => a.localeCompare(b)).map(([day, on]) => (
          <li key={day} className="flex gap-3 border-line p-3 not-last:border-b">
            <time dateTime={day} className="w-11 shrink-0 pt-0.5 text-center">
              <span className={cn("block text-title font-semibold tabular-nums", day === now ? "text-accent-ink" : "text-ink")}>{splitISO(day).day}</span>
              <span className="block text-micro text-ink-3">{formatDate(day, locale, { weekday: "short" })}</span>
            </time>
            <div className="min-w-0 flex-1 self-center">
              {on.map((event) => (
                <Entry
                  key={event.id}
                  className="w-full touch:min-h-11 touch:flex-wrap touch:content-center"
                  event={event.date === lastOf(event) ? event : { ...event, detail: <>{formatRange(event.date, lastOf(event), locale, { day: "numeric", month: "short" })}{event.detail && <> · {event.detail}</>}</> }}
                />
              ))}
            </div>
          </li>
        ))}
      </ol>
    );
  };

  return (
    <section aria-label={title} className={cn("@container min-w-0", className)} {...props}>
      <div className="flex flex-wrap items-center gap-2 pb-3">
        <h3 aria-live="polite" className="min-w-0 flex-1 text-title font-semibold text-ink">
          <Swap id={index} direction={shown.way}><span className="block truncate first-letter:uppercase @max-[18rem]:hidden">{title}</span><span className="hidden truncate first-letter:uppercase @max-[18rem]:block">{formatDate(at, locale, { month: "short", year: "numeric" })}</span></Swap>
        </h3>
        {actions}
        <Button size="sm" onClick={() => setCursor(null)}>{t.today}</Button>
        <IconButton size="sm" variant="secondary" label={t.previousMonth} onClick={() => turn(-1)}><ChevronLeft aria-hidden className="rtl:-scale-x-100" /></IconButton>
        <IconButton size="sm" variant="secondary" label={t.nextMonth} onClick={() => turn(1)}><ChevronRight aria-hidden className="rtl:-scale-x-100" /></IconButton>
      </div>
      <div className="edge overflow-clip rounded-card lifted">
        <div aria-hidden className="hidden grid-cols-7 border-b border-line bg-surface-2 @2xl:grid">
          {monthWeeks(index, starts)[0].map((day) => <div key={day} className="truncate px-2.5 py-1.5 text-caption font-medium text-ink-3 first-letter:uppercase">{formatDate(day, locale, { weekday: "short" })}</div>)}
        </div>
        <Pager index={index} onIndexChange={(next) => turn(next - index)} className="bisel-event-pages">
          {(which) => (
            <>
              <div className="hidden @2xl:block">{grid(which)}</div>
              <div className="@2xl:hidden">{list(which)}</div>
            </>
          )}
        </Pager>
      </div>
    </section>
  );
}
