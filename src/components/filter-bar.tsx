"use client";

import { useId, useRef, type ComponentProps, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { X } from "../lib/icons.js";
import { keyboardInitiated } from "../lib/modality.js";
import { useMergedRefs } from "../lib/refs.js";

import { AutoSize, Rearrange } from "./motion.js";
import { useWords } from "./provider.js";

export type FilterBarProps = ComponentProps<"div"> & {
  /** A SearchInput, a FilterSelect or two, a few ToggleButtons. */
  children: ReactNode;
  /** Shows a way back to everything while something is narrowed. */
  active?: boolean;
  onClear?: () => void;
  /** At the end of the row: how many are left, an export. */
  aside?: ReactNode;
  /** Says what is being narrowed, for a page with more than one: "Jobs". */
  label?: string;
  className?: string;
};

const filterBarWords = { clearFilters: say.clearFilters };

/** What narrows the list below it, in one row that wraps. A filter that comes or goes opens its place or gives it up, and the others glide. */
export function FilterBar({ children, active = false, onClear, aside, label, className, ref, ...props }: FilterBarProps) {
  const t = useWords(filterBarWords);
  const root = useRef<HTMLDivElement>(null);
  const merged = useMergedRefs(root, ref);
  const clear = () => {
    // The button goes once there's nothing to clear, and shouldn't take the focus with it.
    if (keyboardInitiated()) root.current?.querySelector<HTMLElement>("input, select, button")?.focus();
    onClear?.();
  };
  return (
    <div ref={merged} role="search" aria-label={label} className={cn("min-w-0", className)} {...props}>
      {/* It clips while its height changes, so it reaches past the shadows and focus rings at its edges. */}
      <AutoSize className="-m-1.5">
        <Rearrange className="flex min-w-0 flex-wrap items-center gap-2 p-1.5">
          {children}
          {active && onClear && (
            <button type="button" onClick={clear} className="press focus-ring inline-flex h-control-md cursor-pointer items-center gap-1 rounded-control px-2.5 text-small font-medium whitespace-nowrap text-ink-3 enabled:hover:bg-surface-3 enabled:hover:text-ink disabled:cursor-not-allowed disabled:opacity-50">
              <X aria-hidden className="size-3.5" />
              {t.clearFilters}
            </button>
          )}
          {/* It holds on to the end of the row. Without a box of its own around it, there's nothing here to glide. */}
          {aside && <div className="contents"><div className="ms-auto flex min-h-control-md items-center gap-2 text-small text-ink-3">{aside}</div></div>}
        </Rearrange>
      </AutoSize>
    </div>
  );
}

export type FilterSelectProps<T extends string = string> = Omit<ComponentProps<"select">, "value" | "defaultValue" | "onChange" | "size" | "multiple" | "children"> & {
  /** What it narrows by. It stays in view beside the choice. */
  label: string;
  value: T | "";
  onValueChange: (value: T | "") => void;
  options: { value: T; label: string }[];
  /** The choice that narrows nothing. */
  all: string;
};

/** A filter that names itself: "Status: Quoted". The platform's own list opens from it. */
export function FilterSelect<T extends string>({ label, value, onValueChange, options, all, id: given, className, ...props }: FilterSelectProps<T>) {
  const own = useId();
  const id = given ?? own;
  const chosen = options.find((option) => option.value === value)?.label ?? all;
  const on = value !== "";
  return (
    <span className={cn("press relative inline-flex h-control-md max-w-full items-center gap-1.5 rounded-control ps-3.5 pe-8 text-small font-medium has-disabled:opacity-50 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus", on ? "bg-accent-soft text-accent-ink shadow-[inset_0_1px_2px_rgb(0_0_0/0.06),inset_0_0_0_1px_var(--bisel-accent)]" : "raised text-ink has-enabled:hover:bg-control-hover", className)}>
      <label htmlFor={id} className={cn("shrink-0", !on && "text-ink-3")}>{label}</label>
      <span aria-hidden className="truncate">{chosen}</span>
      <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className="lucide pointer-events-none absolute end-3 size-3.5 opacity-60"><path d="m6 9 6 6 6-6" /></svg>
      <select {...props} id={id} value={value} onChange={(event) => onValueChange(event.target.value as T | "")} className="absolute inset-0 size-full cursor-pointer appearance-none rounded-control text-field text-ink opacity-0 disabled:cursor-not-allowed [&>option]:bg-surface">
        <option value="">{all}</option>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </span>
  );
}
