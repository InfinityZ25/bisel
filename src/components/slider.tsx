"use client";

import { useEffect, useMemo, useRef, useState, type ComponentProps, type PointerEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { holdCursor } from "../lib/flip.js";
import { keyboardInitiated } from "../lib/modality.js";
import { createSpring, prefersReducedMotion, rubberband, velocityTracker, type LiveSpring } from "../lib/spring.js";

import { useField } from "./field.js";
import { useBisel } from "./provider.js";

export type SliderMark = number | { value: number; label?: ReactNode };

type RailProps = {
  values: number[];
  min: number;
  max: number;
  step: number;
  /** Two thumbs stay at least this far apart. */
  gap?: number;
  origin?: number;
  marks?: SliderMark[];
  bubble?: boolean;
  track?: string;
  vertical?: boolean;
  fader?: boolean;
  disabled?: boolean;
  format?: (value: number) => string;
  onChange: (index: number, value: number) => void;
  onCommit?: () => void;
  className?: string;
  style?: React.CSSProperties;
  /** The native input of each thumb: names, form fields, descriptions. */
  inputs: (Omit<ComponentProps<"input">, "value" | "onChange" | "type"> & { "aria-label"?: string })[];
};

const between = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));

/** Rounded to the step, without the tail of a float. */
function snap(value: number, min: number, max: number, step: number) {
  const decimals = Math.max(...[step, min].map((each) => (String(each).split(".")[1] ?? "").length));
  return between(Number((min + Math.round((value - min) / step) * step).toFixed(decimals)), min, max);
}

/**
 * What every slider is made of. A hand moves the thumb exactly as it moves;
 * whatever else changes the value sends it there on a spring; the keyboard puts
 * it there at once. Native range inputs, out of sight, keep the focus, the keys
 * and the form.
 */
