"use client";

import { memo, useEffect, useId, useRef, useState, type ComponentProps, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";

import { swallowClick } from "../lib/click.js";
import { since } from "../lib/clock.js";
import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { glideMoved, holdCursor, placeKeeper, still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { ArrowRight, ChevronLeft, ChevronRight, MoreHorizontal } from "../lib/icons.js";
import { keyboardInitiated } from "../lib/modality.js";
import { followPress } from "../lib/press.js";
import { useMergedRefs } from "../lib/refs.js";
import { scrollerOf } from "../lib/scroll.js";
import { createSpring, prefersReducedMotion, velocityTracker, type LiveSpring } from "../lib/spring.js";
import { useSteady } from "../lib/steady.js";

import { Count, Stage, type Tone } from "./badge.js";
import { ButtonGroup, GroupButton, QuietIconButton } from "./button.js";
import { Menu, MenuItem, MenuLabel, MenuSeparator } from "./menu.js";
import { useSettings, useWords } from "./provider.js";

export type BoardColumn = {
  id: string;
  title: string;
  /** Colours the mark beside the title. */
  tone?: Tone;
  /** How far along work in this column is, from 0 to 1. The mark becomes a small dial, so columns don't differ by colour alone. */
  progress?: number;
  /** What the column means. Shown while it's empty. */
  hint?: ReactNode;
  /** Under the title: a total, a limit. */
  summary?: ReactNode;
  /** At the end of the header: a button to add one, a sort. */
  action?: ReactNode;
};

/** Where a card was let go: a column, and the card it now comes before (null for the end). */
export type BoardMove = { column: string; before: string | null };

export type BoardProps<Card extends { id: string; column: string }> = Omit<ComponentProps<"div">, "children"> & {
  label: string;
  columns: BoardColumn[];
  /** In order. Each names its column. */
  cards: Card[];
  /** What a card shows; BoardCard has the usual parts. */
  renderCard: (card: Card) => ReactNode;
  /** What a card is called, for its menu and for screen readers. */
  cardName: (card: Card) => string;
  /**
   * Update your cards here, at once, and the card lands where it now belongs.
   * Leave them as they are and it goes back; when they change later, once a
   * dialog has asked what it needs to, it flies there then. Without this the
   * board is read-only.
   */
  onMove?: (card: Card, to: BoardMove) => void;
  /** The columns a card can go to. They show it as soon as it's picked up; the rest stay out of it, and of its menu. */
  canMove?: (card: Card, column: string) => boolean;
  /**
   * The order within a column is yours to choose too. Cards make way for the
   * one being dragged. Without it a column is one place, and its order comes
   * from the work itself: a date, an amount.
   */
  ordered?: boolean;
  /** More entries for a card's menu, after the ones that move it. */
  menu?: (card: Card) => ReactNode;
  /** Folds columns with nothing in them into a strip, which still takes a card. */
  collapseEmpty?: boolean;
  /** The board fills its height; give it one. */
  className?: string;
};

const EDGE = 48;
/** How long a finger rests on a card before it has it. Any less, and it was going to scroll. */
const HOLD_MS = 280;
/** A press let go sooner than this, without having moved, was a slow tap. */
const TAP_MS = 550;

type Point = { x: number; y: number };
/** The copy of a card that goes with the hand, and then to wherever the card now is. */
type Flight = Point & { ghost: HTMLElement; put: (x: number, y: number) => void; stop: () => void };
const dots: Record<Tone, string> = { neutral: "bg-ink-3", accent: "bg-accent", highlight: "bg-highlight", good: "bg-good", warn: "bg-warn", bad: "bg-bad" };
const anywhere = () => true;
const cardSelector = (id: string) => `[data-card="${CSS.escape(id)}"]`;

/** The cards as they'd be if this one were let go there. */
function placed<Card extends { id: string; column: string }>(cards: Card[], card: Card, to: BoardMove): Card[] {
  const rest = cards.filter((each) => each.id !== card.id);
  const at = to.before ? rest.findIndex((each) => each.id === to.before) : -1;
  return rest.toSpliced(at < 0 ? rest.length : at, 0, { ...card, column: to.column });
}

/** Whether something is wholly in view, inside whatever scrolls it and the window. */
function inView(element: HTMLElement) {
  const box = element.getBoundingClientRect();
  let { left, top, right, bottom } = new DOMRect(0, 0, innerWidth, innerHeight);
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (getComputedStyle(parent).overflow === "visible") continue;
    const clip = parent.getBoundingClientRect();
    [left, top, right, bottom] = [Math.max(left, clip.left), Math.max(top, clip.top), Math.min(right, clip.right), Math.min(bottom, clip.bottom)];
  }
  return box.left >= left - 1 && box.right <= right + 1 && box.top >= top - 1 && box.bottom <= bottom + 1;
}

const boardWords = { itemCount: say.itemCount, letGoHere: say.letGoHere, moveBack: say.moveBack, moveForward: say.moveForward, moved: say.moved, noResults: say.noResults, placeNow: say.placeNow };

/**
 * Work moving through stages. Pick a card up and every column it can go to
 * says so; or move it from its menu, on its button or a right click, or hold
 * Alt and press an arrow. Plain arrows walk from card to card. On a phone the
 * columns snap into place one at a time, and a card comes up once a finger has
 * rested on it.
 */
export function Board<Card extends { id: string; column: string }>({ label, columns, cards, renderCard, cardName, onMove, canMove = anywhere, ordered = false, menu, collapseEmpty = false, className, ref, ...props }: BoardProps<Card>) {
  const t = useWords(boardWords);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  /** The card in hand. */
  const [dragged, setDragged] = useState<Card | null>(null);
  /** Cards with a copy in the air: that one, and any still on their way down. */
  const [aloft, setAloft] = useState<string[]>([]);
  const [over, setOver] = useState<BoardMove | null>(null);
  const [said, setSaid] = useState("");
  const [ends, setEnds] = useState({ start: false, end: false });
  const latest = useRef({ cards, canMove, onMove });
  useIsomorphicLayoutEffect(() => {
    latest.current = { cards, canMove, onMove };
  });
  const flights = useRef(new Map<string, Flight>());
  /** What has hold of a card, and how to take it away. */
  const hand = useRef<{ pointer: number; cancel: () => void } | null>(null);
  useEffect(() => {
    const flying = flights.current;
    return () => {
      hand.current?.cancel();
      for (const { stop, ghost } of flying.values()) {
        stop();
        ghost.remove();
      }
      flying.clear();
    };
  }, []);

  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const measure = () => {
      const start = element.scrollLeft > 4;
      const end = element.scrollLeft < element.scrollWidth - element.clientWidth - 4;
      setEnds((now) => (now.start === start && now.end === end ? now : { start, end }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    element.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", measure);
    };
  }, [columns.length]);

  // A finger that has picked a card up no longer scrolls or opens its menu. Safari only listens if this was here before the touch.
  const holding = useRef(false);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const keep = (event: Event) => {
      if (!holding.current) return;
      if (event.cancelable) event.preventDefault();
      event.stopPropagation();
    };
    element.addEventListener("touchmove", keep, { passive: false });
    element.addEventListener("contextmenu", keep, true);
    return () => {
      element.removeEventListener("touchmove", keep);
      element.removeEventListener("contextmenu", keep, true);
    };
  }, []);

  const cardElement = (cardId: string) => root.current?.querySelector<HTMLElement>(cardSelector(cardId)) ?? null;

  /** A copy of the card in the top layer, so nothing clips it on its way. */
  const lift = (cardId: string, element: HTMLElement): Flight => {
    const { offsetWidth: width, offsetHeight: height } = element;
    const box = element.getBoundingClientRect();
    const ghost = element.cloneNode(true) as HTMLElement;
    for (const name of ["data-card", "data-dragging", "data-flying"]) ghost.removeAttribute(name);
    ghost.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
    ghost.setAttribute("aria-hidden", "true");
    ghost.setAttribute("popover", "manual");
    for (const part of ghost.children) (part as HTMLElement).inert = true;
    ghost.classList.replace("bisel-lane-card", "bisel-card-ghost");
    // Said here, where no class can say otherwise: anything but fixed would be placed by the page, which scrolls.
    Object.assign(ghost.style, { position: "fixed", inset: "0 auto auto 0", width: `${width}px`, height: `${height}px`, listStyle: "none", padding: "0", border: "0", overflow: "visible", background: "transparent" });
    const flight: Flight = {
      ghost,
      x: 0,
      y: 0,
      put(x, y) {
        Object.assign(flight, { x, y });
        ghost.style.transform = `translate(${x}px, ${y}px)`;
      },
      stop: () => {},
    };
    flight.put(box.left, box.top);
    root.current?.append(ghost);
    ghost.showPopover();
    flights.current.set(cardId, flight);
    setAloft([...flights.current.keys()]);
    return flight;
  };

  /** The copy has done its part, and the card is itself again. */
  const settle = (cardId: string) => {
    const flight = flights.current.get(cardId);
    if (!flight) return;
    flight.stop();
    flights.current.delete(cardId);
    // The card is drawn before its copy goes, so there's never a frame with neither.
    flushSync(() => setAloft([...flights.current.keys()]));
    flight.ghost.remove();
  };

  /** Springs a copy to wherever its card is. The others may be making way for it, and the board scrolling. */
  const land = (cardId: string, velocity: Point = { x: 0, y: 0 }) => {
    const flight = flights.current.get(cardId);
    const element = cardElement(cardId);
    if (!flight || !element || prefersReducedMotion()) return settle(cardId);
    // Where columns snap one at a time, its own comes to the middle under it.
    const snaps = matchMedia("(width < 40rem)").matches;
    element.scrollIntoView({ block: "nearest", inline: snaps ? "center" : "nearest", behavior: snaps ? "smooth" : "auto" });
    // Laid out, not drawn: it may be gliding there itself. Another card dropped meanwhile can send it further.
    const home = (): Point | null => {
      const card = cardElement(cardId);
      const list = card?.closest<HTMLElement>("[data-cards]");
      if (!card || !list) return null;
      const area = list.getBoundingClientRect();
      return { x: area.left + list.clientLeft + card.offsetLeft, y: area.top + list.clientTop + card.offsetTop - list.scrollTop };
    };
    const resting = (spring: LiveSpring) => spring.value === spring.target && spring.velocity === 0;
    const down = () => flights.current.get(cardId) === flight && settle(cardId);
    const draw = () => {
      const to = home();
      if (!to) return queueMicrotask(down);
      if (to.x !== x.target) x.to(to.x);
      if (to.y !== y.target) y.to(to.y);
      flight.put(x.value, y.value);
      if (resting(x) && resting(y)) queueMicrotask(down);
    };
    const x = createSpring(flight.x, draw);
    const y = createSpring(flight.y, draw);
    flight.stop = () => {
      x.stop();
      y.stop();
    };
    const to = home()!;
    x.to(to.x, { velocity: velocity.x });
    y.to(to.y, { velocity: velocity.y });
    // It can be caught on its way.
    flight.ghost.dataset.landing = "";
    flight.ghost.onpointerdown = (event) => {
      const card = latest.current.cards.find((each) => each.id === cardId);
      if (card && latest.current.onMove && event.button === 0) take(event, card, flight);
    };
  };

  /*
   * After every change: cards still in their column glide to their new place in
   * it, and a card now in another column flies there from where it was, whoever
   * moved it. A card in the hand is the hand's.
   */
  const known = useRef(new Map<string, { column: string; x: number; y: number }>());
  const [keeper] = useState(placeKeeper);
  useIsomorphicLayoutEffect(() => keeper.stop, [keeper]);
  useIsomorphicLayoutEffect(() => {
    const board = root.current;
    if (!board) return;
    const quiet = still();
    const before = known.current;
    const elements = [...board.querySelectorAll<HTMLElement>("[data-card]")];
    const measure = () => {
      known.current = new Map(elements.map((element) => [element.dataset.card!, { column: element.closest<HTMLElement>("[data-column]")!.dataset.column!, x: element.offsetLeft, y: element.offsetTop }]));
    };
    glideMoved(elements, { instant: quiet });
    measure();
    const moved: { element: HTMLElement; x: number; y: number }[] = [];
    for (const element of elements) {
      const cardId = element.dataset.card!;
      const was = before.get(cardId);
      if (!was || was.column === known.current.get(cardId)!.column || quiet || flights.current.has(cardId)) continue;
      const column = board.querySelector<HTMLElement>(`[data-column="${CSS.escape(was.column)}"]`);
      if (!column) continue;
      const list = column.querySelector<HTMLElement>("[data-cards]");
      const from = (list ?? column).getBoundingClientRect();
      // Its last card gone, the column may have folded. Its heading was as tall as the one the card is under now.
      const heading = list ? 0 : element.closest("[data-cards]")!.getBoundingClientRect().top - element.closest("[data-column]")!.getBoundingClientRect().top;
      moved.push({ element, x: from.left + was.x, y: from.top + heading + was.y - (list?.scrollTop ?? 0) });
    }
    // A handful can be followed by eye. A whole board changing is a different board.
    if (moved.length <= 6) {
      for (const { element, x, y } of moved) {
        if (!inView(element)) continue;
        lift(element.dataset.card!, element).put(x, y);
        land(element.dataset.card!);
      }
    }
    keeper.keep(board, elements, measure);
  });

  const announce = (card: Card, to: BoardMove) => {
    if (to.column !== card.column) return setSaid(t.moved(cardName(card), columns.find((each) => each.id === to.column)?.title ?? to.column));
    const now = placed(latest.current.cards, card, to).filter((each) => each.column === card.column);
    setSaid(t.placeNow(now.findIndex((each) => each.id === card.id) + 1, now.length));
  };

  /** From the menu or the keyboard. */
  const send = (card: Card, column: string) => {
    const focused = cardElement(card.id)?.contains(document.activeElement);
    announce(card, { column, before: null });
    onMove?.(card, { column, before: null });
    // The caller's new state has rendered by the second frame.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const moved = cardElement(card.id);
        if (!moved || moved.closest<HTMLElement>("[data-column]")?.dataset.column !== column) return;
        moved.scrollIntoView({ block: "nearest", inline: "nearest" });
        if (focused) moved.querySelector<HTMLElement>("a[href], button")?.focus({ preventScroll: true });
      }),
    );
  };

  const onPointerDown = (event: PointerEvent<HTMLElement>, card: Card) => {
    if (!onMove || event.button !== 0 || !event.isPrimary || (event.target as Element).closest("button:not([data-card-open]), input, select, textarea, [popover]")) return;
    take(event.nativeEvent, card);
  };

  /** From the press to the drop. Only this pointer counts: another finger, or the palm beside a pen, takes nothing out of the hand. */
  const take = (event: globalThis.PointerEvent, card: Card, caught?: Flight) => {
    if (hand.current && hand.current.pointer !== event.pointerId) return;
    // The same one again: its release was never heard.
    hand.current?.cancel();
    // A finger may be about to scroll. One that rests has the card.
    const waits = event.pointerType === "touch" && !caught;
    let start = { x: event.clientX, y: event.clientY };
    const pointer = { ...start };
    const speeds = { x: velocityTracker(), y: velocityTracker() };
    let flight: Flight | null = null;
    let base: Point = start;
    let moved = false;
    let at: BoardMove | null = null;
    let frame = 0;
    let last = 0;
    let letGoCursor = () => {};
    const timer = waits ? setTimeout(() => pick(), HOLD_MS) : undefined;
    if (waits) cardElement(card.id)?.setAttribute("data-pressing", "");

    const place = () => ({ x: base.x + pointer.x - start.x, y: base.y + pointer.y - start.y });
    /** Which edge of the board the pointer is over, if there's more past it. */
    const edge = () => {
      const board = scroller.current;
      const box = board?.getBoundingClientRect();
      if (!board || !box || pointer.y < box.top || pointer.y > box.bottom) return 0;
      // Picked up beside an edge, it only scrolls once it's nearer still.
      const low = Math.max(4, Math.min(EDGE, start.x - box.left - 8));
      const high = Math.max(4, Math.min(EDGE, box.right - start.x - 8));
      if (pointer.x < box.left + low && pointer.x > box.left - EDGE && board.scrollLeft > 1) return -1;
      if (pointer.x > box.right - high && pointer.x < box.right + EDGE && board.scrollLeft < board.scrollWidth - board.clientWidth - 1) return 1;
      return 0;
    };
    /** Where in a column: the place whose top is nearest the card's, as if the card weren't in the list. */
    const slot = (list: HTMLElement): string | null => {
      const top = place().y - list.getBoundingClientRect().top + list.scrollTop;
      const others = [...list.querySelectorAll<HTMLElement>("[data-card]")];
      const own = others.find((each) => each.dataset.card === card.id);
      const gap = own ? own.offsetHeight + 8 : 0;
      let best = { off: Number.POSITIVE_INFINITY, before: null as string | null };
      let bottom = 0;
      for (const each of others) {
        if (each === own) continue;
        const shift = own && each.offsetTop > own.offsetTop ? gap : 0;
        const off = Math.abs(each.offsetTop - shift - top);
        if (off < best.off) best = { off, before: each.dataset.card! };
        bottom = each.offsetTop - shift + each.offsetHeight + 8;
      }
      return Math.abs(bottom - top) < best.off ? null : best.before;
    };
    /** The column under the pointer, if it's over the board. */
    const columnAt = () => {
      const board = scroller.current?.getBoundingClientRect();
      if (!board || pointer.y < board.top || pointer.y > board.bottom || pointer.x < board.left || pointer.x > board.right) return undefined;
      return [...scroller.current!.querySelectorAll<HTMLElement>("[data-column]")].find((column) => {
        const box = column.getBoundingClientRect();
        return pointer.x >= box.left - 6 && pointer.x <= box.right + 6;
      });
    };
    const target = (): BoardMove | null => {
      const column = edge() ? undefined : columnAt();
      if (!column) return null;
      const name = column.dataset.column!;
      if (name === card.column ? !ordered : !latest.current.canMove(card, name)) return null;
      const list = ordered && column.querySelector<HTMLElement>("[data-cards]");
      return { column: name, before: list ? slot(list) : null };
    };
    const paint = (now: number) => {
      frame = requestAnimationFrame(paint);
      const elapsed = Math.min(since(last, now) * 1000, 64);
      last = now;
      // Held at an edge, the board goes by at about two columns a second.
      scroller.current!.scrollLeft += edge() * (waits ? 0.5 : 0.7) * elapsed;
      // And the page, where the board is taller than the window.
      const area = root.current!.getBoundingClientRect();
      const above = area.top < 0 && pointer.y < EDGE;
      const below = area.bottom > innerHeight && pointer.y > innerHeight - EDGE;
      if (waits && (above || below)) scrollerOf(root.current!).scrollBy({ top: (above ? -0.5 : 0.5) * elapsed, behavior: "instant" });
      const list = columnAt()?.querySelector("[data-cards]");
      if (list) {
        const area = list.getBoundingClientRect();
        const pull = pointer.y < area.top || pointer.y > area.bottom ? 0 : pointer.y < area.top + EDGE ? pointer.y - area.top - EDGE : pointer.y > area.bottom - EDGE ? pointer.y - area.bottom + EDGE : 0;
        if (pull) list.scrollTop += (pull / EDGE) * 0.6 * elapsed;
      }
      // Asked before the copy is moved: after it, the browser would lay the page out again to answer.
      const next = target();
      const { x, y } = place();
      flight?.put(x, y);
      if (next?.column !== at?.column || next?.before !== at?.before) setOver((at = next));
    };
    const pick = () => {
      const element = cardElement(card.id);
      if (!element) return stop();
      element.removeAttribute("data-pressing");
      if (caught) {
        caught.stop();
        delete caught.ghost.dataset.landing;
      } else settle(card.id);
      flight = caught ?? lift(card.id, element);
      base = { x: flight.x, y: flight.y };
      letGoCursor = holdCursor("grabbing");
      holding.current = true;
      if (waits) {
        start = { ...pointer };
        navigator.vibrate?.(8);
      }
      setDragged(card);
      frame = requestAnimationFrame(paint);
    };
    const stop = () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      cardElement(card.id)?.removeAttribute("data-pressing");
      holding.current = false;
      unfollow();
      document.removeEventListener("keydown", onKey, true);
      letGoCursor();
      hand.current = null;
      setDragged(null);
      setOver(null);
    };
    const down = (velocity?: Point) => {
      const carried = flight;
      if (!carried) return;
      // The caller's new state has rendered by the second frame.
      requestAnimationFrame(() => requestAnimationFrame(() => flights.current.get(card.id) === carried && land(card.id, velocity)));
    };
    const cancel = () => {
      stop();
      down();
    };
    const onKey = (key: globalThis.KeyboardEvent) => {
      if (key.key !== "Escape") return;
      key.preventDefault();
      key.stopPropagation();
      // The button is still down, and coming up it would open the card.
      if (flight) addEventListener("pointerup", () => swallowClick(), { once: true });
      cancel();
    };
    const onMovePointer = (move: globalThis.PointerEvent) => {
      pointer.x = move.clientX;
      pointer.y = move.clientY;
      speeds.x.add(move.timeStamp, move.clientX);
      speeds.y.add(move.timeStamp, move.clientY);
      const gone = Math.hypot(pointer.x - start.x, pointer.y - start.y);
      if (waits && !flight) return gone > 8 ? stop() : undefined;
      moved ||= gone >= 4;
      if (moved && !flight) pick();
    };
    const onUp = (up: globalThis.PointerEvent) => {
      // Held still before it was let go, it isn't thrown.
      speeds.x.add(up.timeStamp, up.clientX);
      speeds.y.add(up.timeStamp, up.clientY);
      // Where the pointer is now, which the last frame may not have seen. Only pressed as it went by, it goes on to where it was going.
      const to = flight && moved ? target() : null;
      stop();
      if (!flight) return;
      if (moved || !waits || up.timeStamp - event.timeStamp > TAP_MS) swallowClick(waits ? 60 : 0);
      const siblings = latest.current.cards.filter((each) => each.column === card.column);
      const own = siblings.findIndex((each) => each.id === card.id);
      const stays = to?.column === card.column && to.before === (siblings[own + 1]?.id ?? null);
      if (to && !stays) {
        announce(card, to);
        latest.current.onMove?.(card, to);
      }
      down({ x: speeds.x.velocity(), y: speeds.y.velocity() });
    };
    const unfollow = followPress(event, onMovePointer, onUp, cancel);
    document.addEventListener("keydown", onKey, true);
    hand.current = { pointer: event.pointerId, cancel };
    if (caught) pick();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const focused = event.target as HTMLElement;
    const element = focused.closest<HTMLElement>("[data-card]");
    if (event.defaultPrevented || !element || !event.key.startsWith("Arrow") || focused.closest("[popover], input, textarea, select") || event.metaKey || event.ctrlKey) return;
    const card = cards.find((each) => each.id === element.dataset.card);
    const at = columns.findIndex((column) => column.id === card?.column);
    if (!card || at < 0) return;
    const forward = getComputedStyle(element).direction === "rtl" ? "ArrowLeft" : "ArrowRight";
    const sideways = event.key === "ArrowUp" || event.key === "ArrowDown" ? 0 : event.key === forward ? 1 : -1;
    const siblings = cards.filter((each) => each.column === card.column);
    const own = siblings.indexOf(card);
    if (event.altKey) {
      if (!onMove || (!sideways && !ordered)) return;
      event.preventDefault();
      event.stopPropagation();
      if (sideways) {
        for (let next = at + sideways; columns[next]; next += sideways) if (canMove(card, columns[next].id)) return send(card, columns[next].id);
      } else {
        const up = event.key === "ArrowUp";
        if (up ? own === 0 : own === siblings.length - 1) return;
        const to = { column: card.column, before: up ? siblings[own - 1].id : (siblings[own + 2]?.id ?? null) };
        announce(card, to);
        onMove(card, to);
        requestAnimationFrame(() => requestAnimationFrame(() => cardElement(card.id)?.querySelector<HTMLElement>("a[href], button")?.focus()));
      }
      return;
    }
    event.preventDefault();
    let next: Card | undefined;
    if (sideways) {
      for (let column = at + sideways; columns[column] && !next; column += sideways) {
        const there = cards.filter((each) => each.column === columns[column].id);
        next = there[Math.min(own, there.length - 1)];
      }
    } else next = siblings[own + (event.key === "ArrowUp" ? -1 : 1)];
    if (next) cardElement(next.id)?.querySelector<HTMLElement>("a[href], button")?.focus();
  };

  const page = (direction: 1 | -1) => {
    const column = scroller.current?.querySelector<HTMLElement>("[data-column]");
    scroller.current?.scrollBy({ left: direction * ((column?.offsetWidth ?? 300) + 12), behavior: prefersReducedMotion() || keyboardInitiated() ? "auto" : "smooth" });
  };
  const step = (direction: 1 | -1, name: string, icon: ReactNode) => {
    const off = direction < 0 ? !ends.start : !ends.end;
    // Not disabled at the end, or the focus of whoever got there from the keyboard would fall to the page.
    return <GroupButton size="sm" aria-label={name} aria-disabled={off || undefined} onClick={() => !off && page(direction)}>{icon}</GroupButton>;
  };
  const scrolls = ends.start || ends.end;
  const shown = ordered && dragged && over ? placed(cards, dragged, over) : cards;
  const acts = useSteady({ send, take: onPointerDown });

  return (
    <div ref={useMergedRefs(root, ref)} role="group" aria-label={label} className={cn("relative flex min-h-80 min-w-0 flex-col gap-3", className)} {...props}>
      {scrolls && (
        <ButtonGroup label={label} className="self-end">
          {step(-1, t.moveBack, <ChevronLeft aria-hidden />)}
          {step(1, t.moveForward, <ChevronRight aria-hidden />)}
        </ButtonGroup>
      )}
      <div className="relative -m-1 flex min-h-0 flex-1">
        <div
          ref={scroller}
          // With Alt it's a move, and heard first: a card's own button opens its menu with the arrows.
          onKeyDownCapture={(event) => event.altKey && onKeyDown(event)}
          onKeyDown={(event) => !event.altKey && onKeyDown(event)}
          className={cn("bisel-board fade-x relative flex min-h-0 min-w-0 flex-1 gap-3 overflow-x-auto overscroll-x-contain p-1", !aloft.length && "max-sm:snap-x max-sm:snap-mandatory")}
        >
          {columns.map((column) => {
            const own = shown.filter((card) => card.column === column.id);
            const takes = dragged && column.id !== dragged.column && canMove(dragged, column.id);
            const folded = collapseEmpty && own.length === 0 && !cards.some((card) => card.column === column.id);
            return (
              <div
                key={column.id}
                role="group"
                data-column={column.id}
                data-takes={takes || undefined}
                data-over={(over?.column === column.id && dragged?.column !== column.id) || undefined}
                aria-labelledby={`${id}-${column.id}`}
                className={cn("well flex min-h-0 shrink-0 flex-col overflow-hidden transition-[background-color,border-color] duration-150 max-sm:snap-center data-takes:border-dashed data-takes:border-accent/60 data-over:border-solid data-over:border-accent data-over:bg-accent-soft", folded ? "w-11 items-center gap-2 py-3" : "w-[min(20rem,calc(100%-3rem))] sm:min-w-64 sm:flex-1 sm:basis-64")}
              >
                {folded ? (
                  <>
                    <Count>0</Count>
                    <h3 id={`${id}-${column.id}`} className="text-small font-semibold text-ink-2 [writing-mode:vertical-rl]">{column.title}</h3>
                  </>
                ) : (
                  <>
                    <header className="shrink-0 px-4 pt-3 pb-2">
                      <div className="flex min-h-6 items-center gap-2">
                        {column.progress === undefined ? <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", dots[column.tone ?? "neutral"])} /> : <Stage progress={column.progress} tone={column.tone ?? "neutral"} />}
                        <h3 id={`${id}-${column.id}`} className="min-w-0 truncate text-body font-semibold text-ink">{column.title}</h3>
                        <Count className="over:bg-surface shadow-[0_0_0_1px_var(--bisel-line)]" aria-label={t.itemCount(own.length)}>{own.length}</Count>
                        {column.action && <span className="-me-1.5 ms-auto flex items-center">{column.action}</span>}
                      </div>
                      {column.summary && <div className="mt-0.5 text-small text-ink-3">{column.summary}</div>}
                    </header>
                    <ul data-cards className="relative flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-[9px] pt-1 pb-[9px] fade-y [scrollbar-width:thin]">
                      {own.map((card) => (
                        <LaneCard key={card.id} {...{ card, columns, renderCard, menu, acts }} canMove={onMove && canMove} name={cardName(card)} held={dragged?.id === card.id} flying={aloft.includes(card.id)} />
                      ))}
                      {own.length === 0 && <li className="grid flex-1 place-items-center px-4 py-8 text-center text-small text-balance text-ink-3">{takes ? <span className="text-accent-ink">{t.letGoHere}</span> : (column.hint ?? t.noResults)}</li>}
                    </ul>
                  </>
                )}
              </div>
            );
          })}
        </div>
        {dragged && ends.start && <span aria-hidden className="bisel-board-edge start-0"><ChevronLeft className="size-5 rtl:-scale-x-100" /></span>}
        {dragged && ends.end && <span aria-hidden className="bisel-board-edge end-0"><ChevronRight className="size-5 rtl:-scale-x-100" /></span>}
      </div>
      <p role="status" className="sr-only">{said}</p>
    </div>
  );
}

