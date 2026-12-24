"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { both } from "../lib/events.js";
import { still } from "../lib/flip.js";
import { useMergedRefs } from "../lib/refs.js";

import { Face, iconSide } from "./face.js";
import { useBisel } from "./provider.js";
import { TipBubble } from "./tooltip.js";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const variants: Record<ButtonVariant, string> = {
  primary: "raised-fill text-on-accent hover:bg-accent-hover active:bg-accent-hover",
  secondary: "raised text-ink hover:bg-control-hover active:bg-surface-3",
  ghost: "text-ink-2 hover:bg-surface-3 hover:text-ink active:bg-line",
  danger: "raised text-bad hover:bg-bad-soft active:bg-bad-soft",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-control-sm gap-1.5 px-3 text-small [&_svg]:size-3.5",
  md: "h-control-md gap-1.5 px-4 text-body [&_svg]:size-4",
  lg: "h-control-lg gap-2 px-5 text-title [&_svg]:size-4.5",
};

const base = "press focus-ring relative inline-flex max-w-full shrink-0 cursor-pointer items-center justify-center rounded-control font-medium whitespace-nowrap select-none disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed [&_svg]:shrink-0";

/** The classes of a button, for the rare element that must look like one without being one. */
export function buttonClass(variant: ButtonVariant = "secondary", size: ButtonSize = "md", className?: string): string {
  return cn(base, variants[variant], sizes[size], className);
}

type Shared = {
  /** One primary per view: the thing most people came to do. */
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Before the text. It hangs 2px nearer the edge, so the button looks centred. */
  icon?: ReactNode;
};

export type ButtonProps = ComponentProps<"button"> & Shared & {
  /** Turns a spinner in the icon's place, keeps the focus and ignores presses, while the work runs. */
  loading?: boolean;
};

/**
 * Does something. To go somewhere, use ButtonLink. When its words or its icon
 * change, "Send" to "Sending…" to "Sent", one takes the other's place and the
 * width follows.
 */
export function Button({ variant, size = "md", icon, loading = false, className, children, onClick, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      onClick={(event) => {
        if (loading) event.preventDefault();
        else onClick?.(event);
      }}
      className={buttonClass(variant, size, cn((Boolean(icon) || loading) && iconSide[size], className))}
      {...props}
    >
      <Face icon={icon} loading={loading} size={size}>{children}</Face>
    </button>
  );
}

export type ButtonLinkProps = ComponentProps<"a"> & Shared & { href: string };

/** A button's face on a link: it goes somewhere, and opens in a new tab like any other link. */
export function ButtonLink({ variant, size, icon, className, children, ...props }: ButtonLinkProps) {
  const { Link } = useBisel();
  return (
    <Link className={buttonClass(variant, size, cn(Boolean(icon) && iconSide[size ?? "md"], className))} {...props}>
      {icon}
      {children}
    </Link>
  );
}

const iconSizes: Record<ButtonSize | "xs", string> = {
  xs: "size-6 rounded-full before:absolute before:-inset-1.5 [&>svg]:size-3.5",
  sm: "size-control-sm [&>svg]:size-4",
  md: "size-control-md [&>svg]:size-4",
  lg: "size-control-lg [&>svg]:size-5",
};

export type IconButtonProps = Omit<ComponentProps<"button">, "aria-label"> & {
  /** What it does, in a word or two. Read aloud, and shown on hover. */
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize | "xs";
  /** Whether pointing at it shows the label. Turn it off when the label is already on screen. */
  tip?: boolean;
};

/** One icon and its name. Ghost in rows and fields, secondary in headers. */
export function IconButton({ label, variant = "ghost", size = "md", tip = true, className, children, type = "button", ref, ...props }: IconButtonProps) {
  const button = useRef<HTMLButtonElement>(null);
  return (
    <button ref={useMergedRefs(button, ref)} type={type} aria-label={label} className={cn(base, variants[variant], iconSizes[size], variant === "ghost" && "text-ink-3", variant === "secondary" && "text-ink-2 hover:text-ink", className)} {...props}>
      {children}
      {tip && <TipBubble lazy anchor={() => button.current}>{label}</TipBubble>}
    </button>
  );
}

export type ButtonGroupProps = ComponentProps<"div"> & { /** What the buttons do together. */ label: string };

