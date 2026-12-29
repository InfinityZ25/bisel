import { Avatar, CommandPalette, Dialog, Splitter, SplitterPane, toast, type Command } from "@bisel/react";
import { Archive, AtSign, CheckCheck, CircleDashed, Clock, Folder as FolderIcon, Keyboard, Mail, Reply, StickyNote, Tags, Undo2, UserRound } from "lucide-react";
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";

import { SampleFrame } from "../../parts/sample.js";
import { useLocale } from "../../locale.js";
import { createActions, type Now } from "./actions.js";
import { useCarry } from "./carry.js";
import { Laters, LabelMark } from "./choices.js";
import { useCompany } from "./company.js";
import { wantComposer } from "./composer.js";
import { Conversation } from "./conversation.js";
import { ME, labels, team } from "./data.js";
import { DeskContext, useDesk, type Desk } from "./desk.js";
import { Folders } from "./folders.js";
import { KeySheet, press, useKeys } from "./keys.js";
import { List } from "./list.js";
import { Pages } from "./pages.js";
import { address, go, goBack, useFinger, useNarrow, usePlace } from "./place.js";
import { firstName, folderOf, folders, inFolder, reduce, start, whoIs } from "./post.js";
import { finds, wordsIn } from "./search.js";

export default function Postroom() {
  const [post, dispatch] = useReducer(reduce, start);
  const { folder: where, at } = usePlace();
  const [narrow, finger] = [useNarrow(), useFinger()];
  const locale = useLocale();
  const company = useCompany(dispatch);
  const [query, setQuery] = useState("");
  const [asking, setAsking] = useState<{ what: "keys" | "find" | "snooze" | "assign" | "label"; ids: string[] } | null>(null);

  // On a phone the folders are a page of their own. Under it, the list stays the one it was.
  const [last, setLast] = useState("inbox");
  if (where !== "folders" && where !== last) setLast(where);
  const folder = folderOf(where === "folders" ? last : where);
  const words = wordsIn(query);
  const shown = inFolder(post, folder, at).filter((thread) => finds(thread, words));
  // With nothing chosen the first one is open, and it stays open when another arrives above it.
  const [first, setFirst] = useState({ folder: folder.id, id: shown[0]?.id });
  const standing = (first.folder === folder.id && shown.find((thread) => thread.id === first.id)) || (shown[0] ?? null);
  if (standing && (first.folder !== folder.id || first.id !== standing.id)) setFirst({ folder: folder.id, id: standing.id });
  const open = post.threads.find((thread) => thread.id === at) ?? (narrow ? null : standing);

  const now = useRef<Now>(null!);
  now.current ??= { post, folder, at, shown, open, narrow, locale };
  useLayoutEffect(() => {
    now.current = { post, folder, at, shown, open, narrow, locale };
  });
  const restore = useRef<number | null>(null);
  const [act] = useState(() => createActions(now, dispatch, (top) => (restore.current = top)));
  const meant = post.picked.length ? post.picked : open ? [open.id] : [];

  const ask: Desk["ask"] = (what, ids) => {
    // With buttons on the screen for it, a key only presses them.
    if ((what === "snooze" || what === "assign" || what === "label") && !ids && press(what)) return;
    setAsking({ what, ids: ids ?? meant });
  };
  const desk: Desk = { post, folder, shown, open, meant, query, setQuery, narrow, finger, locale, company, act, ask };
  useKeys(desk);

  // What's selected is what can be seen: a search or another folder lets go of the rest.
  useEffect(() => {
    const { picked } = now.current.post;
    const seen = picked.filter((id) => now.current.shown.some((thread) => thread.id === id));
    if (seen.length < picked.length) dispatch({ type: "pick", ids: seen });
  }, [folder.id, query]);

  // Read for a moment, it's read.
  const opened = open?.id;
  useEffect(() => {
    // Marked unread while it's open, it stays unread.
    if (!opened || !now.current.post.threads.find((thread) => thread.id === opened)?.unread) return;
    const timer = setTimeout(() => dispatch({ type: "read", id: opened }), 900);
    return () => clearTimeout(timer);
  }, [opened]);
  // A composer left empty isn't a draft.
  useEffect(() => {
    if (!opened) return;
    return () => {
      const draft = now.current.post.drafts[opened];
      if (draft && !draft.text.trim() && !draft.files.length) act.putAway(opened);
    };
  }, [opened, act]);
  useSendingElsewhere(desk);

  const carry = useCarry((id) => (post.picked.includes(id) ? post.threads.filter((thread) => post.picked.includes(thread.id)) : post.threads.filter((thread) => thread.id === id)), act.drop);
  const one = <Folders carried={carry.carried} over={carry.over} got={carry.got} />;
  const two = <List held={carry.held} onHold={carry.onHold} restore={restore} />;
  // On its way out a page still shows what it showed.
  const [shownLast, setShownLast] = useState(open);
  if (open && open !== shownLast) setShownLast(open);
  const three = <DeskContext value={narrow && !open ? { ...desk, open: post.threads.find((thread) => thread.id === shownLast?.id) ?? null } : desk}><Conversation /></DeskContext>;

  return (
    <SampleFrame slug="inbox" app>
      <DeskContext value={desk}>
        <main id="bisel-main" tabIndex={-1} className="h-full [--bisel-nav-space:0px] outline-none">
          <h1 className="sr-only">Postroom, the shared inbox of Holt &amp; Kane</h1>
          {narrow ? (
            <Pages depth={where === "folders" ? 0 : at ? 2 : 1} onBack={() => (at ? goBack(folder.id) : go("folders"))}>{[one, two, three]}</Pages>
          ) : (
            // A phone reads the list from the page as it was sent, until the script gives it pages of its own.
            <Splitter name="postroom" className="h-full max-[54rem]:[&>:not(:nth-child(3))]:hidden">
              <SplitterPane defaultSize={15} min={200} max={300}>{one}</SplitterPane>
              <SplitterPane defaultSize={30} min={300} className="overflow-hidden">{two}</SplitterPane>
              <SplitterPane defaultSize={55} min={360} className="overflow-hidden">{three}</SplitterPane>
            </Splitter>
          )}
        </main>
        {carry.face}
        <KeySheet open={asking?.what === "keys"} onClose={() => setAsking(null)} />
        <Asked asking={asking} onClose={() => setAsking(null)} />
        <Commands desk={desk} open={asking?.what === "find"} onOpenChange={(next) => setAsking(next ? { what: "find", ids: [] } : null)} />
      </DeskContext>
    </SampleFrame>
  );
}

