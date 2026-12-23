import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "../lib/cn.js";

import type { Tone } from "./badge.js";

const looks: Record<Tone, { box: string; ink: string; Icon: typeof Info }> = {
  neutral: { box: "bg-surface-3", ink: "text-ink-2", Icon: Info },
  accent: { box: "bg-accent-soft", ink: "text-accent-ink", Icon: Info },
  good: { box: "bg-good-soft", ink: "text-good", Icon: CircleCheck },
  warn: { box: "bg-warn-soft", ink: "text-warn", Icon: TriangleAlert },
  bad: { box: "bg-bad-soft", ink: "text-bad", Icon: CircleAlert },
};

export type NoticeProps = Omit<ComponentProps<"div">, "title"> & {
  tone?: Tone;
  title?: ReactNode;
  /** One thing to do about it. */
  action?: ReactNode;
};

/** Something to know before going on, in the page where it matters. What just happened is a toast. */
export function Notice({ tone = "neutral", title, action, className, children, ...props }: NoticeProps) {
  const { box, ink, Icon } = looks[tone];
  return (
    <div role={tone === "bad" ? "alert" : undefined} className={cn("bisel-appear flex items-start gap-2.5 rounded-card px-3.5 py-3 text-body", box, className)} {...props}>
      <span className={cn("flex h-[1.375rem] shrink-0 items-center", ink)}><Icon aria-hidden className="size-4" /></span>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2.5">
        <div className="min-w-0 flex-[1_1_12rem]">
        {title && <p className={cn("font-medium", ink)}>{title}</p>}
        <div className={title ? "text-ink-2" : cn("font-medium", ink)}>{children}</div>
        </div>
        {action && <div className="-my-1 shrink-0">{action}</div>}
      </div>
    </div>
  );
}
