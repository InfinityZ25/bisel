import { Avatar, AvatarGroup, Button, FileIcon, FileName, HoverCard, IconButton, Lightbox, LightboxPicture, Menu, Popover, Rearrange, Reveal, Swap, Tag, formatBytes, springEasing, cn } from "@bisel/react";
import { Archive, ChevronDown, ChevronLeft, ChevronUp, Clock, Inbox, Lock, Mail, MailOpen, Tags, UserRound } from "lucide-react";
import { Fragment, useLayoutEffect, useRef, useState } from "react";

import { settled } from "../../../src/lib/clock.js";
import { pictures } from "../../parts/pictures.js";
import { LabelItems, Laters, Owners } from "./choices.js";
import { Dock } from "./composer.js";
import { Customer, Face } from "./customer.js";
import { ME, labelColor, team, type Deed, type Item, type Letter, type Thread } from "./data.js";
import { useDesk } from "./desk.js";
import { AllDone } from "./drawing.js";
import { still } from "./hand.js";
import { goBack } from "./place.js";
import { firstName, isLetter, whoIs } from "./post.js";
import { Marked, has, wordsIn } from "./search.js";
import { back, dayName, hour } from "./time.js";

/** The third pane: one conversation, what can be done with it, and the answer being written. */
export function Conversation() {
  const { open, folder, narrow } = useDesk();
  const pane = useRef<HTMLElement>(null);

  // The dock floats over the letters, so they keep as much room under them as it takes, and stay at the bottom while it grows.
  useLayoutEffect(() => {
    const root = pane.current!;
    const dock = root.querySelector<HTMLElement>(".bisel-floating-bar-face");
    if (!dock) return;
    let untell = () => {};
    const fit = () => {
      const scroller = root.querySelector<HTMLElement>("[data-letters]:not([data-leave] *)");
      const low = scroller ? scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 24 : false;
      root.style.setProperty("--dock", `${dock.offsetHeight + 36}px`);
      // A message that comes up at the bottom of the window comes up over it. All of the page takes this from there, so it's said once, when the bar has settled.
      untell();
      untell = settled(() => document.documentElement.style.setProperty("--bisel-nav-space", `${dock.offsetHeight + 8}px`));
      if (low) scroller!.scrollTop = scroller!.scrollHeight;
    };
    fit();
    // The bar writes its size on itself as it goes. Hearing it from there, this never answers a measurement with another.
    const observer = new MutationObserver(fit);
    observer.observe(dock, { attributeFilter: ["style"] });
    return () => {
      observer.disconnect();
      untell();
      document.documentElement.style.removeProperty("--bisel-nav-space");
    };
  }, [Boolean(open)]);

  return (
    <section ref={pane} aria-label="Conversation" tabIndex={-1} data-conversation className="relative flex h-full flex-col bg-surface outline-none">
      {open ? (
        <>
          <Toolbar thread={open} />
          <Swap id={open.id} className="min-h-0 flex-1 grid-rows-[minmax(0,1fr)] [&>*]:min-h-0">
            <Letters key={open.id} thread={open} />
          </Swap>
          <Dock thread={open} />
        </>
      ) : (
        <div className="grid h-full place-items-center overflow-y-auto p-6">{folder.id === "inbox" || narrow ? <AllDone className="bisel-appear" /> : <p className="text-body text-ink-3">Nothing here to read.</p>}</div>
      )}
    </section>
  );
}

