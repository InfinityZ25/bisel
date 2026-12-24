"use client";

import { useState, type ComponentProps, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { CircleAlert, CircleCheck, Info, Sparkles, TriangleAlert, X } from "../lib/icons.js";

import type { Tone } from "./badge.js";
import { QuietIconButton } from "./button.js";
import { Reveal } from "./motion.js";
import { useWords } from "./provider.js";

const looks: Record<Tone, { box: string; ink: string; Icon: typeof Info }> = {
  neutral: { box: "bg-surface-3", ink: "text-ink-2", Icon: Info },
  accent: { box: "bg-accent-soft", ink: "text-accent-ink", Icon: Info },
  highlight: { box: "bg-highlight-soft", ink: "text-highlight-ink", Icon: Sparkles },
  good: { box: "bg-good-soft", ink: "text-good", Icon: CircleCheck },
  warn: { box: "bg-warn-soft", ink: "text-warn", Icon: TriangleAlert },
  bad: { box: "bg-bad-soft", ink: "text-bad", Icon: CircleAlert },
};

export type NoticeProps = Omit<ComponentProps<"div">, "title"> & {
  tone?: Tone;
  title?: ReactNode;
  /** One thing to do about it. */
  action?: ReactNode;
  /** Whether it shows. Change it and the page makes room for the notice, or closes up after it. */
  open?: boolean;
  /** Gives it a cross. Called as it starts to leave: remember that it was read, and leave the notice where it is. */
  onDismiss?: () => void;
};

const noticeWords = { close: say.close };

/** Something to know before going on, in the page where it matters. What just happened is a toast. */
export function Notice({ tone = "neutral", title, action, open, onDismiss, className, children, ...props }: NoticeProps) {
  const t = useWords(noticeWords);
  const [dismissed, setDismissed] = useState(false);
  const { box, ink, Icon } = looks[tone];
  const comesAndGoes = open !== undefined || onDismiss !== undefined;
  const notice = (
    <div role={tone === "bad" ? "alert" : undefined} className={cn("flex items-start gap-2.5 rounded-card px-3.5 py-3 text-body", !comesAndGoes && "bisel-appear", box, className)} {...props}>
      <span className={cn("flex h-[1.375rem] shrink-0 items-center", ink)}><Icon aria-hidden className="size-4" /></span>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2.5">
        <div className="min-w-0 flex-[1_1_12rem]">
          {title && <p className={cn("font-medium", ink)}>{title}</p>}
          <div className={title ? "text-ink-2" : cn("font-medium", ink)}>{children}</div>
        </div>
        {/* Beside the words a button mustn't make the notice taller. In a narrow one it goes under them, and keeps its room. */}
        {action && <div className="my-[clamp(-0.25rem,(20rem-100%)*999,0rem)] shrink-0">{action}</div>}
      </div>
      {onDismiss && (
        <span className={cn("-me-1.5 -my-px flex", ink)}>
          <QuietIconButton
            size="xs"
            label={t.close}
            onClick={() => {
              setDismissed(true);
              onDismiss();
            }}
            className="over:text-current over:hover:bg-ink/8 over:hover:text-ink over:active:bg-ink/12"
          >
            <X aria-hidden />
          </QuietIconButton>
        </span>
      )}
    </div>
  );
  return comesAndGoes ? <Reveal open={open ?? !dismissed}>{notice}</Reveal> : notice;
}
