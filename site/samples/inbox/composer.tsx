import { Button, FileUpload, FloatingBar, IconButton, Kbd, Menu, MenuItem, Reveal, Segmented, cn } from "@bisel/react";
import { ChevronDown, Lock, MessageSquareText, Paperclip, PenLine, Reply, Send, StickyNote, Trash2 } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";

import { GRACE } from "./actions.js";
import { caretPoint } from "./caret.js";
import { saved, type Thread } from "./data.js";
import { useDesk } from "./desk.js";
import { byKeys } from "./hand.js";
import { firstName, hasWords, type Draft, type Kind } from "./post.js";
import { focusRow, goneToWrite } from "./rows.js";

/** Someone asked to write, so the next composer to open takes the focus. Coming back to one that was open doesn't. */
let wanted = false;
export const wantComposer = () => {
  wanted = true;
  // Already open, nothing will change to tell it.
  const field = document.querySelector<HTMLTextAreaElement>("[data-composer] textarea");
  if (field) takeFocus(field);
};
const takeFocus = (field: HTMLTextAreaElement) => {
  wanted = false;
  goneToWrite();
  field.focus({ preventScroll: true });
  field.setSelectionRange(field.value.length, field.value.length);
};

/** At the bottom of the conversation: the button that answers, what it opens into, and the few seconds in which a letter can still be taken back. */
export function Dock({ thread }: { thread: Thread }) {
  const { post, act } = useDesk();
  const draft = post.drafts[thread.id];
  const out = post.outbox.findLast((each) => each.id === thread.id);
  const name = firstName(thread.who);
  const write = (kind: Kind) => {
    act.write(thread.id, kind);
    wantComposer();
  };
  const shape = draft?.open ? "composer" : out ? "sending" : draft ? "kept" : "closed";
  return (
    <FloatingBar contained id={shape} label="Your answer" className="[&>.bisel-floating-bar-face]:rounded-[calc(var(--bisel-radius-control)+0.375rem)]!">
      {shape === "composer" && <Composer key={thread.id} thread={thread} draft={draft!} />}
      {shape === "sending" && (
        <div className="flex h-12 items-center gap-3 ps-4 pe-2">
          <Countdown key={out!.step} />
          <span className="font-medium">Sending to {name}…</span>
          <Button size="sm" onClick={() => { act.undo(out!.step); wantComposer(); }}>Undo</Button>
        </div>
      )}
      {shape === "kept" && (
        <div className="flex max-w-full items-center gap-1 p-1.5">
          <button type="button" onClick={() => write(draft!.kind)} className="press-wide focus-ring raised flex h-control-md min-w-0 max-w-96 cursor-pointer items-center gap-2 rounded-control px-3.5 text-body hover:bg-control-hover">
            <PenLine aria-hidden className="size-4 shrink-0 text-ink-3" />
            <span className="shrink-0 font-medium">Carry on</span>
            <span className="truncate text-ink-3">{draft!.text.trim() || draft!.files[0]?.name}</span>
          </button>
          <IconButton label="Throw the draft away" onClick={() => act.discard(thread.id)}><Trash2 aria-hidden /></IconButton>
        </div>
      )}
      {shape === "closed" && (
        <div className="flex items-center gap-1 p-1.5">
          <Button variant="primary" icon={<Reply aria-hidden />} onClick={() => write("reply")}>Reply to {name}</Button>
          <Button variant="ghost" icon={<StickyNote aria-hidden />} onClick={() => write("note")}>Note</Button>
        </div>
      )}
    </FloatingBar>
  );
}

