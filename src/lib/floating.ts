"use client";

import { useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type RefObject } from "react";

import { keyboardInitiated } from "./modality.js";

const MARGIN = 8;
const WARM_MS = 300;

/*
 * Tips warm up: while one is open, or for a moment after it closes, the next
 * opens at once, as the pointer runs along a row of them.
 */
let openTips = 0;
let tipClosedAt = Number.NEGATIVE_INFINITY;
export const tipIsWarm = () => openTips > 0 || performance.now() - tipClosedAt < WARM_MS;

/* Only the panel opened last answers Escape. */
const stack: HTMLElement[] = [];

export type Side = "bottom" | "top" | "right" | "left";
export type Align = "start" | "center" | "end";
/** What a panel is placed against: an element, or a point such as where the pointer was. */
export type Anchor = Element | { x: number; y: number } | null;

export type FloatingOptions = {
  open: boolean;
  anchor: () => Anchor;
  /** Escape returns focus to the trigger; a click outside leaves it where it landed. */
  onDismiss: (reason: "escape" | "outside") => void;
  side?: Side;
  align?: Align;
  /** Lists take their field's width; a calendar keeps its own. */
  matchWidth?: boolean;
  gap?: number;
  tip?: boolean;
};

/** The control inside a wrapper that takes no room itself, however many such wrappers there are: a Tooltip around a Menu's button, or the other way round. */
export function controlIn(wrapper: Element | null | undefined) {
  // Asked of the document: a custom element may answer firstElementChild with what its page put in it, and not with what's drawn.
  const inside = (element: Element) => element.querySelector<HTMLElement>(":scope > *");
  let element = wrapper ? inside(wrapper) : null;
  while (element && takesNoRoom(element)) element = inside(element);
  return element;
}
/** Asking the browser how something is displayed makes it work out all the styles that are waiting, so that comes last. */
const takesNoRoom = (element: Element) => element.classList.contains("contents") || (!element.matches("button, a, input, select, textarea, [tabindex]") && getComputedStyle(element).display === "contents");

/**
 * Whether the focus has just been taken out of here with the keyboard, which
 * closes a panel. A press closes it by itself, and in Safari it also takes the
 * focus off the panel when what's pressed is a button inside it.
 */
export const tabbedOut = (event: FocusEvent) => Boolean(keyboardInitiated() && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget));

export const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * The panels on their way out. A browser may stop drawing a popover the moment
 * it's closed, and Safari does. So one that leaves is closed last, once it has
 * been seen to go. Until then it's out of reach: of the pointer, the keyboard
 * and a screen reader.
 */
const leaving = new WeakMap<HTMLElement, Promise<unknown>>();

function stay(element: HTMLElement) {
  if (!leaving.delete(element)) return;
  element.removeAttribute("data-leaving");
  element.inert = false;
}

function leave(element: HTMLElement) {
  element.setAttribute("data-leaving", "");
  element.inert = true;
  const played = Promise.allSettled(element.getAnimations().map((animation) => animation.finished));
  leaving.set(element, played);
  played.then(() => {
    // Opened again on the way, it stays.
    if (leaving.get(element) !== played) return;
    element.setAttribute("data-instant", "");
    if (element.matches(":popover-open")) element.hidePopover();
    stay(element);
  });
}

/** Longer than any panel takes to leave. */
const GONE_MS = 500;
/**
 * Whether what's in a panel has to be there: while it's open, and until it has
 * been seen to go. A page can have hundreds of menus, and one of them open.
 */
export function useDrawn(open: boolean): boolean {
  const [drawn, setDrawn] = useState(open);
  if (open && !drawn) setDrawn(true);
  useEffect(() => {
    if (open || !drawn) return;
    const timer = setTimeout(() => setDrawn(false), GONE_MS);
    return () => clearTimeout(timer);
  }, [open, drawn]);
  return open || drawn;
}

/**
 * Shows a manual popover (class "bisel-floating") next to its anchor. It opens
 * in the top layer, so no dialog or scrolling card clips it, while staying where
 * it is in the document for focus and events. It flips to the side with more
 * room, follows its anchor while the page scrolls, and closes on Escape or a
 * press outside.
 */
