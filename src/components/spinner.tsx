import type { ComponentProps } from "react";

import { cn } from "../lib/cn.js";

export type SpinnerProps = Omit<ComponentProps<"svg">, "children"> & {
  /** What is being waited for. Leave it out when text beside it already says so. */
  label?: string;
};

/** Work in progress, sized by its text. It turns fast: the same wait feels shorter. */
export function Spinner({ label, className, ...props }: SpinnerProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={cn("bisel-spinner size-4 shrink-0", className)} {...props}>
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.75" opacity="0.2" />
      <path d="M8 1.75A6.25 6.25 0 0 1 14.25 8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}