function Rail({ values, min, max, step, gap = 0, origin, marks, bubble = false, track, vertical = false, fader = false, disabled = false, format = String, onChange, onCommit, className, style, inputs }: RailProps) {
  const root = useRef<HTMLSpanElement>(null);
  const [held, setHeld] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const span = max - min || 1;
  const share = (value: number) => (between(value, min, max) - min) / span;
  const pair = values.length > 1;
  // Only the first render says where the thumbs are; after that their springs do.
  const [first] = useState(() => values.map(share));
  const latest = useRef({ values, onChange, onCommit, share });
  useIsomorphicLayoutEffect(() => {
    latest.current = { values, onChange, onCommit, share };
  });

  const springs = useRef<LiveSpring[]>([]);
  const holding = useRef<number | null>(null);
  const draw = (index: number, at: number) => {
    const element = root.current;
    if (!element) return;
    (element.querySelectorAll<HTMLElement>(".bisel-slider-thumb")[index] as HTMLElement | undefined)?.style.setProperty("--at", String(at));
    element.style.setProperty(pair && index === 0 ? "--low" : "--high", String(at));
  };
  useIsomorphicLayoutEffect(() => {
    springs.current = first.map((at, index) => createSpring(at, (value) => draw(index, value), 0.0005));
    const made = springs.current;
    return () => made.forEach((spring) => spring.stop());
  }, []);

  // Changed by anything but the hand on it, the value glides to its new place.
  const places = values.map(share).join();
  useIsomorphicLayoutEffect(() => {
    values.forEach((value, index) => {
      const spring = springs.current[index];
      if (!spring || holding.current === index || spring.target === share(value)) return;
      if (keyboardInitiated()) spring.jump(share(value));
      else spring.to(share(value), { response: 0.36 });
    });
  }, [places]);

  /** Tells the native input, so React, a form and a listener on it all hear of it the usual way. */
  const say = (index: number, value: number) => {
    const input = root.current?.querySelectorAll<HTMLInputElement>(".bisel-slider-input")[index];
    if (!input || Number(input.value) === value) return;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, String(value));
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };

  const release = useRef<(() => void) | null>(null);
  useEffect(() => () => release.current?.(), []);

  const onPointerDown = (event: PointerEvent<HTMLSpanElement>) => {
    const element = root.current;
    if (disabled || !element || event.button !== 0 || holding.current !== null) return;
    const box = element.getBoundingClientRect();
    const thumbs = [...element.querySelectorAll<HTMLElement>(".bisel-slider-thumb")];
    const cap = vertical ? thumbs[0].offsetHeight : thumbs[0].offsetWidth;
    const length = (vertical ? box.height : box.width) - cap;
    const mirrored = !vertical && getComputedStyle(element).direction === "rtl";
    /** Along the track, from 0 to 1, going on past both ends. */
    const along = (at: { clientX: number; clientY: number }) => (vertical ? box.bottom - at.clientY - cap / 2 : mirrored ? box.right - at.clientX - cap / 2 : at.clientX - box.left - cap / 2) / length;

    const pressed = along(event);
    const away = springs.current.map((spring) => Math.abs(spring.value - pressed));
    // Two thumbs in one place: the one that can still go that way.
    let index = pair && (away[1] < away[0] || (away[0] === away[1] && pressed > springs.current[1].value)) ? 1 : 0;
    const spring = springs.current[index];
    const onThumb = away[index] * length <= cap / 2 + 4;
    const low = index === 1 ? latest.current.share(latest.current.values[0] + gap) : 0;
    const high = pair && index === 0 ? latest.current.share(latest.current.values[1] - gap) : 1;
    const start = { x: event.clientX, y: event.clientY };
    const speed = velocityTracker();
    const coarse = (length * step) / span > 14;
    // Taken by the thumb, it keeps the distance it was taken at. Pressed elsewhere, the value is the finger's at once, and the thumb closes the distance while the finger goes on.
    const grip = onThumb ? spring.value - pressed : 0;
    let behind = 0;
    let approach: LiveSpring | null = null;
    let pointer = pressed;
    let caught = false;
    let letGoCursor: (() => void) | null = null;

    const lean = bubble && !vertical ? createSpring(0, (value) => element.style.setProperty("--lean", value.toFixed(2)), 0.05) : null;
    const pull = createSpring(0, (value) => {
      element.style.setProperty("--pull", String(Math.min(1, Math.abs(value) / 12)));
      element.style.setProperty("--from", value < 0 !== (vertical || mirrored) ? "100%" : "0%");
      thumbs[index].style.setProperty("--over", value.toFixed(2));
    }, 0.1);

    const follow = () => {
      const raw = pointer + grip;
      const inside = between(raw, low, high);
      const value = between(snap(min + inside * span, min, max, step), min + low * span, min + high * span);
      let at = inside;
      if (coarse) {
        // Near a step it holds on, and between two it lets go: the thumb is drawn to them.
        const from = latest.current.share(value);
        const off = (inside - from) / (step / span);
        at = from + Math.sign(off) * 0.5 * (2 * Math.abs(off)) ** 2.4 * (step / span);
      }
      spring.jump(at + behind);
      const past = (raw - inside) * length;
      if (!prefersReducedMotion() && (past !== 0 || pull.value !== 0)) pull.jump(rubberband(past, 60, 0.4));
      say(index, value);
    };
    const take = () => {
      caught = true;
      holding.current = index;
      setHeld(index);
      setFocused(null);
      letGoCursor = holdCursor("grabbing");
      element.querySelectorAll<HTMLInputElement>(".bisel-slider-input")[index]?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
      if (!onThumb && !prefersReducedMotion()) {
        behind = spring.value - between(pressed, low, high);
        approach = createSpring(behind, (value) => {
          behind = value;
          follow();
        }, 0.001);
        approach.to(0, { response: 0.26, velocity: spring.velocity });
      }
      follow();
    };
    const onMove = (moved: globalThis.PointerEvent) => {
      if (moved.pointerId !== event.pointerId) return;
      if (!caught) {
        // A finger on the track may be about to scroll the page. It is a slider's once it goes along it.
        const [on, across] = vertical ? [moved.clientY - start.y, moved.clientX - start.x] : [moved.clientX - start.x, moved.clientY - start.y];
        if (Math.abs(on) < 5 || Math.abs(on) < Math.abs(across)) return;
        take();
      }
      pointer = along(moved);
      speed.add(moved.timeStamp, moved.clientX);
      lean?.to(between(speed.velocity() / 90, -14, 14), { response: 0.2 });
      follow();
    };
    const end = (cancelled: boolean) => {
      approach?.stop();
      release.current = null;
      holding.current = null;
      setHeld(null);
      letGoCursor?.();
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onCancel);
      lean?.to(0, { response: 0.3, damping: 0.6 });
      pull.to(0, { response: 0.32, damping: 0.62 });
      if (cancelled && !caught) return;
      const rest = Number(element.querySelectorAll<HTMLInputElement>(".bisel-slider-input")[index]?.value);
      spring.to(latest.current.share(rest), { response: 0.24 });
      latest.current.onCommit?.();
    };
    const onUp = (up: globalThis.PointerEvent) => {
      if (up.pointerId !== event.pointerId) return;
      if (!caught) {
        // A tap on the track.
        take();
      }
      end(false);
    };
    const onCancel = (cancel: globalThis.PointerEvent) => cancel.pointerId === event.pointerId && end(true);
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onCancel);
    release.current = () => end(true);
    if (event.pointerType !== "touch" || onThumb) take();
  };

  const named = useMemo(() => marks?.map((mark) => (typeof mark === "number" ? { value: mark, label: undefined } : mark)), [marks]);
  const openEnd = pair || origin !== undefined;
  const lowest = pair ? first[0] : share(origin ?? min);
  return (
    <span
      ref={root}
      data-vertical={vertical || undefined}
      data-fader={fader || undefined}
      data-marked={(named && !vertical) || undefined}
      data-held={held !== null || undefined}
      data-disabled={disabled || undefined}
      onPointerDown={onPointerDown}
      // The press must not take the focus away again, nor start a selection.
      onMouseDown={(event) => event.preventDefault()}
      className={cn("bisel-slider", className)}
      style={{ "--low": lowest, "--high": first[first.length - 1], "--open": openEnd ? 1 : 0, ...(track ? { "--slider-track": track } : undefined), ...style } as React.CSSProperties}
    >
      {fader && <span aria-hidden className="bisel-slider-scale" />}
      <span aria-hidden className="bisel-slider-track">{!track && <span className="bisel-slider-fill" />}</span>
      {named && !vertical && (
        <span aria-hidden className="bisel-slider-marks">
          {named.map((mark) => <span key={mark.value} data-on={values.includes(mark.value) || undefined} className="bisel-slider-mark" style={{ "--mark": share(mark.value) } as React.CSSProperties}>{mark.label}</span>)}
        </span>
      )}
      {values.map((value, index) => (
        <input
          key={`input-${index}`}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          aria-orientation={vertical ? "vertical" : undefined}
          aria-valuetext={format === String ? undefined : format(value)}
          onChange={(event) => onChange(index, Number(event.target.value))}
          onKeyUp={(event) => event.key.match(/^(Arrow|Page|Home|End)/) && onCommit?.()}
          onFocus={(event) => setFocused(event.currentTarget.matches(":focus-visible") ? index : null)}
          onKeyDown={() => setFocused(index)}
          onBlur={() => setFocused(null)}
          className="bisel-slider-input"
          {...inputs[index]}
        />
      ))}
      {values.map((value, index) => (
        <span key={`thumb-${index}`} aria-hidden data-held={held === index || undefined} data-focus={(focused === index && held === null) || undefined} className="bisel-slider-thumb" style={{ "--at": first[index] } as React.CSSProperties}>
          {bubble && <span className="bisel-slider-bubble">{format(value)}</span>}
        </span>
      ))}
    </span>
  );
}

