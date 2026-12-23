"use client";

import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { mergeRefs } from "../lib/refs.js";

import { labelClass, useField } from "./field.js";

type Labelled = {
  /** Beside the control, and part of what can be pressed. Without one, pass aria-label. */
  label?: ReactNode;
  description?: ReactNode;
};

function Choice({ label, description, disabled, end = false, className, children }: Labelled & { disabled?: boolean; end?: boolean; className?: string; children: ReactNode }) {
  return (
    <label className={cn("flex min-w-0 items-start gap-2.5 text-body touch:min-h-11 touch:items-center", disabled ? "cursor-not-allowed" : "cursor-pointer", end && "justify-between gap-4", className)}>
      {!end && <span className="flex h-[1.375rem] shrink-0 items-center">{children}</span>}
      <span className={cn("min-w-0", disabled && "opacity-60")}>
        <span className="block text-ink">{label}</span>
        {description && <span className="block text-caption text-ink-3">{description}</span>}
      </span>
      {end && <span className="flex h-[1.375rem] shrink-0 items-center">{children}</span>}
    </label>
  );
}

export type CheckboxProps = Omit<ComponentProps<"input">, "type" | "size" | "children"> & Labelled & {
  /** Some, but not all, of what it stands for. */
  indeterminate?: boolean;
  onCheckedChange?: (checked: boolean) => void;
};

/** Yes or no, applied with the rest of the form. For something that takes effect at once, use Switch. */
export function Checkbox({ label, description, indeterminate = false, onCheckedChange, onChange, className, ref, ...props }: CheckboxProps) {
  const input = useRef<HTMLInputElement>(null);
  const control = useField(props);
  useEffect(() => {
    if (input.current) input.current.indeterminate = indeterminate;
  }, [indeterminate, props.checked]);
  const box = (
    <input
      ref={mergeRefs(input, ref)}
      type="checkbox"
      onChange={(event) => {
        onChange?.(event);
        onCheckedChange?.(event.target.checked);
      }}
      className={cn("bisel-check", !label && className)}
      {...control}
    />
  );
  return label ? <Choice label={label} description={description} disabled={props.disabled} className={className}>{box}</Choice> : box;
}

export type SwitchProps = Omit<ComponentProps<"input">, "type" | "size" | "children"> & Labelled & {
  onCheckedChange?: (checked: boolean) => void;
  /** Puts the switch at the end of the row, as in a list of settings. */
  end?: boolean;
};

/** On or off, at once: there is no Save to press after it. */
export function Switch({ label, description, end, onCheckedChange, onChange, className, ...props }: SwitchProps) {
  const control = useField(props);
  const toggle = (
    <input
      type="checkbox"
      role="switch"
      onChange={(event) => {
        onChange?.(event);
        onCheckedChange?.(event.target.checked);
      }}
      className={cn("bisel-switch", !label && className)}
      {...control}
    />
  );
  return label ? <Choice label={label} description={description} disabled={props.disabled} end={end} className={className}>{toggle}</Choice> : toggle;
}

export type RadioOption<T extends string = string> = { value: T; label: ReactNode; description?: ReactNode; icon?: ReactNode; disabled?: boolean };

export type RadioGroupProps<T extends string = string> = {
  label: ReactNode;
  options: RadioOption<T>[];
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  name?: string;
  /** "cards" gives each choice a surface of its own, for the ones worth reading. */
  variant?: "list" | "cards";
  hint?: ReactNode;
  required?: boolean;
  className?: string;
};

/** One of a few, all of them visible. */
export function RadioGroup<T extends string>({ label, options, value, defaultValue, onValueChange, name, variant = "list", hint, required, className }: RadioGroupProps<T>) {
  const id = useId();
  const [own, setOwn] = useState(defaultValue);
  const chosen = value ?? own;
  const radio = (option: RadioOption<T>) => (
    <input
      type="radio"
      name={name ?? id}
      value={option.value}
      checked={chosen === option.value}
      disabled={option.disabled}
      required={required}
      onChange={() => {
        setOwn(option.value);
        onValueChange?.(option.value);
      }}
      className="bisel-check"
    />
  );
  return (
    <fieldset aria-describedby={hint ? `${id}-hint` : undefined} className={cn("min-w-0", className)}>
      <legend className={cn("mb-2", labelClass)}>{label}</legend>
      {hint && <p id={`${id}-hint`} className="-mt-1 mb-2.5 text-caption text-ink-3">{hint}</p>}
      <div className={variant === "cards" ? "grid gap-2 sm:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]" : "grid gap-2 touch:gap-0"}>
        {options.map((option) =>
          variant === "cards" ? (
            <label
              key={option.value}
              className={cn(
                "press-wide relative flex min-w-0 items-start gap-2.5 rounded-card p-3.5 lifted has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent [&_input]:outline-none!",
                option.disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                chosen === option.value ? "bg-accent-soft shadow-[0_0_0_1.5px_var(--bisel-accent)]" : "hover:bg-surface-2",
              )}
            >
              {option.icon && <span className={cn("mt-0.5 [&_svg]:size-4.5", chosen === option.value ? "text-accent-ink" : "text-ink-3")}>{option.icon}</span>}
              <span className="min-w-0 flex-1">
                <span className="block text-body font-medium text-ink">{option.label}</span>
                {option.description && <span className="mt-0.5 block text-caption text-ink-2">{option.description}</span>}
              </span>
              {radio(option)}
            </label>
          ) : (
            <Choice key={option.value} label={option.label} description={option.description} disabled={option.disabled}>{radio(option)}</Choice>
          ),
        )}
      </div>
    </fieldset>
  );
}

export type SliderProps = Omit<ComponentProps<"input">, "type" | "value" | "defaultValue" | "onChange"> & {
  value?: number;
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  onValueChange?: (value: number) => void;
  /** Reads the value aloud with its unit: 40 → "40 %". */
  format?: (value: number) => string;
};

/** A number where the feel matters more than the figure. Pair it with the figure all the same. */
export function Slider({ value, defaultValue, min = 0, max = 100, step = 1, onValueChange, format, className, style, ...props }: SliderProps) {
  const [own, setOwn] = useState(defaultValue ?? min);
  const now = value ?? own;
  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={now}
      aria-valuetext={format?.(now)}
      onChange={(event) => {
        const next = Number(event.target.value);
        setOwn(next);
        onValueChange?.(next);
      }}
      className={cn("bisel-slider", className)}
      style={{ "--fill": `calc(0.625rem + (100% - 1.25rem) * ${(now - min) / (max - min || 1)})`, ...style } as React.CSSProperties}
      {...useField(props)}
    />
  );
}
