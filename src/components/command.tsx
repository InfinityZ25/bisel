"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { useDrawn, useIsomorphicLayoutEffect } from "../lib/floating.js";
import { Search } from "../lib/icons.js";
import { keyboardInitiated } from "../lib/modality.js";
import { finder } from "../lib/names.js";
import { createSpring, type LiveSpring } from "../lib/spring.js";

import { Modal } from "./dialog.js";
import { Kbd } from "./kbd.js";
import { optionClass } from "./menu.js";
import { useSettings, useWords } from "./provider.js";
import { Spinner } from "./spinner.js";
import { Glide } from "./thumb.js";

export type Command = {
  id: string;
  label: string;
  /** Items with the same group sit together under its name. */
  group?: string;
  detail?: string;
  /** More to find it by, not shown. */
  keywords?: string;
  icon?: ReactNode;
  /** The keys that do it without this, "⌘N", shown at the end of its row. Listening for them is up to you. */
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

/**
 * As tall as the results, following them as they change. The results are there
 * at once; only the edge under them takes a moment, so it never holds up
 * someone who's typing.
 */
function useFollowingHeight(open: boolean) {
  const frame = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const spring = useRef<LiveSpring | null>(null);
  const known = useRef<number | null>(null);
  useIsomorphicLayoutEffect(() => {
    spring.current = createSpring(0, (value, velocity) => {
      if (!frame.current) return;
      const resting = velocity === 0 && value === known.current;
      frame.current.style.height = resting ? "" : `${value}px`;
    });
    return () => spring.current?.stop();
  }, []);
  // After every render: any of them may have changed the results.
  useIsomorphicLayoutEffect(() => {
    const height = open && list.current ? list.current.offsetHeight : null;
    const before = known.current;
    known.current = height;
    if (height === null || height === before || !spring.current) return;
    if (before === null) return spring.current.jump(height);
    spring.current.to(height, { response: 0.22 });
    // Drawn where it was, until the first step.
    if (spring.current.value !== height) frame.current!.style.height = `${spring.current.value}px`;
  });
  // The dialog has no height until it's shown, which is after the effect above. Without this the first letter would open it again from nothing.
  useEffect(() => {
    if (!open || !list.current) return;
    known.current = list.current.offsetHeight;
    spring.current?.jump(known.current);
  }, [open]);
  return { frame, list };
}

/** Where each group starts and ends, in a list where they're together. */
function stretches(commands: Command[]) {
  const found: { group?: string; from: number; to: number }[] = [];
  commands.forEach(({ group }, index) => {
    const last = found.at(-1);
    if (last && last.group === group) last.to = index + 1;
    else found.push({ group, from: index, to: index + 1 });
  });
  return found;
}

/** How many commands are drawn to begin with, for every letter that's typed: about three screens. And how many come at a time under them. */
const FIRST = 30;
const STEP = 60;

const commandPaletteWords = { loading: say.loading, noResults: say.noResults, search: say.search, tryAnother: say.tryAnother };

/** Everything, by name. From the keyboard, where it's called all day, it is simply there. */
export function CommandPalette({ open, onOpenChange, commands, search, placeholder, hotkey = true }: CommandPaletteProps) {
  const { Link } = useSettings();
  const t = useWords(commandPaletteWords);
  const id = useId();
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  /** How many are drawn. The rest are as good as there, and come as someone scrolls down to them. */
  const [room, setRoom] = useState(FIRST);
  const [found, setFound] = useState<{ text: string; items: Command[] }>({ text: "", items: [] });
  /** Enter was pressed before the answer was here. */
  const [early, setEarly] = useState(false);
  const { frame, list } = useFollowingHeight(open);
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
      setRoom(FIRST);
    }
    setEarly(false);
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

  const live = useDrawn(open);
  const ordered = useMemo(() => {
    if (!live) return [];
    const known = asked ? commands.filter(finder(asked, (command) => `${command.label} ${command.detail ?? ""} ${command.group ?? ""} ${command.keywords ?? ""}`)) : commands;
    const groups = new Map<string | undefined, Command[]>();
    // The last answer stays while the next is on its way, so the list doesn't blink.
    for (const command of asked.length >= 2 ? [...known, ...found.items] : known) {
      const group = groups.get(command.group);
      if (group) group.push(command);
      else groups.set(command.group, [command]);
    }
    return [...groups.values()].flat();
  }, [live, commands, asked, found]);
  const at = Math.min(active, Math.max(0, ordered.length - 1));
  const drawn = ordered.slice(0, Math.max(room, at + FIRST));
  const waiting = Boolean(search) && asked.length >= 2 && found.text !== asked;
  // So does the word that there's nothing.
  const [nothing, setNothing] = useState(false);
  const none = !ordered.length && (nothing || !waiting);
  if (none !== nothing) setNothing(none);

  /** Whether it's from the answer to something typed before this. With the arrows it can still be chosen: then it's been looked at. */
  const old = waiting && at === 0 && (!ordered[0] || found.items.includes(ordered[0]));
  useEffect(() => {
    if (!early || waiting) return;
    setEarly(false);
    document.getElementById(`${id}-${at}`)?.click();
  }, [early, waiting, at, id]);

  useEffect(() => {
    // The pointer is already on something it can see.
    if (open && keyboardInitiated()) document.getElementById(`${id}-${at}`)?.scrollIntoView({ block: "nearest" });
  }, [at, open, id]);

  // Before the last ones come into view there are more under them.
  const end = useRef<HTMLSpanElement>(null);
  const more = drawn.length < ordered.length;
  useEffect(() => {
    if (!more || !end.current) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setRoom(drawn.length + STEP), { root: end.current.parentElement, rootMargin: "0px 0px 480px" });
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [more, drawn.length]);

  const run = (command: Command) => {
    onOpenChange(false);
    command.onSelect?.();
  };

  return (
    <Modal open={open} onClose={() => onOpenChange(false)} label={placeholder ?? t.search} placement="top" dismissible className="flex w-[min(38rem,calc(100vw-2rem))] flex-col over:overflow-hidden not-open:not-data-leaving:hidden">
      <div className="flex h-13 shrink-0 items-center gap-3 border-b border-line px-4">
        <span className="bisel-swap shrink-0 text-ink-3 [&_svg]:size-4">
          <span className="grid" data-hidden={waiting || undefined}><Search aria-hidden /></span>
          <span className="grid" data-hidden={!waiting || undefined}>{waiting && <Spinner />}</span>
        </span>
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
            setRoom(FIRST);
            setEarly(false);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setEarly(false);
              setActive((at + (event.key === "ArrowDown" ? 1 : -1) + ordered.length) % Math.max(1, ordered.length));
            } else if (event.key === "Enter" && (ordered[at] || waiting) && !event.nativeEvent.isComposing) {
              event.preventDefault();
              // Whoever types and presses Enter in one go means what they typed, not what was still there from before.
              if (old) setEarly(true);
              else document.getElementById(`${id}-${at}`)?.click();
            }
          }}
          className="h-full min-w-0 flex-1 bg-transparent text-title text-ink outline-none placeholder:text-ink-3"
        />
        <Kbd className="touch:hidden">esc</Kbd>
      </div>
      <div ref={frame} className="min-h-0 overflow-hidden">
        <div ref={list}>
          <div id={id} role="listbox" aria-label={placeholder ?? t.search} hidden={none} className="fade-y relative isolate max-h-[min(24rem,60dvh)] overflow-y-auto overscroll-contain p-1.5">
            {ordered.length > 0 && <Glide watch={`${at} ${drawn.map((command) => command.id).join(" ")}`} className="bisel-highlight rounded-[calc(var(--bisel-radius-dialog)-0.375rem)] bg-surface-3" />}
            {stretches(drawn).map(({ group, from, to }) => (
              <div key={group ?? ""} role="group" aria-label={group}>
                {group && <p aria-hidden className="px-3 pt-2 pb-1 text-caption font-medium text-ink-3">{group}</p>}
                {drawn.slice(from, to).map((command, place) => {
                  const index = from + place;
                  const shared = {
                    id: `${id}-${index}`,
                    role: "option",
                    "aria-selected": index === at,
                    // Said when they aren't all there to be counted.
                    "aria-posinset": more ? index + 1 : undefined,
                    "aria-setsize": more ? ordered.length : undefined,
                    "data-active": index === at || undefined,
                    tabIndex: -1,
                    onPointerMove: () => index !== at && setActive(index),
                    onClick: () => run(command),
                    // The first of a group brings the group's name into view with it.
                    className: cn(optionClass, "scroll-my-1.5 over:rounded-[calc(var(--bisel-radius-dialog)-0.375rem)] over:px-3 over:py-2 in-data-thumb:not-active:data-active:bg-transparent", !place && "scroll-mt-10"),
                  };
                  const face = (
                    <>
                      {command.icon}
                      <span className="min-w-0 grow truncate">{command.label}</span>
                      {/* Short of room it's this that gives way. */}
                      {command.detail && <span className="min-w-0 shrink-[8] truncate text-small text-ink-3">{command.detail}</span>}
                      {command.shortcut && <Kbd>{command.shortcut}</Kbd>}
                    </>
                  );
                  return command.href ? <Link key={command.id} href={command.href} {...shared}>{face}</Link> : <div key={command.id} {...shared}>{face}</div>;
                })}
              </div>
            ))}
            {more && <span ref={end} aria-hidden className="block h-px" />}
          </div>
          {none && (
            <div className="px-5.5 py-11.5 text-center">
              <p className="text-body font-medium text-ink">{t.noResults}</p>
              <p className="mt-0.5 text-small text-ink-3">{t.tryAnother}</p>
            </div>
          )}
        </div>
      </div>
      <p role="status" className="sr-only">{none ? `${t.noResults}. ${t.tryAnother}` : waiting && !ordered.length ? t.loading : ""}</p>
    </Modal>
  );
}
