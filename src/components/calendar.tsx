"use client";

import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { cn } from "../lib/cn.js";
import { maskDate, rewriteDate, sampleDate } from "../lib/date-text.js";
import { addDays, addMonths, clampDate, formatDate, monthIndex, monthStart, parseDate, typedDate, weekday, weekStart, type DateString } from "../lib/dates.js";
import { glideMoved, still } from "../lib/flip.js";
import { useFloating, useIsomorphicLayoutEffect } from "../lib/floating.js";
import { keyboardInitiated } from "../lib/modality.js";
import { springEasing } from "../lib/spring.js";

import { IconButton, type ButtonSize } from "./button.js";
import { useField } from "./field.js";
import { Input } from "./input.js";
import { DayMark, Days, placeOf, useToday, Weekdays } from "./month.js";
import { Swap } from "./motion.js";
import { Pager } from "./pager.js";
import { useBisel } from "./provider.js";

export { useToday } from "./month.js";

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

type View = "days" | "months" | "years";

/** Where a cell of a grid stays put while the whole grid grows to that one cell, or the cell to the whole. */
const fixedPoint = (at: number) => `${((at % 3) / 2) * 100}% ${(Math.floor(at / 3) / 3) * 100}%`;

/** Twelve of something, months or years, three to a row. */
function Twelve({ from, at, chosen, now, name, text, isOff, onPick }: { from: number; at: number; chosen: number | null; now: number | null; name: (index: number) => string; text: (index: number) => string; isOff: (index: number) => boolean; onPick: (index: number) => void }) {
  return (
    <div className="grid h-full grid-cols-3 grid-rows-4">
      {Array.from({ length: 12 }, (_, each) => from + each).map((index) => (
        <button
          key={index}
          type="button"
          aria-label={name(index)}
          aria-pressed={index === chosen}
          aria-current={index === now ? "date" : undefined}
          tabIndex={index === at ? 0 : -1}
          disabled={isOff(index)}
          onClick={() => onPick(index)}
          className="press group/day grid cursor-pointer place-items-center p-0.5 outline-none disabled:cursor-not-allowed"
        >
          <span
            className={cn(
              "relative grid h-9 w-full max-w-20 place-items-center rounded-control text-small tabular-nums transition-[background-color,color] duration-(--bisel-duration-press) group-focus-visible/day:outline-2 group-focus-visible/day:outline-offset-1 group-focus-visible/day:outline-accent group-disabled/day:text-ink-3/45 touch:h-10",
              index === chosen ? "raised-fill font-semibold text-on-accent" : "text-ink group-hover/day:not-group-disabled/day:bg-surface-3 group-active/day:bg-line",
              index === now && index !== chosen && "font-semibold text-accent-ink after:absolute after:bottom-1 after:size-1 after:rounded-full after:bg-accent",
            )}
          >
            {text(index)}
          </span>
        </button>
      ))}
    </div>
  );
}

