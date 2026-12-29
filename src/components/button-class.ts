/* What a button looks like, apart from what it does: a page drawn on a server can ask for this, and not for a file that says "use client". */
import { cn } from "../lib/cn.js";

import type { ButtonSize, ButtonVariant } from "./button.js";

export const variants: Record<ButtonVariant | "quiet" | "on" | "grave", string> = {
  primary: "raised-fill text-on-accent hover:bg-accent-hover active:bg-accent-hover",
  secondary: "raised text-ink hover:bg-control-hover active:bg-surface-3",
  ghost: "text-ink-2 hover:bg-surface-3 hover:text-ink active:bg-line",
  danger: "raised text-bad hover:bg-bad-soft active:bg-bad-soft",
  // Bisel's own. Danger once it has been asked about.
  grave: "raised-fill text-on-accent [--raised-edge:color-mix(in_oklab,var(--bisel-bad-fill)_72%,black)] [--raised-fill:var(--bisel-bad-fill)] hover:brightness-110",
  // Secondary, saying less, for an icon alone or what could be on and isn't. And what is.
  quiet: "raised text-ink-2 hover:bg-control-hover hover:text-ink active:bg-surface-3",
  on: "bisel-pressed raised bg-accent-soft text-accent-ink [box-shadow:var(--bisel-pressed)] hover:bg-accent-soft active:bg-accent-soft",
};

export const sizes: Record<ButtonSize, string> = {
  sm: "h-control-sm gap-1.5 text-small [&_svg]:size-3.5",
  md: "h-control-md gap-1.5 text-body [&_svg]:size-4",
  lg: "h-control-lg gap-2 text-title [&_svg]:size-4.5",
};
const sides: Record<ButtonSize, string> = { sm: "px-3", md: "px-4", lg: "px-5" };

export const base = "press focus-ring relative inline-flex max-w-full shrink-0 cursor-pointer items-center justify-center font-medium whitespace-nowrap select-none disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed [&_svg]:shrink-0";

/** A button in a look that isn't one of the variants. */
export const dressed = (look: string, size: ButtonSize, className?: string) => cn(base, "rounded-control", look, sizes[size], sides[size], className);

/** The classes of a button, for the rare element that must look like one without being one. */
export function buttonClass(variant: ButtonVariant = "secondary", size: ButtonSize = "md", className?: string): string {
  return dressed(variants[variant], size, className);
}
