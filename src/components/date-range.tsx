"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type ComponentProps, type CSSProperties, type KeyboardEvent, type PointerEvent, type Ref } from "react";

import { swallowClick } from "../lib/click.js";
import { cn } from "../lib/cn.js";
import { dateProblem, dateShape, maskDate, rewriteDate } from "../lib/date-text.js";
import { addDays, addMonths, clampDate, daysBetween, formatDate, formatRange, monthIndex, monthStart, parseDate, typedDate, weekday, weekStart, type DateString } from "../lib/dates.js";
import * as say from "../lib/say.js";
import { both } from "../lib/events.js";
import { beneath, holdCursor } from "../lib/flip.js";
import { tabbedOut, useFloating } from "../lib/floating.js";
import { ArrowRight, CalendarDays } from "../lib/icons.js";
import { keyboardInitiated } from "../lib/modality.js";
import { followPress } from "../lib/press.js";
import { useMergedRefs } from "../lib/refs.js";

import { type ButtonSize, QuietIconButton } from "./button.js";
import { useField, useFieldGroup, useFormReset } from "./field.js";
import { DayMark, Days, useToday, Weekdays } from "./month.js";
import { Pager, Turn } from "./pager.js";
import { useSettings, useWords } from "./provider.js";
import { Glide } from "./thumb.js";

/** From one day to another, both included. */
export type DateRange = { from: DateString; to: DateString };
export type DateRangePreset = {
  label: string;
  /** The range itself, or how to work it out from today. */
  range: DateRange | ((today: DateString) => DateRange);
};

type RangeOptions = {
  /** Ranges people ask for again and again, by name: "Last 30 days". */
  presets?: DateRangePreset[];
  /** The month to open on when nothing is chosen. This one, when left out. */
  month?: DateString;
  min?: DateString;
  max?: DateString;
  /** The most days there can be, both ends counted. */
  maxDays?: number;
  /** Days it can't start or end on. A range can go over them. */
  isDisabled?: (date: DateString) => boolean;
  /** 0 for Sunday, 1 for Monday. The locale's own when left out. */
  weekStartsOn?: number;
  /** Two side by side where there's room, unless you say one. */
  months?: 1 | 2;
};

export type RangeCalendarProps = Omit<ComponentProps<"div">, "defaultValue" | "children"> & {
  value?: DateRange | null;
  defaultValue?: DateRange | null;
  /** Once both ends are chosen. */
  onValueChange?: (range: DateRange) => void;
  /** Starts with the focus on the first day of the range. */
  autoFocus?: boolean;
} & RangeOptions;

const WIDE = "(min-width: 42rem)";
const onWide = (listener: () => void) => {
  const query = matchMedia(WIDE);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
};
const inOrder = (a: DateString, b: DateString): DateRange => (a <= b ? { from: a, to: b } : { from: b, to: a });
const between = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));

/** The part of a range that falls in one week of a month. Out of the range it has no width, at whichever end is nearer. */
function Band({ week, index, range, open }: { week: DateString[]; index: number; range: DateRange | null; open: boolean }) {
  const first = week.findIndex((day) => monthIndex(day) === index);
  const last = week.findLastIndex((day) => monthIndex(day) === index) + 1;
  const from = range ? daysBetween(week[0], range.from) : 0;
  const to = range ? daysBetween(week[0], range.to) + 1 : 0;
  return (
    <span
      aria-hidden
      data-open={open || undefined}
      data-hidden={!range || undefined}
      data-instant={keyboardInitiated() || undefined}
      className="bisel-band"
      style={{ "--bisel-from": between(from, first, last), "--bisel-to": between(to, first, last), "--bisel-starts": from >= first ? 1 : 0, "--bisel-ends": to <= last ? 1 : 0 } as CSSProperties}
    />
  );
}

const rangeCalendarWords = { chooseFirst: say.chooseFirst, chooseLast: say.chooseLast, dayCount: say.dayCount, nextMonth: say.nextMonth, previousMonth: say.previousMonth };

/**
 * From one day to another. Press the first and the last, or drag from one to
 * the other; an end that's already there can be dragged too. The stretch
 * between them follows the pointer. Arrows and Enter do the same.
 */
