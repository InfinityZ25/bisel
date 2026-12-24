"use client";

import { useEffect, useId, useRef, useState, type ComponentProps, type FocusEvent, type PointerEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { controlIn, tipIsWarm, useFloating, useIsomorphicLayoutEffect, type Align, type Side } from "../lib/floating.js";
import { Info } from "../lib/icons.js";
import { keyboardInitiated } from "../lib/modality.js";
import { useMergedRefs } from "../lib/refs.js";
import { showTip } from "../lib/tip-glide.js";

import { useWords } from "./provider.js";

const DELAY = 450;
/** Between two controls the bubble waits for the pointer to reach the next one. */
const LINGER = 90;

/** The bubble itself, opened by pointing at, or tabbing to, whatever `anchor` returns. */
export function TipBubble({ anchor, children, side = "top", id, lazy = false }: { anchor: () => Element | null; children: ReactNode; side?: Side; id?: string; lazy?: boolean }) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(!lazy);
  if (open && !seen) setSeen(true);
  const find = useRef(anchor);
  useEffect(() => {
    find.current = anchor;
  });
  const panel = useFloating<HTMLSpanElement>({ open, anchor, side, align: "center", tip: true, onDismiss: () => setOpen(false) });
  // After the one above has put it in its place.
  useIsomorphicLayoutEffect(() => {
    const bubble = panel.current?.firstElementChild;
    if (open && bubble) return showTip(bubble as HTMLElement, () => setOpen(false));
  }, [open, panel]);

  useEffect(() => {
    const element = find.current();
    if (!element) return;
    let timer = 0;
    const show = (event: Event) => {
      if ((event as globalThis.PointerEvent).pointerType !== "mouse") return;
      clearTimeout(timer);
      timer = window.setTimeout(() => setOpen(true), tipIsWarm() ? 0 : DELAY);
    };
    const hide = () => {
      clearTimeout(timer);
      setOpen(false);
    };
    const leave = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => setOpen(false), LINGER);
    };
    const onFocus = () => {
      if (element.matches(":focus-visible")) setOpen(true);
    };
    element.addEventListener("pointerenter", show);
    element.addEventListener("pointerleave", leave);
    element.addEventListener("pointerdown", hide);
    element.addEventListener("focus", onFocus);
    element.addEventListener("blur", hide);
    return () => {
      clearTimeout(timer);
      element.removeEventListener("pointerenter", show);
      element.removeEventListener("pointerleave", leave);
      element.removeEventListener("pointerdown", hide);
      element.removeEventListener("focus", onFocus);
      element.removeEventListener("blur", hide);
    };
  }, []);

  if (!seen) return null;
  return (
    <span ref={panel} id={id} popover="manual" role="tooltip" className="bisel-floating pointer-events-none">
      <span className="bisel-tip max-w-64 rounded-item bg-inverse text-caption font-medium text-inverse-ink shadow-float"><span className="bisel-tip-words block px-2 py-1 text-pretty">{children}</span></span>
    </span>
  );
}

export type TooltipProps = {
  /** A few words. Anything longer, or anything to click, belongs in a Popover. */
  content: ReactNode;
  side?: Side;
  /** One element that can take focus. */
  children: ReactNode;
};

/**
 * Names or explains the control under the pointer. It waits before the first
 * one; along a row the same bubble then goes from control to control.
 */
