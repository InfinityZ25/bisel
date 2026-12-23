"use client";

import { useState, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { initials } from "../lib/names.js";

import { HoverCard } from "./tooltip.js";

export type AvatarSize = "sm" | "md" | "lg";
export type AvatarProps = {
  name: string;
  src?: string;
  size?: AvatarSize;
  /** The name is already written beside it: screen readers skip the picture. */
  decorative?: boolean;
  className?: string;
};

const sizes: Record<AvatarSize, string> = { sm: "size-6 text-micro tracking-tighter", md: "size-8 text-micro", lg: "size-11 text-body" };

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

export type AvatarGroupProps = { people: { name: string; src?: string }[]; /** How many to show before counting the rest. */ max?: number; size?: AvatarSize; label?: string };

/** Who is on something. The rest are counted, and named to screen readers. */
export function AvatarGroup({ people, max = 4, size = "md", label }: AvatarGroupProps) {
  const shown = people.length > max ? people.slice(0, max - 1) : people;
  const rest = people.length - shown.length;
  return (
    <span role="img" aria-label={label ?? people.map((person) => person.name).join(", ")} className="inline-flex -space-x-1">
      {shown.map((person) => <Avatar key={person.name} {...person} decorative size={size} className="ring-2 ring-surface" />)}
      {rest > 0 && <span className={cn("inline-grid shrink-0 place-items-center rounded-full bg-surface-3 font-semibold text-ink-2 tabular-nums ring-2 ring-surface", sizes[size])}>+{rest}</span>}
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
