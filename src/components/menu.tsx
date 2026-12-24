"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type ComponentProps, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { both } from "../lib/events.js";
import { controlIn, useDrawn, useFloating, useIsomorphicLayoutEffect, type Align, type Anchor } from "../lib/floating.js";
import { Check, ChevronDown, ChevronRight } from "../lib/icons.js";
import { keyboardInitiated } from "../lib/modality.js";
import { fold } from "../lib/names.js";
import { useMergedRefs } from "../lib/refs.js";

import { Button } from "./button.js";
import { useSettings } from "./provider.js";

const rowClass =
  "relative flex w-full cursor-pointer items-center gap-2.5 rounded-item px-2.5 py-1.5 text-start text-body outline-none select-none touch:min-h-11 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 [&>svg]:size-4 [&>svg]:shrink-0";
/** What it's painted with, when it isn't one that destroys something. */
const plain = "text-ink active:bg-line [&>svg]:text-ink-3";
/** A row in anything that lists choices. Pointer and arrows share one highlight, so there are never two. */
export const optionClass = `${rowClass} ${plain} data-active:bg-surface-3`;

/**
 * What the pointer or the arrows are on, in a list of choices: it goes from
 * entry to entry under the pointer, and is there at once from the keyboard.
 * Put it first in a positioned, isolated list, and give it the entry or its id.
 */
export function Highlight({ at: given, className }: { at: HTMLElement | string | null; className?: string }) {
  const face = useRef<HTMLSpanElement>(null);
  useIsomorphicLayoutEffect(() => {
    const element = face.current;
    if (!element) return;
    const at = typeof given === "string" ? document.getElementById(given) : given;
    const appearing = element.hidden;
    element.hidden = !at;
    element.parentElement?.toggleAttribute("data-thumb", Boolean(at));
    if (!at) return void delete element.dataset.ready;
    element.toggleAttribute("data-instant", keyboardInitiated());
    element.style.width = `${at.offsetWidth}px`;
    element.style.height = `${at.offsetHeight}px`;
    element.style.translate = `${at.offsetLeft}px ${at.offsetTop}px`;
    if (appearing) requestAnimationFrame(() => (element.dataset.ready = ""));
  });
  return <span ref={face} aria-hidden hidden className={cn("bisel-thumb bisel-highlight rounded-item", className ?? "bg-surface-3")} />;
}

type Level = {
  /** Closes the whole menu, however deep. */
  close: () => void;
  /** The submenu of this list that is open, and the way to open or close one. */
  sub: string | null;
  setSub: (id: string | null) => void;
  /** The pointer is over this entry. */
  point: (event: PointerEvent<HTMLElement>, disabled?: boolean) => void;
  /** Tells the list where the open submenu is, and its entry. */
  opened: (places: { row: HTMLElement; panel: HTMLElement } | null) => void;
  /** Some of this list's own entries can be ticked, so they all leave room for one. */
  ticks: boolean;
  /** Says that one can. Returns what takes it back. */
  tick: () => () => void;
};

const Level = createContext<Level>({ close: () => {}, sub: null, setSub: () => {}, point: () => {}, opened: () => {}, ticks: false, tick: () => () => {} });

const ITEM = "[role^=menuitem]:not([aria-disabled=true])";
type Point = { x: number; y: number };

/** Whether a point is inside the triangle from where the pointer left an entry to the near side of its submenu. */
function headingFor(panel: HTMLElement, from: Point, at: Point) {
  const box = panel.getBoundingClientRect();
  const near = box.left >= from.x ? box.left : box.right <= from.x ? box.right : null;
  if (near === null) return false;
  const along = (at.x - from.x) / (near - from.x);
  if (along < 0 || along > 1) return false;
  const above = from.y + (box.top - 8 - from.y) * along;
  const below = from.y + (box.bottom + 8 - from.y) * along;
  return at.y >= above - 2 && at.y <= below + 2;
}

type MenuListProps = ComponentProps<"div"> & { label: string; open: boolean; close: () => void; /** From a submenu, to the entry it came from. */ back?: () => void };

