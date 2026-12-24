"use client";

import { Star } from "lucide-react";
import { useEffect, useId, useRef, useState, type PointerEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { holdCursor } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { keyboardInitiated } from "../lib/modality.js";
import { createSpring, type LiveSpring } from "../lib/spring.js";
import { between, snap } from "../lib/steps.js";

import type { ButtonSize } from "./button.js";
import { useField } from "./field.js";
import { useBisel } from "./provider.js";

export type RatingProps = {
  /** What is being rated. */
  label: string;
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
  className?: string;
};

/** Where the light ends for a value, leaving out the space between two icons. */
const reach = (value: number) => {
  const whole = Math.floor(value + 1e-6);
  return `calc(${whole} * (var(--one) + var(--gap)) + ${Math.max(0, value - whole).toFixed(3)} * var(--one))`;
};

/**
 * How good something was. The light runs to the icon under the pointer; press
 * to keep it, or slide along and let go. Sliding off the start takes it back.
 */
export function Rating({ label, value, defaultValue = 0, onValueChange, count = 5, step = 1, icon = <Star />, size = "md", readOnly = false, required = false, name, disabled = false, className }: RatingProps) {
  const { t, locale } = useBisel();
  const id = useId();
  const field = useField<{ id?: string; name?: string; "aria-describedby"?: string; "aria-invalid"?: boolean | "true" | "false" | "grammar" | "spelling" }>({ name });
  const [own, setOwn] = useState(defaultValue);
  const now = between(value ?? own, 0, count);
  const [first] = useState(now);
  const [preview, setPreview] = useState<number | null>(null);
  const [pressed, setPressed] = useState(false);
  const [focused, setFocused] = useState(false);
  const root = useRef<HTMLDivElement>(null);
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
  const under = (clientX: number) => {
    const box = root.current!.getBoundingClientRect();
    const mirrored = getComputedStyle(root.current!).direction === "rtl";
    const along = (mirrored ? box.right - clientX : clientX - box.left) / box.width;
    if (along < -0.02 && !required) return 0;
    return between(snap(Math.ceil((along * count) / step) * step, 0, count, step), step, count);
  };

  const release = useRef<(() => void) | null>(null);
  useEffect(() => () => release.current?.(), []);
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || release.current) return;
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
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onUp);
    };
    const onUp = (up: globalThis.PointerEvent) => {
      if (up.pointerId !== event.pointerId) return;
      end();
      if (up.type !== "pointerup") return;
      set(next);
      const inputs = root.current?.querySelectorAll("input");
      inputs?.[Math.max(0, Math.round(next / step) - 1)]?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    };
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onUp);
    release.current = end;
  };

  const say = (each: number) => t.progress(...([each, count].map((part) => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(part)) as unknown as [number, number]));
  const touched = pressed && preview ? Math.ceil(preview) - 1 : -1;
  const row = (kind: string) => (
    <span aria-hidden className={kind}>
      {Array.from({ length: count }, (_, index) => <span key={index} data-pressed={index === touched || undefined}>{icon}</span>)}
    </span>
  );
  const style = { "--count": count, "--reach": reach(first) } as React.CSSProperties;
  const face = (
    <>
      {row("bisel-rating-empty")}
      {row("bisel-rating-full")}
    </>
  );
  if (readOnly) return <div ref={root} role="img" aria-label={`${label}: ${say(now)}`} data-size={size} className={cn("bisel-rating", className)} style={style}>{face}</div>;
  return (
    <div
      ref={root}
      role="radiogroup"
      aria-label={label}
      aria-describedby={field["aria-describedby"]}
      aria-invalid={field["aria-invalid"]}
      aria-required={required || undefined}
      data-size={size}
      data-disabled={disabled || undefined}
      data-focus={(focused && !pressed) || undefined}
      data-live
      onPointerDown={disabled ? undefined : onPointerDown}
      onPointerMove={(event) => !disabled && event.pointerType === "mouse" && !release.current && setPreview(under(event.clientX))}
      onPointerLeave={() => !release.current && setPreview(null)}
      onMouseDown={(event) => event.preventDefault()}
      onFocus={(event) => setFocused(keyboardInitiated() || event.target.matches(":focus-visible"))}
      onBlur={() => setFocused(false)}
      onKeyDown={(event) => {
        setFocused(true);
        if ((event.key === "Backspace" || event.key === "Delete") && !required) set(0);
        // Nothing given yet, or taken back: the first arrow gives the least.
        if (!now && event.key.startsWith("Arrow")) {
          event.preventDefault();
          set(step);
          root.current?.querySelector("input")?.focus();
        }
      }}
      className={cn("bisel-rating", className)}
      style={style}
    >
      {face}
      {Array.from({ length: Math.round(count / step) }, (_, index) => {
        const each = (index + 1) * step;
        return <input key={each} type="radio" id={index === 0 ? field.id : undefined} name={field.name ?? id} value={each} checked={now === each} disabled={disabled} required={required} aria-label={say(each)} onChange={() => set(each)} className="bisel-rating-input" />;
      })}
    </div>
  );
}
