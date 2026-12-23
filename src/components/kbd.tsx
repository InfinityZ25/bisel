import type { ComponentProps } from "react";

import { cn } from "../lib/cn.js";

export type KbdProps = ComponentProps<"kbd">;

/** A key, or a combination, that does what the thing beside it does. */
export function Kbd({ className, ...props }: KbdProps) {
  return <kbd className={cn("inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-mark border border-line-strong bg-surface-2 px-1 font-sans text-micro font-medium text-ink-3 shadow-[0_1px_0_var(--bisel-line-strong)]", className)} {...props} />;
}