export function useFloating<Panel extends HTMLElement = HTMLDivElement>(options: FloatingOptions): RefObject<Panel | null> {
  const panel = useRef<Panel>(null);
  const latest = useRef(options);
  useIsomorphicLayoutEffect(() => {
    latest.current = options;
  });
  const { open, side = "bottom", align = "start", matchWidth = false, gap = 6, tip = false } = options;
  // Open from the start, it's simply there.
  const first = useRef(true);

  useIsomorphicLayoutEffect(() => {
    const element = panel.current;
    const fromStart = first.current;
    first.current = false;
    if (!element) return;
    if (!open) {
      if (!element.matches(":popover-open") || leaving.has(element)) return;
      // Closed from the keyboard it goes at once, and so does a tip whose place another has taken.
      const instant = keyboardInitiated() || (tip && openTips > 0);
      element.toggleAttribute("data-instant", instant);
      return instant ? element.hidePopover() : leave(element);
    }
    const back = leaving.has(element);
    if (back || !element.matches(":popover-open")) {
      stay(element);
      delete element.dataset.side;
      element.style.maxHeight = "";
      element.toggleAttribute("data-instant", fromStart || keyboardInitiated() || (tip && tipIsWarm()));
      if (!back) element.showPopover();
    }
    if (tip) openTips += 1;
    // A tooltip only says something. It goes on Escape too, but doesn't use the key up.
    const quiet = element.role === "tooltip";
    if (!quiet) stack.push(element);

    const place = () => {
      const anchor = latest.current.anchor();
      if (anchor) position(anchor, element, { side, align, matchWidth, gap });
    };
    place();
    const onScroll = (event: Event) => {
      if (!element.contains(event.target as Node)) place();
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      const anchor = latest.current.anchor();
      if (!element.contains(target) && !(anchor instanceof Element && anchor.contains(target))) latest.current.onDismiss("outside");
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (quiet) return latest.current.onDismiss("escape");
      if (stack[stack.length - 1] !== element) return;
      // Escape closes the panel, not the dialog it's in.
      event.preventDefault();
      event.stopPropagation();
      latest.current.onDismiss("escape");
    };
    const viewport = window.visualViewport;
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", place);
    viewport?.addEventListener("resize", place);
    viewport?.addEventListener("scroll", place);
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown, true);
    let size = "";
    let again = 0;
    const observer = new ResizeObserver((entries) => {
      const box = entries.find((entry) => entry.target === element)?.contentRect;
      const now = box ? `${box.width} ${box.height}` : size;
      if (entries.length === 1 && box && now === size) return;
      size = now;
      place();
      if (!box) return;
      // What's in it may now start growing from the height it had. To hear of a second change in the same frame is an error to the browser, so it's looked at again in the next.
      observer.unobserve(element);
      cancelAnimationFrame(again);
      again = requestAnimationFrame(() => observer.observe(element));
    });
    observer.observe(element);
    const holder = latest.current.anchor();
    if (holder instanceof Element) observer.observe(holder);
    return () => {
      if (tip) {
        openTips = Math.max(0, openTips - 1);
        tipClosedAt = performance.now();
      }
      if (!quiet) stack.splice(stack.indexOf(element), 1);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", place);
      viewport?.removeEventListener("resize", place);
      viewport?.removeEventListener("scroll", place);
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
      cancelAnimationFrame(again);
      observer.disconnect();
    };
  }, [open, side, align, matchWidth, gap, tip]);

  return panel;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

/** Where an element is at rest. The press that opens something may still be shrinking the button it opens from. */
function atRest(anchor: NonNullable<Anchor>) {
  if (!(anchor instanceof Element)) return new DOMRect(anchor.x, anchor.y, 0, 0);
  const box = anchor.getBoundingClientRect();
  if (!(anchor instanceof HTMLElement) || !box.width) return box;
  const { offsetWidth: width, offsetHeight: height } = anchor;
  if (Math.abs(width - box.width) > width * 0.05) return box;
  return new DOMRect(box.x + (box.width - width) / 2, box.y + (box.height - height) / 2, width, height);
}

function position(anchor: NonNullable<Anchor>, element: HTMLElement, { side, align, matchWidth, gap }: { side: Side; align: Align; matchWidth: boolean; gap: number }) {
  const rect = atRest(anchor);
  if (matchWidth) element.style.width = `${rect.width}px`;
  const width = element.offsetWidth;
  const height = element.scrollHeight;
  // iOS keeps the layout viewport tall when the keyboard covers its bottom.
  const viewport = window.visualViewport;
  const view = {
    top: viewport?.offsetTop ?? 0,
    left: viewport?.offsetLeft ?? 0,
    height: viewport?.height ?? window.innerHeight,
    width: viewport?.width ?? window.innerWidth,
  };
  // It grows out of its anchor's middle, wherever it had to sit.
  const put = (to: Side, left: number, top: number, shown: number) => {
    element.style.left = `${left}px`;
    element.style.top = `${top}px`;
    element.style.setProperty("--origin-x", `${clamp(rect.left + rect.width / 2 - left, 0, width)}px`);
    element.style.setProperty("--origin-y", `${clamp(rect.top + rect.height / 2 - top, 0, shown)}px`);
    element.dataset.side = to;
  };
  // Once open it stays on its side for as long as it fits there: the page scrolling under it shouldn't make it jump.
  const now = element.dataset.side as Side | undefined;

  if (side === "right" || side === "left") {
    const room = { right: view.left + view.width - rect.right - gap - MARGIN, left: rect.left - view.left - gap - MARGIN };
    const other = side === "right" ? "left" : "right";
    const order = [now, side, other].filter((each) => each === "right" || each === "left");
    const to = order.find((each) => width <= room[each]);
    if (to) {
      const most = view.height - MARGIN * 2;
      const shown = Math.min(height, most);
      const wanted = align === "start" ? rect.top : align === "end" ? rect.bottom - shown : rect.top + rect.height / 2 - shown / 2;
      element.style.maxHeight = `${most}px`;
      return put(to, to === "right" ? rect.right + gap : rect.left - gap - width, clamp(wanted, view.top + MARGIN, view.top + view.height - shown - MARGIN), shown);
    }
  }

  const below = view.top + view.height - rect.bottom - gap - MARGIN;
  const above = rect.top - view.top - gap - MARGIN;
  const first = now === "top" || now === "bottom" ? now : side;
  const top = first === "top" ? height <= above || above > below : height > below && above > below;
  const room = Math.min(Math.max(top ? above : below, 120), Math.max(0, view.height - MARGIN * 2));
  const shown = Math.min(height, room);
  element.style.maxHeight = `${room}px`;
  const wanted = align === "end" ? rect.right - width : align === "center" ? rect.left + rect.width / 2 - width / 2 : rect.left;
  put(
    top ? "top" : "bottom",
    clamp(wanted, view.left + MARGIN, view.left + view.width - width - MARGIN),
    // In a short viewport the smallest usable height may cover the field: the whole panel stays on screen.
    clamp(top ? rect.top - gap - shown : rect.bottom + gap, view.top + MARGIN, view.top + view.height - shown - MARGIN),
    shown,
  );
}