export function Tooltip({ content, side, children }: TooltipProps) {
  const wrapper = useRef<HTMLSpanElement>(null);
  const id = useId();
  useEffect(() => {
    const control = controlIn(wrapper.current);
    if (!control) return;
    const said = () => (control.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
    // Whatever else describes it stays, such as a field's hint. When that changes it's written anew, without this.
    const add = () => said().includes(id) || control.setAttribute("aria-describedby", [...said(), id].join(" "));
    add();
    const observer = new MutationObserver(add);
    observer.observe(control, { attributeFilter: ["aria-describedby"] });
    return () => {
      observer.disconnect();
      const others = said().filter((each) => each !== id).join(" ");
      if (others) control.setAttribute("aria-describedby", others);
      else control.removeAttribute("aria-describedby");
    };
  }, [id]);
  return (
    <span ref={wrapper} className="contents">
      {children}
      <TipBubble id={id} side={side} anchor={() => controlIn(wrapper.current)}>{content}</TipBubble>
    </span>
  );
}

export type HoverCardProps = Omit<ComponentProps<"span">, "content"> & {
  /** What the card shows. */
  content: ReactNode;
  /** Read out as the card's name. */
  label: string;
  side?: Side;
  align?: Align;
  /** Whether it's open, when the page decides. Left out, the pointer and the focus do. */
  open?: boolean;
  /** Open from the start. */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  /** One element that can take focus. */
  children: ReactNode;
};

/** More about the thing under the pointer. The pointer can travel into it; a tap opens it too. */
export function HoverCard({ content, label, side = "bottom", align = "start", open: given, defaultOpen = false, onOpenChange, className, children, ref, ...props }: HoverCardProps) {
  const [own, setOwn] = useState(defaultOpen);
  const open = given ?? own;
  const change = (next: boolean) => {
    setOwn(next);
    if (next !== open) onOpenChange?.(next);
  };
  const wrapper = useRef<HTMLSpanElement>(null);
  const timer = useRef(0);
  const latest = useRef(change);
  useEffect(() => {
    latest.current = change;
  });
  const anchor = () => controlIn(wrapper.current);
  const panel = useFloating<HTMLSpanElement>({ open, anchor, side, align, tip: true, onDismiss: () => change(false) });
  const later = (next: boolean, delay: number) => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => latest.current(next), delay);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    controlIn(wrapper.current)?.setAttribute("aria-expanded", String(open));
  }, [open]);
  const inTrigger = (target: EventTarget) => Boolean(anchor()?.contains(target as Node));
  return (
    <span
      ref={wrapper}
      className="contents"
      onPointerEnter={(event: PointerEvent) => event.pointerType === "mouse" && later(true, tipIsWarm() ? 0 : 300)}
      onPointerLeave={(event: PointerEvent) => event.pointerType === "mouse" && later(false, 140)}
      onClick={(event) => {
        if (!inTrigger(event.target)) return;
        clearTimeout(timer.current);
        change(!open || matchMedia("(hover: hover)").matches);
      }}
      onFocus={(event: FocusEvent) => event.target.matches(":focus-visible") && inTrigger(event.target) && later(true, 0)}
      // Only with the keyboard. A press inside the card takes the focus off the button too, and one outside closes it by itself.
      onBlur={(event: FocusEvent) => keyboardInitiated() && !event.currentTarget.contains(event.relatedTarget as Node) && later(false, 0)}
    >
      {children}
      {/* Spans, so it can sit in a sentence. */}
      <span role="group" aria-label={label} {...props} ref={useMergedRefs(panel, ref)} popover="manual" className="bisel-floating">
        <span className={cn("floating-surface block max-w-80 rounded-float p-3 text-small text-ink-2", className)}>{content}</span>
      </span>
    </span>
  );
}

export type InfoTipProps = {
  /** What the button is called. "More information" when left out. */
  label?: string;
  children: ReactNode;
};

const infoTipWords = { details: say.details };

/** A small "i" for the sentence that would crowd a label or a heading. */
export function InfoTip({ label, children }: InfoTipProps) {
  const t = useWords(infoTipWords);
  const name = label ?? t.details;
  return (
    <HoverCard label={name} content={children} side="top" align="center" className="over:max-w-64 over:text-caption">
      <button type="button" aria-label={name} className="press focus-ring relative inline-grid size-4 shrink-0 place-items-center rounded-full align-[-0.15em] text-ink-3 before:absolute before:-inset-2.5 hover:text-ink">
        <Info aria-hidden className="size-3.5" />
      </button>
    </HoverCard>
  );
}