type Shared = {
  min?: number;
  max?: number;
  step?: number;
  /** Writes the value with its unit, for the bubble and for screen readers: 40 → "40 %". */
  format?: (value: number) => string;
  /** Shows the value over the thumb while it's held. */
  bubble?: boolean;
  /** Ticks under the track, with or without a word. */
  marks?: SliderMark[];
  /** Stands it up. Give it a height. */
  orientation?: "horizontal" | "vertical";
  disabled?: boolean;
};

export type SliderProps = Omit<ComponentProps<"input">, "type" | "value" | "defaultValue" | "onChange" | keyof Shared> & Shared & {
  value?: number;
  defaultValue?: number;
  /** On every step of the way. */
  onValueChange?: (value: number) => void;
  /** Once, when it's let go: the moment to save. */
  onValueCommit?: (value: number) => void;
  /** Where the fill starts, when it isn't the lowest value: 0 on a scale from -50 to 50. */
  origin?: number;
  /** Any CSS background for the track, in place of the fill: a range of colours, a waveform. */
  track?: string;
};

/**
 * A number where the feel matters more than the figure. Press anywhere on the
 * track and the thumb comes to your finger; past an end it gives a little.
 */
export function Slider({ value, defaultValue, min = 0, max = 100, step = 1, onValueChange, onValueCommit, format, bubble, marks, origin, track, orientation, disabled, className, style, ...props }: SliderProps) {
  const [own, setOwn] = useState(defaultValue ?? min);
  const now = value ?? own;
  const newest = useRef(now);
  const field = useField({ ...props, disabled });
  return (
    <Rail
      values={[now]}
      {...{ min, max, step, format, bubble, marks, origin, track, className, style }}
      vertical={orientation === "vertical"}
      disabled={field.disabled}
      onChange={(_, next) => {
        newest.current = next;
        setOwn(next);
        onValueChange?.(next);
      }}
      onCommit={() => onValueCommit?.(newest.current)}
      inputs={[field]}
    />
  );
}

