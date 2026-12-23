import type { ComponentProps, ReactNode } from "react";

import { cn } from "../lib/cn.js";

export type EmptyStateProps = Omit<ComponentProps<"div">, "title"> & {
  icon?: ReactNode;
  title: ReactNode;
  /** How to get the first one here, or how to find what's missing. */
  children?: ReactNode;
  action?: ReactNode;
  size?: "sm" | "md";
};

/** Nothing here, and what to do about it. */
export function EmptyState({ icon, title, action, size = "md", className, children, ...props }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center px-6 text-center", size === "sm" ? "py-6" : "py-12", className)} {...props}>
      {icon && <span aria-hidden className="mb-3 grid size-11 place-items-center rounded-card raised text-ink-3 [&_svg]:size-5">{icon}</span>}
      <p className="text-body font-medium text-ink">{title}</p>
      {children && <div className="mt-1 max-w-80 text-small text-balance text-ink-3">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
