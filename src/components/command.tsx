"use client";

import { Search } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { cn } from "../lib/cn.js";

import { matches } from "./combobox.js";
import { Modal } from "./dialog.js";
import { Kbd } from "./kbd.js";
import { optionClass } from "./menu.js";
import { useBisel } from "./provider.js";
import { Spinner } from "./spinner.js";

export type Command = {
  id: string;
  label: string;
  /** Items with the same group sit together under its name. */
  group?: string;
  detail?: string;
  /** More to find it by, not shown. */
  keywords?: string;
  icon?: ReactNode;
  shortcut?: ReactNode;
  href?: string;
  onSelect?: () => void;
};

export type CommandPaletteProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Places and actions known beforehand. */
  commands: Command[];
  /** Asks elsewhere too, once there are two letters. */
  search?: (text: string, signal: AbortSignal) => Promise<Command[]>;
  placeholder?: string;
  /** ⌘K or Ctrl K opens it from anywhere. Turn it off to bring your own key. */
  hotkey?: boolean;
};

/** Everything, by name. It is called from the keyboard all day, so it never animates. */
export function CommandPalette({ open, onOpenChange, commands, search, placeholder, hotkey = true }: CommandPaletteProps) {
  const { t, Link } = useBisel();
  const id = useId();
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  const [found, setFound] = useState<{ text: string; items: Command[] }>({ text: "", items: [] });
  const list = useRef<HTMLDivElement>(null);
  const latest = useRef({ open, onOpenChange });
  useEffect(() => {
    latest.current = { open, onOpenChange };
  });
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) {
      setText("");
      setActive(0);
    }
  }

  useEffect(() => {
    if (!hotkey) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return;
      event.preventDefault();
      latest.current.onOpenChange(!latest.current.open);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [hotkey]);

  const asked = text.trim();
  useEffect(() => {
    if (!search || asked.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      search(asked, controller.signal).then(
        (items) => !controller.signal.aborted && setFound({ text: asked, items }),
        () => !controller.signal.aborted && setFound({ text: asked, items: [] }),
      );
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, asked]);

  const known = asked ? commands.filter((command) => matches(`${command.label} ${command.detail ?? ""} ${command.group ?? ""} ${command.keywords ?? ""}`, asked)) : commands;
  // The last answer stays while the next is on its way, so the list doesn't blink.
  const all = [...known, ...(asked.length >= 2 ? found.items : [])];
  const groups = [...new Set(all.map((command) => command.group))];
  const ordered = groups.flatMap((group) => all.filter((command) => command.group === group));
  const at = Math.min(active, Math.max(0, ordered.length - 1));
  const waiting = Boolean(search) && asked.length >= 2 && found.text !== asked;

  useEffect(() => {
    if (open) document.getElementById(`${id}-${at}`)?.scrollIntoView({ block: "nearest" });
  }, [at, open, id]);

  const run = (command: Command) => {
    onOpenChange(false);
    command.onSelect?.();
  };

  return (
    <Modal open={open} onClose={() => onOpenChange(false)} label={placeholder ?? t.search} placement="top" dismissible className="flex w-[min(38rem,calc(100vw-2rem))] flex-col overflow-hidden not-open:hidden">
      <div className="flex h-13 shrink-0 items-center gap-3 border-b border-line px-4">
        {waiting ? <Spinner className="text-ink-3" /> : <Search aria-hidden className="size-4 shrink-0 text-ink-3" />}
        <input
          data-autofocus
          role="combobox"
          aria-expanded
          aria-controls={id}
          aria-activedescendant={ordered[at] ? `${id}-${at}` : undefined}
          aria-label={placeholder ?? t.search}
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder ?? t.search}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setActive((at + (event.key === "ArrowDown" ? 1 : -1) + ordered.length) % Math.max(1, ordered.length));
            } else if (event.key === "Enter" && ordered[at] && !event.nativeEvent.isComposing) {
              event.preventDefault();
              document.getElementById(`${id}-${at}`)?.click();
            }
          }}
          className="h-full min-w-0 flex-1 bg-transparent text-title text-ink outline-none placeholder:text-ink-3"
        />
        <Kbd className="touch:hidden">esc</Kbd>
      </div>
      <div ref={list} id={id} role="listbox" aria-label={placeholder ?? t.search} className="max-h-[min(24rem,60dvh)] overflow-y-auto overscroll-contain p-1.5">
        {groups.map((group) => (
          <div key={group ?? ""} role="group" aria-label={group}>
            {group && <p aria-hidden className="px-2.5 pt-2 pb-1 text-caption font-medium text-ink-3">{group}</p>}
            {ordered.map((command, index) => {
              if (command.group !== group) return null;
              const shared = {
                id: `${id}-${index}`,
                role: "option",
                "aria-selected": index === at,
                "data-active": index === at || undefined,
                tabIndex: -1,
                onPointerMove: () => index !== at && setActive(index),
                onClick: () => run(command),
                className: cn(optionClass, "rounded-[calc(var(--bisel-radius-dialog)-0.375rem)] px-3 py-2"),
              };
              const face = (
                <>
                  {command.icon}
                  <span className="min-w-0 flex-1 truncate">{command.label}</span>
                  {command.detail && <span className="min-w-0 truncate text-small text-ink-3">{command.detail}</span>}
                  {command.shortcut && <Kbd>{command.shortcut}</Kbd>}
                </>
              );
              return command.href ? <Link key={command.id} href={command.href} {...shared}>{face}</Link> : <div key={command.id} {...shared}>{face}</div>;
            })}
          </div>
        ))}
        {!ordered.length && !waiting && (
          <div className="px-4 py-10 text-center">
            <p className="text-body font-medium text-ink">{t.noResults}</p>
            <p className="mt-0.5 text-small text-ink-3">{t.tryAnother}</p>
          </div>
        )}
      </div>
    </Modal>
  );
}
