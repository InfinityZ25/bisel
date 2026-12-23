"use client";

import { ArrowRight, ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { keyboardInitiated } from "../lib/modality.js";
import { animateSpring, prefersReducedMotion, velocityTracker } from "../lib/spring.js";

import { Count, type Tone } from "./badge.js";
import { ButtonGroup, GroupButton, IconButton } from "./button.js";
import { Menu, MenuItem, MenuLabel, MenuSeparator } from "./menu.js";
import { useBisel } from "./provider.js";

export type BoardColumn = {
  id: string;
  title: string;
  /** Colours the dot beside the title. */
  tone?: Tone;
  /** What the column means. Shown while it's empty. */
  hint?: ReactNode;
  /** Under the title: a total, a limit. */
  summary?: ReactNode;
  /** At the end of the header: a button to add one, a sort. */
  action?: ReactNode;
};

/** Where a card was let go: a column, and the card it now comes before (null for the end). */
export type BoardMove = { column: string; before: string | null };

export type BoardProps<Card extends { id: string; column: string }> = {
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
   * Leave them as they are and it springs back, which is what a move that first
   * needs a dialog wants. Without it the board is read-only.
   */
  onMove?: (card: Card, to: BoardMove) => void;
  /** Columns a card can't go to fade while it is dragged, and stay out of its menu. */
  canMove?: (card: Card, column: string) => boolean;
  /** More entries for a card's menu, after the ones that move it. */
  menu?: (card: Card) => ReactNode;
  /** Folds columns with nothing in them into a strip, which still takes a card. */
  collapseEmpty?: boolean;
  /** The board fills its height; give it one. */
  className?: string;
};

const dots: Record<Tone, string> = { neutral: "bg-ink-3", accent: "bg-accent", good: "bg-good", warn: "bg-warn", bad: "bg-bad" };
const cardSelector = (id: string) => `[data-card="${CSS.escape(id)}"]`;

/**
 * Work moving through stages. Drag a card with the pointer, move it from its
 * menu, or hold Alt and press an arrow; plain arrows walk from card to card.
 * On a phone the columns snap into place one at a time.
 */
export function Board<Card extends { id: string; column: string }>({ label, columns, cards, renderCard, cardName, onMove, canMove = () => true, menu, collapseEmpty = false, className }: BoardProps<Card>) {
  const { t } = useBisel();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [dragged, setDragged] = useState<Card | null>(null);
  const [over, setOver] = useState<BoardMove | null>(null);
  const [said, setSaid] = useState("");
  const [ends, setEnds] = useState({ start: false, end: false });
  const latest = useRef({ cards, canMove, onMove });
  useIsomorphicLayoutEffect(() => {
    latest.current = { cards, canMove, onMove };
  });
  const gesture = useRef<{ stop: () => void } | null>(null);
  useEffect(() => () => gesture.current?.stop(), []);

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

  const cardElement = (cardId: string) => root.current?.querySelector<HTMLElement>(cardSelector(cardId)) ?? null;

  /** A copy of the card in the top layer, so nothing clips it on its way. */
  const lift = (element: HTMLElement) => {
    const box = element.getBoundingClientRect();
    const ghost = element.cloneNode(true) as HTMLElement;
    ghost.removeAttribute("data-card");
    ghost.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
    ghost.setAttribute("aria-hidden", "true");
    ghost.setAttribute("popover", "manual");
    ghost.inert = true;
    ghost.classList.add("bisel-card-ghost");
    Object.assign(ghost.style, { inset: "0 auto auto 0", width: `${box.width}px`, height: `${box.height}px`, listStyle: "none", padding: "0", border: "0", overflow: "visible", background: "transparent" });
    root.current?.append(ghost);
    ghost.showPopover();
    const put = (x: number, y: number, tilt = 0, scale = 1) => (ghost.style.transform = `translate(${x}px, ${y}px) rotate(${tilt}deg) scale(${scale})`);
    put(box.left, box.top);
    return { ghost, box, put };
  };

  /** Springs the copy to wherever the card now is, then swaps the real one back in. */
  const land = (cardId: string, { ghost, put }: ReturnType<typeof lift>, from: { x: number; y: number }, velocity = { x: 0, y: 0 }) => {
    const finish = () => {
      ghost.remove();
      setDragged(null);
    };
    // The caller's new state has rendered by the second frame.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const element = cardElement(cardId);
        if (!element || prefersReducedMotion()) return finish();
        element.scrollIntoView({ block: "nearest", inline: "nearest" });
        const to = element.getBoundingClientRect();
        let { x, y } = from;
        const springs = [
          animateSpring(from.x, to.left, (value) => put((x = value), y), { response: 0.32, velocity: velocity.x }),
          animateSpring(from.y, to.top, (value) => put(x, (y = value)), { response: 0.32, velocity: velocity.y }),
        ];
        gesture.current = { stop: () => { springs.forEach((spring) => spring.stop()); finish(); } };
        Promise.all(springs.map((spring) => spring.finished)).then(() => {
          gesture.current = null;
          finish();
        });
      }),
    );
  };

  const announce = (card: Card, column: string) => setSaid(t.moved(cardName(card), columns.find((each) => each.id === column)?.title ?? column));

  /** A move from the menu or the keyboard: with the pointer it flies there, from the keyboard it is just there. */
  const send = (card: Card, column: string) => {
    const element = cardElement(card.id);
    if (!onMove || !element) return;
    const flying = keyboardInitiated() || prefersReducedMotion() ? null : lift(element);
    if (flying) setDragged(card);
    onMove(card, { column, before: null });
    announce(card, column);
    if (flying) land(card.id, flying, { x: flying.box.left, y: flying.box.top });
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const moved = cardElement(card.id);
        moved?.scrollIntoView({ block: "nearest", inline: "nearest" });
        moved?.querySelector<HTMLElement>("a[href], button")?.focus({ preventScroll: true });
      }),
    );
  };

  const onPointerDown = (event: PointerEvent<HTMLElement>, card: Card) => {
    // Touch scrolls and swipes; it moves cards from their menu.
    if (!onMove || event.button !== 0 || event.pointerType === "touch" || (event.target as Element).closest("button:not([data-card-open]), input, select, textarea, [popover]")) return;
    gesture.current?.stop();
    const element = event.currentTarget;
    const start = { x: event.clientX, y: event.clientY };
    const pointer = { ...start };
    const speeds = { x: velocityTracker(), y: velocityTracker() };
    let flight: ReturnType<typeof lift> | null = null;
    let at: BoardMove | null = null;
    let frame = 0;

    const target = (): BoardMove | null => {
      const board = scroller.current?.getBoundingClientRect();
      if (!board || pointer.y < board.top - 48 || pointer.y > board.bottom + 48) return null;
      for (const column of root.current?.querySelectorAll<HTMLElement>("[data-column]") ?? []) {
        const box = column.getBoundingClientRect();
        if (pointer.x < box.left - 6 || pointer.x > box.right + 6) continue;
        const name = column.dataset.column!;
        if (name !== card.column && !latest.current.canMove(card, name)) return null;
        for (const other of column.querySelectorAll<HTMLElement>("[data-card]")) {
          if (other.dataset.card === card.id) continue;
          const row = other.getBoundingClientRect();
          if (pointer.y < row.top + row.height / 2) return { column: name, before: other.dataset.card! };
        }
        return { column: name, before: null };
      }
      return null;
    };
    const paint = () => {
      frame = requestAnimationFrame(paint);
      if (!flight) return;
      const board = scroller.current!;
      const box = board.getBoundingClientRect();
      const pull = (value: number, low: number, high: number) => (value < low + 56 ? -Math.min(1, (low + 56 - value) / 56) : value > high - 56 ? Math.min(1, (value - high + 56) / 56) : 0);
      board.scrollLeft += pull(pointer.x, box.left, box.right) * 14;
      const list = at && root.current?.querySelector<HTMLElement>(`[data-column="${CSS.escape(at.column)}"] [data-cards]`);
      if (list) {
        const area = list.getBoundingClientRect();
        list.scrollTop += pull(pointer.y, area.top, area.bottom) * 10;
      }
      const lean = prefersReducedMotion() ? 0 : Math.max(-3, Math.min(3, speeds.x.velocity() / 400));
      flight.put(flight.box.left + pointer.x - start.x, flight.box.top + pointer.y - start.y, lean, 1.02);
      const next = target();
      if (next?.column !== at?.column || next?.before !== at?.before) setOver((at = next));
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", onMovePointer);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointercancel", cancel);
      document.removeEventListener("keydown", onKey, true);
      document.documentElement.style.removeProperty("cursor");
      gesture.current = null;
      setOver(null);
    };
    const position = () => ({ x: flight!.box.left + pointer.x - start.x, y: flight!.box.top + pointer.y - start.y });
    const cancel = () => {
      stop();
      if (flight) land(card.id, flight, position());
    };
    const onKey = (key: globalThis.KeyboardEvent) => {
      if (key.key !== "Escape") return;
      key.preventDefault();
      key.stopPropagation();
      cancel();
    };
    const onMovePointer = (moved: globalThis.PointerEvent) => {
      pointer.x = moved.clientX;
      pointer.y = moved.clientY;
      speeds.x.add(moved.timeStamp, moved.clientX);
      speeds.y.add(moved.timeStamp, moved.clientY);
      if (flight || Math.hypot(pointer.x - start.x, pointer.y - start.y) < 5) return;
      flight = lift(element);
      getSelection()?.removeAllRanges();
      document.documentElement.style.cursor = "grabbing";
      setDragged(card);
      frame = requestAnimationFrame(paint);
    };
    const onUp = () => {
      // Where the pointer is now, which the last frame may not have seen.
      const to = flight && target();
      stop();
      if (!flight) return;
      // The click that follows a drag isn't one.
      const swallow = (click: MouseEvent) => { click.preventDefault(); click.stopPropagation(); };
      addEventListener("click", swallow, { capture: true, once: true });
      // Dropped far from where it started there may be none, and the next real one must count.
      setTimeout(() => removeEventListener("click", swallow, true));
      const siblings = latest.current.cards.filter((each) => each.column === card.column);
      const own = siblings.findIndex((each) => each.id === card.id);
      const stays = to?.column === card.column && to.before === (siblings[own + 1]?.id ?? null);
      if (to && !stays) {
        latest.current.onMove?.(card, to);
        if (to.column !== card.column) announce(card, to.column);
      }
      land(card.id, flight, position(), { x: speeds.x.velocity(), y: speeds.y.velocity() });
    };
    document.addEventListener("pointermove", onMovePointer);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", cancel);
    document.addEventListener("keydown", onKey, true);
    gesture.current = { stop: () => { stop(); flight?.ghost.remove(); setDragged(null); } };
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const focused = event.target as HTMLElement;
    const element = focused.closest<HTMLElement>("[data-card]");
    if (event.defaultPrevented || !element || !event.key.startsWith("Arrow") || focused.closest("[popover], input, textarea, select") || event.metaKey || event.ctrlKey) return;
    const card = cards.find((each) => each.id === element.dataset.card);
    const at = columns.findIndex((column) => column.id === card?.column);
    if (!card || at < 0) return;
    const sideways = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    const siblings = cards.filter((each) => each.column === card.column);
    const own = siblings.indexOf(card);
    if (event.altKey) {
      if (!onMove) return;
      event.preventDefault();
      if (sideways) {
        for (let next = at + sideways; columns[next]; next += sideways) if (canMove(card, columns[next].id)) return send(card, columns[next].id);
      } else {
        const up = event.key === "ArrowUp";
        if (up ? own === 0 : own === siblings.length - 1) return;
        onMove(card, { column: card.column, before: up ? siblings[own - 1].id : (siblings[own + 2]?.id ?? null) });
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
  const scrolls = ends.start || ends.end;

  return (
    <div ref={root} role="group" aria-label={label} className={cn("relative flex min-h-80 min-w-0 flex-col gap-3", className)}>
      {scrolls && (
        <ButtonGroup label={label} className="self-end">
          <GroupButton size="sm" aria-label={t.moveBack} disabled={!ends.start} onClick={() => page(-1)}><ChevronLeft aria-hidden /></GroupButton>
          <GroupButton size="sm" aria-label={t.moveForward} disabled={!ends.end} onClick={() => page(1)}><ChevronRight aria-hidden /></GroupButton>
        </ButtonGroup>
      )}
      <div ref={scroller} onKeyDown={onKeyDown} className={cn("bisel-board -m-1 flex min-h-0 flex-1 gap-3 overflow-x-auto overscroll-x-contain p-1", !dragged && "max-sm:snap-x max-sm:snap-mandatory")}>
        {columns.map((column) => {
          const own = cards.filter((card) => card.column === column.id);
          const takes = dragged && (column.id === dragged.column || canMove(dragged, column.id));
          const folded = collapseEmpty && own.length === 0 && over?.column !== column.id;
          return (
            <div
              key={column.id}
              role="group"
              data-column={column.id}
              data-over={(over?.column === column.id && dragged?.column !== column.id) || undefined}
              data-refuses={(dragged && !takes) || undefined}
              aria-labelledby={`${id}-${column.id}`}
              className={cn("bisel-lane well flex min-h-0 shrink-0 flex-col overflow-hidden max-sm:snap-center", folded ? "w-11 items-center gap-2 py-3" : "w-[min(20rem,86vw)] sm:min-w-64 sm:flex-1 sm:basis-64")}
            >
              {folded ? (
                <>
                  <Count>0</Count>
                  <h3 id={`${id}-${column.id}`} className="text-small font-semibold text-ink-2 [writing-mode:vertical-rl]">{column.title}</h3>
                </>
              ) : (
                <>
                  <header className="shrink-0 border-b border-line bg-surface-2 px-4 py-3">
                    <div className="flex min-h-6 items-center gap-2">
                      <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", dots[column.tone ?? "neutral"])} />
                      <h3 id={`${id}-${column.id}`} className="min-w-0 truncate text-body font-semibold text-ink">{column.title}</h3>
                      <Count className="bg-surface text-ink-2 shadow-[0_0_0_1px_var(--bisel-line)]" aria-label={t.itemCount(own.length)}>{own.length}</Count>
                      {column.action && <span className="-me-1.5 ms-auto flex items-center">{column.action}</span>}
                    </div>
                    {column.summary && <div className="mt-1 text-small text-ink-3">{column.summary}</div>}
                  </header>
                  <ul data-cards className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-y-contain p-2.5 [scrollbar-width:thin]">
                    {own.map((card, index) => {
                      const moves = onMove ? columns.filter((each) => each.id !== card.column && canMove(card, each.id)) : [];
                      const extra = menu?.(card);
                      const isOver = over?.column === column.id && dragged?.id !== card.id;
                      const last = index === own.length - 1 || (index === own.length - 2 && own[own.length - 1].id === dragged?.id);
                      return (
                        <li
                          key={card.id}
                          data-card={card.id}
                          onPointerDown={(event) => onPointerDown(event, card)}
                          onDragStart={(event) => event.preventDefault()}
                          className={cn(
                            "group/card relative shrink-0 rounded-card",
                            onMove && "cursor-grab",
                            dragged?.id === card.id && "opacity-0",
                            isOver && over?.before === card.id && "before:absolute before:inset-x-1 before:-top-[5px] before:h-0.5 before:rounded-full before:bg-accent",
                            isOver && over?.before === null && last && "after:absolute after:inset-x-1 after:-bottom-[5px] after:h-0.5 after:rounded-full after:bg-accent",
                          )}
                        >
                          <article className="rounded-card p-3.5 lifted select-none">{renderCard(card)}</article>
                          {(moves.length > 0 || extra) && (
                            <span className="absolute end-2 top-2">
                              <Menu label={`${t.actions}: ${cardName(card)}`} trigger={<IconButton size="sm" tip={false} label={`${t.actions}: ${cardName(card)}`} className="size-8 cursor-pointer touch:size-9"><MoreHorizontal aria-hidden /></IconButton>}>
                                {moves.length > 0 && <MenuLabel>{t.moveTo}</MenuLabel>}
                                {moves.map((each) => <MenuItem key={each.id} icon={<ArrowRight aria-hidden />} onSelect={() => send(card, each.id)}>{each.title}</MenuItem>)}
                                {moves.length > 0 && extra && <MenuSeparator />}
                                {extra}
                              </Menu>
                            </span>
                          )}
                        </li>
                      );
                    })}
                    {own.length === 0 && <li className="grid flex-1 place-items-center px-4 py-8 text-center text-small text-balance text-ink-3">{column.hint ?? t.noResults}</li>}
                  </ul>
                </>
              )}
            </div>
          );
        })}
      </div>
      <p role="status" className="sr-only">{said}</p>
    </div>
  );
}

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
  const { Link } = useBisel();
  const stretched = "cursor-pointer rounded-mark text-start outline-none after:absolute after:inset-0 after:rounded-card focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-accent";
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