function Toolbar({ thread }: { thread: Thread }) {
  const { act, narrow, shown, folder } = useDesk();
  const ids = [thread.id];
  const at = shown.findIndex((each) => each.id === thread.id);
  const done = thread.tray === "archive";
  return (
    <div role="toolbar" aria-label="What to do with it" className={cn("flex shrink-0 items-center gap-0.5 border-b border-line", narrow ? "h-14 px-2" : "h-13 px-3")}>
      {narrow && <IconButton label={`Back to ${folder.name}`} tip={false} onClick={() => goBack(folder.id)} className="me-auto"><ChevronLeft aria-hidden className="size-5! rtl:-scale-x-100" /></IconButton>}
      <IconButton label={done ? "Back to the inbox (E)" : "Archive (E)"} onClick={() => act.archive(ids)}>{done ? <Inbox aria-hidden /> : <Archive aria-hidden />}</IconButton>
      <Popover label="Snooze" align={narrow ? "center" : "start"} trigger={<IconButton label="Snooze (S)" data-key="snooze"><Clock aria-hidden /></IconButton>} className="w-72 p-1.5">{({ close }) => <Laters onPick={(until) => { close(); act.snooze(ids, until); }} />}</Popover>
      <Menu label="Whose it is" align="start" trigger={<IconButton label="Give to someone (A)" data-key="assign"><UserRound aria-hidden /></IconButton>}><Owners ids={ids} /></Menu>
      <Menu label="Labels" align="start" trigger={<IconButton label="Label (L)" data-key="label"><Tags aria-hidden /></IconButton>}><LabelItems ids={ids} /></Menu>
      <IconButton label={thread.unread ? "Mark read (U)" : "Mark unread (U)"} onClick={() => act.unread(ids)}>{thread.unread ? <MailOpen aria-hidden /> : <Mail aria-hidden />}</IconButton>
      {!narrow && at >= 0 && (
        <div className="ms-auto flex items-center gap-0.5">
          <span className="pe-1.5 text-small whitespace-nowrap text-ink-3 tabular-nums">{at + 1} of {shown.length}</span>
          <IconButton size="sm" label="The one above (K)" disabled={at === 0} onClick={() => act.move(-1)}><ChevronUp aria-hidden /></IconButton>
          <IconButton size="sm" label="The one below (J)" disabled={at === shown.length - 1} onClick={() => act.move(1)}><ChevronDown aria-hidden /></IconButton>
        </div>
      )}
    </div>
  );
}

