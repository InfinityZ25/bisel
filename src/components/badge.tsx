"use client";

import { useRef, type ComponentProps, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { X } from "../lib/icons.js";
import { tagColorFor, type TagColor } from "../lib/names.js";
import { useMergedRefs } from "../lib/refs.js";

import { Settle } from "./face.js";
import { Turn, useTurned } from "./motion.js";
import { useWords } from "./provider.js";

/** What a colour means, the same everywhere: badges, notices, stats and toasts. Highlight says look here, and nothing about good or bad. */
export type Tone = "neutral" | "accent" | "highlight" | "good" | "warn" | "bad";

const tones: Record<Tone, string> = {
  neutral: "bg-surface-3 text-ink-2 [--dot:var(--bisel-ink-3)]",
  accent: "bg-accent-soft text-accent-ink [--dot:var(--bisel-accent)]",
  highlight: "bg-highlight-soft text-highlight-ink [--dot:var(--bisel-highlight)]",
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

/** A state or a kind, said in a word. The text carries the meaning; the colour only repeats it. When the state changes, the badge turns into the new one where it stands. */
export function Badge({ tone = "neutral", dot = false, size = "md", icon, className, children, ref, ...props }: BadgeProps) {
  const root = useRef<HTMLSpanElement>(null);
  const words = typeof children === "string" || typeof children === "number" ? String(children) : null;
  const before = useTurned(words ?? "", <span className="bisel-face-text block">{words}</span>);
  return (
    <Settle watch={words ?? ""} side="width" element={() => root.current}>
      <span
        ref={useMergedRefs(root, ref)}
        className={cn(
          "inline-flex max-w-full min-w-0 items-center rounded-full font-medium whitespace-nowrap transition-colors duration-(--bisel-duration-base) [&_svg]:size-3.5 [&_svg]:shrink-0",
          size === "sm" ? "h-[1.125rem] gap-1 px-1.5 text-micro" : "h-[1.375rem] gap-1.5 px-2 text-caption",
          tones[tone],
          className,
        )}
        {...props}
      >
        {dot && <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-(--dot) transition-colors duration-(--bisel-duration-base)" />}
        {icon}
        {words === null ? children : before ? <Turn as="span" id={words} from={before} className="min-w-0"><span className="bisel-face-text block">{words}</span></Turn> : <span className="bisel-face-text">{words}</span>}
      </span>
    </Settle>
  );
}

export type CountProps = ComponentProps<"span"> & { tone?: Tone };

/** How many, beside a name: a filter, a tab, a column. */
export function Count({ tone = "neutral", className, ...props }: CountProps) {
  return <span className={cn("inline-flex h-[1.125rem] min-w-[1.125rem] shrink-0 items-center justify-center rounded-full px-1.5 text-micro font-medium tabular-nums", tones[tone], className)} {...props} />;
}

const inks: Record<Tone, string> = { neutral: "text-ink-3", accent: "text-accent", highlight: "text-highlight", good: "text-good", warn: "text-warn", bad: "text-bad" };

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
  /** Gives it a cross. In a Rearrange, the others close up when it goes. */
  onRemove?: () => void;
  disabled?: boolean;
};

const tagWords = { remove: say.remove };

/** A word people file things under. Square-ish where a badge is round, so a label never reads as a status. */
export function Tag({ children, color, onRemove, disabled, className, ...props }: TagProps) {
  const t = useWords(tagWords);
  return (
    <span className={cn("inline-flex h-[1.375rem] max-w-full min-w-0 items-center rounded-mark ps-1.5 text-caption font-medium", !onRemove && "pe-1.5", tagTones[color ?? tagColorFor(children)], className)} {...props}>
      <span className="truncate">{children}</span>
      {onRemove && (
        <button type="button" disabled={disabled} aria-label={t.remove(children)} onClick={onRemove} className="focus-ring-inset relative grid h-full w-5 shrink-0 cursor-pointer place-items-center rounded-mark opacity-60 transition-opacity duration-(--bisel-duration-press) hover:opacity-100 focus-visible:opacity-100 active:opacity-100 disabled:cursor-not-allowed touch:w-7 touch:before:absolute touch:before:-inset-x-1 touch:before:-inset-y-2.75">
          <X aria-hidden className="icon-strong size-3" />
        </button>
      )}
    </span>
  );
}