type LaneCardProps<Card> = {
  card: Card;
  name: string;
  columns: BoardColumn[];
  held: boolean;
  /** Its copy is in the air, so it keeps its place and no more. */
  flying: boolean;
  /** Left out, nothing here moves. */
  canMove?: (card: Card, column: string) => boolean;
  renderCard: (card: Card) => ReactNode;
  menu?: (card: Card) => ReactNode;
  acts: { send: (card: Card, column: string) => void; take: (event: PointerEvent<HTMLElement>, card: Card) => void };
};

const laneCardWords = { actions: say.actions, moveTo: say.moveTo };

/* Drawn again when something about it changes, and not because another is being carried over it. */
const LaneCard = memo(function LaneCard<Card extends { id: string; column: string }>({ card, name, columns, held, flying, canMove, renderCard, menu, acts }: LaneCardProps<Card>) {
  const t = useWords(laneCardWords);
  const item = useRef<HTMLLIElement>(null);
  const moves = canMove ? columns.filter((each) => each.id !== card.column && canMove(card, each.id)) : [];
  const extra = menu?.(card);
  return (
    <li
      ref={item}
      data-card={card.id}
      data-dragging={held || undefined}
      data-flying={(flying && !held) || undefined}
      onPointerDown={(event) => acts.take(event, card)}
      onDragStart={(event) => event.preventDefault()}
      className={cn("bisel-lane-card group/card relative shrink-0 rounded-card", canMove && "cursor-grab")}
    >
      <article className="rounded-card p-3.5 lifted select-none">{renderCard(card)}</article>
      {(moves.length > 0 || extra) && (
        <span className="absolute end-2 top-2">
          <Menu label={`${t.actions}: ${name}`} area={() => item.current} trigger={<QuietIconButton size="sm" label={`${t.actions}: ${name}`} className="over:size-8 over:touch:size-9"><MoreHorizontal aria-hidden /></QuietIconButton>}>
            {moves.length > 0 && <MenuLabel>{t.moveTo}</MenuLabel>}
            {moves.map((each) => <MenuItem key={each.id} icon={<ArrowRight aria-hidden className="rtl:-scale-x-100" />} onSelect={() => acts.send(card, each.id)}>{each.title}</MenuItem>)}
            {moves.length > 0 && extra && <MenuSeparator />}
            {extra}
          </Menu>
        </span>
      )}
    </li>
  );
}) as <Card extends { id: string; column: string }>(props: LaneCardProps<Card>) => ReactNode;

