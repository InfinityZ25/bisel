"use client";

import { useId, useState, type ReactNode } from "react";

import { cn } from "../lib/cn.js";

import type { ButtonSize } from "./button.js";
import { rove, Thumb } from "./thumb.js";

export type SegmentedOption<T extends string = string> = {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
  /** Needed when the label is only an icon. */
  name?: string;
  disabled?: boolean;
};

export type SegmentedProps<T extends string = string> = {
  /** What is being chosen. */
  label: string;
  options: SegmentedOption<T>[];
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  size?: ButtonSize;
  /** As wide as its row, the segments sharing it. */
  full?: boolean;
  /** Adds the value to the form around it. */
  name?: string;
  className?: string;
};

const heights: Record<ButtonSize, string> = { sm: "h-control-sm text-caption [&_svg]:size-3.5", md: "h-control-md text-small [&_svg]:size-4", lg: "h-control-lg text-body [&_svg]:size-4.5" };

/** One of a few, seen side by side: a view, a period, a unit. Two to five short words. */
export function Segmented<T extends string>({ label, options, value, defaultValue, onValueChange, size = "md", full, name, className }: SegmentedProps<T>) {
  const id = useId();
  const [own, setOwn] = useState(defaultValue ?? options[0]?.value);
  const chosen = value ?? own;
  const choose = (next: T) => {
    setOwn(next);
    if (next !== chosen) onValueChange?.(next);
  };
  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={(event) => {
        const usable = options.filter((option) => !option.disabled);
        const next = rove(event.key, usable.findIndex((option) => option.value === chosen), usable.length);
        if (next === null) return;
        event.preventDefault();
        choose(usable[next].value);
        document.getElementById(`${id}-${usable[next].value}`)?.focus();
      }}
      className={cn("relative inline-flex max-w-full shrink-0 items-stretch rounded-control bg-surface-3 p-0.5 shadow-[inset_0_1px_2px_rgb(0_0_0/0.05)] forced-colors:border", heights[size], full && "flex w-full", className)}
    >
      <Thumb watch={chosen} className="raised rounded-[max(0px,calc(var(--bisel-radius-control)-2px))]" />
      {options.map((option) => {
        const on = option.value === chosen;
        return (
          <button
            key={option.value}
            id={`${id}-${option.value}`}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={option.name}
            disabled={option.disabled}
            tabIndex={on ? 0 : -1}
            onClick={() => choose(option.value)}
            className={cn(
              "focus-ring relative inline-flex min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-[max(0px,calc(var(--bisel-radius-control)-2px))] px-3 font-medium whitespace-nowrap transition-colors duration-(--bisel-duration-press) select-none disabled:cursor-not-allowed disabled:opacity-50",
              on ? "raised text-ink in-data-thumb:border-0 in-data-thumb:bg-transparent in-data-thumb:bg-none in-data-thumb:shadow-none" : "text-ink-2 hover:text-ink",
              full && "flex-1",
            )}
          >
            {option.icon}
            {typeof option.label === "string" ? <span className="truncate">{option.label}</span> : option.label}
          </button>
        );
      })}
      {name && <input type="hidden" name={name} value={chosen} />}
    </div>
  );
}