/** A ring that closes as the time to change your mind runs out. */
function Countdown() {
  const ring = useRef<SVGCircleElement>(null);
  useEffect(() => {
    const run = ring.current?.animate([{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], { duration: GRACE, fill: "forwards" });
    return () => run?.cancel();
  }, []);
  return (
    <svg viewBox="0 0 18 18" aria-hidden className="size-4.5 shrink-0 -rotate-90 text-accent">
      <circle cx="9" cy="9" r="7.5" fill="none" strokeWidth={2} className="stroke-line-strong" />
      <circle ref={ring} cx="9" cy="9" r="7.5" fill="none" strokeWidth={2} strokeLinecap="round" stroke="currentColor" pathLength={100} strokeDasharray="100 100" strokeDashoffset={100} />
    </svg>
  );
}

type Slash = { from: number; typed: string; x: number; top: number; height: number };

function Composer({ thread, draft }: { thread: Thread; draft: Draft }) {
  const { act } = useDesk();
  const field = useRef<HTMLTextAreaElement>(null);
  const [attaching, setAttaching] = useState(draft.files.length > 0);
  const [slash, setSlash] = useState<Slash | null>(null);
  const [at, setAt] = useState(0);
  const note = draft.kind === "note";
  const name = firstName(thread.who);
  const ready = hasWords(draft);
  const change = (to: Partial<Draft>) => act.draft(thread.id, { ...draft, ...to });
  useEffect(() => {
    if (wanted && field.current) takeFocus(field.current);
  });

  const found = slash ? saved.filter((each) => each.name.toLowerCase().includes(slash.typed.toLowerCase())) : [];
  const open = found.length > 0;
  /** A slash that begins a word, and what's been typed after it. */
  const look = () => {
    const element = field.current!;
    const typed = element.selectionStart === element.selectionEnd && /(?:^|\s)\/([^\n/]{0,20})$/.exec(element.value.slice(0, element.selectionStart));
    if (!typed) return setSlash(null);
    const from = element.selectionStart - typed[1].length - 1;
    if (slash?.from !== from || slash.typed !== typed[1]) setAt(0);
    setSlash({ from, typed: typed[1], ...caretPoint(element, from) });
  };
  /** Put in as if it had been typed, so the browser's own undo takes it out again. */
  const insert = (text: string, from?: number) => {
    const element = field.current!;
    element.focus({ preventScroll: true });
    if (from !== undefined) element.setSelectionRange(from, element.selectionEnd);
    // Said hello already, it isn't said again.
    const begun = element.value.slice(0, element.selectionStart).trim();
    const words = (begun ? text.slice(text.indexOf("\n\n") + 2) : text).replaceAll("{name}", name);
    if (!document.execCommand("insertText", false, words)) {
      element.setRangeText(words, element.selectionStart, element.selectionEnd, "end");
      change({ text: element.value });
    }
    setSlash(null);
  };
  const send = () => {
    if (!ready) return field.current?.focus();
    act.send(thread.id);
    if (byKeys()) focusRow(thread.id);
  };
  const putAway = () => {
    act.putAway(thread.id);
    if (byKeys()) focusRow(thread.id);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return;
    if (open && ["ArrowDown", "ArrowUp", "Enter", "Tab", "Escape"].includes(event.key) && !event.metaKey) {
      event.preventDefault();
      if (event.key === "Escape") setSlash(null);
      else if (event.key === "ArrowDown" || event.key === "ArrowUp") setAt((at + (event.key === "ArrowDown" ? 1 : -1) + found.length) % found.length);
      else insert(found[at].text, slash!.from);
    } else if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      send();
    } else if (event.key === "Escape") {
      event.preventDefault();
      putAway();
    }
  };
  const onPaste = (event: ClipboardEvent) => {
    if (!event.clipboardData.files.length) return;
    event.preventDefault();
    setAttaching(true);
    change({ files: [...draft.files, ...event.clipboardData.files] });
  };

  return (
    <form
      data-composer
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
      onDragEnter={(event) => event.dataTransfer.types.includes("Files") && setAttaching(true)}
      className="flex w-[min(43rem,100cqw)] flex-col"
    >
      <div className="flex items-center gap-3 ps-3 pe-2 pt-2.5">
        <Segmented size="sm" label="Who reads it" value={draft.kind} onValueChange={(kind) => change({ kind })} options={[{ value: "reply", label: "Reply" }, { value: "note", label: "Note" }]} />
        <p className="flex min-w-0 flex-1 items-center gap-1.5 text-small text-ink-3">{note ? <><Lock aria-hidden className="size-3.5 shrink-0" /><span className="truncate">Only the three of you see it</span></> : <span className="truncate">To {thread.who}</span>}</p>
        <IconButton size="sm" label="Put it away, and keep the words" onClick={putAway}><ChevronDown aria-hidden /></IconButton>
      </div>
      <div className={cn("mx-3 mt-2 rounded-item border border-dashed transition-[border-color,background-color] duration-(--bisel-duration-base)", note ? "border-line-field bg-surface-2" : "border-transparent")}>
        <textarea
          ref={field}
          value={draft.text}
          rows={3}
          aria-label={note ? "Note" : `Reply to ${thread.who}`}
          aria-autocomplete="list"
          aria-controls={open ? "saved-replies" : undefined}
          aria-activedescendant={open ? `saved-${at}` : undefined}
          placeholder={note ? "What should the others know?" : "Write, or press / for a saved reply"}
          onChange={(event) => {
            change({ text: event.target.value });
            look();
          }}
          onSelect={() => slash && look()}
          onBlur={() => setSlash(null)}
          onScroll={() => setSlash(null)}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          style={{ fieldSizing: "content" } as React.CSSProperties}
          className="block max-h-[min(22rem,38dvh)] min-h-22 w-full resize-none overflow-y-auto overscroll-contain bg-transparent px-1.5 py-2 text-field leading-5.5 text-ink outline-none placeholder:text-ink-3"
        />
      </div>
      <Reveal open={attaching} className="px-3 pt-2 pb-1">
        <FileUpload value={draft.files} onValueChange={(files) => change({ files })} maxSize={20_000_000} hint="Up to 20 MB each" />
      </Reveal>
      <div className="flex items-center gap-1 p-2">
        <IconButton label={attaching ? "Close the attachments" : "Attach files"} aria-expanded={attaching} onClick={() => setAttaching(!attaching)} className={cn(attaching && "bg-surface-3 text-ink")}><Paperclip aria-hidden /></IconButton>
        <Menu label="Saved replies" align="start" trigger={<IconButton label="Saved replies"><MessageSquareText aria-hidden /></IconButton>}>
          {saved.map((each) => <MenuItem key={each.name} onSelect={() => insert(each.text)}>{each.name}</MenuItem>)}
        </Menu>
        <span className="ms-auto flex items-center gap-2.5">
          <span aria-hidden className="flex items-center gap-1 touch:hidden max-sm:hidden"><Kbd>⌘</Kbd><Kbd>↵</Kbd></span>
          <Button type="submit" variant="primary" icon={note ? <StickyNote aria-hidden /> : <Send aria-hidden />} aria-disabled={!ready || undefined} className="aria-disabled:opacity-50">{note ? "Add note" : "Send"}</Button>
        </span>
      </div>
      <SavedList open={open} at={at} found={found} place={slash} onPoint={setAt} onPick={(index) => insert(found[index].text, slash!.from)} />
    </form>
  );
}

