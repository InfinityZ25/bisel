import { ActionBar, Avatar, Button, Checkbox, ContextMenu, Glide, IconButton, Menu, MenuItem, MenuSeparator, Popover, Rearrange, SearchInput, Submenu, Swap, SwipeRow, Tag, Ticker, cn } from "bisel";
import { Archive, CheckCheck, ChevronLeft, Clock, Inbox, Mail, MailOpen, Tags, UserRound } from "lucide-react";
import { memo, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";

import type { Actions } from "./actions.js";
import { LabelItems, Laters, Owners } from "./choices.js";
import { labelColor, type Thread } from "./data.js";
import { useDesk, type Desk } from "./desk.js";
import { AllDone } from "./drawing.js";
import { go, goBack } from "./place.js";
import { folders, gist, inFolder, latestOf, lettersOf, whoIs } from "./post.js";
import { bringBack, focusRow, focusRowSoon, listScroller } from "./rows.js";
import { finds, Marked, passage, wordsIn } from "./search.js";
import { back, brief, laterDay, laters } from "./time.js";

type RowProps = { thread: Thread; draft?: string; current: boolean; picked: boolean; choosing: boolean; held: boolean; swipe: boolean; query: string; locale: string; act: Actions; ask: Desk["ask"]; onHold: (event: PointerEvent<HTMLElement>, id: string) => void };

const Row = memo(function Row({ thread, draft, current, picked, choosing, held, swipe, query, locale, act, ask, onHold }: RowProps) {
  const words = wordsIn(query);
  const latest = latestOf(thread);
  const count = lettersOf(thread).length;
  const text = (words.length && passage(thread, words)) || gist(latest.text);
  const name = `${thread.who}, ${thread.subject}`;
  const face = (
    <div className="flex items-start gap-2.5">
      <span className="relative mt-0.5 grid size-4.5 shrink-0 place-items-center">
        <span aria-hidden className={cn("size-2 rounded-full bg-accent transition-[scale,opacity] duration-(--bisel-duration-base) ease-settle", !thread.unread && "scale-0 opacity-0", (choosing || picked) && "scale-0 opacity-0", !swipe && "pointer-fine:group-hover/row:scale-0 pointer-fine:group-hover/row:opacity-0")} />
        <span className={cn("absolute inset-0 z-1 grid place-items-center transition-opacity duration-(--bisel-duration-press)", choosing || picked ? "opacity-100" : cn("pointer-events-none opacity-0", !swipe && "pointer-fine:group-hover/row:pointer-events-auto pointer-fine:group-hover/row:opacity-100"))}>
          <Checkbox tabIndex={-1} aria-label={`Select ${name}`} checked={picked} onCheckedChange={() => act.pick(thread.id)} />
        </span>
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-1.5">
          <a
            href={`#inbox/${thread.id}`}
            data-open
            draggable={false}
            aria-label={`${thread.unread ? "Unread. " : ""}${name}`}
            aria-current={current ? "true" : undefined}
            onClick={(event) => {
              event.preventDefault();
              if (event.shiftKey) return act.pickTo(thread.id);
              if (event.metaKey || event.ctrlKey || (choosing && swipe)) return act.pick(thread.id);
              act.open(thread.id);
            }}
            className={cn("min-w-0 truncate text-body text-ink outline-none after:absolute after:inset-0 after:rounded-item focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent", thread.unread ? "font-semibold" : "font-medium")}
          >
            <Marked text={thread.who} words={words} />
          </a>
          {count > 1 && <span className="shrink-0 text-caption text-ink-3 tabular-nums">{count}</span>}
          <span className={cn("ms-auto shrink-0 ps-2 text-caption tabular-nums", thread.unread ? "font-medium text-accent-ink" : "text-ink-3")}>
            {thread.until ? <span className="inline-flex items-center gap-1"><Clock aria-hidden className="size-3" />{back(thread.until, locale)}</span> : brief(latest.at, locale)}
          </span>
        </div>
        <p lang={thread.lang} className={cn("truncate text-body", thread.unread ? "font-medium text-ink" : "text-ink-2")}><Marked text={thread.subject} words={words} /></p>
        <div className="flex h-5 min-w-0 items-center gap-1.5">
          {thread.labels.map((label) => <Tag key={label} color={labelColor(label)} className="h-4 shrink-0 px-1 text-micro">{label}</Tag>)}
          <p lang={draft ? undefined : thread.lang} className="min-w-0 flex-1 truncate text-small text-ink-3">{draft ? <><span className="font-medium text-accent-ink">Draft</span> {draft}</> : <>{latest.from !== thread.who && `${whoIs(latest.from)}: `}<Marked text={text} words={words} /></>}</p>
          {thread.owner && <Avatar name={thread.owner} size="sm" className="size-5 text-[0.5625rem] group-data-picked/row:bg-surface" />}
        </div>
      </div>
    </div>
  );
  return (
    <li data-row={thread.id} data-selected={current || undefined} data-picked={picked || undefined} className="group/row relative scroll-my-2">
      {swipe ? (
        <SwipeRow
          name={name}
          className={cn("[&_.bisel-swipe-face]:ps-3.5", picked && "[&_.bisel-swipe-face]:bg-accent-soft")}
          actions={[
            thread.tray === "archive" ? { label: "Inbox", icon: <Inbox />, tone: "accent", away: true, onSelect: () => act.archive([thread.id], true) } : { label: "Archive", icon: <Archive />, tone: "good", away: true, onSelect: () => act.archive([thread.id], true) },
            { label: "Give", icon: <UserRound />, tone: "accent", onSelect: () => ask("assign", [thread.id]) },
          ]}
          startActions={[
            { label: "Snooze", icon: <Clock />, tone: "warn", onSelect: () => ask("snooze", [thread.id]) },
            { label: thread.unread ? "Read" : "Unread", icon: thread.unread ? <MailOpen /> : <Mail />, onSelect: () => act.unread([thread.id]) },
            { label: "Select", icon: <CheckCheck />, onSelect: () => act.pick(thread.id) },
          ]}
        >
          {face}
        </SwipeRow>
      ) : (
        <div onPointerDown={(event) => onHold(event, thread.id)} onDragStart={(event) => event.preventDefault()} className={cn("rounded-item py-1.5 ps-2.5 pe-3 max-[54rem]:rounded-none max-[54rem]:py-2.5 max-[54rem]:ps-3.5 max-[54rem]:pe-12 transition-[background-color,opacity] duration-(--bisel-duration-press)", picked ? "bg-accent-soft" : !current && "group-hover/row:bg-surface-2", held && "opacity-40")}>{face}</div>
      )}
    </li>
  );
});

/** On the narrowest phones four words fit in the bar, without their pictures. */
const plain = "min-w-fit @max-md:flex-1 max-[23rem]:gap-0 max-[23rem]:px-2.5 max-[23rem]:[&_.bisel-face-icon]:hidden";

/** The second pane: what a folder holds. */
export function List({ held, onHold, restore }: { held: string[]; onHold: RowProps["onHold"]; /** Where to put the scroll once the list has changed. */ restore: { current: number | null } }) {
  const desk = useDesk();
  const { post, folder, shown, open, query, setQuery, narrow, finger, locale, act, ask } = desk;
  const swipe = narrow || finger;
  const { picked } = post;
  const words = wordsIn(query);
  const elsewhere = words.length ? folders.filter((each) => each.group === "trays" && each.id !== "drafts" && each.id !== folder.id).map((each) => ({ ...each, count: inFolder(post, each).filter((thread) => finds(thread, words)).length })).filter((each) => each.count && !(folder.group !== "trays" && each.id === "inbox" && !each.count)) : [];
  const [pointed, setPointed] = useState<string | null>(null);

  useLayoutEffect(() => {
    bringBack();
    if (restore.current === null) return;
    listScroller()?.scrollTo({ top: restore.current, behavior: "instant" });
    restore.current = null;
  });
  // Opened somewhere, a folder shows the conversation that's open.
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current && open) listScroller()?.querySelector(`[data-row="${open.id}"]`)?.scrollIntoView({ block: "nearest" });
    first.current = false;
  });

  const onContextMenu = (event: MouseEvent) => setPointed((event.target as Element).closest<HTMLElement>("[data-row]")?.dataset.row ?? null);
  const about = pointed ? (picked.includes(pointed) ? picked : [pointed]) : [];
  const rows = (
    <Rearrange as="ul" aria-label={folder.name} className={cn("grid grid-cols-[minmax(0,1fr)]", swipe ? "divide-y divide-line" : "gap-px px-1.5 py-1.5 max-[54rem]:gap-0 max-[54rem]:divide-y max-[54rem]:divide-line max-[54rem]:p-0")}>
      {shown.map((thread) => (
        <Row
          key={thread.id}
          thread={thread}
          draft={gist(post.drafts[thread.id]?.text ?? "") || undefined}
          current={!narrow && thread.id === open?.id}
          picked={picked.includes(thread.id)}
          choosing={picked.length > 0}
          held={held.includes(thread.id)}
          {...{ swipe, query, locale, act, ask, onHold }}
        />
      ))}
    </Rearrange>
  );
  return (
    <section aria-label={folder.name} className="flex h-full flex-col bg-surface">
      <header className="flex h-13 shrink-0 items-center gap-x-3 border-b border-line ps-4 pe-3 max-[54rem]:h-auto max-[54rem]:flex-wrap max-[54rem]:gap-y-2 max-[54rem]:px-2 max-[54rem]:pt-1.5 max-[54rem]:pb-2.5">
        <IconButton label="Folders" tip={false} onClick={() => goBack("folders")} className="-me-2 min-[54rem]:hidden"><ChevronLeft aria-hidden className="size-5! rtl:-scale-x-100" /></IconButton>
        <h2 className="flex min-w-0 shrink-0 items-baseline gap-2 text-title font-semibold text-ink max-[54rem]:text-heading">{folder.name}<Ticker className="text-small font-normal text-ink-3">{shown.length}</Ticker></h2>
        <div className="ms-auto min-w-0 max-w-60 flex-1 max-[54rem]:w-full max-[54rem]:max-w-none max-[54rem]:flex-none max-[54rem]:px-1.5">
          <SearchInput
            shortcut="/"
            value={query}
            onValueChange={setQuery}
            placeholder="Search"
            aria-label="Search this folder"
            className="w-full max-[54rem]:[&_kbd]:hidden min-[54rem]:h-control-sm"
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === "ArrowDown") {
                event.preventDefault();
                const [top] = shown;
                if (!top) return;
                act.open(top.id);
                focusRowSoon(top.id);
              } else if (event.key === "Escape") {
                event.preventDefault();
                if (query) setQuery("");
                else event.currentTarget.blur();
                if (!query && open) focusRow(open.id);
              }
            }}
          />
        </div>
      </header>
      <div data-list className="relative flex min-h-0 flex-1 flex-col overflow-x-clip overflow-y-auto overscroll-contain">
        <Swap id={folder.id} className="shrink-0 grow">
          <div onContextMenu={onContextMenu} className="relative isolate">
            {!swipe && shown.length > 0 && <Glide watch={`${open?.id} ${shown.map((thread) => thread.id).join()}`} className="-z-1 rounded-item bg-surface-3" />}
            {swipe ? rows : (
              <ContextMenu
                label="Actions"
                menu={
                  <>
                    <MenuItem icon={<Archive aria-hidden />} shortcut="E" onSelect={() => act.archive(about)}>{folder.id === "archive" ? "Back to the inbox" : "Archive"}</MenuItem>
                    <Submenu label="Snooze" icon={<Clock aria-hidden />}><SnoozeItems ids={about} /></Submenu>
                    <Submenu label="Give to" icon={<UserRound aria-hidden />}><Owners ids={about} /></Submenu>
                    <Submenu label="Label" icon={<Tags aria-hidden />}><LabelItems ids={about} /></Submenu>
                    <MenuSeparator />
                    <MenuItem icon={<Mail aria-hidden />} shortcut="U" onSelect={() => act.unread(about)}>Mark unread</MenuItem>
                    <MenuItem icon={<CheckCheck aria-hidden />} shortcut="X" onSelect={() => pointed && act.pick(pointed)}>Select</MenuItem>
                  </>
                }
              >
                {rows}
              </ContextMenu>
            )}
            <div data-layer className="pointer-events-none absolute inset-0" />
            {!shown.length && <Nothing searching={words.length > 0} />}
            {elsewhere.length > 0 && (
              <ul className="grid gap-px border-t border-line px-1.5 py-2">
                {elsewhere.map((each) => (
                  <li key={each.id}><button type="button" onClick={() => go(each.id, true)} className="focus-ring-inset flex min-h-9 w-full cursor-pointer items-center gap-2 rounded-item px-2.5 text-start text-small text-ink-2 hover:bg-surface-2 hover:text-ink touch:min-h-11">{each.count} more in {each.name}</button></li>
                ))}
              </ul>
            )}
          </div>
        </Swap>
        <ActionBar count={picked.length} onClear={act.clear} className="px-2.5">
          <Button size="sm" className={plain} icon={<Archive aria-hidden />} onClick={() => act.archive(picked)}>{folder.id === "archive" ? "Inbox" : "Archive"}</Button>
          <Popover label="Snooze" side="top" trigger={<Button size="sm" className={plain} data-key="snooze" icon={<Clock aria-hidden />}>Snooze</Button>} className="w-72 p-1.5">{({ close }) => <Laters onPick={(until) => { close(); act.snooze(picked, until); }} />}</Popover>
          <Menu label="Give to" trigger={<Button size="sm" className={plain} data-key="assign" icon={<UserRound aria-hidden />}>Give</Button>}><Owners ids={picked} /></Menu>
          <Menu label="Label" trigger={<Button size="sm" className={plain} data-key="label" icon={<Tags aria-hidden />}>Label</Button>}><LabelItems ids={picked} /></Menu>
        </ActionBar>
      </div>
    </section>
  );
}

