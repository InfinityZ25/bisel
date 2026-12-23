import type { ComponentProps } from "react";

import { cn } from "../lib/cn.js";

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