/** What's still being sent when you've gone on to something else. */
function useSendingElsewhere({ post, open, act }: Desk) {
  const told = useRef(new Map<number, { toast: number; who: string }>());
  useEffect(() => {
    for (const { step, id } of post.outbox) {
      const who = firstName(post.threads.find((thread) => thread.id === id)!.who);
      const known = told.current.get(step);
      if (open?.id !== id && !known) told.current.set(step, { who, toast: toast(`Sending to ${who}…`, { tone: "loading", duration: Infinity, action: { label: "Undo", onSelect: () => { act.undo(step); wantComposer(); } } }) });
      else if (open?.id === id && known) {
        toast.dismiss(known.toast);
        told.current.delete(step);
      }
    }
    for (const [step, known] of told.current) {
      if (post.outbox.some((each) => each.step === step)) continue;
      told.current.delete(step);
      if (post.threads.some((thread) => thread.items.some((item) => item.id === `sent-${step}`))) toast.update(known.toast, `Sent to ${known.who}`, { tone: "good", duration: 2500 });
      else toast.dismiss(known.toast);
    }
  }, [post, open, act]);
}

const choice = "focus-ring-inset flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-item px-2.5 text-start text-body text-ink hover:bg-surface-3 active:bg-line";

/** The same questions the buttons ask, as a sheet: for a row that was swiped, or where the buttons aren't on the screen. */
function Asked({ asking, onClose }: { asking: { what: string; ids: string[] } | null; onClose: () => void }) {
  const [last, setLast] = useState(asking);
  if (asking && asking !== last && ["snooze", "assign", "label"].includes(asking.what)) setLast(asking);
  const open = Boolean(asking) && asking === last;
  return (
    <Dialog open={open} onClose={onClose} sheet dismissible size="sm" title={last?.what === "snooze" ? "Snooze" : last?.what === "label" ? "Label" : "Give to"}>
      <div className="-mx-2.5"><Choices what={last?.what} ids={last?.ids ?? []} onDone={onClose} /></div>
    </Dialog>
  );
}
function Choices({ what, ids, onDone }: { what?: string; ids: string[]; onDone: () => void }) {
  const { act } = useDesk();
  const pick = (change: () => void) => () => {
    onDone();
    change();
  };
  if (what === "snooze") return <Laters onPick={(until) => pick(() => act.snooze(ids, until))()} />;
  if (what === "label") return labels.map(({ name }) => <button key={name} type="button" onClick={pick(() => act.label(ids, name))} className={choice}><LabelMark name={name} />{name}</button>);
  return [...team, null].map((name) => <button key={name} type="button" onClick={pick(() => act.assign(ids, name))} className={choice}>{name ? <Avatar name={name} size="sm" decorative /> : <CircleDashed aria-hidden className="mx-1 size-4 text-ink-3" />}{name ? whoIs(name) : "Nobody yet"}</button>);
}

