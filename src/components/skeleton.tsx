import type { ComponentProps, ReactNode } from "react";

import { cn } from "../lib/cn.js";

import { AutoSize, Swap } from "./motion.js";

export type SkeletonProps = ComponentProps<"span"> & {
  /** Lines of text, the last one shorter. */
  lines?: number;
};

/** The shape of what's coming, for waits long enough to notice. Give it the size of the real thing, so nothing jumps. */
export function Skeleton({ lines, className, ...props }: SkeletonProps) {
  if (!lines) return <span aria-hidden className={cn("bisel-skeleton block h-4 rounded-mark", className)} {...props} />;
  return (
    <span aria-hidden className={cn("block space-y-2.5", className)} {...props}>
      {Array.from({ length: lines }, (_, index) => <span key={index} className="bisel-skeleton block h-3 rounded-mark" style={{ width: index === lines - 1 && lines > 1 ? "62%" : `${96 - ((index * 7) % 15)}%` }} />)}
    </span>
  );
}

export type PlaceholderProps = {
  /** Whether what was being waited for is here. */
  ready: boolean;
  /** What stands in its place until then, made of Skeletons. */
  skeleton: ReactNode;
  className?: string;
  children?: ReactNode;
};

/**
 * Holds a skeleton until its content is ready, then turns one into the other.
 * If they aren't the same height, what's below moves over to fit instead of
 * jumping. Ready from the start, it's only the content.
 */
export function Placeholder({ ready, skeleton, className, children }: PlaceholderProps) {
  return (
    <AutoSize aria-busy={!ready} className={className}>
      <Swap id={ready ? "ready" : "waiting"}>{ready ? children : skeleton}</Swap>
    </AutoSize>
  );
}
