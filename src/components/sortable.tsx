"use client";

import { memo, useEffect, useId, useRef, useState, type ComponentProps, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { createPortal, flushSync } from "react-dom";

import { swallowClick } from "../lib/click.js";
import { since } from "../lib/clock.js";
import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { holdCursor } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { GripVertical } from "../lib/icons.js";
import { followPress } from "../lib/press.js";
import { useMergedRefs } from "../lib/refs.js";
import { scrollerOf } from "../lib/scroll.js";
import { createSpring, prefersReducedMotion, project, velocityTracker, type LiveSpring } from "../lib/spring.js";
import { useSteady } from "../lib/steady.js";

import { Rearrange } from "./motion.js";
import { useWords } from "./provider.js";

export type SortableListProps<Item extends { id: string }> = Omit<ComponentProps<"div">, "children"> & {
  /** What is being put in order. */
  label: string;
  items: Item[];
  /** What a row shows. The place it's in, from 0, changes as something is dragged past it. */
  renderItem: (item: Item, place: number) => ReactNode;
  /** What an item is called, for its handle and for screen readers. */
  itemName: (item: Item) => string;
  /** The items in their new order, once, as one is put down. Leave them as they are and it goes back. */
  onReorder: (items: Item[]) => void;
  /** "list" goes down the page, "strip" along it, and "grid" wraps, for things of one size. */
  layout?: "list" | "strip" | "grid";
  /** Taken by a handle, so the rest of a row can be pressed. Without one it's taken anywhere. A list has handles unless you say otherwise. */
  handle?: boolean;
  /** Sends the ids, in order, with a form. */
  name?: string;
  /** On each item's face. */
  itemClassName?: string;
  className?: string;
};

/** How near an edge the pointer must be for what's there to scroll. */
const EDGE = 56;
/** How long a finger rests on a row before it has it. Any less, and it was going to scroll. */
const HOLD_MS = 240;

type Point = { x: number; y: number };
/** The copy of a row that goes with the hand, and where it's drawn. */
type Flight = Point & { id: string; ghost: HTMLElement; put: (x: number, y: number) => void; end: () => void };

type FaceProps<Item> = {
  item: Item;
  index: number;
  name: string;
  renderItem: (item: Item, place: number) => ReactNode;
  layout: "list" | "strip" | "grid";
  handle: boolean;
  lifted: boolean;
  /** The id of what says which keys move it. */
  keys: string;
  acts: { take: (event: PointerEvent<HTMLElement>, item: Item) => void; key: (event: KeyboardEvent<HTMLElement>, item: Item) => void; leave: (item: Item) => void };
  className?: string;
};

const sortableFaceWords = { reorder: say.reorder };

function SortableFace<Item>({ item, index, name, renderItem, layout, handle, lifted, keys, acts, className, copy = false }: FaceProps<Item> & { /** The one that goes with the hand. */ copy?: boolean }) {
  const t = useWords(sortableFaceWords);
  return (
    <div
      className={cn(
        "bisel-sortable-face relative flex h-full min-w-0 items-center gap-2 rounded-card lifted in-data-held:bg-well in-data-held:shadow-[inset_0_0_0_1px_var(--bisel-well-edge),var(--bisel-shadow-well)] in-data-lifted:shadow-float in-data-up:shadow-float has-[[data-handle]:focus-visible]:outline-2 has-[[data-handle]:focus-visible]:outline-offset-2 has-[[data-handle]:focus-visible]:outline-focus",
        layout === "list" ? "min-h-12 px-3 py-2" : "p-3",
        className,
      )}
    >
      <button
        type="button"
        data-handle
        aria-label={t.reorder(name)}
        aria-describedby={copy ? undefined : keys}
        aria-pressed={lifted}
        onKeyDown={(event) => acts.key(event, item)}
        onBlur={() => acts.leave(item)}
        className={handle ? cn("-ms-1.5 grid h-9 w-7 shrink-0 cursor-grab touch-none place-items-center rounded-item outline-none in-data-held:opacity-0 touch:size-11", copy ? "text-ink-2" : "text-ink-3 hover:bg-surface-3 hover:text-ink") : "sr-only"}
      >
        {handle && <GripVertical aria-hidden className="size-4" />}
      </button>
      <div className="min-w-0 flex-1 in-data-held:opacity-0">{renderItem(item, index)}</div>
    </div>
  );
}

/* Drawn again when its own place changes, and not every time something is carried past another. */
const SortableRow = memo(function SortableRow<Item extends { id: string }>({ held, ...props }: FaceProps<Item> & { held: boolean }) {
  const { item, layout, handle, lifted, acts } = props;
  return (
    <li
      data-item={item.id}
      data-held={held || undefined}
      data-lifted={lifted || undefined}
      onPointerDown={(event) => acts.take(event, item)}
      onDragStart={(event) => event.preventDefault()}
      className={cn("bisel-sortable-item relative min-w-0", layout === "strip" && "shrink-0", !handle && "cursor-grab select-none")}
    >
      <SortableFace {...props} />
    </li>
  );
}) as <Item extends { id: string }>(props: FaceProps<Item> & { held: boolean }) => ReactNode;

const sortableListWords = { pickedUp: say.pickedUp, placeNow: say.placeNow, putBack: say.putBack, putDown: say.putDown, reorderKeys: say.reorderKeys };

/**
 * Things in an order someone decides. Pick one up by its handle and the others
 * make way; throw it and it lands at your speed. On a touch screen, where a row
 * has no handle, rest a finger on it first. From the keyboard, Space picks up,
 * the arrows move and Space puts down.
 */
export function SortableList<Item extends { id: string }>({ label, items, renderItem, itemName, onReorder, layout = "list", handle = layout === "list", name, itemClassName, className, ref, ...props }: SortableListProps<Item>) {
  const t = useWords(sortableListWords);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  /** The order while something is held. The caller hears of it when it's put down. */
  const [order, setOrder] = useState<string[] | null>(null);
  /** In a hand, or on its way back down: its place is kept by a recess. */
  const [held, setHeld] = useState<{ id: string; ghost: HTMLElement } | null>(null);
  /** Picked up from the keyboard: it stays in the list and moves with the arrows. */
  const [lifted, setLifted] = useState<string | null>(null);
  const [said, setSaid] = useState("");

  const across = layout === "strip";
  const byId = new Map(items.map((item) => [item.id, item]));
  const shown = order ? [...order.flatMap((each) => byId.get(each) ?? []), ...items.filter((item) => !order.includes(item.id))] : items;
  const latest = useRef({ items, shown, onReorder });
  useIsomorphicLayoutEffect(() => {
    latest.current = { items, shown, onReorder };
  });

  /** What has hold of a row, and how to take it away. */
  const hand = useRef<{ pointer: number; end: () => void } | null>(null);
  const flight = useRef<Flight | null>(null);
  useEffect(() => () => {
    hand.current?.end();
    flight.current?.end();
  }, []);

  // A finger that has picked something up no longer scrolls. Safari only listens if this was here before the touch.
  const holding = useRef(false);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const keep = (event: Event) => holding.current && event.cancelable && event.preventDefault();
    element.addEventListener("touchmove", keep, { passive: false });
    element.addEventListener("contextmenu", keep);
    return () => {
      element.removeEventListener("touchmove", keep);
      element.removeEventListener("contextmenu", keep);
    };
  }, []);

  const listElement = () => root.current!.querySelector<HTMLElement>("[data-sortable]")!;
  const rowElement = (itemId: string) => root.current?.querySelector<HTMLElement>(`[data-sortable] > [data-item="${CSS.escape(itemId)}"]`) ?? null;

  /** Tells the caller, once, if anything is different. */
  const settle = (next: string[]) => {
    const { items: now, onReorder: say } = latest.current;
    setOrder(null);
    if (next.some((each, index) => now[index]?.id !== each)) say(next.flatMap((each) => now.find((item) => item.id === each) ?? []));
  };
  const place = (ids: string[], itemId: string) => ids.indexOf(itemId) + 1;

  /** The row again, in the top layer so nothing clips it, taken where the hand has it. */
  const lift = (itemId: string, element: HTMLElement, from: Point, grip: Point): Flight => {
    const { offsetWidth: width, offsetHeight: height } = element;
    const ghost = document.createElement("div");
    ghost.className = "bisel-sortable-ghost";
    ghost.setAttribute("aria-hidden", "true");
    ghost.setAttribute("popover", "manual");
    ghost.inert = true;
    // Said here, where no class can say otherwise: anything but fixed would be placed by the page, which scrolls.
    Object.assign(ghost.style, { position: "fixed", inset: "0 auto auto 0", width: `${width}px`, height: `${height}px`, margin: "0", padding: "0", border: "0", overflow: "visible", background: "transparent" });
    // It grows by the same few pixels whatever its size, out of the point it's held by.
    ghost.style.setProperty("--grown", String(1 + 8 / Math.max(width, 160)));
    ghost.style.setProperty("--grip", `${grip.x}px ${grip.y}px`);
    root.current!.append(ghost);
    flushSync(() => setHeld({ id: itemId, ghost }));
    ghost.showPopover();
    const made: Flight = { id: itemId, ghost, ...from, put: () => {}, end: () => {} };
    made.put = (x, y) => {
      Object.assign(made, { x, y });
      ghost.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    };
    made.end = () => {
      ghost.remove();
      flight.current = null;
      setHeld(null);
    };
    made.put(from.x, from.y);
    // It has to have been drawn lying down before it can rise.
    void ghost.offsetWidth;
    ghost.dataset.up = "";
    return made;
  };

  /** Takes the copy to wherever its row now is, which may itself be scrolling or making way. */
  const land = (carried: Flight, velocity: Point) => {
    const finish = () => {
      // The row is drawn before its copy goes, so there's never a frame with neither.
      flushSync(() => setHeld(null));
      carried.end();
    };
    const element = rowElement(carried.id);
    if (!element || prefersReducedMotion()) return finish();
    element.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
    delete carried.ghost.dataset.up;
    const list = listElement();
    // Laid out, not drawn: it may be gliding there.
    const home = () => {
      const area = list.getBoundingClientRect();
      return { x: area.left + list.clientLeft + element.offsetLeft - list.scrollLeft, y: area.top + list.clientTop + element.offsetTop - list.scrollTop };
    };
    const from = { x: carried.x - home().x, y: carried.y - home().y };
    const flung = Math.hypot(velocity.x, velocity.y) > 500;
    const options = { response: 0.32, damping: flung ? 0.82 : 1 };
    const resting = (spring: LiveSpring) => spring.value === spring.target && spring.velocity === 0;
    const draw = () => {
      const { x, y } = home();
      carried.put(x + alongX.value, y + alongY.value);
      if (resting(alongX) && resting(alongY)) queueMicrotask(() => flight.current === carried && finish());
    };
    const alongX = createSpring(from.x, draw, 0.2);
    const alongY = createSpring(from.y, draw, 0.2);
    const end = carried.end;
    carried.end = () => {
      alongX.stop();
      alongY.stop();
      end();
    };
    // It can be caught on its way down.
    carried.ghost.inert = false;
    carried.ghost.dataset.landing = "";
    carried.ghost.onpointerdown = (event) => take(event, carried.id, carried);
    alongX.to(0, { ...options, velocity: velocity.x });
    alongY.to(0, { ...options, velocity: velocity.y });
  };

  const take = (event: globalThis.PointerEvent, itemId: string, caught?: Flight) => {
    // Another finger, or the palm beside a pen, takes nothing out of the hand.
    if (hand.current && hand.current.pointer !== event.pointerId) return;
    hand.current?.end();
    const element = rowElement(itemId);
    if (!element) return;
    // A finger on a handle means it. On the rest of a row it may be about to scroll.
    const waits = event.pointerType === "touch" && !caught && !(event.target as Element).closest("[data-handle]");
    const before = latest.current.shown.map((item) => item.id);
    let ids = before;
    let carried: Flight | null = null;
    let start = { x: event.clientX, y: event.clientY };
    let base: Point = { x: 0, y: 0 };
    const pointer = { ...start };
    const speeds = { x: velocityTracker(), y: velocityTracker() };
    let frame = 0;
    let last = 0;
    let letGoCursor = () => {};
    let scroller: HTMLElement;
    const timer = waits ? setTimeout(() => pick(), HOLD_MS) : undefined;
    if (!caught) element.dataset.pressing = "";

    /** Where the copy's corner would be, some way further on. */
    const at = (ahead: Point = { x: 0, y: 0 }) => ({ x: base.x + pointer.x - start.x + ahead.x, y: base.y + pointer.y - start.y + ahead.y });

    /** The order as it would be if it were put down there: the place nearest to it, as if it weren't in the list. */
    const orderAt = (corner: Point) => {
      const list = listElement();
      const area = list.getBoundingClientRect();
      const x = corner.x - area.left - list.clientLeft + list.scrollLeft;
      const y = corner.y - area.top - list.clientTop + list.scrollTop;
      const rows = [...list.querySelectorAll<HTMLElement>(":scope > [data-item]")];
      const own = rows.find((row) => row.dataset.item === itemId);
      if (!own) return ids;
      const others = ids.filter((each) => each !== itemId);
      let index = 0;
      if (layout === "grid") {
        // Things of one size: the places don't change, only what's in them.
        const off = (row: HTMLElement) => Math.hypot(row.offsetLeft + row.offsetWidth / 2 - x - own.offsetWidth / 2, row.offsetTop + row.offsetHeight / 2 - y - own.offsetHeight / 2);
        const nearest = rows.reduce((best, row) => (off(row) < off(best) ? row : best), own);
        index = rows.indexOf(nearest);
      } else {
        const style = getComputedStyle(list);
        const mirrored = across && style.direction === "rtl";
        const from = (row: HTMLElement) => (!across ? row.offsetTop : mirrored ? list.clientWidth - row.offsetLeft - row.offsetWidth : row.offsetLeft);
        const size = (row: HTMLElement) => (across ? row.offsetWidth : row.offsetHeight);
        const wanted = !across ? y : mirrored ? list.clientWidth - x - own.offsetWidth : x;
        const gap = Number.parseFloat(across ? style.columnGap : style.rowGap) || 0;
        let least = Number.POSITIVE_INFINITY;
        let next = from(rows[0]);
        rows.filter((row) => row !== own).forEach((row, place) => {
          if (Math.abs(next - wanted) < least) [least, index] = [Math.abs(next - wanted), place];
          next += size(row) + gap;
        });
        if (Math.abs(next - wanted) < least) index = others.length;
      }
      return others.toSpliced(index, 0, itemId);
    };
    const show = (next: string[]) => {
      if (next.every((each, index) => each === ids[index])) return;
      ids = next;
      setOrder(next);
    };

    /** Held near an edge, what's past it comes into view: faster the nearer it is. */
    const scroll = (elapsed: number) => {
      const page = scroller === document.scrollingElement;
      const box = page ? new DOMRect(0, 0, innerWidth, innerHeight) : scroller.getBoundingClientRect();
      const [low, high] = across ? [Math.max(0, box.left), Math.min(innerWidth, box.right)] : [Math.max(0, box.top), Math.min(innerHeight, box.bottom)];
      const [now, first] = across ? [pointer.x, start.x] : [pointer.y, start.y];
      const area = listElement().getBoundingClientRect();
      const [begins, ends] = scroller === listElement() ? [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY] : across ? [area.left, area.right] : [area.top, area.bottom];
      // Picked up beside an edge, it only scrolls once it's nearer still.
      const near = Math.max(1, Math.min(EDGE, first - low - 4));
      const far = Math.max(1, Math.min(EDGE, high - first - 4));
      const pull = now < low + near && begins < low ? (now - low - near) / near : now > high - far && ends > high ? (now - high + far) / far : 0;
      if (pull) scroller.scrollBy({ [across ? "left" : "top"]: Math.max(-1.6, Math.min(pull, 1.6)) * 0.6 * elapsed, behavior: "instant" });
    };
    const paint = (now: number) => {
      frame = requestAnimationFrame(paint);
      const elapsed = Math.min(since(last, now) * 1000, 64);
      last = now;
      scroll(elapsed);
      const corner = at();
      // Asked before the copy is moved: after it, the browser would lay the page out again to answer.
      const next = orderAt(corner);
      carried?.put(corner.x, corner.y);
      show(next);
    };

    const pick = () => {
      // A second one is taken before the first has landed: that one is simply down.
      if (flight.current && flight.current !== caught) flight.current.end();
      const row = rowElement(itemId);
      if (!row) return stop();
      delete row.dataset.pressing;
      const box = row.getBoundingClientRect();
      // Caught on its way down, it's picked up from where it is.
      base = caught ? { x: caught.x, y: caught.y } : { x: box.left, y: box.top };
      caught?.end();
      carried = lift(itemId, row, base, { x: start.x - base.x, y: start.y - base.y });
      if (waits || caught) start = { ...pointer };
      flight.current = carried;
      holding.current = true;
      scroller = scrollerOf(listElement(), across);
      letGoCursor = holdCursor("grabbing");
      if (waits) navigator.vibrate?.(8);
      setLifted(null);
      frame = requestAnimationFrame(paint);
    };
    const stop = () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      unfollow();
      document.removeEventListener("keydown", onKey, true);
      delete rowElement(itemId)?.dataset.pressing;
      letGoCursor();
      holding.current = false;
      hand.current = null;
    };
    const down = (next: string[], velocity: Point) => {
      stop();
      if (!carried) return;
      const landing = carried;
      settle(next);
      if (next.some((each, index) => each !== before[index])) setSaid(t.putDown(itemName(byId.get(itemId)!), place(next, itemId), next.length));
      // The caller's new state has rendered by the second frame.
      requestAnimationFrame(() => requestAnimationFrame(() => flight.current === landing && land(landing, velocity)));
    };
    const back = () => {
      down(latest.current.items.map((item) => item.id), { x: 0, y: 0 });
    };
    const onKey = (key: globalThis.KeyboardEvent) => {
      if (key.key !== "Escape" || !carried) return;
      key.preventDefault();
      key.stopPropagation();
      // The button is still down, and coming up it would press what's under it.
      addEventListener("pointerup", () => swallowClick(), { once: true });
      back();
    };
    const onMove = (moved: globalThis.PointerEvent) => {
      pointer.x = moved.clientX;
      pointer.y = moved.clientY;
      speeds.x.add(moved.timeStamp, moved.clientX);
      speeds.y.add(moved.timeStamp, moved.clientY);
      if (carried) return;
      const gone = Math.hypot(pointer.x - start.x, pointer.y - start.y);
      if (waits ? gone > 8 : gone < 4) return waits ? stop() : undefined;
      if (!waits) pick();
    };
    const onUp = (up: globalThis.PointerEvent) => {
      if (!carried) return stop();
      pointer.x = up.clientX;
      pointer.y = up.clientY;
      // Held still before it was let go, it has no speed left.
      speeds.x.add(up.timeStamp, up.clientX);
      speeds.y.add(up.timeStamp, up.clientY);
      const velocity = { x: speeds.x.velocity(), y: speeds.y.velocity() };
      swallowClick();
      // Thrown, it goes on to where the throw would have taken it.
      const next = orderAt(at({ x: project(velocity.x, 0.992), y: project(velocity.y, 0.992) }));
      ids = next;
      down(next, velocity);
    };
    const unfollow = followPress(event, onMove, onUp, () => (carried ? back() : stop()));
    document.addEventListener("keydown", onKey, true);
    hand.current = { pointer: event.pointerId, end: () => (carried ? back() : stop()) };
    if (caught) pick();
  };

  const onPointerDown = (event: PointerEvent<HTMLElement>, item: Item) => {
    if (event.button !== 0 || !event.isPrimary) return;
    const target = event.target as Element;
    if (handle ? !target.closest("[data-handle]") : target.closest("button:not([data-handle]), input, select, textarea, [popover]")) return;
    take(event.nativeEvent, item.id);
  };

  const putDown = (itemId: string) => {
    const next = shown.map((item) => item.id);
    setLifted(null);
    settle(next);
    setSaid(t.putDown(itemName(byId.get(itemId)!), place(next, itemId), next.length));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLElement>, item: Item) => {
    const up = lifted === item.id;
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      if (up) return putDown(item.id);
      setLifted(item.id);
      setOrder(shown.map((each) => each.id));
      return setSaid(t.pickedUp(itemName(item), shown.indexOf(item) + 1, shown.length));
    }
    if (!up) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      setLifted(null);
      setOrder(null);
      return setSaid(t.putBack(itemName(item)));
    }
    const now = shown.indexOf(item);
    const rows = [...listElement().querySelectorAll<HTMLElement>(":scope > [data-item]")];
    const mirrored = getComputedStyle(rows[now]).direction === "rtl";
    const forward = event.key === "ArrowDown" || event.key === (mirrored ? "ArrowLeft" : "ArrowRight");
    let next = now;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = shown.length - 1;
    else if (!event.key.startsWith("Arrow")) return;
    else if (layout === "grid" && /Up|Down/.test(event.key)) {
      // The one above or below it, by where they are.
      const line = [...new Set(rows.map((row) => row.offsetTop))].sort((a, b) => a - b);
      const to = line[line.indexOf(rows[now].offsetTop) + (forward ? 1 : -1)];
      const there = rows.filter((row) => row.offsetTop === to);
      if (there.length) next = rows.indexOf(there.reduce((best, row) => (Math.abs(row.offsetLeft - rows[now].offsetLeft) < Math.abs(best.offsetLeft - rows[now].offsetLeft) ? row : best)));
    } else next = now + (forward ? 1 : -1);
    event.preventDefault();
    next = Math.max(0, Math.min(next, shown.length - 1));
    if (next === now) return;
    setOrder(shown.map((each) => each.id).toSpliced(now, 1).toSpliced(next, 0, item.id));
    setSaid(t.placeNow(next + 1, shown.length));
    requestAnimationFrame(() => rowElement(item.id)?.scrollIntoView({ block: "nearest", inline: "nearest" }));
  };

  const acts = useSteady({ take: onPointerDown, key: onKeyDown, leave: (item: Item) => lifted === item.id && putDown(item.id) });
  const about = (item: Item, index: number): FaceProps<Item> => ({ item, index, name: itemName(item), renderItem, layout, handle, lifted: lifted === item.id, keys: `${id}-keys`, acts, className: itemClassName });
  const inHand = held && shown.findIndex((item) => item.id === held.id);

  return (
    <div ref={useMergedRefs(root, ref)} className={cn("relative min-w-0", className)} {...props}>
      <Rearrange
        as="ul"
        data-sortable={layout}
        aria-label={label}
        className={cn(
          "isolate",
          layout === "list" && "flex flex-col gap-2",
          layout === "strip" && "fade-x -m-2 flex gap-2.5 overflow-x-auto overscroll-x-contain p-2 [scrollbar-width:none]",
          layout === "grid" && "grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2.5",
        )}
      >
        {shown.map((item, index) => <SortableRow key={item.id} {...about(item, index)} held={held?.id === item.id} />)}
      </Rearrange>
      {held && inHand !== null && shown[inHand] && createPortal(<SortableFace {...about(shown[inHand], inHand)} copy />, held.ghost)}
      {name && items.map((item) => <input key={item.id} type="hidden" name={name} value={item.id} />)}
      <span id={`${id}-keys`} hidden>{t.reorderKeys}</span>
      <p role="status" className="sr-only">{said}</p>
    </div>
  );
}
