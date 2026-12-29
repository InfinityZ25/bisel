import { Avatar, Ticker, cn } from "@bisel/react";

import { contacts, type Thread } from "./data.js";
import { useDesk } from "./desk.js";
import { address, go } from "./place.js";
import { folderOf } from "./post.js";

/** Ours are in the accent; everyone who writes to us is in grey. */
export const Face = ({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) => <Avatar name={name} size={size} decorative className="bg-surface-3 text-ink-2" />;

/** Who they are, what we've made for them and what else they've written. */
export function Customer({ thread, className }: { thread: Thread; className?: string }) {
  const { post } = useDesk();
  const { kind, place, email, phone, facts = [], about } = contacts[thread.who];
  const others = post.threads.filter((each) => each.who === thread.who && each.id !== thread.id);
  const heading = "text-caption font-medium text-ink-3";
  return (
    <div className={cn("grid gap-5 text-small text-ink-2", className)}>
      <div className="flex items-center gap-3">
        <Face name={thread.who} size="lg" />
        <div className="min-w-0">
          <p className="text-body font-semibold text-ink wrap-anywhere">{thread.who}</p>
          <p className="text-ink-3">{kind}</p>
        </div>
      </div>
      <dl className="grid gap-1">
        {[["Email", email], ["Phone", phone], ["Where", place]].map(([label, value]) => <div key={label} className="flex gap-3"><dt className="w-11 shrink-0 text-ink-3">{label}</dt><dd className="min-w-0 text-ink wrap-anywhere select-text">{value}</dd></div>)}
      </dl>
      {about && <p className="text-pretty">{about}</p>}
      {facts.length > 0 && (
        <div>
          <p className={heading}>{kind === "Supplier" ? "Between us" : "Made for them"}</p>
          <ul className="mt-1 grid gap-1">{facts.map(([name, sum]) => <li key={name} className="flex justify-between gap-3"><span className="min-w-0 text-ink">{name}</span><Ticker className="shrink-0 text-ink-3">{sum}</Ticker></li>)}</ul>
        </div>
      )}
      {others.length > 0 && (
        <div>
          <p className={heading}>Also from them</p>
          <ul className="-mx-2 mt-0.5 grid">
            {others.map((each) => (
              <li key={each.id}>
                <button type="button" onClick={() => go(address(each.tray, each.id))} className="focus-ring-inset flex min-h-8 w-full cursor-pointer items-center gap-3 rounded-item px-2 text-start hover:bg-surface-3 touch:min-h-11">
                  <span lang={each.lang} className="min-w-0 flex-1 truncate text-ink">{each.subject}</span>
                  <span className="shrink-0 text-caption text-ink-3">{folderOf(each.tray).name}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
