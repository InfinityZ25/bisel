"use client";

import { useId, useMemo, useRef, useState, type ComponentProps, type PointerEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { both, isOff } from "../lib/events.js";
import { holdCursor } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { keyboardInitiated } from "../lib/modality.js";
import { focusByHand, followPress, useRelease } from "../lib/press.js";
import { useMergedRefs } from "../lib/refs.js";
import { createSpring, prefersReducedMotion, rubberband, unrubberband, velocityTracker, type LiveSpring } from "../lib/spring.js";
import { between, detent, snap, undetent } from "../lib/steps.js";

import { useField, useFieldGroup, useFormReset } from "./field.js";
import { useWords } from "./provider.js";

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
  bars?: readonly number[];
  /** Both ways from the middle, in place of the track. */
  wave?: boolean;
  vertical?: boolean;
  fader?: boolean;
  disabled?: boolean;
  format?: (value: number) => string;
  onChange: (index: number, value: number) => void;
  onCommit: () => void;
  /** The form around it has been reset. */
  onReset: () => void;
  /** Of the element around it all. */
  outer?: Omit<ComponentProps<"span">, "onChange" | "children">;
  className?: string;
  style?: React.CSSProperties;
  /** The native input of each thumb: names, form fields, descriptions. */
  inputs: Omit<ComponentProps<"input">, "value" | "onChange" | "type">[];
};

/** One line for all of them, each in the middle of its own stretch. */
const drawBars = (bars: readonly number[], wave: boolean) =>
  bars
    .map((bar, index) => {
      const tall = between(bar, 0, 1) * (wave ? 0.5 : 1);
      const foot = wave ? 0.5 + tall : 1;
      // Nothing there is nothing to see. In a song it's silence, which has a place too.
      if (!tall && !wave) return "";
      return `M${index + 0.5} ${((wave ? 0.5 : 1) - tall).toFixed(3)}V${foot.toFixed(3)}`;
    })
    .join("");

/** How far a thumb goes past its end, for a hand that is this far past it, in pixels. */
const GIVE = [22, 0.3] as const;

/**
 * What every slider is made of. A hand moves the thumb exactly as it moves;
 * whatever else changes the value sends it there on a spring; the keyboard puts
 * it there at once. Native range inputs, out of sight, keep the focus, the keys
 * and the form.
 */