/** ⌘K: everything a key does, by name, then the folders and every conversation. */
function Commands({ desk, open, onOpenChange }: { desk: Desk; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { act, meant, post, ask, open: thread } = desk;
  const about = meant.length > 1 ? `${meant.length} conversations` : firstName(post.threads.find((each) => each.id === meant[0])?.who ?? "");
  // Once the palette has gone and given the focus back.
  const after = (run: () => void) => () => setTimeout(run, 60);
  const write = (kind: "reply" | "note") => after(() => { if (thread) { act.write(thread.id, kind); wantComposer(); } });
  const group = about ? `With ${about}` : "Do";
  const commands: Command[] = [
    // An answer goes to the one that's open, so it isn't offered with others selected.
    ...(thread && meant.length === 1 && meant[0] === thread.id ? [
      { id: "reply", label: "Reply", shortcut: "R", icon: <Reply aria-hidden />, group, onSelect: write("reply") },
      { id: "note", label: "Leave a note", shortcut: "N", icon: <StickyNote aria-hidden />, group, onSelect: write("note") },
    ] : []),
    ...(meant.length ? [
      { id: "archive", label: "Archive", shortcut: "E", icon: <Archive aria-hidden />, group, onSelect: after(() => act.archive(meant)) },
      { id: "snooze", label: "Snooze…", shortcut: "S", icon: <Clock aria-hidden />, group, onSelect: after(() => ask("snooze")) },
      { id: "label", label: "Label…", shortcut: "L", icon: <Tags aria-hidden />, group, onSelect: after(() => ask("label")) },
      { id: "unread", label: "Mark unread", shortcut: "U", icon: <Mail aria-hidden />, group, onSelect: after(() => act.unread(meant)) },
      ...team.map((name) => ({ id: `give-${name}`, label: name === ME ? "Take it" : `Give to ${firstName(name)}`, keywords: "assign", icon: <UserRound aria-hidden />, group, onSelect: after(() => act.assign(meant, name)) })),
    ] : []),
    ...(post.past.length ? [{ id: "undo", label: `Undo: ${post.past.at(-1)!.says}`, shortcut: "Z", icon: <Undo2 aria-hidden />, group: "The list", onSelect: after(() => act.undo()) }] : []),
    { id: "all", label: "Select them all", shortcut: "⌘A", icon: <CheckCheck aria-hidden />, group: "The list", onSelect: after(act.pickAll) },
    { id: "keys", label: "Show every key", shortcut: "?", icon: <Keyboard aria-hidden />, group: "The list", onSelect: after(() => ask("keys")) },
    ...folders.map((folder) => ({ id: `folder-${folder.id}`, label: folder.name, detail: folder.group === "labels" ? "Label" : undefined, icon: <FolderIcon aria-hidden />, group: "Go to", onSelect: () => go(folder.id, true) })),
    ...post.threads.map((each) => ({ id: each.id, label: each.subject, detail: each.who, icon: <AtSign aria-hidden />, group: "Conversations", onSelect: () => go(address(each.tray, each.id), true) })),
  ];
  return <CommandPalette open={open} onOpenChange={onOpenChange} commands={commands} placeholder="Do anything, or find a conversation" />;
}