function Letters({ thread }: { thread: Thread }) {
  const { query, company, locale } = useDesk();
  const words = wordsIn(query);
  const scroller = useRef<HTMLDivElement>(null);
  const [unfolded, setUnfolded] = useState(false);
  // Everything but the last two letters is folded away, once there are enough of them.
  const letters = thread.items.filter(isLetter);
  const known = useRef(letters.length);
  const [edge] = useState(() => (letters.length > 4 ? letters.at(-2)!.id : null));
  const cut = edge ? thread.items.findIndex((item) => item.id === edge) : 0;
  const [earlier, later] = [thread.items.slice(0, cut), thread.items.slice(cut)];
  const folded = earlier.filter(isLetter);
  const open = unfolded || (words.length > 0 && folded.some((letter) => has(letter.text, words)));
  const here = company.filter((each) => each.at === thread.id);
  const writing = here.filter((each) => each.writing);

  // It opens on the latest letter, from its first line.
  useLayoutEffect(() => {
    const element = scroller.current!;
    const last = [...element.querySelectorAll<HTMLElement>("[data-letter]")].at(-1);
    if (last) element.scrollTop = last.offsetTop - 12;
  }, []);
  // Something new comes up from the dock, and is followed if that's where the eye was.
  const seen = useRef(new Set(thread.items.map((item) => item.id)));
  useLayoutEffect(() => {
    const element = scroller.current!;
    const fresh = thread.items.filter((item) => !seen.current.has(item.id));
    for (const { id } of fresh) seen.current.add(id);
    if (!fresh.length) return;
    const low = element.scrollHeight - element.scrollTop - element.clientHeight < 400;
    if (letters.length > known.current && low) element.scrollTo({ top: element.scrollHeight, behavior: still() ? "instant" : "smooth" });
    known.current = letters.length;
    if (!still()) for (const { id } of fresh) element.querySelector(`[data-item="${id}"]`)?.animate([{ translate: "0 2.5rem" }, { translate: "0 0" }], { duration: 440, easing: springEasing });
  }, [thread.items, letters.length]);

  // Somebody beginning to write comes up from under the dock too, for whoever is reading the end.
  const busy = writing.length > 0;
  useLayoutEffect(() => {
    const element = scroller.current!;
    if (busy && element.scrollHeight - element.scrollTop - element.clientHeight < 120) element.scrollTo({ top: element.scrollHeight, behavior: still() ? "instant" : "smooth" });
  }, [busy]);

  /** With `after`, what comes before is on the screen, so its day needn't be said again. */
  const lines = (items: Item[], after?: Item) => items.map((item, index) => {
    const before = items[index - 1] ?? after;
    const day = !before || before.at.slice(0, 10) !== item.at.slice(0, 10);
    return (
      <Fragment key={item.id}>
        {day && <li className="flex items-center gap-3 pt-6 pb-1 text-caption text-ink-3 first:pt-3">{dayName(item.at, locale)}<span aria-hidden className="h-px flex-1 bg-line" /></li>}
        {isLetter(item) ? <Written letter={item} thread={thread} words={words} /> : <Done deed={item} />}
      </Fragment>
    );
  });

  return (
    <div className="@container flex h-full min-h-0">
      <div className="flex min-w-0 flex-1 flex-col -outline-offset-2 outline-focus has-[>[data-letters]:focus-visible]:outline-2">
        <header className="mx-auto w-full max-w-[47rem] shrink-0 px-6 pt-5 pb-3 max-[54rem]:px-4 max-[54rem]:pt-4">
          <h2 lang={thread.lang} title={thread.subject.length > 90 ? thread.subject : undefined} className="line-clamp-2 text-heading font-semibold text-balance text-ink"><Marked text={thread.subject} words={words} /></h2>
          <div className="mt-1.5 flex min-h-6 flex-wrap items-center gap-x-2 gap-y-1 text-small text-ink-3">
            <span className="min-w-0 @4xl:hidden">
              <HoverCard label={thread.who} className="max-w-none w-80 p-4" content={<Customer thread={thread} />}>
                <button type="button" className="focus-ring relative block max-w-full cursor-pointer truncate rounded-mark font-medium text-ink underline decoration-line-strong decoration-dotted underline-offset-4 hover:decoration-ink-3 touch:before:absolute touch:before:-inset-y-3 touch:before:inset-x-0">{thread.who}</button>
              </HoverCard>
            </span>
            <span aria-hidden className="@4xl:hidden">·</span>
            <Swap as="span" id={thread.owner ?? "nobody"}>{thread.owner ? `${whoIs(thread.owner)} ${thread.owner === ME ? "have" : "has"} it` : "Nobody has it yet"}</Swap>
            {thread.until && <span className="inline-flex items-center gap-1"><span aria-hidden>·</span><Clock aria-hidden className="size-3.5" />Back {back(thread.until, locale).replace("Tomorrow", "tomorrow")}</span>}
            {thread.labels.map((label) => <Tag key={label} color={labelColor(label)} className="bisel-appear h-5">{label}</Tag>)}
            {here.length > 0 && (
              <span className="bisel-appear ms-auto inline-flex items-center gap-1.5"><AvatarGroup size="sm" people={here} />{firstName(here[0].name)} is {here[0].writing ? "writing" : "reading this"}</span>
            )}
          </div>
        </header>
        <div ref={scroller} data-letters role="group" aria-label="Messages" tabIndex={0} className="fade-y relative min-h-0 flex-1 overflow-y-auto overscroll-contain outline-none">
          <Lightbox label={thread.subject} className="mx-auto w-full max-w-[47rem] px-6 pb-(--dock) max-[54rem]:px-4">
            {folded.length > 0 && (
              <>
                <div className="flex items-center gap-3 pt-2">
                  <span aria-hidden className="h-px w-5 bg-line" />
                  <Button size="sm" aria-expanded={open} onClick={() => setUnfolded(!open)}><ChevronDown aria-hidden className={cn("icon-strong transition-[rotate] duration-(--bisel-duration-spring-fast) ease-spring", open && "rotate-180")} />{open ? "Fold the earlier ones" : `${folded.length} earlier messages`}</Button>
                  <span aria-hidden className="h-px flex-1 bg-line" />
                </div>
                <Reveal open={open}><ol>{lines(earlier)}</ol></Reveal>
              </>
            )}
            <Rearrange as="ol">
              {lines(later, open ? earlier.at(-1) : undefined)}
              {writing.map((each) => (
                <li key={`${each.name} writing`} className="flex items-center gap-3 py-3 text-small text-ink-3">
                  <Avatar name={each.name} decorative />
                  <span className="flex h-7 items-center gap-1 rounded-full bg-surface-3 px-3">{[0, 1, 2].map((dot) => <span key={dot} style={{ animationDelay: `${dot * 180}ms` }} className="size-1.5 animate-pulse rounded-full bg-ink-3 motion-reduce:animate-none" />)}</span>
                  {firstName(each.name)} is writing{team.includes(thread.who) ? "" : " a note"}
                </li>
              ))}
            </Rearrange>
          </Lightbox>
        </div>
      </div>
      <aside aria-label={thread.who} className="hidden w-72 shrink-0 overflow-y-auto border-s border-line p-5 @4xl:block"><Customer thread={thread} /></aside>
    </div>
  );
}