function SnoozeItems({ ids }: { ids: string[] }) {
  const { act, locale } = useDesk();
  return laters.map(({ name, until }) => <MenuItem key={until} shortcut={laterDay(until, locale)} onSelect={() => act.snooze(ids, until)}>{name}</MenuItem>);
}

/** What a folder says when there's nothing in it. */
function Nothing({ searching }: { searching: boolean }) {
  const { folder, narrow, query } = useDesk();
  if (searching) return <p className="px-6 py-10 text-center text-small text-ink-3">Nothing in {folder.name} with “{query.trim()}” in it.</p>;
  if (folder.id === "inbox" && narrow) return <AllDone className="px-6 py-14" />;
  const hint = { inbox: "All answered, or on its way.", drafts: "What you begin and don’t send waits here.", snoozed: "Press S on a conversation and it comes back when you say.", archive: "Press E on a conversation when it’s done." }[folder.id] ?? (folder.group === "team" ? "Drop a conversation on a name to give it to them." : "Drop a conversation on a label to put it here.");
  return (
    <div className="px-6 py-12 text-center">
      <p className="text-body font-medium text-ink">Nothing here</p>
      <p className="mx-auto mt-1 max-w-64 text-small text-balance text-ink-3">{hint}</p>
    </div>
  );
}
