import { Avatar, Glide, Kbd, Swap, Ticker, cn } from "bisel";
import { Archive, CircleDashed, Clock, Inbox, Keyboard, PenLine, Search } from "lucide-react";
import type { ReactNode } from "react";

import type { Thread } from "./data.js";
import { useDesk } from "./desk.js";
import { LabelMark } from "./choices.js";
import { go } from "./place.js";
import { firstName, folders, inFolder, ownerOf, type Folder } from "./post.js";

const icons: Record<string, ReactNode> = { inbox: <Inbox aria-hidden />, drafts: <PenLine aria-hidden />, snoozed: <Clock aria-hidden />, archive: <Archive aria-hidden />, nobody: <CircleDashed aria-hidden /> };
/** What letting go here would do. */
const offers = (folder: Folder) => ({ inbox: "Back to the inbox", snoozed: "Until tomorrow", archive: "Archive", maren: "Take it", nobody: "Leave for anyone" })[folder.id] ?? (folder.group === "team" ? `Give to ${folder.name}` : `Label ${folder.name}`);

const foot = "focus-ring-inset flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-item px-2.5 text-small text-ink-3 hover:bg-surface-3 hover:text-ink touch:h-11 [&_svg]:size-4";

/** The first pane: where conversations are, whose they are and what they're about. Everything on it but the drafts can be dropped on. */
export function Folders({ carried, over, got }: { carried: Thread[] | null; over: string | null; /** What has just been given something. */ got: string | null }) {
  const { folder: current, post, company, narrow, ask } = useDesk();
  const row = (folder: Folder) => {
    const here = !narrow && folder.id === current.id;
    const count = inFolder(post, folder).length;
    const owner = ownerOf(folder.id);
    const at = company.find((each) => each.name === owner);
    const reading = at && post.threads.find((thread) => thread.id === at.at);
    const taking = over === folder.id;
    return (
      <li key={folder.id}>
        <a
          href={`#${folder.id}`}
          aria-current={here ? "page" : undefined}
          data-takes={folder.takes ? folder.id : undefined}
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey) return;
            event.preventDefault();
            go(folder.id, true);
          }}
          className={cn(
            "group/folder focus-ring-inset flex min-h-8 items-center gap-2.5 rounded-item px-2.5 py-1 text-body transition-[background-color,opacity,box-shadow] duration-(--bisel-duration-press) touch:min-h-11",
            here ? "bg-control font-medium text-ink in-data-thumb:bg-transparent" : "text-ink-2 hover:bg-surface-3 hover:text-ink",
            carried && !folder.takes && "opacity-40",
            taking && "bg-accent-soft text-accent-ink shadow-[inset_0_0_0_1.5px_var(--bisel-accent)] hover:bg-accent-soft hover:text-accent-ink in-data-thumb:bg-accent-soft",
          )}
        >
          <span data-icon className={cn("grid size-5 shrink-0 place-items-center transition-[scale] ease-spring [&_svg]:size-4", got === folder.id ? "scale-140 duration-100" : "duration-500", taking && "scale-115")}>
            {owner ? <Avatar name={owner} size="sm" decorative className="size-5.5 text-[0.5625rem]" /> : (icons[folder.id] ?? <LabelMark name={folder.name} />)}
          </span>
          <span className="min-w-0 flex-1">
            <Swap as="span" id={taking ? "offer" : "name"} className="truncate">{taking ? offers(folder) : folder.name}</Swap>
            {owner && at && reading && (
              <Swap as="span" id={`${at.at} ${at.writing}`} className="text-caption font-normal text-ink-3"><span className="block truncate">{at.writing ? "writing to" : "reading"} {firstName(reading.who)}</span></Swap>
            )}
          </span>
          <Ticker className={cn("shrink-0 text-small tabular-nums", here ? "text-ink-2" : "text-ink-3", !count && "opacity-0", taking && "text-accent-ink")}>{count}</Ticker>
        </a>
      </li>
    );
  };
  const group = (name: Folder["group"]) => folders.filter((folder) => folder.group === name).map(row);
  return (
    <nav aria-label="Folders" className="flex h-full flex-col bg-canvas">
      <div className="flex h-13 shrink-0 items-center gap-2.5 px-5 max-[54rem]:h-14">
        <Postmark />
        <p className="min-w-0 truncate text-title font-semibold text-ink">Postroom</p>
      </div>
      <div className="relative isolate flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-2.5 pt-1 pb-3">
        {!narrow && <Glide watch={`${current.id} ${company.map((each) => each.at).join()}`} className="-z-1 rounded-item raised" />}
        <ul className="grid gap-px">{group("trays")}</ul>
        <div>
          <h2 id="whose" className="px-2.5 pb-1 text-caption font-medium text-ink-3">Whose it is</h2>
          <ul aria-labelledby="whose" className="grid gap-px">{group("team")}</ul>
        </div>
        <div>
          <h2 id="about" className="px-2.5 pb-1 text-caption font-medium text-ink-3">Labels</h2>
          <ul aria-labelledby="about" className="grid gap-px">{group("labels")}</ul>
        </div>
        <div className="mt-auto grid gap-px">
          <button type="button" onClick={() => ask("find")} className={foot}><Search aria-hidden /><span className="flex-1 text-start">Do anything</span><Kbd className="touch:hidden">⌘K</Kbd></button>
          <button type="button" onClick={() => ask("keys")} className={cn(foot, "touch:hidden")}><Keyboard aria-hidden /><span className="flex-1 text-start">Keys</span><Kbd>?</Kbd></button>
        </div>
      </div>
    </nav>
  );
}

/** A pigeonhole with a letter in it. */
const Postmark = () => (
  <svg viewBox="0 0 24 24" aria-hidden className="size-6 shrink-0">
    <rect x="1.5" y="3.5" width="21" height="17" rx="4.5" className="fill-accent" />
    <path d="M6 16.5v-6.2c0-.7.6-1.3 1.3-1.3h9.4c.7 0 1.3.6 1.3 1.3v6.2z" className="fill-on-accent" />
    <path d="m6.4 9.6 4.8 3.4c.5.35 1.1.35 1.6 0l4.8-3.4" fill="none" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className="stroke-accent" />
    <path d="M4.5 16.5h15" fill="none" strokeWidth={2} strokeLinecap="round" className="stroke-accent-muted" />
  </svg>
);
