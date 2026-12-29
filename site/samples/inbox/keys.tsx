import { Dialog, Kbd } from "@bisel/react";
import { useEffect, useRef } from "react";

import { wantComposer } from "./composer.js";
import type { Desk } from "./desk.js";
import { focusRow, goneToWrite } from "./rows.js";

const sheet: { title: string; keys: [string[], string][] }[] = [
  { title: "Going about", keys: [[["J", "↓"], "The next one"], [["K", "↑"], "The one before"], [["↵"], "Read it"], [["Esc"], "Back to the list"], [["/"], "Search this folder"], [["⌘", "K"], "Do anything, by name"]] },
  { title: "With a conversation", keys: [[["E"], "Archive"], [["S"], "Snooze"], [["A"], "Give to someone"], [["L"], "Label"], [["U"], "Mark unread"], [["Z"], "Undo the last thing"]] },
  { title: "With several", keys: [[["X"], "Select"], [["⇧", "J"], "Select on down"], [["⇧", "K"], "Select on up"], [["⌘", "A"], "Select them all"]] },
  { title: "Writing", keys: [[["R"], "Reply"], [["N"], "Leave a note"], [["/"], "A saved reply"], [["⌘", "↵"], "Send"]] },
];

/** Every key there is. They answer here too, so a hand can find them before it needs them. */
export function KeySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} dismissible size="lg" title="Keys" description="Press one to find it. Here they do nothing else.">
      <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
        {sheet.map(({ title, keys }) => (
          <section key={title}>
            <h3 className="text-small font-medium text-ink-3">{title}</h3>
            <dl className="mt-1.5 divide-y divide-line">
              {keys.map(([caps, what]) => (
                <div key={what} className="flex h-9 items-center gap-3">
                  <dt className="min-w-0 flex-1 truncate text-body text-ink">{what}</dt>
                  <dd className="flex items-center gap-1">{caps.map((cap) => <Kbd key={cap} listen className="h-6 min-w-6 text-caption">{cap}</Kbd>)}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Dialog>
  );
}

/** The button that opens something for what's meant: in the bar when several are selected, over the conversation when not. */
export const press = (what: "snooze" | "assign" | "label") => {
  const button = [...document.querySelectorAll<HTMLElement>(`[data-key="${what}"]`)].find((each) => !each.closest("[inert]") && each.checkVisibility());
  if (!button) return false;
  // The button gets the focus once it's closed. The key was pressed on a row, so it goes on to there.
  const row = document.activeElement?.closest<HTMLElement>("[data-open]");
  if (row) button.addEventListener("focus", () => requestAnimationFrame(() => document.activeElement === button && row.isConnected && row.focus({ preventScroll: true })), { once: true });
  button.click();
  return true;
};

/** One place where every key is read. */
export function useKeys(desk: Desk) {
  const latest = useRef(desk);
  useEffect(() => {
    latest.current = desk;
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const { act, meant, open, narrow, ask } = latest.current;
      const target = event.target as HTMLElement;
      // The search field answers to this one by itself.
      if (event.key === "/") goneToWrite();
      if (event.defaultPrevented || event.isComposing || event.altKey || document.querySelector("dialog[open]") || target.closest("textarea, select, [contenteditable=true], [popover], input:not([type=checkbox])")) return;
      const many = event.metaKey || event.ctrlKey;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      const done = () => event.preventDefault();
      if (many) {
        if (key !== "a" || target.closest("[data-conversation]")) return;
        done();
        return act.pickAll();
      }
      const arrow = key === "ArrowDown" || key === "ArrowUp";
      // In the letters the arrows scroll, and on a separator or a tab they're its own.
      if (arrow && target.closest("[data-conversation], [role=separator], [role=radiogroup], nav")) return;
      if (key === "j" || key === "k" || arrow) {
        done();
        return act.move(key === "j" || key === "ArrowDown" ? 1 : -1, event.shiftKey);
      }
      if (event.shiftKey && key !== "?") return;
      const each: Record<string, () => void> = {
        e: () => act.archive(meant),
        u: () => act.unread(meant),
        x: () => {
          const row = document.activeElement?.closest<HTMLElement>("[data-row]")?.dataset.row ?? open?.id;
          if (row) act.pick(row);
        },
        z: () => act.undo(),
        s: () => ask("snooze"),
        a: () => ask("assign"),
        l: () => ask("label"),
        r: () => { if (open) { act.write(open.id, "reply"); wantComposer(); } },
        n: () => { if (open) { act.write(open.id, "note"); wantComposer(); } },
        "?": () => ask("keys"),
        Enter: () => {
          // On a button or a link it's theirs, but on a row it goes on into the letters.
          if (target.closest("a, button") && !target.closest("[data-open]")) return;
          if (narrow) return target.closest<HTMLElement>("[data-open]")?.click();
          document.querySelector<HTMLElement>("[data-letters]:not([data-leave] *)")?.focus();
        },
        Escape: () => {
          if (target.closest("[data-conversation]") && open) return narrow ? history.back() : focusRow(open.id);
          act.clear();
        },
      };
      if (!each[key] || (key === "Enter" && target.closest("a, button") && !target.closest("[data-open]"))) return;
      done();
      each[key]();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
}