export function RangeCalendar({ value, defaultValue = null, onValueChange, presets, month, min, max, maxDays, isDisabled, weekStartsOn, months, autoFocus, className, ref, ...props }: RangeCalendarProps) {
  const { locale } = useSettings();
  const t = useWords(rangeCalendarWords);
  const now = useToday();
  const [own, setOwn] = useState(defaultValue);
  const range = value === undefined ? own : value;
  /** One end is down, the other still moves: day by day from the keyboard, or passing over them with the pointer. */
  const [draft, setDraft] = useState<{ anchor: DateString; at: DateString; passing?: boolean } | null>(null);
  const wide = useSyncExternalStore(onWide, () => matchMedia(WIDE).matches, () => true);
  const show = months ?? (wide ? 2 : 1);
  const starts = weekStartsOn ?? weekStart(locale);

  const [cursor, setCursor] = useState<DateString | null>(range?.from ?? month ?? null);
  const at = cursor ?? now ?? "2000-01-01";
  const [first, setFirst] = useState(cursor ? monthIndex(cursor) : null);
  const limits = { min: min ? monthIndex(min) : -Infinity, max: max ? monthIndex(max) : Infinity };
  const index = between(first ?? monthIndex(at), limits.min, Math.max(limits.min, limits.max - show + 1));
  /** Turns to a day's month if it isn't one of those in view. */
  const reveal = (day: DateString) => {
    const wanted = monthIndex(day);
    if (wanted < index) setFirst(wanted);
    else if (wanted > index + show - 1) setFirst(wanted - show + 1);
  };
  const [seen, setSeen] = useState(range);
  if (seen?.from !== range?.from || seen?.to !== range?.to) {
    setSeen(range);
    setDraft(null);
    if (range) {
      setCursor(range.from);
      const [low, high] = [monthIndex(range.from), monthIndex(range.to)];
      if (low < index || high > index + show - 1) setFirst(Math.max(high - show + 1, Math.min(low, high)));
    }
  }

  // The Tab key needs a day to go to in the months in view.
  const stop = monthIndex(at) >= index && monthIndex(at) < index + show ? at : clampDate(monthStart(index), min, max);
  const root = useRef<HTMLDivElement>(null);
  const moved = useRef(Boolean(autoFocus));
  const focusStop = () => root.current?.querySelector<HTMLElement>(".bisel-pager-page:not([inert]) [tabindex='0']")?.focus({ preventScroll: true });
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    focusStop();
  }, [stop]);

  const reach = maxDays ? maxDays - 1 : Infinity;
  const near = (day: DateString) => (draft && maxDays ? clampDate(day, addDays(draft.anchor, -reach), addDays(draft.anchor, reach)) : day);
  const isOff = (day: DateString) => Boolean((min && day < min) || (max && day > max) || isDisabled?.(day) || (draft && Math.abs(daysBetween(draft.anchor, day)) > reach));
  const choose = (next: DateRange) => {
    setDraft(null);
    setOwn(next);
    if (next.from !== range?.from || next.to !== range?.to) onValueChange?.(next);
  };
  const pick = (day: DateString) => {
    setCursor(day);
    if (draft) choose(inOrder(draft.anchor, day));
    else setDraft({ anchor: day, at: day });
  };

  const dayUnder = (target: EventTarget | null) => (target as Element | null)?.closest?.<HTMLButtonElement>("button[data-day]:not(:disabled, [aria-disabled])")?.dataset.day;
  const drag = useRef<{ end: () => void } | null>(null);
  useEffect(() => () => drag.current?.end(), []);
  const onPointerDown = (event: PointerEvent) => {
    const pressed = dayUnder(event.target);
    // A finger turns the page; it chooses by tapping.
    if (!pressed || event.button !== 0 || event.pointerType === "touch" || drag.current) return;
    const anchor = draft?.anchor ?? (range && pressed === range.from ? range.to : range && pressed === range.to ? range.from : pressed);
    let to: DateString | null = null;
    let letGoCursor = () => {};
    const onMove = (moved: globalThis.PointerEvent) => {
      const under = beneath(moved.clientX, moved.clientY);
      const day = dayUnder(under);
      if (!day || day === (to ?? pressed) || !root.current?.contains(under)) return;
      if (Math.abs(daysBetween(anchor, day)) > reach) return;
      if (!to) letGoCursor = holdCursor("grabbing");
      to = day;
      setDraft({ anchor, at: day, passing: true });
    };
    const end = () => {
      drag.current = null;
      letGoCursor();
      unfollow();
    };
    const onUp = () => {
      end();
      if (!to) return;
      setCursor(to);
      choose(inOrder(anchor, to));
      swallowClick();
    };
    const unfollow = followPress(event, onMove, onUp, end);
    drag.current = { end };
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!draft || drag.current || event.pointerType === "touch") return;
    const day = dayUnder(event.target);
    if (day && day !== draft.at) setDraft({ ...draft, at: day, passing: true });
  };

  const go = (date: DateString) => {
    const day = near(clampDate(date, min, max));
    if (day === stop) focusStop();
    else moved.current = true;
    setCursor(day);
    reveal(day);
    // On a day it can't end on, the stretch waits at the last one it could.
    if (draft && !isOff(day)) setDraft({ anchor: draft.anchor, at: day });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && draft) {
      event.preventDefault();
      event.stopPropagation();
      return setDraft(null);
    }
    // From the day with the focus: the months may have been turned since, or it was pressed and can't be chosen.
    const from = (event.target as HTMLElement).dataset.day;
    if (!from) return;
    const mirrored = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
    const into = (weekday(from) - starts + 7) % 7;
    const moves: Record<string, () => DateString> = {
      ArrowLeft: () => addDays(from, -mirrored),
      ArrowRight: () => addDays(from, mirrored),
      ArrowUp: () => addDays(from, -7),
      ArrowDown: () => addDays(from, 7),
      Home: () => addDays(from, -into),
      End: () => addDays(from, 6 - into),
      PageUp: () => addMonths(from, -1),
      PageDown: () => addMonths(from, 1),
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    go(move());
  };

  const shown = draft ? inOrder(draft.anchor, draft.at) : range;
  const listed = presets?.map((preset) => ({ label: preset.label, range: typeof preset.range === "function" ? (now ? preset.range(now) : null) : preset.range }));
  const named = range && !draft ? listed?.find((preset) => preset.range?.from === range.from && preset.range.to === range.to)?.label : undefined;
  const [stretch, note] = !shown ? ["", t.chooseFirst] : draft && draft.anchor === draft.at ? ["", t.chooseLast] : [formatRange(shown.from, shown.to, locale), ` · ${t.dayCount(daysBetween(shown.from, shown.to) + 1)}`];
  // Not read out for every day the pointer passes over, only once it's there.
  const [said, setSaid] = useState(stretch + note);
  if (said !== stretch + note && !draft?.passing) setSaid(stretch + note);

  return (
    <div ref={useMergedRefs(root, ref)} className={cn("max-w-full min-w-0", show === 2 ? "w-[36.5rem] touch:w-[40rem]" : "w-[17.5rem] touch:w-[19.25rem]", className)} {...props}>
      {listed && (
        <div className="-mx-3 mb-3 border-b border-line">
          <div className="bisel-presets relative isolate flex min-w-0 fade-x gap-0.5 overflow-x-auto px-3 pb-3 [scrollbar-width:none]">
            {named && <Glide watch={named} className="-z-1 rounded-control bg-accent-soft" />}
            {listed.map((preset) => (
              <button
                key={preset.label}
                type="button"
                aria-pressed={preset.label === named}
                data-selected={preset.label === named || undefined}
                disabled={!preset.range}
                onClick={() => preset.range && choose(preset.range)}
                className={cn("focus-ring-inset flex h-8 shrink-0 cursor-pointer items-center rounded-control px-3 text-small whitespace-nowrap transition-colors duration-(--bisel-duration-press) active:duration-0 disabled:cursor-not-allowed touch:h-11", preset.label === named ? "font-medium text-accent-ink" : "text-ink-2 hover:bg-surface-3 hover:text-ink active:bg-line")}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="relative flow-root" onKeyDown={onKeyDown} onPointerDown={onPointerDown} onPointerMove={onPointerMove}>
        <div className="pointer-events-none absolute inset-x-0 top-0 z-1 flex justify-between">
          <Turn way={-1} label={t.previousMonth} end={index <= limits.min} onTurn={() => setFirst(index - 1)} />
          <Turn way={1} label={t.nextMonth} end={index + show - 1 >= limits.max} onTurn={() => setFirst(index + 1)} />
        </div>
        <Pager index={index} onIndexChange={setFirst} show={show} gap={24} room={4} min={limits.min} max={limits.max}>
          {(which) => (
            <div role="grid" aria-multiselectable aria-label={formatDate(monthStart(which), locale, { month: "long", year: "numeric" })}>
              <p aria-hidden className="flex h-control-sm items-center justify-center text-body font-semibold text-ink tabular-nums"><span className="block first-letter:uppercase">{formatDate(monthStart(which), locale, { month: "long", year: "numeric" })}</span></p>
              <Weekdays starts={starts} />
              <Days
                index={which}
                starts={starts}
                at={stop}
                outside={false}
                isOff={isOff}
                selected={(day) => Boolean(shown && day >= shown.from && day <= shown.to)}
                face={(day) => (draft ? (day === draft.anchor ? "chosen" : day === draft.at ? "open" : "plain") : day === range?.from || day === range?.to ? "chosen" : "plain")}
                onPick={pick}
                behind={(week) => <Band week={week} index={which} range={shown} open={Boolean(draft)} />}
              >
                {shown && [shown.from, shown.to].map((day, end) => <DayMark key={end} day={day} index={which} starts={starts} outside={false} open={draft !== null && day === draft.at && day !== draft.anchor} live={draft !== null} />)}
              </Days>
            </div>
          )}
        </Pager>
        <p aria-hidden className="min-h-5 pt-2.5 text-center text-small text-ink-3 tabular-nums"><span className="font-medium text-ink">{stretch}</span>{note}</p>
        <p role="status" className="sr-only">{said}</p>
      </div>
    </div>
  );
}

export type DateRangeInputProps = Omit<ComponentProps<"div">, "defaultValue" | "children" | "ref"> & {
  value?: DateRange | null;
  defaultValue?: DateRange | null;
  /** With both dates, or null when either is taken away. */
  onValueChange?: (range: DateRange | null) => void;
  /** What the two dates are, for screen readers, when there's no Field around it. */
  label?: string;
  /** Names of the two form fields. With one name, from the Field or here, they end in -from and -to. */
  names?: [string, string];
  name?: string;
  size?: ButtonSize;
  required?: boolean;
  disabled?: boolean;
  /** Of the first of its two fields, for a label of your own. */
  id?: string;
  /** To the first of its two fields, to move the focus there. */
  ref?: Ref<HTMLInputElement>;
} & RangeOptions;

const heights: Record<ButtonSize, string> = { sm: "h-control-sm", md: "h-control-md", lg: "h-control-lg" };

const dateRangeInputWords = { dateClosed: say.dateClosed, dateFrom: say.dateFrom, dateLetters: say.dateLetters, dateUntil: say.dateUntil, from: say.from, invalidDate: say.invalidDate, openDate: say.openDate, rangeBackwards: say.rangeBackwards, required: say.required, to: say.to };

/** Two dates in one field, typed in the reader's own order or picked from the months. The form gets each as YYYY-MM-DD. */
export function DateRangeInput({ value, defaultValue, onValueChange, label, names, name, size = "md", required, disabled, id, ref, onBlur, className, presets, month, min, max, maxDays, isDisabled, weekStartsOn, months, "aria-describedby": describedBy, "aria-invalid": invalid, ...props }: DateRangeInputProps) {
  const { locale } = useSettings();
  const t = useWords(dateRangeInputWords);
  const calendar = { presets, month, min, max, maxDays, isDisabled, weekStartsOn, months };
  const field = useField({ id, name, "aria-describedby": describedBy, "aria-invalid": invalid });
  const { "aria-label": called, "aria-labelledby": labelledBy } = useFieldGroup({ "aria-label": props["aria-label"] ?? label, "aria-labelledby": props["aria-labelledby"] });
  const [own, setOwn] = useState(defaultValue ?? null);
  const range = value === undefined ? own : value;
  const [shown, setShown] = useState({ range, locale });
  const show = (): [string, string] => [range ? typedDate(range.from, locale) : "", range ? typedDate(range.to, locale) : ""];
  const [texts, setTexts] = useState(show);
  if (shown.range?.from !== range?.from || shown.range?.to !== range?.to || shown.locale !== locale) {
    setShown({ range, locale });
    setTexts([rewriteDate(texts[0], range?.from ?? null, shown.range?.from ?? null, locale, shown.locale), rewriteDate(texts[1], range?.to ?? null, shown.range?.to ?? null, locale, shown.locale)]);
  }
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);
  const inputs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)];
  const refs = [useMergedRefs(inputs[0], ref), inputs[1]];
  const panelId = useId();
  const close = () => {
    setOpen(false);
    inputs[0].current?.focus({ preventScroll: true });
  };
  const panel = useFloating({ open, anchor: () => anchor.current, onDismiss: (reason) => (reason === "escape" ? close() : setOpen(false)) });

  const problem = (day: DateString | null) => dateProblem(day, { min, max, isDisabled }, locale, t);
  const allowed = (day: DateString | null): day is DateString => !problem(day);
  const read = (both: [string, string]): DateRange | null => {
    const [from, to] = both.map((text) => parseDate(text, locale));
    return allowed(from) && allowed(to) && from <= to && !(maxDays && daysBetween(from, to) >= maxDays) ? { from, to } : null;
  };
  const dates = texts.map((text) => parseDate(text, locale));
  const problems = texts.map((text, end) => {
    if (!text.trim()) return texts[1 - end].trim() ? t.required : "";
    return problem(dates[end]) || (end === 1 && dates[0] && dates[1] && dates[1] < dates[0] ? t.rangeBackwards : "");
  });
  useEffect(() => {
    inputs.forEach((input, end) => input.current?.setCustomValidity(problems[end]));
  });
  const commit = (next: DateRange | null) => {
    if (next?.from === range?.from && next?.to === range?.to) return;
    setOwn(next);
    onValueChange?.(next);
  };
  useFormReset(inputs[0], () => {
    setTexts(show());
    // Dates that the page keeps are the page's to put back, unless it says what to.
    if (value === undefined || defaultValue !== undefined) commit(defaultValue ?? null);
  });
  const type = (end: 0 | 1, typed: string) => {
    const next = maskDate(typed, texts[end], locale);
    const both: [string, string] = end ? [texts[0], next] : [next, texts[1]];
    setTexts(both);
    if (!both[0].trim() && !both[1].trim()) return commit(null);
    // Two digits of a year may be the start of four: those wait for the blur.
    if (!/\d{4}/.test(next)) return;
    if (read(both)) commit(read(both));
    if (end === 0 && !texts[1] && next.length > texts[0].length && allowed(parseDate(next, locale))) inputs[1].current?.focus();
  };
  const [fromName, toName] = names ?? (field.name ? [`${field.name}-from`, `${field.name}-to`] : []);

  const ids = [field.id ?? `${panelId}-from`, `${panelId}-to`];
  const words = [t.from, t.to];

  const box = (end: 0 | 1) => (
    <input
      ref={refs[end]}
      id={ids[end]}
      data-field={field.name}
      // Named by both: "Closed from", "Closed to". With neither, the first is left for a label of the page's.
      aria-label={called ? `${called}: ${words[end]}` : labelledBy || end ? words[end] : undefined}
      aria-labelledby={labelledBy && `${labelledBy} ${ids[end]}`}
      aria-describedby={field["aria-describedby"]}
      aria-invalid={field["aria-invalid"]}
      inputMode="numeric"
      autoComplete="off"
      required={required}
      disabled={disabled}
      placeholder={dateShape(locale, t.dateLetters)}
      value={texts[end]}
      onChange={(event) => type(end, event.target.value)}
      onBlur={() => {
        const date = parseDate(texts[end], locale);
        if (!allowed(date)) return;
        const both: [string, string] = end ? [texts[0], typedDate(date, locale)] : [typedDate(date, locale), texts[1]];
        setTexts(both);
        if (read(both)) commit(read(both));
      }}
      onKeyDown={(event) => {
        if (event.key !== "ArrowDown") return;
        event.preventDefault();
        setOpen(true);
      }}
      className="bisel-input h-full w-full min-w-0 flex-1 bg-transparent text-inherit tabular-nums outline-none placeholder:text-ink-3 disabled:cursor-not-allowed"
    />
  );

  return (
    <div ref={anchor} role={called || labelledBy ? "group" : undefined} {...props} aria-label={called} aria-labelledby={labelledBy} onBlur={both(onBlur, (event) => tabbedOut(event) && setOpen(false))} className={cn("relative min-w-0", className)}>
      <div
        onPointerDown={(event) => {
          if ((event.target as Element).closest("button, input")) return;
          event.preventDefault();
          inputs[0].current?.focus();
        }}
        className={cn("field-control flex w-full min-w-0 cursor-text items-center gap-1.5 rounded-control ps-3.5 pe-2 max-[22rem]:gap-0.5 max-[22rem]:ps-2.5 max-[22rem]:pe-0", heights[size])}
      >
        {box(0)}
        <ArrowRight aria-hidden className="size-3.5 shrink-0 text-ink-3 rtl:-scale-x-100" />
        {box(1)}
        <QuietIconButton size="xs" label={t.openDate} disabled={disabled} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? panelId : undefined} onClick={() => setOpen(!open)}>
          <CalendarDays aria-hidden />
        </QuietIconButton>
      </div>
      {fromName && <input type="hidden" name={fromName} value={range?.from ?? ""} disabled={disabled} />}
      {toName && <input type="hidden" name={toName} value={range?.to ?? ""} disabled={disabled} />}
      <div ref={panel} id={panelId} popover="manual" role="dialog" aria-label={t.openDate} className="bisel-floating">
        {open && (
          <div className="floating-surface max-h-[inherit] max-w-[calc(100vw-1rem)] overflow-y-auto overscroll-contain rounded-card p-3">
            <RangeCalendar
              autoFocus
              {...calendar}
              value={range}
              onValueChange={(next) => {
                commit(next);
                inputs[0].current?.dispatchEvent(new Event("input", { bubbles: true }));
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
