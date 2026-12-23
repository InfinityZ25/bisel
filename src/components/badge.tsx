import type { ComponentProps, ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { tagColorFor, type TagColor } from "../lib/names.js";

/** What a colour means, the same everywhere: badges, notices, stats and toasts. */
export type Tone = "neutral" | "accent" | "good" | "warn" | "bad";

const tones: Record<Tone, string> = {
  neutral: "bg-surface-3 text-ink-2 [--dot:var(--bisel-ink-3)]",
  accent: "bg-accent-soft text-accent-ink [--dot:var(--bisel-accent)]",
  good: "bg-good-soft text-good [--dot:var(--bisel-good)]",
  warn: "bg-warn-soft text-warn [--dot:var(--bisel-warn)]",
  bad: "bg-bad-soft text-bad [--dot:var(--bisel-bad)]",
};

export type BadgeProps = ComponentProps<"span"> & {
  tone?: Tone;
  /** A dot before the text marks a state that changes, like a status. Leave it out for a plain label. */
  dot?: boolean;
  /** Smaller, for a row that is already busy. */
  size?: "sm" | "md";
  icon?: ReactNode;
};

/** A state or a kind, said in a word. The text carries the meaning; the colour only repeats it. */
export function Badge({ tone = "neutral", dot = false, size = "md", icon, className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full font-medium whitespace-nowrap [&_svg]:size-3.5",
        size === "sm" ? "h-[1.125rem] gap-1 px-1.5 text-micro" : "h-[1.375rem] gap-1.5 px-2 text-caption",
        tones[tone],
        className,
      )}
      {...props}
    >
      {dot && <span aria-hidden className="size-1.5 rounded-full bg-(--dot)" />}
      {icon}
      {children}
    </span>
  );
}

export type CountProps = ComponentProps<"span"> & { tone?: Tone };

/** How many, beside a name: a filter, a tab, a column. */
export function Count({ tone = "neutral", className, ...props }: CountProps) {
  return <span className={cn("inline-flex h-[1.125rem] min-w-[1.125rem] shrink-0 items-center justify-center rounded-full px-1.5 text-micro font-medium tabular-nums", tones[tone], className)} {...props} />;
}

const inks: Record<Tone, string> = { neutral: "text-ink-3", accent: "text-accent", good: "text-good", warn: "text-warn", bad: "text-bad" };

export type StageProps = {
  /** How far along, from 0 to 1. At 1 it is a check. */
  progress: number;
  tone?: Tone;
  /** Says it to a screen reader. Leave it out beside a word that already does. */
  label?: string;
  className?: string;
};

/** How far along a piece of work is, as a small dial. Unlike a coloured dot, it says so without the colour. */
export function Stage({ progress, tone = "accent", label, className }: StageProps) {
  const done = progress >= 1;
  return (
    <svg viewBox="0 0 14 14" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} data-done={done || undefined} className={cn("bisel-stage size-3.5 shrink-0", inks[tone], className)}>
      <circle cx="7" cy="7" r="6.125" fill="none" stroke="currentColor" strokeWidth={1.5} strokeDasharray={progress <= 0 ? "2.4 1.45" : undefined} />
      <circle cx="7" cy="7" r="2" fill="none" stroke="currentColor" strokeWidth={4} pathLength={100} strokeDasharray={`${done ? 100 : Math.max(0, progress) * 100} 100`} transform="rotate(-90 7 7)" className="bisel-stage-pie" />
      <circle cx="7" cy="7" r="6.5" fill="currentColor" className="bisel-stage-full" />
      <path d="M4.2 7.2 6.2 9.2 9.9 5.2" fill="none" stroke="var(--bisel-surface)" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" pathLength={100} className="bisel-stage-check" />
    </svg>
  );
}

const tagTones: Record<TagColor, string> = {
  gray: "bg-(--bisel-tag-gray) text-(--bisel-tag-gray-ink)",
  brown: "bg-(--bisel-tag-brown) text-(--bisel-tag-brown-ink)",
  orange: "bg-(--bisel-tag-orange) text-(--bisel-tag-orange-ink)",
  yellow: "bg-(--bisel-tag-yellow) text-(--bisel-tag-yellow-ink)",
  green: "bg-(--bisel-tag-green) text-(--bisel-tag-green-ink)",
  blue: "bg-(--bisel-tag-blue) text-(--bisel-tag-blue-ink)",
  purple: "bg-(--bisel-tag-purple) text-(--bisel-tag-purple-ink)",
  pink: "bg-(--bisel-tag-pink) text-(--bisel-tag-pink-ink)",
  red: "bg-(--bisel-tag-red) text-(--bisel-tag-red-ink)",
};

export type TagProps = Omit<ComponentProps<"span">, "children" | "color"> & {
  children: string;
  /** Left out, the word picks its own, always the same one. */
  color?: TagColor;
};

/** A word people file things under. Square-ish where a badge is round, so a label never reads as a status. */
export function Tag({ children, color, className, ...props }: TagProps) {
  return (
    <span className={cn("inline-flex h-[1.375rem] max-w-full min-w-0 items-center rounded-mark px-1.5 text-caption font-medium", tagTones[color ?? tagColorFor(children)], className)} {...props}>
      <span className="truncate">{children}</span>
    </span>
  );
}