export type RangeSliderProps = Shared & {
  /** What the range is of. Each thumb adds "from" or "to". */
  label: string;
  value?: [number, number];
  defaultValue?: [number, number];
  onValueChange?: (value: [number, number]) => void;
  onValueCommit?: (value: [number, number]) => void;
  /** The least there must be between the two. */
  gap?: number;
  /** Names of the two form fields. */
  names?: [string, string];
  /** What each thumb is called, when "from" and "to" won't do. */
  thumbLabels?: [string, string];
  track?: string;
  className?: string;
};

/** From one number to another: a price, a stretch of the day. The thumbs meet but never cross. */
export function RangeSlider({ label, value, defaultValue, min = 0, max = 100, step = 1, gap = 0, onValueChange, onValueCommit, names, thumbLabels, format, bubble, marks, orientation, disabled, track, className }: RangeSliderProps) {
  const { t } = useBisel();
  const [own, setOwn] = useState<[number, number]>(defaultValue ?? [min, max]);
  const now = value ?? own;
  const newest = useRef(now);
  useIsomorphicLayoutEffect(() => {
    newest.current = now;
  });
  const words = thumbLabels ?? [`${label}: ${t.from}`, `${label}: ${t.to}`];
  return (
    <Rail
      values={now}
      {...{ min, max, step, gap, format, bubble, marks, track, disabled, className }}
      vertical={orientation === "vertical"}
      onChange={(index, next) => {
        const [low, high] = newest.current;
        const pair: [number, number] = index === 0 ? [Math.min(next, high - gap), high] : [low, Math.max(next, low + gap)];
        newest.current = pair;
        setOwn(pair);
        onValueChange?.(pair);
      }}
      onCommit={() => onValueCommit?.(newest.current)}
      inputs={words.map((word, index) => ({ "aria-label": word, name: names?.[index] }))}
    />
  );
}

export type FaderProps = Omit<SliderProps, "orientation" | "marks" | "track">;

/** A slider from a mixing desk: tall, with a cap you can read across the room. Give it a height. */
export function Fader({ value, defaultValue, min = 0, max = 100, step = 1, onValueChange, onValueCommit, format, bubble, origin, disabled, className, style, ...props }: FaderProps) {
  const [own, setOwn] = useState(defaultValue ?? min);
  const now = value ?? own;
  const newest = useRef(now);
  const field = useField({ ...props, disabled });
  return (
    <Rail
      values={[now]}
      vertical
      fader
      {...{ min, max, step, format, bubble, origin, className, style }}
      disabled={field.disabled}
      onChange={(_, next) => {
        newest.current = next;
        setOwn(next);
        onValueChange?.(next);
      }}
      onCommit={() => onValueCommit?.(newest.current)}
      inputs={[field]}
    />
  );
}
