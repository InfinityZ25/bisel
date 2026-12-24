/* The post and everything that can happen to it: one reducer, with a history that knows how to take each step back. */
import { ME, begun, team, threads, type Item, type Letter, type Thread } from "./data.js";

export type Kind = "reply" | "note";
export type Draft = { text: string; kind: Kind; files: File[]; /** Being written, not only kept. */ open: boolean };
/** Sent, and for a few seconds still ours. */
export type Outgoing = { step: number; id: string; draft: Draft; at: string };
/** Where someone was when they did something: undoing it takes them back there. */
export type View = { address: string; picked: string[]; scroll: number };
type Fields = Partial<Pick<Thread, "tray" | "until" | "owner" | "labels" | "unread">>;
type Before = { id: string; fields: Fields; added: string[]; draft?: Draft };
export type Step = { id: number; says: string; before: Before[]; view: View };
export type Post = { threads: Thread[]; drafts: Record<string, Draft>; outbox: Outgoing[]; picked: string[]; past: Step[] };

export type Act =
  | { type: "change"; step: number; ids: string[]; says: string; view: View; fields: (thread: Thread) => Fields; item?: (thread: Thread) => Item; keepPicked?: boolean }
  | { type: "undo"; step: number }
  | { type: "read"; id: string }
  | { type: "pick"; ids: string[] }
  | { type: "write"; id: string; draft: Draft | null }
  | { type: "discard"; step: number; id: string; says: string; view: View }
  | { type: "send"; step: number; id: string; at: string; says: string; view: View }
  | { type: "delivered"; step: number }
  | { type: "arrives"; id: string; item: Item }
  | { type: "comes"; thread: Thread };

export const start: Post = {
  threads,
  drafts: Object.fromEntries(Object.entries(begun).map(([id, text]) => [id, { text, kind: "reply", files: [], open: true }])),
  outbox: [],
  picked: [],
  past: [],
};

const some = (threads: Thread[], id: string, change: (thread: Thread) => Thread) => threads.map((thread) => (thread.id === id ? change(thread) : thread));
const without = <Value>(record: Record<string, Value>, id: string) => Object.fromEntries(Object.entries(record).filter(([key]) => key !== id));
const letterOf = ({ step, draft, at }: Outgoing): Letter => ({ id: `sent-${step}`, at, from: ME, text: draft.text.trim(), note: draft.kind === "note" || undefined, files: draft.files.length ? draft.files.map(({ name, size }) => ({ name, size })) : undefined });
/** How each of the changed ones was, in the parts that change. */
const asItWas = (thread: Thread, fields: Fields): Fields => Object.fromEntries(Object.keys(fields).map((key) => [key, thread[key as keyof Thread]]));

export function reduce(post: Post, act: Act): Post {
  switch (act.type) {
    case "change": {
      const before: Before[] = [];
      const changed = post.threads.map((thread) => {
        if (!act.ids.includes(thread.id)) return thread;
        const fields = act.fields(thread);
        const item = act.item?.(thread);
        before.push({ id: thread.id, fields: asItWas(thread, fields), added: item ? [item.id] : [] });
        return { ...thread, ...fields, items: item ? [...thread.items, item] : thread.items };
      });
      return { ...post, threads: changed, picked: act.keepPicked ? post.picked : [], past: [...post.past, { id: act.step, says: act.says, before, view: act.view }] };
    }
    case "undo": {
      const step = post.past.find((each) => each.id === act.step);
      if (!step) return post;
      let { threads, drafts } = post;
      for (const { id, fields, added, draft } of step.before) {
        threads = some(threads, id, (thread) => ({ ...thread, ...fields, items: added.length ? thread.items.filter((item) => !added.includes(item.id)) : thread.items }));
        // What was written since stays: nobody wants the older words instead of the newer.
        if (draft && !hasWords(drafts[id])) drafts = { ...drafts, [id]: draft };
      }
      // Something older taken back leaves what's selected now alone.
      const picked = step === post.past.at(-1) ? step.view.picked : post.picked;
      return { ...post, threads, drafts, picked, outbox: post.outbox.filter((each) => each.step !== act.step), past: post.past.filter((each) => each !== step) };
    }
    case "read":
      return { ...post, threads: some(post.threads, act.id, (thread) => ({ ...thread, unread: false })) };
    case "pick":
      return { ...post, picked: act.ids };
    case "write":
      return { ...post, drafts: act.draft ? { ...post.drafts, [act.id]: act.draft } : without(post.drafts, act.id) };
    case "discard":
      return { ...post, drafts: without(post.drafts, act.id), past: [...post.past, { id: act.step, says: act.says, view: act.view, before: [{ id: act.id, fields: {}, added: [], draft: post.drafts[act.id] }] }] };
    case "send": {
      const draft = post.drafts[act.id];
      if (!draft) return post;
      const out: Outgoing = { step: act.step, id: act.id, draft, at: act.at };
      const note = draft.kind === "note";
      const step: Step = { id: act.step, says: act.says, view: act.view, before: [{ id: act.id, fields: {}, added: note ? [`sent-${act.step}`] : [], draft }] };
      return {
        ...post,
        drafts: without(post.drafts, act.id),
        past: [...post.past, step],
        // A note goes nowhere, so there's nothing to wait for.
        ...(note ? { threads: some(post.threads, act.id, (thread) => ({ ...thread, items: [...thread.items, letterOf(out)] })) } : { outbox: [...post.outbox, out] }),
      };
    }
    case "delivered": {
      const out = post.outbox.find((each) => each.step === act.step);
      if (!out) return post;
      return {
        ...post,
        threads: some(post.threads, out.id, (thread) => ({ ...thread, items: [...thread.items, letterOf(out)] })),
        outbox: post.outbox.filter((each) => each !== out),
        // It has gone, and nobody can take it back.
        past: post.past.filter((each) => each.id !== act.step),
      };
    }
    case "arrives":
      return { ...post, threads: some(post.threads, act.id, (thread) => (thread.items.some((item) => item.id === act.item.id) ? thread : { ...thread, items: [...thread.items, act.item] })) };
    case "comes":
      return post.threads.some((thread) => thread.id === act.thread.id) ? post : { ...post, threads: [act.thread, ...post.threads] };
  }
}