function Rail({ values, min, max, step, gap = 0, origin, marks, bubble = false, track, bars, wave = false, vertical = false, fader = false, disabled = false, format = String, onChange, onCommit, onReset, outer, className, style, inputs }: RailProps) {
  const root = useRef<HTMLSpanElement>(null);
  const { ref, onPointerDown: onPress, onMouseDown, ...around } = outer ?? {};
  const rootRef = useMergedRefs(root, ref);
  const firstInput = useRef<HTMLInputElement>(null);
  const firstRef = useMergedRefs(firstInput, inputs[0].ref);
  useFormReset(firstInput, onReset);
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

  /** Where each thumb is along the track, from 0 to 1, and how many pixels past its end it's being pulled. */
  const springs = useRef<{ at: LiveSpring; pull: LiveSpring }[]>([]);
  /** How the bubble leans as it's carried along. */
  const lean = useRef<LiveSpring>(null);
  const holding = useRef<number | null>(null);
  /** Up, or to the left: towards the end where a box's own measure begins. */
  const backwards = useRef(vertical);
  const thumb = (index: number) => root.current?.querySelectorAll<HTMLElement>(".bisel-slider-thumb")[index];
  const draw = (index: number, at: number) => {
    thumb(index)?.style.setProperty("--at", String(at));
    root.current?.style.setProperty(pair && index === 0 ? "--low" : "--high", String(at));
  };
  /** Past an end, the track gives with the thumb. */
  const strain = (index: number, past: number) => {
    thumb(index)?.style.setProperty("--over", past.toFixed(2));
    const most = springs.current.reduce((most, { pull }) => (Math.abs(pull.value) > Math.abs(most) ? pull.value : most), 0);
    root.current?.style.setProperty("--pull", String(Math.min(1, Math.abs(most) / 12)));
    root.current?.style.setProperty("--from", most < 0 !== backwards.current ? "100%" : "0%");
  };
  useIsomorphicLayoutEffect(() => {
    springs.current = first.map((at, index) => ({ at: createSpring(at, (value) => draw(index, value), 0.0005), pull: createSpring(0, (past) => strain(index, past), 0.1) }));
    lean.current = createSpring(0, (degrees) => root.current?.style.setProperty("--lean", degrees.toFixed(2)), 0.05);
    const made = [...springs.current.flatMap(({ at, pull }) => [at, pull]), lean.current];
    return () => made.forEach((spring) => spring.stop());
  }, []);

  // Changed by anything but the hand on it, the value glides to its new place.
  const places = values.map(share).join();
  useIsomorphicLayoutEffect(() => {
    values.forEach((value, index) => {
      const spring = springs.current[index]?.at;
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

  const release = useRelease();

  const onPointerDown = (event: PointerEvent<HTMLSpanElement>) => {
    const element = root.current;
    if (!element || isOff(element) || event.button !== 0 || release.current) return;
    const box = element.getBoundingClientRect();
    const cap = vertical ? thumb(0)!.offsetHeight : thumb(0)!.offsetWidth;
    const length = (vertical ? box.height : box.width) - cap;
    const mirrored = !vertical && getComputedStyle(element).direction === "rtl";
    backwards.current = vertical || mirrored;
    /** Along the track, from 0 to 1, going on past both ends. */
    const along = (at: { clientX: number; clientY: number }) => (vertical ? box.bottom - at.clientY - cap / 2 : mirrored ? box.right - at.clientX - cap / 2 : at.clientX - box.left - cap / 2) / length;
    /** Where a thumb is on screen, whatever has it there. */
    const drawn = (index: number) => springs.current[index].at.value + springs.current[index].pull.value / length;

    const pressed = along(event);
    const away = springs.current.map((_, index) => Math.abs(drawn(index) - pressed));
    // Two thumbs in one place: the one that can still go that way.
    const index = pair && (away[1] < away[0] || (away[0] === away[1] && pressed > drawn(1))) ? 1 : 0;
    const { at: spring, pull } = springs.current[index];
    const onThumb = away[index] * length <= cap / 2 + 4;
    const low = index === 1 ? latest.current.share(latest.current.values[0] + gap) : 0;
    const high = pair && index === 0 ? latest.current.share(latest.current.values[1] - gap) : 1;
    const each = step / span;
    const coarse = length * each > 14;
    const valueAt = (place: number) => between(snap(min + place * span, min, max, step), min + low * span, min + high * span);
    /** What a hand at this place makes of the thumb. */
    const seat = (raw: number) => {
      const inside = between(raw, low, high);
      const value = valueAt(inside);
      const near = latest.current.share(value);
      return { value, at: coarse ? near + detent((inside - near) / each) * each : inside, past: prefersReducedMotion() ? 0 : rubberband((raw - inside) * length, ...GIVE) };
    };
    /** The other way: where the hand would be for the thumb to stand here. */
    const under = (place: number) => {
      const inside = between(place, low, high);
      if (place !== inside) return inside + unrubberband((place - inside) * length, ...GIVE) / length;
      const near = latest.current.share(valueAt(inside));
      return coarse ? near + undetent((inside - near) / each) * each : inside;
    };

    const start = { x: event.clientX, y: event.clientY };
    const speed = velocityTracker();
    // Taken by the thumb, it keeps the distance it was taken at. Pressed elsewhere, the value is the finger's at once, and the thumb closes the distance while the finger goes on.
    const grip = onThumb ? under(drawn(index)) - pressed : 0;
    // Caught on its way somewhere it stops, but that alone says nothing: it only takes a new value if it's dragged.
    const going = spring.value !== spring.target;
    let meant = !onThumb;
    let behind = 0;
    let approach: LiveSpring | null = null;
    let pointer = pressed;
    let caught = false;
    let letGoCursor: (() => void) | null = null;
    let stood: ReturnType<typeof setTimeout> | undefined;
    const stand = () => void lean.current!.to(0, { response: 0.3, damping: 0.6 });

    const follow = () => {
      const { value, at, past } = seat(pointer + grip);
      spring.jump(at + behind);
      if (past !== 0 || pull.value !== 0) pull.jump(past);
      if (meant) say(index, value);
    };
    const take = () => {
      caught = true;
      holding.current = index;
      setHeld(index);
      setFocused(null);
      letGoCursor = holdCursor("grabbing");
      focusByHand(element.querySelectorAll<HTMLInputElement>(".bisel-slider-input")[index]);
      if (!onThumb && !prefersReducedMotion()) {
        const { at, past } = seat(pointer);
        behind = drawn(index) - at - past / length;
        approach = createSpring(behind, (value) => {
          behind = value;
          follow();
        }, 0.001);
        approach.to(0, { response: 0.26, velocity: spring.velocity });
      }
      follow();
    };
    const onMove = (moved: globalThis.PointerEvent) => {
      const [x, y] = [moved.clientX - start.x, moved.clientY - start.y];
      if (!caught) {
        // A finger on the track may be about to scroll the page. It is a slider's once it goes along it.
        const [on, across] = vertical ? [y, x] : [x, y];
        if (Math.abs(on) < 5 || Math.abs(on) < Math.abs(across)) return;
        take();
      }
      pointer = along(moved);
      meant ||= !going || Math.hypot(x, y) >= 4;
      speed.add(moved.timeStamp, moved.clientX);
      if (bubble && !vertical) {
        lean.current!.to(between(speed.velocity() / 90, -14, 14), { response: 0.2 });
        // Held still, nothing more is heard from the hand.
        clearTimeout(stood);
        stood = setTimeout(stand, 80);
      }
      follow();
    };
    const end = () => {
      approach?.stop();
      clearTimeout(stood);
      release.current = null;
      holding.current = null;
      setHeld(null);
      letGoCursor?.();
      unfollow();
      if (!caught) return;
      stand();
      pull.to(0, { response: 0.32, damping: 0.62 });
      const rest = Number(element.querySelectorAll<HTMLInputElement>(".bisel-slider-input")[index]?.value);
      spring.to(latest.current.share(rest), { response: 0.24 });
      latest.current.onCommit();
    };
    const onUp = () => {
      // A tap on the track.
      if (!caught) take();
      end();
    };
    const unfollow = followPress(event, onMove, onUp, end);
    release.current = end;
    if (event.pointerType !== "touch" || onThumb) take();
  };

  const named = useMemo(() => marks?.map((mark) => (typeof mark === "number" ? { value: mark, label: undefined } : mark)), [marks]);
  const line = useMemo(() => (bars?.length && !vertical ? drawBars(bars, wave) : null), [bars, wave, vertical]);
  const openEnd = pair || origin !== undefined;
  const lowest = pair ? first[0] : share(origin ?? min);
  return (
    <span
      {...around}
      ref={rootRef}
      data-vertical={vertical || undefined}
      data-fader={fader || undefined}
      data-marked={(named && !vertical) || undefined}
      data-bars={line ? (wave ? "wave" : "stand") : undefined}
      data-held={held !== null || undefined}
      data-disabled={disabled || undefined}
      onPointerDown={both(onPress, onPointerDown)}
      // The press must not take the focus away again, nor start a selection.
      onMouseDown={both(onMouseDown, (event) => event.preventDefault())}
      className={cn("bisel-slider", className)}
      style={{ "--low": lowest, "--high": first[first.length - 1], "--open": openEnd ? 1 : 0, ...(track ? { "--slider-track": track } : undefined), ...style } as React.CSSProperties}
    >
      {fader && <span aria-hidden className="bisel-slider-scale" />}
      {line && [undefined, ""].map((lit) => (
        <span key={lit ?? "all"} aria-hidden data-lit={lit} className="bisel-slider-bars" style={{ "--count": bars!.length } as React.CSSProperties}>
          <svg viewBox={`0 0 ${bars!.length} 1`} preserveAspectRatio="none"><path d={line} vectorEffect="non-scaling-stroke" /></svg>
        </span>
      ))}
      <span aria-hidden className="bisel-slider-track">{!track && <span className="bisel-slider-fill" />}</span>
      {named && !vertical && (
        <span aria-hidden className="bisel-slider-marks">
          {named.map((mark) => <span key={mark.value} data-on={values.includes(mark.value) || undefined} className="bisel-slider-mark" style={{ "--mark": share(mark.value) } as React.CSSProperties}>{mark.label}</span>)}
        </span>
      )}
      {values.map((value, index) => {
        const { ref: _, onKeyUp, onKeyDown, onFocus, onBlur, ...input } = inputs[index];
        return (
          <input
            key={`input-${index}`}
            ref={index === 0 ? firstRef : undefined}
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            disabled={disabled}
            aria-orientation={vertical ? "vertical" : undefined}
            aria-valuetext={format === String ? undefined : format(value)}
            onChange={(event) => onChange(index, Number(event.target.value))}
            onKeyUp={both(onKeyUp, (event) => void (/^(Arrow|Page|Home|End)/.test(event.key) && onCommit()))}
            onFocus={both(onFocus, (event) => setFocused(event.currentTarget.matches(":focus-visible") ? index : null))}
            onKeyDown={both(onKeyDown, () => setFocused(index))}
            onBlur={both(onBlur, () => setFocused(null))}
            className="bisel-slider-input"
            {...input}
          />
        );
      })}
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
  /** What there is along the way, each from 0 to 1, standing on the track: how many there are at each price. About one for every 6 pixels. They're as tall as --bars says, 3rem. Not on one that stands up. */
  bars?: readonly number[];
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
  /** Any CSS background for the track, in place of the fill: a range of colours. */
  track?: string;
  /** How loud it is along the way, each from 0 to 1: a song to find your place in. It's drawn in place of the track. About one for every 5 pixels. */
  wave?: readonly number[];
};

/** One number, kept here or by the page. */
function useOne({ value, defaultValue, min = 0, onValueChange, onValueCommit }: SliderProps) {
  const [own, setOwn] = useState(defaultValue ?? min);
  const now = value ?? own;
  const newest = useRef(now);
  useIsomorphicLayoutEffect(() => {
    newest.current = now;
  }, [now]);
  const change = (next: number) => {
    newest.current = next;
    setOwn(next);
    onValueChange?.(next);
  };
  return {
    values: [now],
    onChange: (_: number, next: number) => change(next),
    onCommit: () => onValueCommit?.(newest.current),
    onReset: () => {
      // A value that the page keeps is the page's to put back, unless it says what to.
      const first = defaultValue ?? (value === undefined ? min : now);
      if (first !== now) change(first);
    },
  };
}

/**
 * A number where the feel matters more than the figure. Press anywhere on the
 * track and the thumb comes to your finger; past an end it gives a little.
 */
export function Slider({ value, defaultValue, min = 0, max = 100, step = 1, onValueChange, onValueCommit, format, bubble, marks, bars, wave, origin, track, orientation, disabled, className, style, ...props }: SliderProps) {
  const one = useOne({ value, defaultValue, min, onValueChange, onValueCommit });
  const field = useField({ ...props, disabled });
  return <Rail {...one} {...{ min, max, step, format, bubble, marks, origin, track, className, style }} bars={wave ?? bars} wave={wave !== undefined} vertical={orientation === "vertical"} disabled={field.disabled} inputs={[field]} />;
}

export type RangeSliderProps = Omit<ComponentProps<"span">, "children" | "defaultValue" | "onChange" | keyof Shared> & Shared & {
  /** What the range is of. Each thumb adds "from" or "to". In a Field, whose label says so, it can be left out. */
  label?: string;
  value?: [number, number];
  defaultValue?: [number, number];
  onValueChange?: (value: [number, number]) => void;
  onValueCommit?: (value: [number, number]) => void;
  /** The least there must be between the two. */
  gap?: number;
  /** Names of the two form fields. With one name, from the Field or here, they end in -from and -to. */
  names?: [string, string];
  name?: string;
  /** What each thumb is called, when "from" and "to" won't do. */
  thumbLabels?: [string, string];
  track?: string;
};

const rangeSliderWords = { from: say.from, to: say.to };

/** From one number to another: a price, a stretch of the day. The thumbs meet but never cross. */
export function RangeSlider({ label, value, defaultValue, min = 0, max = 100, step = 1, gap = 0, onValueChange, onValueCommit, names, name, thumbLabels, format, bubble, marks, bars, orientation, disabled, track, className, style, ...props }: RangeSliderProps) {
  const t = useWords(rangeSliderWords);
  const { name: sent, "aria-invalid": invalid, ...group } = useFieldGroup({ ...props, name, "aria-label": props["aria-label"] ?? label });
  const [own, setOwn] = useState<[number, number]>(defaultValue ?? [min, max]);
  const now = value ?? own;
  const newest = useRef(now);
  useIsomorphicLayoutEffect(() => {
    newest.current = now;
  });
  const change = (next: [number, number]) => {
    newest.current = next;
    setOwn(next);
    onValueChange?.(next);
  };
  const id = useId();
  const [called, labelledBy] = [group["aria-label"], group["aria-labelledby"]];
  const words = thumbLabels ?? [t.from, t.to].map((end) => (called ? `${called}: ${end}` : end));
  const [from, to] = names ?? (sent ? [`${sent}-from`, `${sent}-to`] : []);
  return (
    <Rail
      values={now}
      {...{ min, max, step, gap, format, bubble, marks, bars, track, disabled, className, style }}
      vertical={orientation === "vertical"}
      onChange={(index, next) => {
        const [low, high] = newest.current;
        change(index === 0 ? [Math.min(next, high - gap), high] : [low, Math.max(next, low + gap)]);
      }}
      onCommit={() => onValueCommit?.(newest.current)}
      onReset={() => {
        const first = defaultValue ?? (value ? now : [min, max]);
        if (first[0] !== now[0] || first[1] !== now[1]) change(first);
      }}
      outer={{ role: "group", ...group }}
      // Named by a label elsewhere, each adds its own word to it.
      inputs={[from, to].map((each, index) => ({ id: `${id}-${index}`, "aria-label": words[index], "aria-labelledby": labelledBy && `${labelledBy} ${id}-${index}`, "aria-invalid": invalid, name: each, "data-field": sent }))}
    />
  );
}

export type FaderProps = Omit<SliderProps, "orientation" | "marks" | "bars" | "track" | "wave">;

/** A slider from a mixing desk: tall, with a cap you can read across the room. It has a height of its own; "h-full" takes that of what it stands in. */
export function Fader({ value, defaultValue, min = 0, max = 100, step = 1, onValueChange, onValueCommit, format, bubble, origin, disabled, className, style, ...props }: FaderProps) {
  const one = useOne({ value, defaultValue, min, onValueChange, onValueCommit });
  const field = useField({ ...props, disabled });
  return <Rail {...one} vertical fader {...{ min, max, step, format, bubble, origin, className, style }} disabled={field.disabled} inputs={[field]} />;
}