export type BoardCardProps = {
  title: ReactNode;
  /** Makes the whole card a link, with one address and one tab stop. */
  href?: string;
  onOpen?: () => void;
  subtitle?: ReactNode;
  /** Badges, dates, people. */
  meta?: ReactNode;
  /** The figure that matters, at the bottom. */
  value?: ReactNode;
  /** The usual next step, beside the value. */
  action?: ReactNode;
};

/** The usual parts of a card on a Board, in their usual places. */
export function BoardCard({ title, href, onOpen, subtitle, meta, value, action }: BoardCardProps) {
  const { Link } = useSettings();
  const stretched = "cursor-[inherit] rounded-mark text-start outline-none after:absolute after:inset-0 after:rounded-card focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-focus";
  return (
    <>
      <h4 className="pe-8 text-body font-medium text-ink">
        {href ? <Link href={href} draggable={false} className={stretched}>{title}</Link> : onOpen ? <button type="button" data-card-open onClick={onOpen} className={stretched}>{title}</button> : title}
      </h4>
      {subtitle && <p className="mt-0.5 text-small text-ink-3">{subtitle}</p>}
      {meta && <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-small text-ink-3">{meta}</div>}
      {(value || action) && (
        <div className="mt-3 flex min-h-8 items-center gap-2">
          <span className="text-body font-semibold text-ink tabular-nums">{value}</span>
          {action && <span className="relative z-1 ms-auto">{action}</span>}
        </div>
      )}
    </>
  );
}
