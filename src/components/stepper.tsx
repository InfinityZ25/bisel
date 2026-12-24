"use client";

import { Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState, type ComponentProps, type PointerEvent } from "react";

import { cn } from "../lib/cn.js";
import { isOff } from "../lib/events.js";
import { holdCursor, still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { numberFormat } from "../lib/intl.js";
import { parseAmount } from "../lib/numbers.js";
import { useMergedRefs } from "../lib/refs.js";
import { createSpring, prefersReducedMotion, rubberband, type LiveSpring } from "../lib/spring.js";
import { between, snap } from "../lib/steps.js";

import type { ButtonSize } from "./button.js";
import { useField, useFormReset } from "./field.js";
import { Ticker } from "./motion.js";
import { useBisel } from "./provider.js";

const heights: Record<ButtonSize, string> = { sm: "h-control-sm text-small", md: "h-control-md text-body", lg: "h-control-lg text-title" };

export type NumberStepperProps = Omit<ComponentProps<"input">, "type" | "size" | "value" | "defaultValue" | "onChange" | "min" | "max" | "step"> & {
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Writes the figure with its unit: 2 → "2 nights". It's typed without it. */
  format?: (value: number) => string;
  size?: ButtonSize;
};

/**
 * A small number, a press at a time. Hold a button and it runs, faster the
 * longer you hold; drag the figure sideways to go further, or type it.
 */
export function NumberStepper({ value, defaultValue, onValueChange, min = 0, max = Infinity, step = 1, format, size = "md", name, disabled, onBlur, onFocus, onKeyDown, className, ref, ...props }: NumberStepperProps) {
  const { locale, t } = useBisel();
  const field = useField({ ...props, name, disabled });
  const [own, setOwn] = useState(defaultValue ?? between(0, min, max));
  const now = value ?? own;
  const decimals = (String(step).split(".")[1] ?? "").length;
  const plain = (each: number) => numberFormat(locale, { minimumFractionDigits: decimals, maximumFractionDigits: Math.max(decimals, 6), useGrouping: false }).format(each);
  const print = format ?? ((each: number) => numberFormat(locale, { minimumFractionDigits: decimals }).format(each));
  /** What's being typed; null while the figure is on show. */
  const [text, setText] = useState<string | null>(null);
  /** Whether that has been typed, and not yet counted. The focus going through isn't an answer. */
  const typed = useRef(false);
  const [scrubbing, setScrubbing] = useState(false);

  const input = useRef<HTMLInputElement>(null);
  const figure = useRef<HTMLSpanElement>(null);
  // Presses can come faster than renders.
  const newest = useRef(now);
  useIsomorphicLayoutEffect(() => {
    newest.current = now;
  });
  const set = (next: number) => {
    if (next === newest.current) return;
    newest.current = next;
    setOwn(next);
    onValueChange?.(next);
  };

  /** How far the figure is being pulled from its place. */
  const lean = useRef<LiveSpring>(null);
  useIsomorphicLayoutEffect(() => {
    const spring = createSpring(0, (x) => figure.current?.style.setProperty("--lean", x.toFixed(2)), 0.05);
    lean.current = spring;
    return () => spring.stop();
  }, []);
  /** At the end already: the figure strains that way and comes back. */
  const refuse = (way: 1 | -1) => {
    if (still()) figure.current?.animate([{ opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }], { duration: 260, easing: "ease" });
    else lean.current?.to(0, { velocity: way * 300, response: 0.3, damping: 0.55 });
  };
  const move = (way: 1 | -1, by = 1) => {
    const from = newest.current;
    // Running fast it goes by round numbers.
    const stride = step * by;
    const next = by === 1 ? from + way * step : way > 0 ? (Math.floor(from / stride + 1e-9) + 1) * stride : (Math.ceil(from / stride - 1e-9) - 1) * stride;
    const to = snap(next, min, max, step);
    if (to === from) refuse(way);
    else set(to);
    return to !== from;
  };
  /** What was typed, if it's a number, becomes the value. */
  const take = () => {
    const said = typed.current && text !== null ? parseAmount(text, locale) : null;
    if (said !== null) set(snap(said, min, max, step));
    typed.current = false;
    setText(null);
  };
  useFormReset(input, () => {
    typed.current = false;
    setText(null);
    // A value that the page keeps is the page's to put back, unless it says what to.
    set(defaultValue ?? (value === undefined ? between(0, min, max) : now));
  });

  const timer = useRef(0);
  const stepped = useRef(false);
  const stop = () => clearTimeout(timer.current);
  useEffect(() => stop, []);
  const button = (way: 1 | -1) => ({
    onPointerDown: (event: PointerEvent) => {
      if (event.button !== 0 || isOff(event.currentTarget)) return;
      stop();
      take();
      // A finger may be about to scroll: its step waits for the tap. A mouse gets its answer now.
      stepped.current = event.pointerType !== "touch";
      if (stepped.current && !move(way)) return;
      let count = 0;
      const again = () => {
        stepped.current = true;
        count += 1;
        const far = Number.isFinite(max) && Number.isFinite(min) ? (max - min) / step > 60 : true;
        if (move(way, count > 24 && far ? 10 : 1)) timer.current = window.setTimeout(again, Math.max(45, 130 * 0.92 ** count));
      };
      timer.current = window.setTimeout(again, 400);
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: () => {
      stop();
      stepped.current = false;
    },
    onClick: () => {
      if (!stepped.current) move(way);
      stepped.current = false;
    },
    // The focus stays where it was, and a long press on a phone opens nothing.
    onMouseDown: (event: React.MouseEvent) => event.preventDefault(),
    onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
  });

  const release = useRef<(() => void) | null>(null);
  useEffect(() => () => release.current?.(), []);
  const onPointerDown = (event: PointerEvent<HTMLSpanElement>) => {
    if (event.button !== 0 || isOff(input.current) || text !== null || release.current) return;
    const mirrored = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
    const start = event.clientX;
    const from = newest.current;
    const each = between((260 * step) / (max - min || 1), 4, 14);
    let caught = false;
    let letGoCursor: (() => void) | null = null;
    const onMove = (moved: globalThis.PointerEvent) => {
      if (moved.pointerId !== event.pointerId) return;
      const gone = moved.clientX - start;
      if (!caught) {
        if (Math.abs(gone) < 4) return;
        caught = true;
        setScrubbing(true);
        letGoCursor = holdCursor("ew-resize");
      }
      const wanted = from + (gone * mirrored * step) / each;
      set(snap(wanted, min, max, step));
      const past = ((wanted - between(wanted, min, max)) / step) * each;
      // The figure hints at the hand more than it follows it. It may still be coming back from the last time.
      const to = prefersReducedMotion() ? 0 : rubberband(past, 11, 0.4);
      if (to !== lean.current!.target || to !== lean.current!.value) lean.current!.to(to, { response: 0.08 });
    };
    const end = () => {
      release.current = null;
      setScrubbing(false);
      letGoCursor?.();
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onUp);
      lean.current!.to(0, { response: 0.3, damping: 0.6 });
    };
    const onUp = (up: globalThis.PointerEvent) => {
      if (up.pointerId !== event.pointerId) return;
      end();
      if (caught || up.type !== "pointerup") return;
      // Only pressed: it's to be typed.
      input.current?.focus();
      input.current?.select();
    };
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onUp);
    release.current = end;
  };

  const face = "press relative grid aspect-square h-full shrink-0 cursor-pointer place-items-center rounded-[max(0px,calc(var(--bisel-radius-control)-4px))] text-ink-2 select-none raised before:absolute before:-inset-1 hover:text-ink active:bg-surface-3 disabled:cursor-not-allowed disabled:text-ink-3/50 aria-disabled:cursor-not-allowed aria-disabled:text-ink-3/50 [&_svg]:size-4";
  return (
    <span className={cn("bisel-stepper field-control inline-flex w-fit max-w-full items-stretch rounded-control p-[3px]", heights[size], className)}>
      <button type="button" tabIndex={-1} aria-label={t.decrease} aria-disabled={now <= min || undefined} disabled={field.disabled} className={face} {...button(-1)}><Minus aria-hidden /></button>
      <span
        ref={figure}
        data-typing={text !== null || undefined}
        data-scrubbing={scrubbing || undefined}
        onPointerDown={onPointerDown}
        onMouseDown={(event) => text === null && event.preventDefault()}
        className="bisel-stepper-figure font-medium"
      >
        {/* As wide as its longest figure, so nothing moves when a digit is added. */}
        {[min, max].map((end, index) => Number.isFinite(end) && <span key={index} aria-hidden className="invisible">{print(end)}</span>)}
        <span aria-hidden className="bisel-stepper-face"><Ticker>{print(now)}</Ticker></span>
        <input
          ref={useMergedRefs(input, ref)}
          {...field}
          type="text"
          inputMode={decimals ? "decimal" : "numeric"}
          role="spinbutton"
          autoComplete="off"
          name=""
          data-field={field.name}
          aria-valuenow={now}
          aria-valuemin={Number.isFinite(min) ? min : undefined}
          aria-valuemax={Number.isFinite(max) ? max : undefined}
          aria-valuetext={format?.(now)}
          value={text ?? plain(now)}
          onFocus={(event) => {
            setText(plain(now));
            if (event.currentTarget.matches(":focus-visible")) event.currentTarget.select();
            onFocus?.(event);
          }}
          onChange={(event) => {
            setText(event.target.value);
            const said = parseAmount(event.target.value, locale);
            // Half-way through typing 15, the 1 may be too little to count.
            typed.current = said === null || snap(said, min, max, step) !== said;
            if (said !== null && !typed.current) set(said);
          }}
          onBlur={(event) => {
            take();
            onBlur?.(event);
          }}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            const to = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[event.key];
            const end = event.key === "Home" ? min : event.key === "End" ? max : null;
            if (event.key === "Enter") take();
            if (to === undefined && (end === null || !Number.isFinite(end))) return;
            event.preventDefault();
            const said = typed.current && text !== null ? parseAmount(text, locale) : null;
            const next = end ?? snap(between(said ?? newest.current, min, max) + to! * step, min, max, step);
            if (next === newest.current && to && !event.repeat) refuse(to > 0 ? 1 : -1);
            typed.current = false;
            set(next);
            setText(plain(next));
          }}
        />
      </span>
      <button type="button" tabIndex={-1} aria-label={t.increase} aria-disabled={now >= max || undefined} disabled={field.disabled} className={face} {...button(1)}><Plus aria-hidden /></button>
      {field.name && <input type="hidden" name={field.name} value={now} disabled={field.disabled} form={props.form} />}
    </span>
  );
}