export const isLetter = (item: Item): item is Letter => "text" in item;
export const hasWords = (draft: Draft | undefined): draft is Draft => Boolean(draft && (draft.text.trim() || draft.files.length));
export const lettersOf = (thread: Thread) => thread.items.filter(isLetter);
/** What a row shows: the latest letter that isn't a note between us. */
export const latestOf = (thread: Thread) => lettersOf(thread).findLast((letter) => !letter.note) ?? lettersOf(thread).at(-1)!;
/** A letter in one line, without its good morning. */
export const gist = (text: string) => text.replace(/^[^\n]{1,40}[,:]\n\n/, "").replace(/\s+/g, " ").trim();
/** Conversations keep their place when we answer: what orders them is when we were last written to. */
const cameAt = (thread: Thread) => (lettersOf(thread).findLast((letter) => !team.includes(letter.from)) ?? latestOf(thread)).at;

export type Folder = {
  id: string;
  name: string;
  group: "trays" | "team" | "labels";
  holds: (thread: Thread, post: Post) => boolean;
  /** Something dropped on it goes there. */
  takes: boolean;
};

const openWith = (owner: string | null) => (thread: Thread) => thread.tray === "inbox" && thread.owner === owner;
export const folders: Folder[] = [
  { id: "inbox", name: "Inbox", group: "trays", holds: (thread) => thread.tray === "inbox", takes: true },
  { id: "drafts", name: "Drafts", group: "trays", holds: (thread, post) => hasWords(post.drafts[thread.id]), takes: false },
  { id: "snoozed", name: "Snoozed", group: "trays", holds: (thread) => thread.tray === "snoozed", takes: true },
  { id: "archive", name: "Archive", group: "trays", holds: (thread) => thread.tray === "archive", takes: true },
  { id: "maren", name: "You", group: "team", holds: openWith("Maren Holt"), takes: true },
  { id: "idris", name: "Idris", group: "team", holds: openWith("Idris Kane"), takes: true },
  { id: "noemie", name: "Noémie", group: "team", holds: openWith("Noémie Laurent"), takes: true },
  { id: "nobody", name: "Nobody yet", group: "team", holds: openWith(null), takes: true },
  ...["Quote", "Delivery", "Invoice", "Repair", "Timber"].map((name): Folder => ({ id: name.toLowerCase(), name, group: "labels", holds: (thread) => thread.tray !== "archive" && thread.labels.includes(name), takes: true })),
];
export const folderOf = (id: string) => folders.find((folder) => folder.id === id) ?? folders[0];
export const ownerOf = (folder: string) => ({ maren: team[0], idris: team[1], noemie: team[2] })[folder] ?? null;

/** What a folder shows, in its order. `keep` stays in Drafts while its words are being changed. */
export function inFolder(post: Post, folder: Folder, keep?: string | null): Thread[] {
  const held = post.threads.filter((thread) => folder.holds(thread, post) || (folder.id === "drafts" && thread.id === keep && post.drafts[thread.id]));
  return folder.id === "snoozed" ? held.toSorted((one, other) => one.until!.localeCompare(other.until!)) : held.toSorted((one, other) => cameAt(other).localeCompare(cameAt(one)));
}

/** "Maren Holt" is "Maren", but a school or a sawmill is what it's called. */
export const firstName = (name: string) => (/school|sawmill|carriers|finishes|ironmongers|café|^st /i.test(name) ? name : name.split(" ")[0]);
export const whoIs = (name: string) => (name === ME ? "You" : firstName(name));
