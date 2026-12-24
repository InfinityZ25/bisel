"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { useFloating, type Align, type Side } from "../lib/floating.js";

import { AutoSize } from "./motion.js";

const FOCUSABLE = "a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex='-1'])";

export type PopoverProps = {
  /** The button that opens it, usually a Button or an IconButton. */
  trigger: ReactNode;
  /** Read out as the panel's name. */
  label: string;
  side?: Side;
  align?: Align;
  className?: string;
  /** The content, or a function that gets a way to close it. */
  children: ReactNode | ((panel: { close: () => void }) => ReactNode);
  onOpenChange?: (open: boolean) => void;
};

/** A small panel that belongs to a button: a few fields, a short explanation with a link. The page stays usable behind it, and it fits itself to what it holds. */
export function Popover({ trigger, label, side, align = "start", className, children, onOpenChange }: PopoverProps) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLSpanElement>(null);
  const id = useId();
  const anchor = () => wrapper.current?.firstElementChild ?? null;
  const change = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };
  const close = useCallback(() => {
    setOpen(false);
    onOpenChange?.(false);
    (wrapper.current?.firstElementChild as HTMLElement | null)?.focus({ preventScroll: true });
  }, [onOpenChange]);
  const panel = useFloating({ open, anchor, side, align, gap: 8, onDismiss: (reason) => (reason === "escape" ? close() : change(false)) });

  useEffect(() => {
    const button = wrapper.current?.firstElementChild;
    if (!button) return;
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-expanded", String(open));
    if (open) button.setAttribute("aria-controls", id);
    else button.removeAttribute("aria-controls");
  }, [open, id]);
  useEffect(() => {
    if (!open) return;
    const first = panel.current?.querySelector<HTMLElement>("[data-autofocus]") ?? panel.current?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? panel.current)?.focus({ preventScroll: true });
  }, [open, panel]);

  return (
    <span
      ref={wrapper}
      className="contents"
      onClick={(event) => anchor()?.contains(event.target as Node) && change(!open)}
      onBlur={(event) => {
        // Tabbed out of it: the panel doesn't stay behind.
        if (open && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) change(false);
      }}
    >
      {trigger}
      <div ref={panel} id={id} popover="manual" role="dialog" aria-label={label} tabIndex={-1} className="bisel-floating outline-none">
        <div className={cn("floating-surface max-h-[inherit] w-72 max-w-[calc(100vw-1rem)] overflow-x-hidden overflow-y-auto overscroll-contain rounded-card p-4 text-body", className)}>
          {/* The pixels around it are for a focus ring, which would be clipped while the size changes. */}
          <AutoSize className="-mx-1 -mt-1 [&>div]:px-1 [&>div]:pt-1">{typeof children === "function" ? children({ close }) : children}</AutoSize>
        </div>
      </div>
    </span>
  );
}
