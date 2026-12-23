"use client";

import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { addDays, addMonths, dateOrder, formatDate, monthGrid, parseDate, splitISO, today, typedDate, weekday, weekStart, type DateString } from "../lib/dates.js";
import { useFloating } from "../lib/floating.js";

import { Button, IconButton, type ButtonSize } from "./button.js";
import { useField } from "./field.js";
import { Input } from "./input.js";
import { useBisel } from "./provider.js";

const never = () => () => {};
/** Today where the reader is. Null on the server, which can't know. */
export const useToday = (): DateString | null => useSyncExternalStore(never, today, () => null);

export type CalendarProps = {
  value?: DateString | null;
  onSelect?: (date: DateString) => void;
  /** The month to open on when nothing is chosen. This one, when left out. */
  month?: DateString;
  min?: DateString;
  max?: DateString;
  /** Days that can't be chosen: weekends, holidays. */
  isDisabled?: (date: DateString) => boolean;
  /** 0 for Sunday, 1 for Monday. The locale's own when left out. */
  weekStartsOn?: number;
  /** Starts with the focus on the chosen day. */
  autoFocus?: boolean;
  className?: string;
};

/** A month of days to pick one from. Arrows move by day and week, Page Up and Down by month. */
export function Calendar({ value, onSelect, month, min, max, isDisabled, weekStartsOn, autoFocus, className }: CalendarProps) {
  const { locale, t } = useBisel();
  const now = useToday();
  const [cursor, setCursor] = useState<DateString | null>(value ?? month ?? null);
  const at = cursor ?? now ?? "2000-01-01";
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    if (value) setCursor(value);
  }
  const grid = useRef<HTMLDivElement>(null);
  const moved = useRef(Boolean(autoFocus));
  const { year, month: shown } = splitISO(at);
  const starts = weekStartsOn ?? weekStart(locale);
  const days = monthGrid(year, shown, starts);
  const off = (date: DateString) => Boolean((min && date < min) || (max && date > max) || isDisabled?.(date));

  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    grid.current?.querySelector<HTMLElement>("[tabindex='0']")?.focus({ preventScroll: true });
  }, [at]);

  const go = (date: DateString) => {
    moved.current = true;
    setCursor(min && date < min ? min : max && date > max ? max : date);
  };
  const keys: Record<string, () => DateString> = {
    ArrowLeft: () => addDays(at, -1),
    ArrowRight: () => addDays(at, 1),
    ArrowUp: () => addDays(at, -7),
    ArrowDown: () => addDays(at, 7),
    Home: () => addDays(at, -((weekday(at) - starts + 7) % 7)),
    End: () => addDays(at, 6 - ((weekday(at) - starts + 7) % 7)),
    PageUp: () => addMonths(at, -1),
    PageDown: () => addMonths(at, 1),
  };

  return (
    <div className={cn("w-[17.5rem] max-w-full touch:w-[19.25rem]", className)}>
      <div className="flex items-center gap-1 pb-2 ps-2.5">
        <p aria-live="polite" className="flex-1 text-body font-semibold text-ink first-letter:uppercase">{formatDate(at, locale, { month: "long", year: "numeric" })}</p>
        <IconButton size="sm" label={t.previousMonth} disabled={Boolean(min && addMonths(at, -1).slice(0, 7) < min.slice(0, 7))} onClick={() => setCursor(addMonths(at, -1))}><ChevronLeft aria-hidden /></IconButton>
        <IconButton size="sm" label={t.nextMonth} disabled={Boolean(max && addMonths(at, 1).slice(0, 7) > max.slice(0, 7))} onClick={() => setCursor(addMonths(at, 1))}><ChevronRight aria-hidden /></IconButton>
      </div>
      <div
        ref={grid}
        role="grid"
        aria-label={formatDate(at, locale, { month: "long", year: "numeric" })}
        onKeyDown={(event) => {
          const move = keys[event.key];
          if (!move) return;
          event.preventDefault();
          go(move());
        }}
      >
        <div role="row" className="grid grid-cols-7">
          {days.slice(0, 7).map((day) => (
            <span key={day} role="columnheader" aria-label={formatDate(day, locale, { weekday: "long" })} className="grid h-7 place-items-center text-micro font-medium text-ink-3 uppercase">
              {formatDate(day, locale, { weekday: "narrow" })}
            </span>
          ))}
        </div>
        {[0, 7, 14, 21, 28, 35].map((from) => (
          <div key={from} role="row" className="grid grid-cols-7">
            {days.slice(from, from + 7).map((day) => {
              const chosen = day === value;
              const outside = splitISO(day).month !== shown;
              return (
                <span key={day} role="gridcell" aria-selected={chosen} className="grid place-items-center p-0.5">
                  <button
                    type="button"
                    tabIndex={day === at ? 0 : -1}
                    disabled={off(day)}
                    aria-label={formatDate(day, locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                    aria-current={day === now ? "date" : undefined}
                    onClick={() => {
                      setCursor(day);
                      onSelect?.(day);
                    }}
                    className={cn(
                      "press focus-ring relative grid aspect-square w-full max-w-9 cursor-pointer place-items-center rounded-full text-small tabular-nums disabled:cursor-not-allowed disabled:text-ink-3/40 disabled:line-through touch:max-w-10",
                      chosen ? "raised-fill font-semibold text-on-accent" : outside ? "text-ink-3 hover:bg-surface-3" : "text-ink hover:bg-surface-3 active:bg-line",
                      day === now && !chosen && "font-semibold text-accent-ink after:absolute after:bottom-1.5 after:size-1 after:rounded-full after:bg-accent",
                    )}
                  >
                    {splitISO(day).day}
                  </button>
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Puts the separators in while the digits are typed: 0304 → 03/04/. */
function mask(next: string, previous: string, locale: string): string {
  const { order, separator } = dateOrder(locale);
  if (next.length < previous.length || /[^\d]/.test(next.replaceAll(separator, "")) || (next.includes(separator) && !next.startsWith(previous))) return next;
  if (next.includes(separator) && next.split(separator).slice(0, -1).some((part, index) => part.length !== (order[index] === "year" ? 4 : 2))) return next;
  let digits = next.replace(/\D/g, "").slice(0, 8);
  let out = "";
  for (const [index, part] of order.entries()) {
    const size = part === "year" ? 4 : 2;
    out += digits.slice(0, size);
    if (digits.length >= size && index < 2) out += separator;
    digits = digits.slice(size);
    if (!digits) break;
  }
  return out;
}

export type DateInputProps = Omit<CalendarProps, "value" | "onSelect" | "className" | "autoFocus"> & {
  /** "YYYY-MM-DD", whatever the locale shows. */
  value?: DateString | null;
  defaultValue?: DateString | null;
  onValueChange?: (value: DateString | null) => void;
  name?: string;
  size?: ButtonSize;
  required?: boolean;
  disabled?: boolean;
  "aria-label"?: string;
  className?: string;
};

/** A date typed in the reader's own order or picked from a month. The form always gets YYYY-MM-DD. */
export function DateInput({ value, defaultValue = null, onValueChange, name, size, required, disabled, className, month, min, max, isDisabled, weekStartsOn, ...aria }: DateInputProps) {
  const { locale, t } = useBisel();
  const field = useField({ name, ...aria });
  const show = (date: DateString | null) => (date ? typedDate(date, locale) : "");
  const [own, setOwn] = useState<DateString | null>(defaultValue);
  const date = value === undefined ? own : value;
  const [text, setText] = useState(show(date));
  const [shown, setShown] = useState(date);
  if (shown !== date) {
    setShown(date);
    if (parseDate(text, locale) !== date) setText(show(date));
  }
  // In another language the same date is written another way. What isn't a date yet stays as typed.
  const [written, setWritten] = useState(locale);
  if (written !== locale) {
    setWritten(locale);
    if (date && parseDate(text, written) === date) setText(show(date));
  }
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const close = () => {
    setOpen(false);
    input.current?.focus({ preventScroll: true });
  };
  const panel = useFloating({ open, anchor: () => anchor.current, onDismiss: (reason) => (reason === "escape" ? close() : setOpen(false)) });
  const allowed = (day: DateString | null) => Boolean(day && !(min && day < min) && !(max && day > max) && !isDisabled?.(day));
  const wrong = text.trim() !== "" && !allowed(parseDate(text, locale));
  useEffect(() => {
    input.current?.setCustomValidity(wrong ? t.invalidDate : "");
  }, [wrong, t]);
  const commit = (next: DateString | null) => {
    if (next === date) return;
    setOwn(next);
    setShown(next);
    onValueChange?.(next);
  };
  const { order, separator } = dateOrder(locale);
  const sample = order.map((part) => (part === "year" ? "2026" : part === "month" ? "04" : "23")).join(separator);

  return (
    <div
      ref={anchor}
      onBlur={(event) => event.relatedTarget && !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}
      className={cn("relative min-w-0", className)}
    >
      <Input
        {...field}
        ref={input}
        name=""
        data-field={field.name}
        size={size}
        inputMode="numeric"
        autoComplete="off"
        required={required}
        disabled={disabled}
        placeholder={sample}
        value={text}
        onChange={(event) => {
          const next = mask(event.target.value, text, locale);
          setText(next);
          const read = parseDate(next, locale);
          if (!next.trim()) commit(null);
          // Two digits of a year may be the start of four: those wait for the blur.
          else if (allowed(read) && /\d{4}/.test(next)) commit(read);
        }}
        onBlur={() => {
          const read = parseDate(text, locale);
          if (!allowed(read)) return;
          commit(read);
          setText(show(read));
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown") return;
          event.preventDefault();
          setOpen(true);
        }}
        className="tabular-nums"
        suffix={
          <IconButton size="xs" label={t.openDate} tip={false} disabled={disabled} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>
            <CalendarDays aria-hidden />
          </IconButton>
        }
      />
      {field.name && <input type="hidden" name={field.name} value={date ?? ""} />}
      <div ref={panel} id={id} popover="manual" role="dialog" aria-label={t.openDate} className="bisel-floating">
        {open && (
          <div className="floating-surface rounded-card p-3">
            <Calendar
              autoFocus
              value={date}
              month={month}
              min={min}
              max={max}
              isDisabled={isDisabled}
              weekStartsOn={weekStartsOn}
              onSelect={(day) => {
                commit(day);
                setText(show(day));
                close();
                input.current?.dispatchEvent(new Event("input", { bubbles: true }));
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export type CalendarEvent = {
  id: string;
  date: DateString;
  title: string;
  /** Colours the mark. The title says the rest. */
  tone?: "neutral" | "accent" | "good" | "warn" | "bad";
  detail?: ReactNode;
  onSelect?: () => void;
};

export type EventCalendarProps = {
  events: CalendarEvent[];
  month?: DateString;
  weekStartsOn?: number;
  /** Before the arrows: a filter, a button to add one. */
  actions?: ReactNode;
  className?: string;
};

const marks = { neutral: "bg-ink-3", accent: "bg-accent", good: "bg-good", warn: "bg-warn", bad: "bg-bad" };

/** A month with what happens in it. In a narrow column it becomes a list of the days that have something. */
export function EventCalendar({ events, month, weekStartsOn, actions, className }: EventCalendarProps) {
  const { locale, t } = useBisel();
  const now = useToday();
  const [cursor, setCursor] = useState<DateString | null>(month ?? null);
  const at = cursor ?? now ?? "2000-01-01";
  const { year, month: shown } = splitISO(at);
  const starts = weekStartsOn ?? weekStart(locale);
  const all = monthGrid(year, shown, starts);
  // A sixth week only when the month reaches it.
  const days = splitISO(all[35]).month === shown ? all : all.slice(0, 35);
  const on = (day: DateString) => events.filter((event) => event.date === day);
  const inMonth = days.filter((day) => splitISO(day).month === shown && on(day).length);
  const entry = (event: CalendarEvent) => {
    const face = (
      <>
        <span aria-hidden className={cn("mt-[0.3125rem] size-1.5 shrink-0 rounded-full", marks[event.tone ?? "neutral"])} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-ink">{event.title}</span>
          {event.detail && <span className="block truncate text-ink-3">{event.detail}</span>}
        </span>
      </>
    );
    const shape = "flex w-full min-w-0 items-start gap-1.5 rounded-mark px-1.5 py-0.5 text-start text-caption";
    return event.onSelect ? (
      <button key={event.id} type="button" onClick={event.onSelect} className={cn(shape, "focus-ring-inset cursor-pointer transition-colors duration-(--bisel-duration-press) hover:bg-surface-3 active:bg-line active:duration-0")}>{face}</button>
    ) : (
      <div key={event.id} className={shape}>{face}</div>
    );
  };
  return (
    <section aria-label={formatDate(at, locale, { month: "long", year: "numeric" })} className={cn("@container min-w-0", className)}>
      <div className="flex flex-wrap items-center gap-2 pb-3">
        <h3 aria-live="polite" className="flex-1 text-title font-semibold text-ink first-letter:uppercase">{formatDate(at, locale, { month: "long", year: "numeric" })}</h3>
        {actions}
        <Button size="sm" onClick={() => setCursor(null)}>{t.today}</Button>
        <IconButton size="sm" variant="secondary" label={t.previousMonth} onClick={() => setCursor(addMonths(at, -1))}><ChevronLeft aria-hidden /></IconButton>
        <IconButton size="sm" variant="secondary" label={t.nextMonth} onClick={() => setCursor(addMonths(at, 1))}><ChevronRight aria-hidden /></IconButton>
      </div>
      <div className="hidden overflow-hidden rounded-card lifted @2xl:block">
        <div className="grid grid-cols-7 border-b border-line bg-surface-2">
          {days.slice(0, 7).map((day) => <div key={day} className="px-2.5 py-1.5 text-caption font-medium text-ink-3 first-letter:uppercase">{formatDate(day, locale, { weekday: "short" })}</div>)}
        </div>
        <ol className="-me-px -mb-px grid grid-cols-7">
          {days.map((day) => (
            <li key={day} className={cn("min-h-24 min-w-0 border-e border-b border-line p-1", splitISO(day).month !== shown && "bg-surface-2")}>
              <time dateTime={day} aria-current={day === now ? "date" : undefined} className={cn("mb-0.5 grid size-6 place-items-center rounded-full text-caption tabular-nums", day === now ? "bg-accent font-semibold text-on-accent" : splitISO(day).month === shown ? "text-ink-2" : "text-ink-3")}>
                {splitISO(day).day}
              </time>
              {on(day).map(entry)}
            </li>
          ))}
        </ol>
      </div>
      <ol className="divide-y divide-line overflow-hidden rounded-card lifted @2xl:hidden">
        {inMonth.length === 0 && <li className="p-6 text-center text-small text-ink-3">{t.noResults}</li>}
        {inMonth.map((day) => (
          <li key={day} className="flex gap-3 p-3">
            <time dateTime={day} className="w-11 shrink-0 pt-0.5 text-center">
              <span className="block text-title font-semibold text-ink tabular-nums">{splitISO(day).day}</span>
              <span className="block text-micro text-ink-3">{formatDate(day, locale, { weekday: "short" })}</span>
            </time>
            <div className="min-w-0 flex-1 self-center">{on(day).map(entry)}</div>
          </li>
        ))}
      </ol>
    </section>
  );
}
