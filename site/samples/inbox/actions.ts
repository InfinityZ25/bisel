/* Everything that can be done to a conversation. Keys, buttons, menus, swipes and drops all end up here. */
import { toast } from "bisel";
import type { Dispatch } from "react";

import { ME, type Item, type Thread } from "./data.js";
import { byKeys } from "./hand.js";
import { address, go, goBack } from "./place.js";
import { firstName, folderOf, hasWords, inFolder, ownerOf, reduce, type Act, type Draft, type Folder, type Kind, type Post, type View } from "./post.js";
import { carryOff, focusRow, listScroller, willReturn, type Way } from "./rows.js";
import { back, clock } from "./time.js";

/** What the actions need to know, as it is at the moment they're called. */
export type Now = { post: Post; folder: Folder; at: string | null; shown: Thread[]; open: Thread | null; narrow: boolean; locale: string };
type Change = { says: string; fields: Extract<Act, { type: "change" }>["fields"]; did?: string; way?: Way; /** Seen where it happens, so nobody has to be told. */ quiet?: boolean; keepPicked?: boolean; /** Its row has already been carried off, by a finger. */ gone?: boolean };

/** How long a letter can still be taken back. */
export const GRACE = 5000;

export function createActions(now: { current: Now }, dispatch: Dispatch<Act>, onScroll: (top: number) => void) {
  let steps = 0;
  const said = new Map<number, number>();
  const ways = new Map<number, { ids: string[]; way: Way }>();
  const view = (): View => ({ address: address(now.current.folder.id, now.current.narrow ? now.current.at : now.current.open?.id), picked: now.current.post.picked, scroll: listScroller()?.scrollTop ?? 0 });
  const named = (ids: string[]) => (ids.length === 1 ? firstName(now.current.post.threads.find((thread) => thread.id === ids[0])!.who) : `${ids.length} conversations`);
  /** After a key, the focus is where the next key is expected. */
  const follow = (id: string | undefined) => id && byKeys() && requestAnimationFrame(() => focusRow(id));

  function change(ids: string[], { says, fields, did, way, quiet, keepPicked, gone }: Change) {
    if (!ids.length) return;
    const step = ++steps;
    const { post, folder, shown, open, narrow, at } = now.current;
    const time = clock();
    const item = did ? (thread: Thread): Item => ({ id: `did-${step}-${thread.id}`, at: time, from: ME, did }) : undefined;
    const act: Act = { type: "change", step, ids, says, view: view(), fields, item, keepPicked };
    const staying = new Set(inFolder(reduce(post, act), folder).map((thread) => thread.id));
    const leaving = shown.filter((thread) => ids.includes(thread.id) && !staying.has(thread.id)).map((thread) => thread.id);
    if (leaving.length && way) {
      ways.set(step, { ids: leaving, way });
      if (!gone) carryOff(leaving, way);
    }
    if (open && leaving.includes(open.id)) {
      const index = shown.indexOf(open);
      const heir = shown.slice(index + 1).find((thread) => !leaving.includes(thread.id)) ?? shown.slice(0, index).findLast((thread) => !leaving.includes(thread.id));
      if (!narrow) go(address(folder.id, heir?.id));
      else if (at) goBack(folder.id);
      follow(heir?.id);
    }
    dispatch(act);
    if (!quiet) said.set(step, toast(says, { action: { label: "Undo", onSelect: () => actions.undo(step) } }));
  }

  const actions = {
    /** Out of the way, or back from there. */
    archive(ids: string[], gone = false) {
      const { post } = now.current;
      if (ids.length && ids.every((id) => post.threads.find((thread) => thread.id === id)?.tray === "archive")) return actions.toInbox(ids);
      change(ids, { says: `Archived: ${named(ids)}`, fields: () => ({ tray: "archive", until: undefined, unread: false }), did: "archived it", way: "start", gone });
    },
    toInbox: (ids: string[]) => change(ids, { says: `Back in the inbox: ${named(ids)}`, fields: () => ({ tray: "inbox", until: undefined }), did: "put it back in the inbox", way: "start" }),
    snooze(ids: string[], until: string) {
      const when = back(until, now.current.locale);
      const words = when === "Tomorrow" ? "tomorrow" : when;
      change(ids, { says: `Snoozed until ${words}: ${named(ids)}`, fields: () => ({ tray: "snoozed", until }), did: `snoozed it until ${words}`, way: "end" });
    },
    assign(ids: string[], owner: string | null) {
      const { threads } = now.current.post;
      if (ids.every((id) => threads.find((thread) => thread.id === id)?.owner === owner)) return;
      const to = owner === ME ? "you" : owner ? firstName(owner) : "nobody";
      change(ids, { says: owner ? `Given to ${to}: ${named(ids)}` : `Nobody’s now: ${named(ids)}`, fields: () => ({ owner }), did: owner === ME ? "took it" : owner ? `gave it to ${to}` : "left it for anyone to take", way: "start" });
    },
    label(ids: string[], name: string) {
      const { threads } = now.current.post;
      const all = ids.every((id) => threads.find((thread) => thread.id === id)?.labels.includes(name));
      change(ids, { says: all ? `No longer ${name}: ${named(ids)}` : `Labelled ${name}: ${named(ids)}`, fields: ({ labels }) => ({ labels: all ? labels.filter((label) => label !== name) : labels.includes(name) ? labels : [...labels, name] }), way: "start", quiet: !all && ids.length === 1, keepPicked: true });
    },
    unread(ids: string[]) {
      const { threads } = now.current.post;
      const all = ids.every((id) => threads.find((thread) => thread.id === id)?.unread);
      change(ids, { says: "Marked unread", fields: () => ({ unread: !all }), quiet: true, keepPicked: true });
    },
    /** Dropped on something in the first pane. */
    drop(target: string, ids: string[]) {
      const folder = folderOf(target);
      if (target === "inbox") actions.toInbox(ids);
      else if (target === "archive") actions.archive(ids);
      else if (target === "snoozed") actions.snooze(ids, "2027-02-03T08:00");
      else if (folder.group === "team") actions.assign(ids, ownerOf(target));
      else if (!ids.every((id) => now.current.post.threads.find((thread) => thread.id === id)?.labels.includes(folder.name))) actions.label(ids, folder.name);
    },
    undo(step?: number) {
      const { past } = now.current.post;
      const found = step === undefined ? past.at(-1) : past.find((each) => each.id === step);
      if (!found) return false;
      const went = ways.get(found.id);
      if (went) willReturn(went.ids, went.way);
      // The last thing done is taken back whole, with where you were. An earlier one leaves you where you are.
      if (found === past.at(-1)) {
        go(found.view.address);
        onScroll(found.view.scroll);
        follow(found.view.address.split("/")[1]);
      }
      dispatch({ type: "undo", step: found.id });
      const told = said.get(found.id);
      if (told) toast.dismiss(told);
      return found.says;
    },

    open(id: string) {
      go(address(now.current.folder.id, id), now.current.narrow);
    },
    /** To the row above or below. With `extend`, both are selected. */
    move(by: 1 | -1, extend = false) {
      const { shown, open, narrow, at, post, folder } = now.current;
      if (!shown.length) return;
      const focused = document.activeElement?.closest<HTMLElement>("[data-row]")?.dataset.row;
      const from = shown.findIndex((thread) => thread.id === (narrow && !at ? focused : open?.id));
      const next = shown[Math.max(0, Math.min(shown.length - 1, from < 0 ? 0 : from + by))];
      if (extend) {
        const here = shown[from] ?? next;
        const both = [here.id, next.id];
        // Coming back over what was selected lets go of it.
        const shrinking = post.picked.includes(next.id) && post.picked.includes(here.id) && here !== next;
        dispatch({ type: "pick", ids: shrinking ? post.picked.filter((id) => id !== here.id) : [...new Set([...post.picked, ...both])] });
      }
      if (!narrow || at) go(address(folder.id, next.id));
      requestAnimationFrame(() => focusRow(next.id));
    },
    pick(id: string) {
      const { picked } = now.current.post;
      dispatch({ type: "pick", ids: picked.includes(id) ? picked.filter((each) => each !== id) : [...picked, id] });
    },
    /** From the conversation that's open to this one. */
    pickTo(id: string) {
      const { shown, open, post } = now.current;
      const [one, other] = [shown.findIndex((thread) => thread.id === open?.id), shown.findIndex((thread) => thread.id === id)].sort((a, b) => a - b);
      dispatch({ type: "pick", ids: [...new Set([...post.picked, ...shown.slice(Math.max(0, one), other + 1).map((thread) => thread.id)])] });
    },
    pickAll: () => dispatch({ type: "pick", ids: now.current.shown.map((thread) => thread.id) }),
    clear: () => now.current.post.picked.length > 0 && dispatch({ type: "pick", ids: [] }),

    /** Opens the composer, with what was already written there. */
    write(id: string, kind: Kind) {
      const draft = now.current.post.drafts[id];
      dispatch({ type: "write", id, draft: hasWords(draft) ? { ...draft, open: true } : { text: "", kind, files: [], open: true } });
    },
    draft: (id: string, draft: Draft) => dispatch({ type: "write", id, draft }),
    /** Puts the composer away. What's in it stays; nothing in it, nothing stays. */
    putAway(id: string) {
      const draft = now.current.post.drafts[id];
      if (draft) dispatch({ type: "write", id, draft: hasWords(draft) ? { ...draft, open: false } : null });
    },
    /** Thrown away, and like everything else it can be taken back. */
    discard(id: string) {
      const draft = now.current.post.drafts[id];
      if (!draft) return;
      const step = ++steps;
      dispatch({ type: "discard", step, id, says: "Draft thrown away", view: view() });
      said.set(step, toast("Draft thrown away", { action: { label: "Undo", onSelect: () => actions.undo(step) } }));
    },
    send(id: string) {
      const draft = now.current.post.drafts[id];
      if (!hasWords(draft)) return;
      const step = ++steps;
      dispatch({ type: "send", step, id, at: clock(), says: draft.kind === "note" ? "Note added" : `Sent to ${named([id])}`, view: view() });
      if (draft.kind === "reply") setTimeout(() => dispatch({ type: "delivered", step }), GRACE);
    },
  };
  return actions;
}
export type Actions = ReturnType<typeof createActions>;
