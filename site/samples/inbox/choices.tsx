import { Avatar, Calendar, MenuItem, Reveal, cn } from "@bisel/react";
import { CalendarDays, CircleDashed } from "lucide-react";
import { useState, type KeyboardEvent } from "react";

import { NOW, labels, team } from "./data.js";
import { useDesk } from "./desk.js";
import { whoIs } from "./post.js";
import { laterDay, laters } from "./time.js";

const row = "focus-ring-inset flex w-full cursor-pointer items-center gap-3 rounded-item px-2.5 py-1.5 text-start text-body text-ink select-none hover:bg-surface-3 active:bg-line touch:min-h-11";

/** Until when? A few good times, and any day at all. */
export function Laters({ onPick }: { onPick: (until: string) => void }) {
  const { locale } = useDesk();
  const [picking, setPicking] = useState(false);
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    const all = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-later]")];
    const at = all.indexOf(document.activeElement as HTMLElement);
    if (!by || at < 0) return;
    event.preventDefault();
    all[(at + by + all.length) % all.length].focus();
  };
  return (
    <div onKeyDown={onKeyDown}>
      <p className="px-2.5 pb-1.5 text-caption font-medium text-ink-3">Snooze until</p>
      {laters.map(({ name, until }) => (
        <button key={until} type="button" data-later onClick={() => onPick(until)} className={row}>
          <span className="min-w-0 flex-1 truncate">{name}</span>
          <span className="shrink-0 text-small text-ink-3 tabular-nums">{laterDay(until, locale)}</span>
        </button>
      ))}
      <button type="button" data-later aria-expanded={picking} onClick={() => setPicking(!picking)} className={row}>
        <span className="min-w-0 flex-1 truncate">Another day</span>
        <CalendarDays aria-hidden className="size-4 shrink-0 text-ink-3" />
      </button>
      <Reveal open={picking}>
        <div className="mt-2 border-t border-line px-1 pt-3"><Calendar month={NOW.slice(0, 10)} min="2027-02-03" onSelect={(day) => onPick(`${day}T08:00`)} className="mx-auto" /></div>
      </Reveal>
    </div>
  );
}

/** Whose is it? As entries of a menu. */
export function Owners({ ids }: { ids: string[] }) {
  const { post, act } = useDesk();
  const now = post.threads.filter((thread) => ids.includes(thread.id));
  const every = (owner: string | null) => now.length > 0 && now.every((thread) => thread.owner === owner);
  return (
    <>
      {team.map((name) => <MenuItem key={name} checked={every(name)} icon={<Avatar name={name} size="sm" decorative />} onSelect={() => act.assign(ids, name)}>{whoIs(name)}</MenuItem>)}
      <MenuItem checked={every(null)} icon={<CircleDashed aria-hidden className="mx-1" />} onSelect={() => act.assign(ids, null)}>Nobody yet</MenuItem>
    </>
  );
}

/** A label's own mark: a small square in its two colours. */
export function LabelMark({ name, className }: { name: string; className?: string }) {
  const color = labels.find((label) => label.name === name)!.color;
  return <span aria-hidden style={{ backgroundColor: `var(--bisel-tag-${color})`, borderColor: `color-mix(in oklab, var(--bisel-tag-${color}-ink) 45%, transparent)` }} className={cn("size-3 shrink-0 rounded-[4px] border", className)} />;
}

export function LabelItems({ ids }: { ids: string[] }) {
  const { post, act } = useDesk();
  const now = post.threads.filter((thread) => ids.includes(thread.id));
  return labels.map(({ name }) => <MenuItem key={name} checked={now.length > 0 && now.every((thread) => thread.labels.includes(name))} icon={<LabelMark name={name} className="mx-0.5" />} onSelect={() => act.label(ids, name)}>{name}</MenuItem>);
}