function MenuList({ label, open, close, back, className, children, ref, onKeyDown: theirKeyDown, onFocus, onPointerLeave, ...props }: MenuListProps) {
  const list = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });
  /** The entry with the highlight. It's the one with the focus, or the one whose submenu has it. */
  const [marked, setMarked] = useState<HTMLElement | null>(null);
  const [sub, setSub] = useState<string | null>(null);
  const opened = useRef<{ row: HTMLElement; panel: HTMLElement } | null>(null);
  const left = useRef<Point>({ x: 0, y: 0 });
  const waiting = useRef(0);
  useEffect(() => () => clearTimeout(waiting.current), []);
  const [ticked, setTicked] = useState(0);
  const mine = (element: Element | null) => element?.closest("[role=menu]") === list.current;
  const items = () => [...(list.current?.querySelectorAll<HTMLElement>(ITEM) ?? [])].filter(mine);
  if (!open && sub) setSub(null);

  const level: Level = {
    ticks: ticked > 0,
    tick: () => {
      setTicked((count) => count + 1);
      return () => setTicked((count) => count - 1);
    },
    close,
    sub,
    setSub,
    opened: (places) => {
      opened.current = places;
    },
    point: (event, disabled) => {
      clearTimeout(waiting.current);
      const row = event.currentTarget;
      const at = { x: event.clientX, y: event.clientY };
      const take = () => (disabled ? list.current : row)?.focus({ preventScroll: true });
      if (opened.current?.row === row) left.current = at;
      // On its way to an open submenu the pointer crosses other entries. They only count if it stops there.
      else if (opened.current && headingFor(opened.current.panel, left.current, at)) return void (waiting.current = window.setTimeout(take, 140));
      if (row !== document.activeElement) take();
    },
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!mine(event.target as Element)) return;
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLElement);
    const go = (index: number) => {
      event.preventDefault();
      all[(index + all.length) % all.length]?.focus();
    };
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    if (event.key === "ArrowDown") go(at + 1);
    else if (event.key === "ArrowUp") go(at < 0 ? all.length - 1 : at - 1);
    else if (event.key === "Home") go(0);
    else if (event.key === "End") go(all.length - 1);
    else if (event.key === "Tab") close();
    else if (event.key === (rtl ? "ArrowRight" : "ArrowLeft")) back?.();
    else if (event.key === (rtl ? "ArrowLeft" : "ArrowRight")) {
      if (all[at]?.getAttribute("aria-haspopup")) all[at].click();
    } else if (event.key.length === 1 && event.key !== " " && !event.metaKey && !event.ctrlKey && !event.altKey) {
      // Typing goes to the entry that starts that way; the same letter again, to the next one.
      const now = event.timeStamp;
      typed.current = { text: now - typed.current.at < 600 ? typed.current.text + fold(event.key) : fold(event.key), at: now };
      const { text } = typed.current;
      const repeated = [...text].every((letter) => letter === text[0]);
      const wanted = repeated ? text[0] : text;
      const order = [...all.slice(at + (repeated ? 1 : 0)), ...all.slice(0, Math.max(0, at + (repeated ? 1 : 0)))];
      order.find((item) => fold(item.textContent ?? "").startsWith(wanted))?.focus();
    }
  };

  return (
    <Level value={level}>
      <div
        role="menu"
        aria-label={label}
        tabIndex={-1}
        {...props}
        ref={useMergedRefs(list, ref)}
        data-menu
        onKeyDown={both(theirKeyDown, onKeyDown)}
        onFocus={both(onFocus, (event) => {
          if (!mine(event.target)) return;
          const item = event.target.closest<HTMLElement>(ITEM);
          setMarked(item);
          if (opened.current && opened.current.row !== item) setSub(null);
        })}
        onPointerLeave={both(onPointerLeave, (event) => {
          clearTimeout(waiting.current);
          // Out of the menu, nothing is chosen.
          if (event.pointerType === "mouse" && open && !sub) list.current?.focus({ preventScroll: true });
        })}
        className={cn("floating-surface relative isolate flex max-h-[inherit] max-w-80 min-w-52 flex-col overflow-y-auto overscroll-contain rounded-float p-1 outline-none", className)}
      >
        <Highlight at={marked} className={marked?.dataset.tone === "bad" ? "bg-bad-soft" : undefined} />
        {children}
      </div>
    </Level>
  );
}

