"use client";

import { Check, ChevronDown } from "lucide-react";
import { createContext, useContext, useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { useFloating, type Align, type Anchor } from "../lib/floating.js";
import { keyboardInitiated } from "../lib/modality.js";
import { fold } from "../lib/names.js";

import { Button } from "./button.js";
import { useBisel } from "./provider.js";

/** A row in anything that lists choices. Pointer and arrows share one highlight, so there are never two. */
export const optionClass =
  "relative flex w-full cursor-pointer items-center gap-2.5 rounded-item px-2.5 py-1.5 text-start text-body text-ink outline-none select-none touch:min-h-11 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 data-active:bg-surface-3 active:bg-line [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-ink-3";

const Close = createContext<() => void>(() => {});

function MenuList({ id, label, close, children }: { id: string; label: string; close: () => void; children: ReactNode }) {
  const list = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const items = () => [...(list.current?.querySelectorAll<HTMLElement>("[role^=menuitem]:not([aria-disabled=true])") ?? [])];

  const onKeyDown = (event: KeyboardEvent) => {
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLElement);
    const go = (index: number) => {
      event.preventDefault();
      all[(index + all.length) % all.length]?.focus();
    };
    if (event.key === "ArrowDown") go(at + 1);
    else if (event.key === "ArrowUp") go(at < 0 ? all.length - 1 : at - 1);
    else if (event.key === "Home") go(0);
    else if (event.key === "End") go(all.length - 1);
    else if (event.key === "Tab") close();
    else if (event.key.length === 1 && event.key !== " " && !event.metaKey && !event.ctrlKey && !event.altKey) {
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
    <Close value={close}>
      <div ref={list} id={id} role="menu" aria-label={label} tabIndex={-1} data-menu onKeyDown={onKeyDown} className="floating-surface flex max-h-[inherit] min-w-52 max-w-80 flex-col overflow-y-auto overscroll-contain rounded-float p-1 outline-none">
        {children}
      </div>
    </Close>
  );
}

/** Opened with the keyboard, a menu starts on its first entry; with the pointer, on none. */
function focusMenu(panel: HTMLElement | null) {
  const menu = panel?.querySelector<HTMLElement>("[data-menu]");
  const first = menu?.querySelector<HTMLElement>("[role^=menuitem]:not([aria-disabled=true])");
  (keyboardInitiated() ? (first ?? menu) : menu)?.focus({ preventScroll: true });
}

export type MenuProps = {
  /** What the menu is for. Also the text of its button when there's no trigger. */
  label: string;
  /** Your own button. Left out, it is a secondary Button with the label. */
  trigger?: ReactNode;
  align?: Align;
  /** Something whose right click, or long press, opens this same menu where the pointer is. */
  area?: () => HTMLElement | null;
  children: ReactNode;
};

/** A short list of actions or places. Arrows and typing move through it. */
export function Menu({ label, trigger, align = "end", area, children }: MenuProps) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<Anchor>(null);
  const wrapper = useRef<HTMLSpanElement>(null);
  const id = useId();
  const button = () => (wrapper.current?.firstElementChild as HTMLElement | null) ?? null;
  const close = () => {
    setOpen(false);
    button()?.focus({ preventScroll: true });
  };
  const panel = useFloating({ open, anchor: () => at ?? button(), align: at ? "start" : align, gap: at ? 2 : undefined, onDismiss: (reason) => (reason === "escape" ? close() : setOpen(false)) });
  const areaRef = useRef(area);
  useEffect(() => {
    const element = areaRef.current?.();
    if (!element) return;
    const onContextMenu = (event: globalThis.MouseEvent) => {
      if ((event.target as Element).closest("input, textarea, [contenteditable=true]")) return;
      event.preventDefault();
      if (panel.current?.contains(event.target as Node)) return;
      // From the keyboard's menu key it has no place of its own, so it opens at its button.
      setAt(event.clientX || event.clientY ? { x: event.clientX, y: event.clientY } : null);
      setOpen(true);
    };
    element.addEventListener("contextmenu", onContextMenu);
    return () => element.removeEventListener("contextmenu", onContextMenu);
  }, [panel]);

  useEffect(() => {
    const element = wrapper.current?.firstElementChild;
    if (!element) return;
    element.setAttribute("aria-haspopup", "menu");
    element.setAttribute("aria-expanded", String(open));
    if (open) element.setAttribute("aria-controls", id);
    else element.removeAttribute("aria-controls");
  }, [open, id]);
  useEffect(() => {
    if (open) focusMenu(panel.current);
  }, [open, at, panel]);
  const fromButton = (next: boolean) => {
    setAt(null);
    setOpen(next);
  };

  return (
    <span
      ref={wrapper}
      className="contents"
      onClick={(event) => button()?.contains(event.target as Node) && fromButton(!open)}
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
        <MenuList id={id} label={label} close={close}>{children}</MenuList>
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
        <MenuList
          id={id}
          label={label}
          close={() => {
            setOpen(false);
            returnTo.current?.focus({ preventScroll: true });
          }}
        >
          {menu}
        </MenuList>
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

/** One entry of a Menu. Choosing it closes the menu, then acts. */
export function MenuItem({ icon, description, shortcut, tone = "default", checked, disabled, href, onSelect, children }: MenuItemProps) {
  const close = useContext(Close);
  const { Link } = useBisel();
  const shared = {
    role: checked === undefined ? "menuitem" : "menuitemcheckbox",
    "aria-checked": checked,
    "aria-disabled": disabled || undefined,
    tabIndex: -1,
    onPointerMove: (event: { currentTarget: HTMLElement }) => event.currentTarget !== document.activeElement && !disabled && event.currentTarget.focus({ preventScroll: true }),
    onClick: (event: MouseEvent) => {
      if (disabled) return event.preventDefault();
      close();
      onSelect?.();
    },
    className: cn(optionClass, "focus:bg-surface-3", tone === "bad" && "text-bad focus:bg-bad-soft active:bg-bad-soft [&>svg]:text-current"),
  };
  const content = (
    <>
      {checked !== undefined && <span className="grid size-4 shrink-0 place-items-center">{checked && <Check aria-hidden className="icon-strong size-3.5 text-accent-ink" />}</span>}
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

/** A small heading over a group of entries. */
export function MenuLabel({ children }: { children: ReactNode }) {
  return <div className="px-2.5 pt-2 pb-1 text-caption font-medium text-ink-3">{children}</div>;
}

/** A line between groups of entries. */
export function MenuSeparator() {
  return <div role="separator" className="-mx-1 my-1 h-px shrink-0 bg-line" />;
}
