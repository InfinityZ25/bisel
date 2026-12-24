"use client";

import { useEffect, useId, useRef, useState, type ComponentProps, type KeyboardEvent } from "react";

import { cn } from "../lib/cn.js";
import { dateProblem, dateShape, maskDate, rewriteDate } from "../lib/date-text.js";
import { addDays, addMonths, clampDate, formatDate, monthIndex, monthStart, parseDate, typedDate, weekday, weekStart, type DateString } from "../lib/dates.js";
import * as say from "../lib/say.js";
import { both } from "../lib/events.js";
import { glideMoved, still } from "../lib/flip.js";
import { tabbedOut, useFloating, useIsomorphicLayoutEffect } from "../lib/floating.js";
import { CalendarDays, ChevronDown } from "../lib/icons.js";
import { keyboardInitiated } from "../lib/modality.js";
import { useMergedRefs } from "../lib/refs.js";
import { springEasing } from "../lib/spring.js";

import { type ButtonSize, QuietIconButton } from "./button.js";
import { FieldContext, useField, useFormReset } from "./field.js";
import { Input } from "./input.js";
import { DayMark, Days, placeOf, useToday, Weekdays } from "./month.js";
import { Swap } from "./motion.js";
import { Pager, Turn } from "./pager.js";
import { useSettings, useWords } from "./provider.js";

export { useToday } from "./month.js";

type MonthOptions = {
  /** The month to open on when nothing is chosen. This one, when left out. */
  month?: DateString;
  min?: DateString;
  max?: DateString;
  /** Days that can't be chosen: weekends, holidays. */
  isDisabled?: (date: DateString) => boolean;
  /** 0 for Sunday, 1 for Monday. The locale's own when left out. */
  weekStartsOn?: number;
};

export type CalendarProps = Omit<ComponentProps<"div">, "defaultValue" | "onSelect" | "children"> & {
  value?: DateString | null;
  defaultValue?: DateString | null;
  /** When another day is chosen. */
  onValueChange?: (date: DateString) => void;
  /** At every press on a day, the one already chosen too. To close what the calendar is in. */
  onSelect?: (date: DateString) => void;
  /** Starts with the focus on the chosen day. */
  autoFocus?: boolean;
} & MonthOptions;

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
          aria-disabled={isOff(index) || undefined}
          onClick={() => isOff(index) || onPick(index)}
          className="press group/day grid cursor-pointer place-items-center p-0.5 outline-none disabled:cursor-not-allowed aria-disabled:cursor-not-allowed"
        >
          <span
            className={cn(
              "relative grid h-9 w-full max-w-20 place-items-center rounded-control text-small tabular-nums transition-[background-color,color] duration-(--bisel-duration-press) group-focus-visible/day:outline-2 group-focus-visible/day:outline-offset-1 group-focus-visible/day:outline-focus group-aria-disabled/day:text-ink-3/45 touch:h-10 forced-colors:group-aria-disabled/day:text-[GrayText]",
              index === chosen ? "raised-fill font-semibold text-on-accent" : "group-hover/day:not-group-aria-disabled/day:bg-surface-3 group-active/day:not-group-aria-disabled/day:bg-line",
              index !== chosen && (index === now ? "font-semibold text-accent-ink after:absolute after:bottom-1 after:size-1 after:rounded-full after:bg-accent" : "text-ink"),
            )}
          >
            {text(index)}
          </span>
        </button>
      ))}
    </div>
  );
}

const calendarWords = { chooseMonth: say.chooseMonth, chooseYear: say.chooseYear, earlier: say.earlier, later: say.later, nextMonth: say.nextMonth, previousMonth: say.previousMonth };

/**
 * A month of days to pick one from. Press the month's name to step back and see
 * the year, and again for the years. A finger swipes to the next. Arrows move by
 * day and week, Page Up and Page Down by month.
 */