/** Opened with the keyboard, a menu starts on its first entry; with the pointer, on none. */
function focusMenu(panel: HTMLElement | null) {
  const menu = panel?.querySelector<HTMLElement>("[data-menu]");
  const first = menu?.querySelector<HTMLElement>(ITEM);
  (keyboardInitiated() ? (first ?? menu) : menu)?.focus({ preventScroll: true });
}

export type MenuProps = Omit<ComponentProps<"div">, "children"> & {
  /** What the menu is for. Also the text of its button when there's no trigger. */
  label: string;
  /** Your own button. Left out, it is a secondary Button with the label. */
  trigger?: ReactNode;
  align?: Align;
  /** Something whose right click, or long press, opens this same menu where the pointer is. */
  area?: () => HTMLElement | null;
  /** Whether it's open, when the page decides. Left out, its button does. */
  open?: boolean;
  /** Open from the start. */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
};

/**
 * A short list of actions or places. Arrows and typing move through it. With a
 * mouse it opens as the button is pressed: let go to look, or keep it down,
 * drag to an entry and let go there.
 */
export function Menu({ label, trigger, align = "end", area, children, open: given, defaultOpen = false, onOpenChange, id: ownId, ...props }: MenuProps) {
  const [own, setOwn] = useState(defaultOpen);
  const open = given ?? own;
  const setOpen = (next: boolean) => {
    setOwn(next);
    if (next !== open) onOpenChange?.(next);
  };
  const [at, setAt] = useState<Anchor>(null);
  const wrapper = useRef<HTMLSpanElement>(null);
  const made = useId();
  const id = ownId ?? made;
  const button = () => controlIn(wrapper.current);
  const close = () => {
    setOpen(false);
    button()?.focus({ preventScroll: true });
  };
  const panel = useFloating({ open, anchor: () => at ?? button(), align: at ? "start" : align, gap: at ? 2 : undefined, onDismiss: (reason) => (reason === "escape" ? close() : setOpen(false)) });
  const drawn = useDrawn(open);
  const areaRef = useRef(area);
  const openNow = useRef(setOpen);
  useEffect(() => {
    openNow.current = setOpen;
  });
  useEffect(() => {
    const element = areaRef.current?.();
    if (!element) return;
    const onContextMenu = (event: globalThis.MouseEvent) => {
      if ((event.target as Element).closest("input, textarea, [contenteditable=true]")) return;
      event.preventDefault();
      if (panel.current?.contains(event.target as Node)) return;
      // From the keyboard's menu key it has no place of its own, so it opens at its button.
      setAt(event.clientX || event.clientY ? { x: event.clientX, y: event.clientY } : null);
      openNow.current(true);
    };
    element.addEventListener("contextmenu", onContextMenu);
    return () => element.removeEventListener("contextmenu", onContextMenu);
  }, [panel]);

  useEffect(() => {
    const element = controlIn(wrapper.current);
    if (!element) return;
    element.setAttribute("aria-haspopup", "menu");
    element.setAttribute("aria-expanded", String(open));
    if (open) element.setAttribute("aria-controls", id);
    else element.removeAttribute("aria-controls");
  }, [open, id]);
  // Open from the start, it leaves the focus where it is.
  const seen = useRef(open);
  useEffect(() => {
    if (open && !seen.current) focusMenu(panel.current);
    if (!open) seen.current = false;
  }, [open, at, panel]);
  const fromButton = (next: boolean) => {
    setAt(null);
    setOpen(next);
  };
  /** The press that opened it, whose click must not close it again. */
  const press = useRef(false);
  const onPointerDown = (event: PointerEvent) => {
    const trigger = button();
    press.current = false;
    if (open || event.button !== 0 || event.pointerType !== "mouse" || !trigger?.contains(event.target as Node) || trigger.matches(":disabled, [aria-disabled=true]")) return;
    press.current = true;
    fromButton(true);
    const start = { x: event.clientX, y: event.clientY };
    const letGo = (up: globalThis.PointerEvent) => {
      if (up.type === "pointercancel" || Math.hypot(up.clientX - start.x, up.clientY - start.y) < 8) return;
      const under = document.elementFromPoint(up.clientX, up.clientY);
      if (trigger.contains(under)) return;
      if (!panel.current?.contains(under)) return openNow.current(false);
      under?.closest<HTMLElement>(ITEM)?.click();
      // The browser's own click then lands on whatever holds both the button and the entry.
      const stop = (click: Event) => click.stopPropagation();
      addEventListener("click", stop, { capture: true, once: true });
      setTimeout(() => removeEventListener("click", stop, true));
    };
    addEventListener("pointerup", letGo, { once: true });
  };

  return (
    <span
      ref={wrapper}
      className="contents"
      onPointerDown={onPointerDown}
      // The menu has the focus from the start of the press, and keeps it.
      onMouseDown={(event) => press.current && event.preventDefault()}
      onClick={(event) => {
        if (button()?.contains(event.target as Node) && !(press.current && event.detail)) fromButton(!open);
      }}
      onKeyDown={(event) => {
        if (open || !button()?.contains(event.target as Node) || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return;
        event.preventDefault();
        fromButton(true);
      }}
    >
      {trigger ?? (
        <Button className="pe-3">
          {label}
          <ChevronDown aria-hidden className="text-ink-3" />
        </Button>
      )}
      <div ref={panel} popover="manual" className="bisel-floating">
        {drawn && <MenuList {...props} id={id} label={label} open={open} close={close}>{children}</MenuList>}
      </div>
    </span>
  );
}

export type ContextMenuProps = {
  label: string;
  /** The entries, the same ones a Menu takes. Offer them somewhere visible too: nobody guesses a right click. */
  menu: ReactNode;
  children: ReactNode;
};

/** The same menu, where the pointer is: a right click, a long press, or the keyboard's menu key. */
export function ContextMenu({ label, menu, children }: ContextMenuProps) {
  const [at, setAt] = useState<Anchor>(null);
  const [open, setOpen] = useState(false);
  const returnTo = useRef<HTMLElement | null>(null);
  const id = useId();
  const panel = useFloating({
    open,
    anchor: () => at,
    gap: 2,
    onDismiss: (reason) => {
      setOpen(false);
      if (reason === "escape") returnTo.current?.focus({ preventScroll: true });
    },
  });
  const drawn = useDrawn(open);
  useEffect(() => {
    if (open) focusMenu(panel.current);
  }, [open, at, panel]);
  return (
    <span
      className="contents"
      onContextMenu={(event: MouseEvent) => {
        if (panel.current?.contains(event.target as Node)) return event.preventDefault();
        event.preventDefault();
        returnTo.current = document.activeElement as HTMLElement | null;
        const box = (event.target as Element).getBoundingClientRect();
        const fromKeyboard = event.clientX === 0 && event.clientY === 0;
        setAt(fromKeyboard ? { x: box.left, y: box.bottom } : { x: event.clientX, y: event.clientY });
        setOpen(true);
      }}
    >
      {children}
      <div ref={panel} popover="manual" className="bisel-floating">
        {drawn && <MenuList
          id={id}
          label={label}
          open={open}
          close={() => {
            setOpen(false);
            returnTo.current?.focus({ preventScroll: true });
          }}
        >
          {menu}
        </MenuList>}
      </div>
    </span>
  );
}

export type MenuItemProps = {
  icon?: ReactNode;
  /** A second, quieter line. */
  description?: ReactNode;
  /** The keys that do the same without the menu. */
  shortcut?: ReactNode;
  /** Red for what can't be undone. Put it last, after a separator. */
  tone?: "default" | "bad";
  /** Makes it a choice that is on or off, with a check. */
  checked?: boolean;
  disabled?: boolean;
  /** Goes somewhere instead of doing something. */
  href?: string;
  onSelect?: () => void;
  children: ReactNode;
};

/** One menu's highlight, going from entry to entry. Until it's there, an entry draws its own. */
const itemClass = cn(rowClass, "in-data-thumb:not-active:focus:bg-transparent");
const plainItem = cn(plain, "focus:bg-surface-3");

/** Where a tick would be, so that every entry's words start in the same place. */
const NoTick = () => (useContext(Level).ticks ? <span aria-hidden className="size-4 shrink-0" /> : null);

/** One entry of a Menu. Choosing it closes the menu, then acts. */
export function MenuItem({ icon, description, shortcut, tone = "default", checked, disabled, href, onSelect, children }: MenuItemProps) {
  const { close, point, tick } = useContext(Level);
  const { Link } = useSettings();
  const ticks = checked !== undefined;
  useIsomorphicLayoutEffect(() => (ticks ? tick() : undefined), [ticks]);
  const shared = {
    role: checked === undefined ? "menuitem" : "menuitemcheckbox",
    "aria-checked": checked,
    "aria-disabled": disabled || undefined,
    tabIndex: -1,
    "data-tone": tone === "bad" ? "bad" : undefined,
    onPointerMove: (event: PointerEvent<HTMLElement>) => point(event, disabled),
    onClick: (event: MouseEvent) => {
      if (disabled) return event.preventDefault();
      close();
      onSelect?.();
    },
    className: cn(itemClass, tone === "bad" ? "text-bad focus:bg-bad-soft active:bg-bad-soft" : plainItem),
  };
  const content = (
    <>
      {checked === undefined ? <NoTick /> : <span className="grid size-4 shrink-0 place-items-center">{checked && <Check aria-hidden className="icon-strong size-3.5 text-accent-ink" />}</span>}
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block truncate">{children}</span>
        {description && <span className="block text-caption text-ink-3">{description}</span>}
      </span>
      {shortcut && <kbd className="ms-4 shrink-0 font-sans text-caption text-ink-3">{shortcut}</kbd>}
    </>
  );
  return href && !disabled ? <Link href={href} {...shared}>{content}</Link> : <button type="button" {...shared}>{content}</button>;
}

export type SubmenuProps = {
  label: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
  /** More entries. One level is enough: past that, a dialog is easier. */
  children: ReactNode;
};

/**
 * An entry that opens more entries beside it. The pointer can cross the others
 * on its way there without closing it. → goes in and ← comes back.
 */
export function Submenu({ label, icon, disabled, children }: SubmenuProps) {
  const { close, sub, setSub, point, opened } = useContext(Level);
  const id = useId();
  const row = useRef<HTMLButtonElement>(null);
  const timer = useRef(0);
  const open = sub === id;
  const [name, setName] = useState("");
  const back = () => {
    setSub(null);
    row.current?.focus({ preventScroll: true });
  };
  const panel = useFloating({ open, anchor: () => row.current, side: "right", onDismiss: (reason) => (reason === "escape" ? back() : setSub(null)) });
  const drawn = useDrawn(open);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open || !row.current || !panel.current) return;
    opened({ row: row.current, panel: panel.current });
    setName(row.current.textContent ?? "");
    // By pointer the focus stays on the entry until the pointer is on another.
    if (keyboardInitiated()) focusMenu(panel.current);
    return () => opened(null);
  }, [open, panel]);
  return (
    <>
      <button
        ref={row}
        type="button"
        role="menuitem"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-disabled={disabled || undefined}
        tabIndex={-1}
        onPointerMove={(event) => {
          point(event, disabled);
          if (disabled || open || event.pointerType !== "mouse") return;
          clearTimeout(timer.current);
          timer.current = window.setTimeout(() => setSub(id), 60);
        }}
        onPointerLeave={() => clearTimeout(timer.current)}
        onClick={() => {
          clearTimeout(timer.current);
          if (!disabled) setSub(id);
        }}
        className={cn(itemClass, plainItem)}
      >
        <NoTick />
        {icon}
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <ChevronRight aria-hidden className="icon-strong -me-1 size-3.5 rtl:-scale-x-100" />
      </button>
      <div ref={panel} popover="manual" className="bisel-floating -mt-1">
        {drawn && <MenuList id={id} label={name} open={open} close={close} back={back}>{children}</MenuList>}
      </div>
    </>
  );
}

/** A small heading over a group of entries. */
export function MenuLabel({ children }: { children: ReactNode }) {
  return <div className="px-2.5 pt-2 pb-1 text-caption font-medium text-ink-3">{children}</div>;
}

/** A line between groups of entries. */
export function MenuSeparator() {
  return <div role="separator" className="-mx-1 my-1 h-px shrink-0 bg-line" />;
}
