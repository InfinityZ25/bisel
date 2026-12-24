"use client";

import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { controlIn, tabbedOut, useFloating, type Align, type Side } from "../lib/floating.js";
import { useMergedRefs } from "../lib/refs.js";

import { AutoSize } from "./motion.js";

const FOCUSABLE = "a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex='-1'])";

export type PopoverProps = Omit<ComponentProps<"div">, "children"> & {
  /** The button that opens it, usually a Button or an IconButton. */
  trigger: ReactNode;
  /** Read out as the panel's name. */
  label: string;
  side?: Side;
  align?: Align;
  className?: string;
  /** The content, or a function that gets a way to close it. */
  children: ReactNode | ((panel: { close: () => void }) => ReactNode);
  /** Whether it's open, when the page decides. Left out, its button does. */
  open?: boolean;
  /** Open from the start. */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
};

/** A small panel that belongs to a button: a few fields, a short explanation with a link. The page stays usable behind it, and it fits itself to what it holds. */
export function Popover({ trigger, label, side, align = "start", className, children, open: given, defaultOpen = false, onOpenChange, id: ownId, ref, ...props }: PopoverProps) {
  const [own, setOwn] = useState(defaultOpen);
  const open = given ?? own;
  // What's in it comes the first time it's opened, and stays: what was typed there is there the next time.
  const [drawn, setDrawn] = useState(open);
  if (open && !drawn) setDrawn(true);
  const wrapper = useRef<HTMLSpanElement>(null);
  const made = useId();
  const id = ownId ?? made;
  const anchor = () => controlIn(wrapper.current);
  const change = (next: boolean) => {
    setOwn(next);
    onOpenChange?.(next);
  };
  const close = () => {
    change(false);
    anchor()?.focus({ preventScroll: true });
  };
  const panel = useFloating({ open, anchor, side, align, gap: 8, onDismiss: (reason) => (reason === "escape" ? close() : change(false)) });

  useEffect(() => {
    const button = controlIn(wrapper.current);
    if (!button) return;
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-expanded", String(open));
    if (open) button.setAttribute("aria-controls", id);
    else button.removeAttribute("aria-controls");
  }, [open, id]);
  // Open from the start, it leaves the focus where it is.
  const seen = useRef(open);
  useEffect(() => {
    const before = seen.current;
    seen.current = open;
    if (!open || before) return;
    const first = panel.current?.querySelector<HTMLElement>("[data-autofocus]") ?? panel.current?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? panel.current)?.focus({ preventScroll: true });
  }, [open, panel]);

  return (
    <span
      ref={wrapper}
      className="contents"
      onClick={(event) => anchor()?.contains(event.target as Node) && change(!open)}
      // Tabbed out of it: the panel doesn't stay behind.
      onBlur={(event) => open && tabbedOut(event) && change(false)}
    >
      {trigger}
      <div role="dialog" aria-label={label} tabIndex={-1} {...props} ref={useMergedRefs(panel, ref)} id={id} popover="manual" className="bisel-floating outline-none">
        <div className={cn("bisel-popover floating-surface max-h-[inherit] max-w-[calc(100vw-1rem)] overflow-x-hidden overflow-y-auto overscroll-contain rounded-card text-body", className)}>
          {/* The pixels around it are for a focus ring, which would be clipped while the size changes. */}
          <AutoSize className="-mx-1 -mt-1 [&>div]:px-1 [&>div]:pt-1">{drawn && (typeof children === "function" ? children({ close }) : children)}</AutoSize>
        </div>
      </div>
    </span>
  );
}