/** What a slash finds, at the slash. The focus stays in the text. */
function SavedList({ open, at, found, place, onPoint, onPick }: { open: boolean; at: number; found: typeof saved; place: Slash | null; onPoint: (index: number) => void; onPick: (index: number) => void }) {
  const panel = useRef<HTMLDivElement>(null);
  const [last, setLast] = useState(found);
  if (open && last !== found && last.map((each) => each.name).join() !== found.map((each) => each.name).join()) setLast(found);
  useLayoutEffect(() => {
    const element = panel.current!;
    if (!open || !place) {
      if (element.matches(":popover-open")) element.hidePopover();
      return;
    }
    if (!element.matches(":popover-open")) {
      element.toggleAttribute("data-instant", byKeys());
      element.showPopover();
    }
    const { offsetWidth: width, offsetHeight: height } = element;
    const above = place.top - height - 6;
    const side = above > 8 ? "top" : "bottom";
    element.dataset.side = side;
    element.style.left = `${Math.max(8, Math.min(place.x - 12, innerWidth - width - 8))}px`;
    element.style.top = `${side === "top" ? above : place.top + place.height + 6}px`;
  });
  return (
    <div ref={panel} popover="manual" className="bisel-floating">
      <ul id="saved-replies" role="listbox" aria-label="Saved replies" className="floating-surface w-72 max-w-[calc(100vw-1rem)] rounded-float p-1">
        {last.map((each, index) => (
          <li
            key={each.name}
            id={`saved-${index}`}
            role="option"
            aria-selected={index === at}
            // The text keeps the focus.
            onPointerDown={(event) => event.preventDefault()}
            onPointerMove={() => index !== at && onPoint(index)}
            onClick={() => onPick(index)}
            className={cn("cursor-pointer rounded-item px-2.5 py-1.5 select-none", index === at && "bg-surface-3")}
          >
            <span className="block text-body text-ink">{each.name}</span>
            <span className="block truncate text-caption text-ink-3">{each.text.split("\n\n")[1]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