/**
 * A month of days to pick one from. Press the month's name to step back and see
 * the year, and again for the years. A finger swipes to the next. Arrows move by
 * day and week, Page Up and Page Down by month.
 */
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
  const [{ view, last, entries }, setLook] = useState<{ view: View; last: View; entries: number }>({ view: "days", last: "days", entries: 0 });
  const root = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const tall = useRef(0);
  const chevron = useRef<HTMLSpanElement>(null);
  const moved = useRef(Boolean(autoFocus));
  const starts = weekStartsOn ?? weekStart(locale);
  const index = monthIndex(at);
  const year = Math.floor(index / 12);
  const page = view === "days" ? index : view === "months" ? year : Math.floor(year / 12);
  const months = { min: min ? monthIndex(min) : undefined, max: max ? monthIndex(max) : undefined };
  const over = (unit: number) => ({ min: months.min === undefined ? undefined : Math.floor(months.min / unit), max: months.max === undefined ? undefined : Math.floor(months.max / unit) });
  const limits = over(view === "days" ? 1 : view === "months" ? 12 : 144);
  const isOff = (date: DateString) => Boolean((min && date < min) || (max && date > max) || isDisabled?.(date));

  const span = { days: 1, months: 12, years: 144 }[view];
  const turn = (pages: number) => setCursor(clampDate(addMonths(at, pages * span), min, max));
  const title = (of: View, which: number) =>
    of === "days" ? formatDate(monthStart(which), locale, { month: "long", year: "numeric" }) : of === "months" ? String(which) : `${which * 12} – ${which * 12 + 11}`;
  const [shown, setShown] = useState({ view, page, way: 0 as 1 | 0 | -1 });
  if (shown.view !== view || shown.page !== page) setShown({ view, page, way: shown.view !== view ? 0 : page > shown.page ? 1 : -1 });

  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    root.current?.querySelector<HTMLElement>("[data-layer]:not([inert]) .bisel-pager-page:not([inert]) [tabindex='0']")?.focus({ preventScroll: true });
  }, [at, view]);

  // After a shorter or a longer name, it goes to its new place with it.
  useIsomorphicLayoutEffect(() => void glideMoved([chevron.current!], { duration: 220 }), [shown]);
  // While one view grows out of another it fades at the sides, and the box takes the new month's height.
  useIsomorphicLayoutEffect(() => {
    const element = frame.current!;
    if (!tall.current || still()) return;
    element.animate([{ "--bisel-pager-edge": 1 }, { "--bisel-pager-edge": 0, offset: 0.15 }, { "--bisel-pager-edge": 0, offset: 0.6 }, { "--bisel-pager-edge": 1 }], 380);
    if (element.offsetHeight !== tall.current) element.animate([{ height: `${tall.current}px` }, { height: `${element.offsetHeight}px` }], { duration: 380, easing: springEasing });
  }, [view]);

  const go = (date: DateString) => {
    moved.current = true;
    setCursor(clampDate(date, min, max));
  };
  const zoom = (next: View) => {
    moved.current = true;
    tall.current = frame.current!.offsetHeight;
    // Going in, the month is already there: a new strip, not one that slides from where the last was left.
    setLook((look) => ({ view: next, last: look.view, entries: look.entries + (order.indexOf(next) < order.indexOf(look.view) ? 1 : 0) }));
  };
  const day = (weekday(at) - starts + 7) % 7;
  const keys: Record<View, Record<string, () => DateString>> = {
    days: {
      ArrowLeft: () => addDays(at, -1),
      ArrowRight: () => addDays(at, 1),
      ArrowUp: () => addDays(at, -7),
      ArrowDown: () => addDays(at, 7),
      Home: () => addDays(at, -day),
      End: () => addDays(at, 6 - day),
      PageUp: () => addMonths(at, -1),
      PageDown: () => addMonths(at, 1),
    },
    months: twelfths(at, 1),
    years: twelfths(at, 12),
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const mirrored = getComputedStyle(event.currentTarget).direction === "rtl";
    const key = mirrored ? ({ ArrowLeft: "ArrowRight", ArrowRight: "ArrowLeft" }[event.key] ?? event.key) : event.key;
    const move = keys[view][key];
    if (!move) return;
    event.preventDefault();
    go(move());
  };
  // Each view grows out of its own place in the one behind it.
  const inYear = fixedPoint(index - year * 12);
  const inYears = fixedPoint(((year % 12) + 12) % 12);
  const layer = (of: View, origin: string) => ({
    "data-layer": of,
    "data-away": of === view ? undefined : order.indexOf(of) < order.indexOf(view) ? "small" : "large",
    "data-instant": keyboardInitiated() || undefined,
    inert: of !== view,
    className: "bisel-zoom",
    style: { transformOrigin: origin },
  });

  return (
    <div ref={root} className={cn("w-[17.5rem] max-w-full touch:w-[19.25rem]", className)}>
      <div className="flex items-center gap-1 pb-1.5">
        <div className="min-w-0 flex-1">
          <button
            type="button"
            aria-label={view === "years" ? undefined : `${title(view, page)}, ${view === "days" ? t.chooseMonth : t.chooseYear}`}
            disabled={view === "years"}
            onClick={() => zoom(view === "days" ? "months" : "years")}
            className="press focus-ring group/title relative inline-flex h-control-sm max-w-full cursor-pointer items-center gap-1 rounded-control ps-2.5 pe-2 text-body font-semibold text-ink hover:bg-surface-3 active:bg-line disabled:cursor-default disabled:hover:bg-transparent"
          >
            <Swap id={title(view, page)} direction={shown.way} className="min-w-0 text-start whitespace-nowrap tabular-nums">
              <span className="block first-letter:uppercase">{title(view, page)}</span>
            </Swap>
            <span ref={chevron} aria-hidden className="shrink-0 text-ink-3 transition-opacity duration-(--bisel-duration-press) group-disabled/title:opacity-0"><ChevronDown className="icon-strong size-3.5" /></span>
          </button>
          <span aria-live="polite" className="sr-only">{title(view, page)}</span>
        </div>
        <IconButton size="sm" label={view === "days" ? t.previousMonth : t.earlier} disabled={limits.min !== undefined && page <= limits.min} onClick={() => turn(-1)}><ChevronLeft aria-hidden className="rtl:-scale-x-100" /></IconButton>
        <IconButton size="sm" label={view === "days" ? t.nextMonth : t.later} disabled={limits.max !== undefined && page >= limits.max} onClick={() => turn(1)}><ChevronRight aria-hidden className="rtl:-scale-x-100" /></IconButton>
      </div>
      <div ref={frame} className="bisel-zoom-frame" onKeyDown={onKeyDown}>
        <div role="grid" aria-label={title("days", index)} {...layer("days", inYear)}>
          <Weekdays starts={starts} />
          <Pager key={entries} index={index} onIndexChange={(next) => setCursor(clampDate(addMonths(at, next - index), min, max))} {...over(1)} gap={16} room={4}>
            {(shownMonth) => (
              <Days index={shownMonth} starts={starts} at={at} isOff={isOff} selected={(date) => date === value} face={(date) => (date === value ? "chosen" : "plain")} onPick={(date) => { setCursor(date); onSelect?.(date); }}>
                {value && placeOf(value, shownMonth, starts).here && <DayMark day={value} index={shownMonth} starts={starts} />}
              </Days>
            )}
          </Pager>
        </div>
        <div role="group" aria-label={t.chooseMonth} {...layer("months", view === "years" || (view === "months" && last === "years") ? inYears : inYear)}>
          <Pager key={entries} index={year} onIndexChange={(next) => setCursor(clampDate(addMonths(at, (next - year) * 12), min, max))} {...over(12)} gap={16} room={4} className="h-full">
            {(shownYear) => (
              <Twelve
                from={shownYear * 12}
                at={index}
                chosen={value ? monthIndex(value) : null}
                now={now ? monthIndex(now) : null}
                name={(each) => title("days", each)}
                text={(each) => formatDate(monthStart(each), locale, { month: "short" }).replace(".", "")}
                isOff={(each) => (months.min !== undefined && each < months.min) || (months.max !== undefined && each > months.max)}
                onPick={(each) => { setCursor(clampDate(addMonths(at, each - index), min, max)); zoom("days"); }}
              />
            )}
          </Pager>
        </div>
        <div role="group" aria-label={t.chooseYear} {...layer("years", inYears)}>
          <Pager index={Math.floor(year / 12)} onIndexChange={(next) => setCursor(clampDate(addMonths(at, (next - Math.floor(year / 12)) * 144), min, max))} {...over(144)} gap={16} room={4} className="h-full">
            {(dozen) => (
              <Twelve
                from={dozen * 12}
                at={year}
                chosen={value ? Math.floor(monthIndex(value) / 12) : null}
                now={now ? Math.floor(monthIndex(now) / 12) : null}
                name={String}
                text={String}
                isOff={(each) => (months.min !== undefined && each * 12 + 11 < months.min) || (months.max !== undefined && each * 12 > months.max)}
                onPick={(each) => { setCursor(clampDate(addMonths(at, (each - year) * 12), min, max)); zoom("months"); }}
              />
            )}
          </Pager>
        </div>
      </div>
    </div>
  );
}

const order: View[] = ["days", "months", "years"];
/** The arrows over twelve months, or twelve years, three to a row. */
const twelfths = (at: DateString, unit: number): Record<string, () => DateString> => {
  const by = (steps: number) => () => addMonths(at, steps * unit);
  const place = (((Math.floor(monthIndex(at) / unit)) % 12) + 12) % 12;
  return { ArrowLeft: by(-1), ArrowRight: by(1), ArrowUp: by(-3), ArrowDown: by(3), Home: by(-(place % 3)), End: by(2 - (place % 3)), PageUp: by(-12), PageDown: by(12) };
};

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
  const [shown, setShown] = useState({ date, locale });
  if (shown.date !== date || shown.locale !== locale) {
    setShown({ date, locale });
    setText(rewriteDate(text, date, shown.date, locale, shown.locale));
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
    onValueChange?.(next);
  };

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
        placeholder={sampleDate(locale)}
        value={text}
        onChange={(event) => {
          const next = maskDate(event.target.value, text, locale);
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
          <div className="floating-surface max-h-[inherit] max-w-[calc(100vw-1rem)] overflow-y-auto overscroll-contain rounded-card p-3">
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
