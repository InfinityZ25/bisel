"use client";

import { useState, useSyncExternalStore, type ComponentProps, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { useQuiet } from "../lib/comings.js";
import * as say from "../lib/say.js";
import { ArrowUp } from "../lib/icons.js";
import { dateFormat, relativeFormat } from "../lib/intl.js";

import { Avatar } from "./avatar.js";
import { QuietIconButton } from "./button.js";
import { AutoSize, Rearrange } from "./motion.js";
import { useSettings, useWords } from "./provider.js";

const minute = (listener: () => void) => {
  const timer = setInterval(listener, 60_000);
  return () => clearInterval(timer);
};
const thisMinute = () => Math.floor(Date.now() / 60_000) * 60_000;

export type RelativeTimeProps = Omit<ComponentProps<"time">, "dateTime" | "title" | "children"> & { /** An ISO instant, or a Date. */ date: string | Date };

/** "3 hours ago", kept up to date, with the exact moment in its title. The server writes the date, since it can't know when it's read. */
export function RelativeTime({ date, className, ...props }: RelativeTimeProps) {
  const { locale } = useSettings();
  const now = useSyncExternalStore(minute, thisMinute, () => null);
  const instant = new Date(date);
  const seconds = now === null ? null : (instant.getTime() - now) / 1000;
  const day = dateFormat(locale, { day: "numeric", month: "short", year: "numeric", ...(now === null ? { timeZone: "UTC" } : {}) }).format(instant);
  let text = day;
  if (seconds !== null && Math.abs(seconds) < 7 * 86_400) {
    const relative = relativeFormat(locale, { numeric: "auto", style: "long" });
    const size = Math.abs(seconds);
    text = size < 60 ? relative.format(0, "second") : size < 3600 ? relative.format(Math.round(seconds / 60), "minute") : size < 86_400 ? relative.format(Math.round(seconds / 3600), "hour") : relative.format(Math.round(seconds / 86_400), "day");
  }
  // A date worked out from the present is another one by the time the page is read. It's put right as soon as it's there, so it isn't a mistake.
  return <time suppressHydrationWarning dateTime={instant.toISOString()} title={now === null ? undefined : dateFormat(locale, { dateStyle: "long", timeStyle: "short" }).format(instant)} className={cn("whitespace-nowrap", className)} {...props}>{text}</time>;
}

export type ActivityItem = {
  id: string;
  /** Who. Left out, the system did it. */
  person?: { name: string; src?: string };
  /** What they did, after their name: "sent the quote". */
  action?: ReactNode;
  date: string | Date;
  /** What they said, in a bubble of its own. */
  comment?: ReactNode;
  icon?: ReactNode;
};

export type ActivityProps = Omit<ComponentProps<"div">, "children"> & { label: string; items: ActivityItem[] };

/** What happened to a record and what people said about it, in one line of time. Something new takes its place, and the line grows down to it. */
export function Activity({ label, items, className, ...props }: ActivityProps) {
  const quiet = useQuiet(items.map((item) => item.id).join(" "));
  return (
    <AutoSize className={cn("min-w-0", className)} {...props}>
      <Rearrange as="ol" aria-label={label} data-still={quiet || undefined} className="bisel-activity">
        {items.map((item, index) => (
          <li key={item.id} data-last={index === items.length - 1 || undefined} className="relative flex gap-3 pb-5 data-last:pb-0">
            <span aria-hidden className="bisel-activity-line absolute start-3 top-7 bottom-0.5 w-px bg-line" />
            <span aria-hidden className="shrink-0">
              {item.person && !item.icon ? <Avatar name={item.person.name} src={item.person.src} size="sm" decorative /> : <span className="grid size-6 place-items-center rounded-full bg-surface-3 text-ink-3 [&_svg]:size-3.5">{item.icon ?? <span className="size-1.5 rounded-full bg-current" />}</span>}
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="text-small text-ink-2">
                {item.person && <span className="font-medium text-ink">{item.person.name} </span>}
                {item.action}
                <span className="text-ink-3">{(item.person || item.action) && " · "}<RelativeTime date={item.date} /></span>
              </p>
              {item.comment && <div className="mt-1.5 w-fit max-w-full rounded-card rounded-ss-mark bg-surface-3 px-3 py-2 text-body text-ink wrap-anywhere">{item.comment}</div>}
            </div>
          </li>
        ))}
      </Rearrange>
    </AutoSize>
  );
}

export type CommentBoxProps = Omit<ComponentProps<"form">, "children" | "onSubmit"> & {
  /** Resolves once it's saved; the text stays if it fails. */
  onSend: (text: string) => void | Promise<unknown>;
  label?: string;
  placeholder?: string;
};

const commentBoxWords = { comment: say.comment, send: say.send };

/** A line to say something, that grows with it. ⌘ or Ctrl with Enter sends, and it keeps the focus for the next one. */
export function CommentBox({ onSend, label, placeholder, className, ...props }: CommentBoxProps) {
  const t = useWords(commentBoxWords);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      await onSend(text.trim());
      setText("");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
      className={cn("field-control flex items-end gap-1 rounded-area p-1", className)}
      {...props}
    >
      <AutoSize className="min-w-0 flex-1">
        <textarea
          rows={1}
          value={text}
          aria-label={label ?? placeholder ?? t.comment}
          placeholder={placeholder ?? t.comment}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
            event.preventDefault();
            void send();
          }}
          className="block max-h-48 min-h-8 w-full resize-none [field-sizing:content] bg-transparent px-2.5 py-1.5 text-inherit outline-none placeholder:text-ink-3"
        />
      </AutoSize>
      <QuietIconButton type="submit" size="sm" variant="primary" label={t.send} aria-disabled={!text.trim() || busy || undefined} onMouseDown={(event) => event.preventDefault()} className="over:rounded-[max(2px,calc(var(--bisel-radius-control)-5px))] aria-disabled:opacity-50 touch:size-9 touch:before:absolute touch:before:-inset-1"><ArrowUp aria-hidden className="icon-strong" /></QuietIconButton>
    </form>
  );
}
