"use client";

import { useId, useRef, useState, type ComponentProps, type PointerEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { both, isOff } from "../lib/events.js";
import { holdCursor } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { Star } from "../lib/icons.js";
import { numberFormat } from "../lib/intl.js";
import { keyboardInitiated } from "../lib/modality.js";
import { focusByHand, followPress, useRelease } from "../lib/press.js";
import { useMergedRefs } from "../lib/refs.js";
import { createSpring, type LiveSpring } from "../lib/spring.js";
import { between, snap } from "../lib/steps.js";

import type { ButtonSize } from "./button.js";
import { useFieldGroup, useFormReset } from "./field.js";
import { useSettings, useWords } from "./provider.js";

export type RatingProps = Omit<ComponentProps<"div">, "children" | "defaultValue" | "onChange"> & {
  /** What is being rated. In a Field, whose label says so, it can be left out. */
  label?: string;
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  /** How many there are. */
  count?: number;
  /** 0.5 lets a half be given. */
  step?: 1 | 0.5;
  /** Any icon in place of the star. */
  icon?: ReactNode;
  size?: ButtonSize;
  /** Only shows it, to any fraction: an average. */
  readOnly?: boolean;
  /** Once given, it can't be taken back to nothing. */
  required?: boolean;
  name?: string;
  disabled?: boolean;
};

/** Where the light ends for a value, leaving out the space between two icons. */
const reach = (value: number) => {
  const whole = Math.floor(value + 1e-6);
  return `calc(${whole} * (var(--one) + var(--gap)) + ${Math.max(0, value - whole).toFixed(3)} * var(--one))`;
};

const ratingWords = { progress: say.progress };

/**
 * How good something was. The light runs to the icon under the pointer; press
 * to keep it, or slide along and let go. Sliding off the start takes it back.
 */
export function Rating({ label, value, defaultValue, onValueChange, count = 5, step = 1, icon = <Star />, size = "md", readOnly = false, required = false, name, disabled = false, className, style, ref, ...props }: RatingProps) {
  const { locale } = useSettings();
  const t = useWords(ratingWords);
  const id = useId();
  const { name: sent, onPointerDown, onPointerMove, onPointerLeave, onMouseDown, onFocus, onBlur, onKeyDown, ...group } = useFieldGroup({ ...props, name, "aria-label": props["aria-label"] ?? label });
  const [own, setOwn] = useState(defaultValue ?? 0);
  const now = between(value ?? own, 0, count);
  const [first] = useState(now);
  const [preview, setPreview] = useState<number | null>(null);
  const [pressed, setPressed] = useState(false);
  const [focused, setFocused] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const rootRef = useMergedRefs(root, ref);
  const spring = useRef<LiveSpring>(null);
  const shown = preview ?? now;

  useIsomorphicLayoutEffect(() => {
    const made = createSpring(first, (at) => root.current?.style.setProperty("--reach", reach(at)), 0.004);
    spring.current = made;
    return () => made.stop();
  }, []);
  useIsomorphicLayoutEffect(() => {
    if (!spring.current || spring.current.target === shown) return;
    if (keyboardInitiated()) spring.current.jump(shown);
    else spring.current.to(shown, { response: 0.24 });
  }, [shown]);

  const set = (next: number) => {
    if (next === now) return;
    setOwn(next);
    onValueChange?.(next);
  };
  useFormReset(root, () => {
    // A value that the page keeps is the page's to put back, unless it says what to.
    const back = between(defaultValue ?? (value === undefined ? 0 : now), 0, count);
    // The browser has just chosen the one it was first drawn with.
    root.current?.querySelectorAll("input").forEach((input) => void (input.checked = Number(input.value) === back));
    set(back);
  });
  const under = (clientX: number) => {
    const box = root.current!.getBoundingClientRect();
    const mirrored = getComputedStyle(root.current!).direction === "rtl";
    const along = (mirrored ? box.right - clientX : clientX - box.left) / box.width;
    if (along < -0.02 && !required) return 0;
    return between(snap(Math.ceil((along * count) / step) * step, 0, count, step), step, count);
  };

  const release = useRelease();
  const press = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || release.current || isOff(event.currentTarget)) return;
    let next = under(event.clientX);
    setPreview(next);
    setPressed(true);
    setFocused(false);
    const letGoCursor = holdCursor("pointer");
    const onMove = (moved: globalThis.PointerEvent) => {
      if (moved.pointerId === event.pointerId) setPreview((next = under(moved.clientX)));
    };
    const end = () => {
      release.current = null;
      setPressed(false);
      setPreview(null);
      letGoCursor();
      unfollow();
    };
    const onUp = (up: globalThis.PointerEvent) => {
      end();
      if (up.type !== "pointerup") return;
      set(next);
      const inputs = root.current?.querySelectorAll("input");
      focusByHand(inputs?.[Math.max(0, Math.round(next / step) - 1)]);
    };
    const unfollow = followPress(event, onMove, onUp);
    release.current = end;
  };

  const say = (each: number) => t.progress(...([each, count].map((part) => numberFormat(locale, { maximumFractionDigits: 1 }).format(part)) as unknown as [number, number]));
  const touched = pressed && preview ? Math.ceil(preview) - 1 : -1;
  const row = (kind: string) => (
    <span aria-hidden className={kind}>
      {Array.from({ length: count }, (_, index) => <span key={index} data-pressed={index === touched || undefined}>{icon}</span>)}
    </span>
  );
  const measures = { "--count": count, "--reach": reach(first), ...style } as React.CSSProperties;
  const face = (
    <>
      {row("bisel-rating-empty")}
      {row("bisel-rating-full")}
    </>
  );
  const called = group["aria-label"];
  /** Tab stops once, also before anything's given: a browser would stop at each. */
  const stop = Math.max(0, Math.round(now / step) - 1);
  if (readOnly) return <div {...props} ref={rootRef} role="img" aria-label={called ? `${called}: ${say(now)}` : say(now)} data-size={size} className={cn("bisel-rating", className)} style={measures}>{face}</div>;
  return (
    <div
      {...group}
      ref={rootRef}
      role="radiogroup"
      aria-required={required || undefined}
      data-size={size}
      data-disabled={disabled || undefined}
      data-focus={(focused && !pressed) || undefined}
      data-live
      onPointerDown={both(onPointerDown, press)}
      onPointerMove={both(onPointerMove, (event) => void (event.pointerType === "mouse" && !release.current && !isOff(event.currentTarget) && setPreview(under(event.clientX))))}
      onPointerLeave={both(onPointerLeave, () => void (!release.current && setPreview(null)))}
      onMouseDown={both(onMouseDown, (event) => event.preventDefault())}
      onFocus={both(onFocus, (event) => setFocused(keyboardInitiated() || event.target.matches(":focus-visible")))}
      onBlur={both(onBlur, () => setFocused(false))}
      onKeyDown={both(onKeyDown, (event) => {
        setFocused(true);
        if ((event.key === "Backspace" || event.key === "Delete") && !required) set(0);
        // Nothing given yet, or taken back: the first arrow gives the least.
        if (!now && event.key.startsWith("Arrow")) {
          event.preventDefault();
          set(step);
          root.current?.querySelector("input")?.focus();
        }
      })}
      className={cn("bisel-rating", className)}
      style={measures}
    >
      {face}
      {Array.from({ length: Math.round(count / step) }, (_, index) => {
        const each = (index + 1) * step;
        // With no name of its own it still needs one to be a group, but not one to send.
        return <input key={each} type="radio" name={sent ?? id} form={sent ? undefined : ""} value={each} checked={now === each} disabled={disabled} required={required} tabIndex={index === stop ? undefined : -1} aria-label={say(each)} onChange={() => set(each)} className="bisel-rating-input" />;
      })}
    </div>
  );
}
