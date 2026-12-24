"use client";

import { useState, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { useComings, useQuiet } from "../lib/comings.js";
import { initials } from "../lib/names.js";

import { Ticker } from "./ticker.js";

import { HoverCard } from "./tooltip.js";

export type AvatarSize = "sm" | "md" | "lg" | "xl";
export type AvatarProps = {
  name: string;
  src?: string;
  size?: AvatarSize;
  /** The name is already written beside it: screen readers skip the picture. */
  decorative?: boolean;
  className?: string;
};

const sizes: Record<AvatarSize, string> = { sm: "size-6 text-micro tracking-tighter", md: "size-8 text-micro", lg: "size-11 text-body", xl: "size-20 text-display" };

/** A person's picture, or their initials. Everyone gets the accent's own tint: a colour per person would mean something it doesn't. */
export function Avatar({ name, src, size = "md", decorative = false, className }: AvatarProps) {
  const [broken, setBroken] = useState<string | null>(null);
  const label = decorative ? { "aria-hidden": true } : { role: "img", "aria-label": name };
  return (
    <span {...label} className={cn("inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-accent-soft font-semibold text-accent-ink select-none", sizes[size], className)}>
      {src && broken !== src ? <img src={src} alt="" onError={() => setBroken(src)} className="size-full object-cover outline-1 -outline-offset-1 outline-black/10" /> : initials(name)}
    </span>
  );
}

export type AvatarGroupProps = {
  people: { name: string; src?: string }[];
  /** How many to show before counting the rest. */
  max?: number;
  size?: AvatarSize;
  /** What the group is, when its names aren't enough: "Working on this". */
  label?: string;
  className?: string;
};

const faces: Record<AvatarSize, string> = { sm: "1.5rem", md: "2rem", lg: "2.75rem", xl: "5rem" };

/**
 * Who is on something. The rest are counted, and named to screen readers.
 * Someone who joins makes room for themselves, and who leaves is closed up after.
 */
export function AvatarGroup({ people, max = 4, size = "md", label, className }: AvatarGroupProps) {
  const seated = people.length > max ? people.slice(0, max - 1) : people;
  const rest = people.length - seated.length;
  const quiet = useQuiet(`${people.map((person) => person.name).join("\n")}|${max}`);
  const shown = useComings([...seated.map((person) => ({ key: person.name, src: person.src, count: 0 })), ...(rest > 0 ? [{ key: "\n", src: undefined, count: rest }] : [])], quiet, 320);
  const last = shown.findLastIndex((each) => !each.leaving);
  return (
    <span role="img" aria-label={label ?? people.map((person) => person.name).join(", ")} data-quiet={quiet || undefined} className={cn("bisel-faces inline-flex", className)} style={{ "--face": faces[size] } as React.CSSProperties}>
      {shown.map((each, index) => (
        <span key={each.key} data-enter={each.entering || undefined} data-leave={each.leaving || undefined} data-last={index === last || undefined} className="bisel-face" style={{ "--from-middle": index - (shown.length - 1) / 2 } as React.CSSProperties}>
          {each.count ? <span className={cn("inline-grid place-items-center rounded-full bg-surface-3 font-semibold text-ink-2 tabular-nums", sizes[size])}><Ticker>{`+${each.count}`}</Ticker></span> : <Avatar name={each.key} src={each.src} decorative size={size} />}
        </span>
      ))}
    </span>
  );
}

export type PersonProps = {
  name: string;
  src?: string;
  /** What they do. */
  role?: ReactNode;
  /** In the card: how to reach them, where they are. */
  details?: ReactNode;
  /** Only the picture, where the row is tight. The card still names them. */
  compact?: boolean;
};

/** Who did it or whose it is, with the rest of them a hover away. */
export function Person({ name, src, role, details, compact = false }: PersonProps) {
  return (
    <HoverCard
      label={name}
      content={
        <div className="flex items-start gap-3">
          <Avatar name={name} src={src} size="lg" decorative />
          <div className="min-w-0">
            <p className="text-body font-semibold text-ink">{name}</p>
            {role && <p>{role}</p>}
            {details && <div className="mt-1.5 text-ink-3">{details}</div>}
          </div>
        </div>
      }
    >
      <button type="button" aria-label={compact ? name : undefined} className="press focus-ring inline-flex max-w-full cursor-pointer items-center gap-2 rounded-full text-body text-ink">
        <Avatar name={name} src={src} size="sm" decorative />
        {!compact && <span className="min-w-0 truncate pe-1.5">{name}</span>}
      </button>
    </HoverCard>
  );
}