export function Calendar({ value, defaultValue = null, onValueChange, onSelect, month, min, max, isDisabled, weekStartsOn, autoFocus, className, ref, ...props }: CalendarProps) {
  const { locale } = useSettings();
  const t = useWords(calendarWords);
  const now = useToday();
  const [own, setOwn] = useState(defaultValue);
  const chosen = value === undefined ? own : value;
  const [cursor, setCursor] = useState(chosen ?? month ?? null);
  const at = cursor ?? now ?? "2000-01-01";
  const [seen, setSeen] = useState(chosen);
  if (seen !== chosen) {
    setSeen(chosen);
    if (chosen) setCursor(chosen);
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

  const focusStop = () => root.current?.querySelector<HTMLElement>("[data-layer]:not([inert]) .bisel-pager-page:not([inert]) [tabindex='0']")?.focus({ preventScroll: true });
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    focusStop();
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

  const pick = (date: DateString) => {
    setCursor(date);
    setOwn(date);
    if (date !== chosen) onValueChange?.(date);
    onSelect?.(date);
  };
  const go = (date: DateString) => {
    const next = clampDate(date, min, max);
    if (next === at) return focusStop();
    moved.current = true;
    setCursor(next);
  };
  const zoom = (next: View) => {
    moved.current = true;
    tall.current = frame.current!.offsetHeight;
    // Going in, the month is already there: a new strip, not one that slides from where the last was left.
    setLook((look) => ({ view: next, last: look.view, entries: look.entries + (order.indexOf(next) < order.indexOf(look.view) ? 1 : 0) }));
  };
  const keys: Record<View, (from: DateString) => Record<string, () => DateString>> = { days: (from) => week(from, starts), months: (from) => twelfths(from, 1), years: (from) => twelfths(from, 12) };
  const onKeyDown = (event: KeyboardEvent) => {
    const mirrored = getComputedStyle(event.currentTarget).direction === "rtl";
    const key = mirrored ? ({ ArrowLeft: "ArrowRight", ArrowRight: "ArrowLeft" }[event.key] ?? event.key) : event.key;
    // A press on a day that can't be chosen leaves the focus there and the cursor where it was.
    const move = keys[view]((event.target as HTMLElement).dataset.day ?? at)[key];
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
    <div ref={useMergedRefs(root, ref)} className={cn("w-[17.5rem] max-w-full touch:w-[19.25rem]", className)} {...props}>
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
        <Turn way={-1} label={view === "days" ? t.previousMonth : t.earlier} end={limits.min !== undefined && page <= limits.min} onTurn={() => turn(-1)} />
        <Turn way={1} label={view === "days" ? t.nextMonth : t.later} end={limits.max !== undefined && page >= limits.max} onTurn={() => turn(1)} />
      </div>
      <div ref={frame} className="bisel-zoom-frame" onKeyDown={onKeyDown}>
        <div role="grid" aria-label={title("days", index)} {...layer("days", inYear)}>
          <Weekdays starts={starts} />
          <Pager key={entries} index={index} onIndexChange={(next) => setCursor(clampDate(addMonths(at, next - index), min, max))} {...over(1)} gap={16} room={4}>
            {(shownMonth) => (
              <Days index={shownMonth} starts={starts} at={at} isOff={isOff} selected={(date) => date === chosen} face={(date) => (date === chosen ? "chosen" : "plain")} onPick={pick}>
                {chosen && placeOf(chosen, shownMonth, starts).here && <DayMark day={chosen} index={shownMonth} starts={starts} />}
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
                chosen={chosen ? monthIndex(chosen) : null}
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
                chosen={chosen ? Math.floor(monthIndex(chosen) / 12) : null}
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
/** The arrows over the days, a week to a row. */
const week = (at: DateString, starts: number): Record<string, () => DateString> => {
  const by = (days: number) => () => addDays(at, days);
  const place = (weekday(at) - starts + 7) % 7;
  return { ArrowLeft: by(-1), ArrowRight: by(1), ArrowUp: by(-7), ArrowDown: by(7), Home: by(-place), End: by(6 - place), PageUp: () => addMonths(at, -1), PageDown: () => addMonths(at, 1) };
};
/** The arrows over twelve months, or twelve years, three to a row. */
const twelfths = (at: DateString, unit: number): Record<string, () => DateString> => {
  const by = (steps: number) => () => addMonths(at, steps * unit);
  const place = (((Math.floor(monthIndex(at) / unit)) % 12) + 12) % 12;
  return { ArrowLeft: by(-1), ArrowRight: by(1), ArrowUp: by(-3), ArrowDown: by(3), Home: by(-(place % 3)), End: by(2 - (place % 3)), PageUp: by(-12), PageDown: by(12) };
};

export type DateInputProps = Omit<ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "size" | "type" | "min" | "max" | "readOnly" | "prefix"> & {
  /** "YYYY-MM-DD", whatever the locale shows. */
  value?: DateString | null;
  defaultValue?: DateString | null;
  onValueChange?: (value: DateString | null) => void;
  size?: ButtonSize;
  /** What the date is, for screen readers, when there's no Field around it. */
  label?: string;
} & MonthOptions;

const dateInputWords = { dateClosed: say.dateClosed, dateFrom: say.dateFrom, dateLetters: say.dateLetters, dateUntil: say.dateUntil, invalidDate: say.invalidDate, openDate: say.openDate };

/** A date typed in the reader's own order or picked from a month. The form always gets YYYY-MM-DD. */
export function DateInput({ value, defaultValue, onValueChange, size, label, disabled, onBlur, onKeyDown, className, style, ref, month, min, max, isDisabled, weekStartsOn, ...props }: DateInputProps) {
  const { locale } = useSettings();
  const t = useWords(dateInputWords);
  const field = useField({ ...props, "aria-label": props["aria-label"] ?? label });
  const show = (date: DateString | null) => (date ? typedDate(date, locale) : "");
  const [own, setOwn] = useState(defaultValue ?? null);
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
  const problem = (day: DateString | null) => dateProblem(day, { min, max, isDisabled }, locale, t);
  const wrong = text.trim() && problem(parseDate(text, locale));
  useEffect(() => {
    input.current?.setCustomValidity(wrong);
  }, [wrong]);
  const commit = (next: DateString | null) => {
    if (next === date) return;
    setOwn(next);
    onValueChange?.(next);
  };
  useFormReset(input, () => {
    setText(show(date));
    // A date that the page keeps is the page's to put back, unless it says what to.
    if (value === undefined || defaultValue !== undefined) commit(defaultValue ?? null);
  });

  return (
    <div ref={anchor} onBlur={(event) => tabbedOut(event) && setOpen(false)} className={cn("relative min-w-0", className)} style={style}>
      <FieldContext value={null}>
        <Input
          inputMode="numeric"
          autoComplete="off"
          placeholder={dateShape(locale, t.dateLetters)}
          {...field}
          ref={useMergedRefs(input, ref)}
          name=""
          data-field={field.name}
          size={size}
          disabled={disabled}
          value={text}
          onChange={(event) => {
            const next = maskDate(event.target.value, text, locale);
            setText(next);
            const read = parseDate(next, locale);
            if (!next.trim()) commit(null);
            // Two digits of a year may be the start of four: those wait for the blur.
            else if (!problem(read) && /\d{4}/.test(next)) commit(read);
          }}
          onBlur={both(onBlur, () => {
            const read = parseDate(text, locale);
            if (problem(read)) return;
            commit(read);
            setText(show(read));
          })}
          onKeyDown={both(onKeyDown, (event) => {
            if (event.key !== "ArrowDown") return;
            event.preventDefault();
            setOpen(true);
          })}
          className="tabular-nums"
          suffix={
            <QuietIconButton size="xs" label={t.openDate} disabled={disabled} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>
              <CalendarDays aria-hidden />
            </QuietIconButton>
          }
        />
      </FieldContext>
      {field.name && <input type="hidden" name={field.name} value={date ?? ""} disabled={disabled} form={props.form} />}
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