/** Buttons that act on the same thing, sharing one edge: earlier and later, zoom out and in. */
export function ButtonGroup({ label, className, ...props }: ButtonGroupProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("bisel-group raised inline-flex w-fit shrink-0 rounded-control [&>*+*]:relative [&>*+*]:before:absolute [&>*+*]:before:inset-y-2 [&>*+*]:before:-start-px [&>*+*]:before:w-px [&>*+*]:before:bg-line-strong", className)}
      {...props}
    />
  );
}

export type GroupButtonProps = ComponentProps<"button"> & { size?: ButtonSize };

/** One button of a ButtonGroup. The group is the raised part, so only the face answers the press. */
export function GroupButton({ size = "md", className, type = "button", children, ...props }: GroupButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "focus-ring-inset group/part inline-flex cursor-pointer items-center justify-center font-medium text-ink-2 transition-[color,background-color] duration-(--bisel-duration-press) select-none first:rounded-s-control last:rounded-e-control hover:bg-control-hover hover:text-ink active:bg-surface-3 active:duration-0 disabled:cursor-not-allowed disabled:text-ink-3/50 disabled:hover:bg-transparent aria-disabled:cursor-not-allowed aria-disabled:text-ink-3/50 aria-disabled:hover:bg-transparent aria-disabled:active:bg-transparent [&_svg]:shrink-0",
        sizes[size],
        "px-3",
        className,
      )}
      {...props}
    >
      <span className="inline-flex items-center gap-[inherit] transition-[scale] duration-(--bisel-duration-press) ease-settle motion-safe:group-active/part:scale-[0.96] group-disabled/part:scale-100 group-aria-disabled/part:scale-100">{children}</span>
    </button>
  );
}

export type ToggleButtonProps = Omit<ButtonProps, "variant" | "loading" | "onChange"> & {
  pressed: boolean;
  onPressedChange: (pressed: boolean) => void;
  /** How many it would leave on screen, when it filters. */
  count?: ReactNode;
};

/** On or off, and still a button: a filter, a mode. For a setting that is saved, use Switch. */
export function ToggleButton({ pressed, onPressedChange, count, icon, size, className, children, onClick, ...props }: ToggleButtonProps) {
  return (
    <Button
      aria-pressed={pressed}
      onClick={both(onClick, () => onPressedChange(!pressed))}
      size={size}
      icon={icon}
      className={cn(pressed ? "bisel-pressed bg-accent-soft text-accent-ink [box-shadow:var(--bisel-pressed)] hover:bg-accent-soft active:bg-accent-soft" : "text-ink-2 hover:text-ink", className)}
      {...props}
    >
      {children}
      {count !== undefined && <span className="tabular-nums opacity-80">{count}</span>}
    </Button>
  );
}

export type CopyButtonProps = Omit<IconButtonProps, "label" | "children" | "value"> & {
  /** The text that lands on the clipboard. */
  value: string;
  /** What is copied, when "Copy" alone would be vague. */
  label?: string;
};

/** Copies a value and says so on its own face for a moment. */
export function CopyButton({ value, label, onClick, ...props }: CopyButtonProps) {
  const { t } = useBisel();
  const [copied, setCopied] = useState(false);
  const [instant, setInstant] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <IconButton
      label={copied ? t.copied : (label ?? t.copy)}
      onClick={both(onClick, () => {
        setInstant(still());
        navigator.clipboard.writeText(value).then(() => setCopied(true), () => {});
      })}
      {...props}
    >
      <span data-instant={instant || undefined} className="bisel-swap [&_svg]:size-4">
        <Copy aria-hidden data-hidden={copied || undefined} />
        <Check aria-hidden data-hidden={!copied || undefined} className="icon-strong text-good" />
      </span>
      <span role="status" className="sr-only">{copied ? t.copied : ""}</span>
    </IconButton>
  );
}

export type TextLinkProps = Omit<ComponentProps<"a">, "href"> & { href: string };

/** A link in running text or a row. */
export function TextLink({ className, ...props }: TextLinkProps) {
  const { Link } = useBisel();
  return <Link className={cn("focus-ring rounded-[2px] font-medium text-accent-ink underline decoration-accent-muted decoration-1 underline-offset-[0.2em] transition-[text-decoration-color] duration-(--bisel-duration-press) hover:decoration-current", className)} {...props} />;
}