/** One letter. What we send says to whom; a note is boxed in, with a lock, because it isn't one. */
function Written({ letter, thread, words }: { letter: Letter; thread: Thread; words: string[] }) {
  const { locale } = useDesk();
  const ours = team.includes(letter.from);
  const body = (
    <>
      <div className="space-y-3 text-body text-pretty text-ink wrap-anywhere">
        {letter.text.split("\n\n").map((paragraph, index) => <p key={index} className="whitespace-pre-line"><Marked text={paragraph} words={words} /></p>)}
      </div>
      {letter.pictures && (
        <div className="mt-3 flex flex-wrap gap-2">
          {letter.pictures.map(({ id, name }) => {
            const { Picture } = pictures.find((each) => each.id === id)!;
            return <LightboxPicture key={id} name={name} ratio={4 / 3} className="aspect-4/3 w-[min(13rem,calc(50%-0.25rem))] rounded-item"><Picture /></LightboxPicture>;
          })}
        </div>
      )}
      {letter.files && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {letter.files.map((file) => <li key={file.name} className="flex h-9 max-w-full min-w-0 items-center gap-2 rounded-item border border-line px-3 text-small text-ink"><FileIcon name={file.name} /><FileName name={file.name} /><span className="shrink-0 text-ink-3">{formatBytes(file.size, locale)}</span></li>)}
        </ul>
      )}
    </>
  );
  const time = <time dateTime={`${letter.at}Z`} className="ms-auto shrink-0 text-caption text-ink-3 tabular-nums">{hour(letter.at, locale)}</time>;
  if (letter.note) {
    return (
      <li data-letter data-item={letter.id} className="flex gap-3 py-2.5">
        <span className="w-8 shrink-0 pt-3 max-[54rem]:hidden"><Avatar name={letter.from} decorative /></span>
        <div className="min-w-0 flex-1 rounded-card border border-dashed border-line-field bg-surface-2 px-4 py-3">
          <p className="mb-1.5 flex items-center gap-1.5 text-small text-ink-3"><Lock aria-hidden className="size-3.5" /><span className="font-medium text-ink">{whoIs(letter.from)}</span> left a note, for us only{time}</p>
          {body}
        </div>
      </li>
    );
  }
  return (
    <li data-letter data-item={letter.id} className="flex gap-3 py-3">
      <span className="shrink-0 pt-0.5">{ours ? <Avatar name={letter.from} decorative /> : <Face name={letter.from} />}</span>
      <div lang={ours && !thread.lang ? undefined : thread.lang} className="min-w-0 flex-1">
        <p lang="en" className="mb-1 flex items-baseline gap-1.5 text-body"><span className="min-w-0 truncate font-semibold text-ink">{whoIs(letter.from) === "You" ? "You" : letter.from}</span>{ours && <span className="shrink-0 text-small text-ink-3">to {firstName(thread.who)}</span>}{time}</p>
        {body}
      </div>
    </li>
  );
}

/** Who did what in between, in one quiet line. */
function Done({ deed }: { deed: Deed }) {
  const { locale } = useDesk();
  return (
    <li data-item={deed.id} className="flex items-center gap-3 py-1.5 text-small text-ink-3">
      <span className="flex w-8 shrink-0 justify-center"><Avatar name={deed.from} size="sm" decorative /></span>
      <span className="min-w-0"><span className="font-medium text-ink-2">{whoIs(deed.from)}</span> {deed.did}</span>
      <time dateTime={`${deed.at}Z`} className="ms-auto shrink-0 text-caption tabular-nums">{hour(deed.at, locale)}</time>
    </li>
  );
}
