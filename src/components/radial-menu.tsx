"use client";

import { useEffect, useId, useRef, useState, type ComponentProps, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

import { swallowClick } from "../lib/click.js";
import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { both } from "../lib/events.js";
import { along, angleAt, angleOf, facing, moveIn, overHand, reachOf, roomOn, slicePath, sliceAt, turn, type Fan, type Point } from "../lib/fan.js";
import { still } from "../lib/flip.js";
import { controlIn, useIsomorphicLayoutEffect } from "../lib/floating.js";
import { keyboardInitiated } from "../lib/modality.js";
import { focusByHand, followPress, useRelease } from "../lib/press.js";
import { useMergedRefs } from "../lib/refs.js";
import { createSpring, type LiveSpring } from "../lib/spring.js";
import { useSteady } from "../lib/steady.js";
import { useWords } from "./provider.js";

const radialMenuWords = { menuHow: say.menuHow };

export type RadialMenuItem = {
  /** One or two short words: they're under the icon. */
  label: string;
  icon: ReactNode;
  /** Red for what can't be undone. A flick doesn't do it unseen: it opens the menu there, to be confirmed. */
  tone?: "default" | "bad";
  disabled?: boolean;
  onSelect?: () => void;
  /** A second ring. The hand goes on outwards to it. */
  items?: Omit<RadialMenuItem, "items">[];
};

export type RadialMenuProps = Omit<ComponentProps<"div">, "children"> & {
  /** What the actions are for. */
  label: string;
  /** Up to seven, and always in the same order: a hand learns where each one is. */
  items: RadialMenuItem[];
  /** After the press has been held a moment, or at once, for a button that does nothing else. */
  opens?: "hold" | "press";
  /** A finger that sets off from here at once scrolls the page, and only one that's held opens the menu. Without it a finger can flick too, as a mouse can: for a canvas, which doesn't scroll. */
  scrolls?: boolean;
  /** The hand has gone over to another action, or off them all: a moment for a small sound or a tick. */
  onAim?: (item: RadialMenuItem | null) => void;
  onOpenChange?: (open: boolean) => void;
  /** What they're done to. Something in it should take the focus, for the keyboard's menu key. */
  children: ReactNode;
};

/** How long a press is held before it opens. */
const HOLD = 240;
/** The rings: where the first starts and ends, and the second. Past five actions they're larger, so there's still room for a name in each. */
const ringsOf = (count: number) => {
  const more = Math.max(0, count - 5) * 7;
  return { near: 46 + more, far: 134 + more, next: 141 + more, last: 215 + more };
};
/** Nearer to the middle than this the hand hasn't chosen a direction. And until it has come so far from where it pressed it hasn't set off. */
const [IDLE, FLICK, SETS_OFF] = [24, 28, 14];
const WIDEST = 50;
/** How far round it goes, clear of where the hand comes from. */
const spreadOf = (count: number) => 224 + Math.min(3, Math.max(0, count - 5)) * 10;
const EDGE = 8;
const EDGES = { x: EDGE, y: EDGE };
const NONE = { first: null, second: null, sub: null } as const;

type Aim = { first: number | null; second: number | null; sub: number | null };
/** Where its middle was put, how far it has moved over since, where it was pressed from there, and which way it goes. */
type Shown = Point & { over: Point; from: Point; mid: number; scale: number; phase: "open" | "chosen" | "leaving"; quick: boolean; mirrored: boolean; way: 1 | -1 };

const fanOf = (count: number, mid: number, way: 1 | -1, most = WIDEST, spread = spreadOf(count)): Fan => ({ mid, count, step: Math.min(most, spread / count) * way });
/** The window without its edges. */
const room = () => ({ width: document.documentElement.clientWidth - EDGE * 2, height: innerHeight - EDGE * 2 });
const add = (one: Point, other: Point): Point => ({ x: one.x + other.x, y: one.y + other.y });
const less = (one: Point, other: Point): Point => ({ x: one.x - other.x, y: one.y - other.y });
const gap = (one: Point, other: Point) => Math.hypot(one.x - other.x, one.y - other.y);

/** The highlight of a ring: a slice that turns to wherever the hand points, the short way round. */
function Wedge({ at, bad, near, far, step, className }: { at: number | null; bad: boolean; near: number; far: number; step: number; className?: string }) {
  const face = useRef<SVGSVGElement>(null);
  const spring = useRef<LiveSpring | null>(null);
  const last = useRef<number | null>(null);
  useIsomorphicLayoutEffect(() => {
    const turned = (spring.current ??= createSpring(0, (angle) => (face.current!.style.transform = `rotate(${angle.toFixed(2)}deg)`), 0.2));
    if (at !== null) {
      const to = turned.target + turn(turned.target, at);
      last.current === null || still() ? turned.jump(to) : turned.to(to, { damping: 0.78, response: 0.22 });
    }
    last.current = at;
  }, [at]);
  useEffect(() => () => spring.current?.stop(), []);
  const half = Math.abs(step) / 2 - 1.6;
  return (
    <svg ref={face} aria-hidden viewBox={`${-far} ${-far} ${far * 2} ${far * 2}`} data-bad={bad || undefined} data-on={at !== null || undefined} className={cn("bisel-radial-wedge", className)} style={{ width: far * 2, height: far * 2 }}>
      <path d={slicePath(near + 5, far - 5, -half, half, 17)} />
    </svg>
  );
}

/** The ring they lie on. */
function Band({ fan, near, far, marks = [] }: { fan: Fan; near: number; far: number; marks?: number[] }) {
  const half = (Math.abs(fan.step) * fan.count) / 2 + 1;
  const size = far + 2;
  return (
    <svg aria-hidden viewBox={`${-size} ${-size} ${size * 2} ${size * 2}`} className="bisel-radial-band" style={{ width: size * 2, height: size * 2 }}>
      <path d={slicePath(near, far, fan.mid - half, fan.mid + half, 22)} />
      {marks.map((index) => {
        const [from, to] = [-7, 7].map((by) => along(angleAt(fan, index) + by, far - 6));
        return <path key={index} className="bisel-radial-more" d={`M ${from.x} ${from.y} A ${far - 6} ${far - 6} 0 0 1 ${to.x} ${to.y}`} />;
      })}
    </svg>
  );
}

/**
 * Actions round a finger. Press and hold, slide towards one and let go: one
 * movement, and once the hand knows the way a flick is enough, without waiting
 * to see anything. So that it can, each action is always the same way, wherever
 * it's pressed: near an edge the menu moves over, clear of the hand. Only a
 * button's own turns to where there's room, since a button stays where it is.
 * A right click opens it too, and so does the menu key.
 */
export function RadialMenu({ label, items: given, opens = "hold", scrolls = true, onAim, onOpenChange, className, children, onPointerDown, onContextMenu, onKeyDown, onClick, onMouseDown, onDragStart, ref, ...props }: RadialMenuProps) {
  const [t, how] = [useWords(radialMenuWords), useId()];
  const [root, menu] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const [shown, setShown] = useState<Shown | null>(null);
  const [aim, setAim] = useState<Aim>(NONE);
  /** The latest of both, for a hand that's quicker than the page is drawn. */
  const now = useRef<{ shown: Shown | null; aim: Aim; hand: Point | null; since: Point | null }>({ shown: null, aim: NONE, hand: null, since: null });
  const [timer, dwell] = [useRef(0), useRef(0)];
  const returnTo = useRef<HTMLElement | null>(null);
  /** The press that has just closed it. On its own button that's all it does. */
  const closedBy = useRef(0);
  const release = useRelease();
  const open = shown?.phase === "open";
  // What it did may change what it offers. On its way out it still says what was chosen.
  const kept = useRef(given);
  if (!shown || open) kept.current = given;
  const items = kept.current;
  const rings = ringsOf(items.length);

  const ringOf = (place: Shown) => fanOf(items.length, place.mid, place.way);
  const nextOf = (place: Shown, sub: number) => fanOf(items[sub].items!.length, angleAt(ringOf(place), sub), place.way, 38, 200);
  const put = (next: Shown | null) => setShown((now.current.shown = next));
  const point = (next: Aim) => {
    const before = now.current.aim;
    if (next.first === before.first && next.second === before.second && next.sub === before.sub) return;
    now.current.aim = next;
    setAim(next);
    clearTimeout(dwell.current);
    // For its second ring the whole of it may have to move over. There it stays: it never slips away under the hand twice.
    const place = now.current.shown;
    if (place && next.sub !== null && next.sub !== before.sub) {
      const by = moveIn(less(add(place, place.over), EDGES), reachOf([{ fan: ringOf(place), far: rings.far * place.scale }, { fan: nextOf(place, next.sub), far: rings.last * place.scale }], rings.near), room());
      if (by.x || by.y) {
        put({ ...place, over: add(place.over, by) });
        now.current.since = now.current.hand;
      }
    }
    const item = next.first === null ? null : items[next.first];
    // Resting on one with more behind it brings that out.
    if (item?.items && !item.disabled && next.sub === null) dwell.current = window.setTimeout(() => point({ ...now.current.aim, sub: next.first }), 280);
    if (next.first !== before.first || next.second !== before.second) onAim?.(next.sub !== null && next.second !== null ? items[next.sub].items![next.second] : item);
  };

  const show = (at: Point, quick = false) => {
    clearTimeout(timer.current);
    const scale = document.documentElement.clientWidth < 350 ? 0.88 : 1;
    const [from, spread, far] = [less(at, EDGES), Math.min(spreadOf(items.length), WIDEST * items.length), rings.far * scale];
    // Unseen, it only has to be in the window.
    const { mid, move } = quick ? { mid: 0, move: moveIn(from, reachOf([{ fan: { mid: 0, step: spread, count: 1 }, far }], rings.near), room()) } : (opens === "press" ? facing : overHand)(from, room(), spread, far, rings.near);
    if (now.current.shown?.phase !== "open") returnTo.current = document.activeElement as HTMLElement | null;
    const mirrored = getComputedStyle(root.current!).direction === "rtl";
    // In the order it's read: along the line, or down one side. Upside down what's on the left is still on the left.
    const way = mid === 180 ? (mirrored ? 1 : -1) : mid <= -90 || (mirrored && mid < 90) ? -1 : 1;
    const place: Shown = { ...add(at, move), over: { x: 0, y: 0 }, from: less({ x: 0, y: 0 }, move), mid, scale, phase: "open", quick, mirrored, way };
    Object.assign(now.current, { aim: NONE, hand: null, since: null });
    setAim(NONE);
    menu.current!.style.removeProperty("--nub");
    put(place);
    if (!quick) onOpenChange?.(true);
    return place;
  };
  const leave = (phase: "chosen" | "leaving") => {
    const place = now.current.shown;
    if (place?.phase !== "open") return;
    clearTimeout(dwell.current);
    if (menu.current?.contains(document.activeElement)) keyboardInitiated() ? returnTo.current?.focus({ preventScroll: true }) : focusByHand(returnTo.current);
    put({ ...place, phase });
    timer.current = window.setTimeout(() => put(null), phase === "chosen" ? 420 : 200);
    if (!place.quick) onOpenChange?.(false);
  };
  const choose = (item: Omit<RadialMenuItem, "items">) => {
    if (item.disabled) return;
    leave("chosen");
    item.onSelect?.();
  };
  /** From the middle to a hand in the window. */
  const reachTo = (hand: Point) => less(hand, add(now.current.shown!, now.current.shown!.over));
  /** Points at what the hand is over, or beyond. */
  const aimAt = (hand: Point) => {
    const place = now.current.shown!;
    const { since, aim: { sub } } = now.current;
    now.current.hand = hand;
    // The menu has moved, and not the hand: it still means what it did.
    if (since && gap(hand, since) < SETS_OFF) return;
    now.current.since = null;
    const by = reachTo(hand);
    const far = Math.hypot(by.x, by.y) / place.scale;
    if (far < IDLE) return point({ first: null, second: null, sub });
    if (sub !== null && far > rings.far - 22) {
      const second = sliceAt(nextOf(place, sub), angleOf(by), 16);
      if (second !== null) return point({ first: sub, second, sub });
    }
    const first = sliceAt(ringOf(place), angleOf(by), 18);
    const out = first !== null && items[first].items && !items[first].disabled && far > rings.far - 14;
    point({ first, second: null, sub: out || first === sub ? first : null });
  };
  /** Does what's pointed at, or brings out what's behind it. */
  const settle = () => {
    const { first, second, sub } = now.current.aim;
    if (sub !== null && second !== null) return choose(items[sub].items![second]);
    if (first === null) return leave("leaving");
    items[first].items && !items[first].disabled ? point({ first, second: null, sub: first }) : choose(items[first]);
  };

  /** Follows a hand from its press: one that opens the menu now, or after so long, or none, in a menu that's there already. */
  const follow = (event: PointerEvent, waits: number | null) => {
    const [began, pressed] = [event.timeStamp, { x: event.clientX, y: event.clientY }];
    let hand = pressed;
    let place = waits === null ? now.current.shown : null;
    let off = waits === null;
    if (off) now.current.since = null;
    const gone = () => gap(hand, pressed);
    // Escape has closed it with the press still going on.
    const shut = () => place !== null && now.current.shown?.phase !== "open";
    const aimed = () => {
      // Moved over, the menu isn't round the finger. Until that sets off it hasn't pointed at anything.
      if (!(off ||= gone() >= SETS_OFF)) return;
      aimAt(hand);
      const by = reachTo(hand);
      const nub = along(angleOf(by), Math.min(12, Math.hypot(by.x, by.y) / 5));
      menu.current!.style.setProperty("--nub", `${nub.x.toFixed(1)}px ${nub.y.toFixed(1)}px`);
    };
    const reveal = () => {
      place = show(pressed);
      aimed();
    };
    release.current?.();
    const hold = waits ? window.setTimeout(reveal, waits) : 0;
    if (waits === 0) reveal();
    else if (place) aimed();
    const stop = followPress(event, (move) => {
      hand = { x: move.clientX, y: move.clientY };
      if (shut()) return;
      if (place) aimed();
      else if (scrolls && event.pointerType === "touch" && gone() > 8) clearTimeout(hold);
    }, (up) => {
      end();
      if (place) {
        swallowClick(80);
        if (shut()) return;
        const by = reachTo(hand);
        // Let go in the middle, it stays for the next press. Pressed in the middle, it goes.
        if (off && Math.hypot(by.x, by.y) / place.scale >= IDLE) settle();
        else if (waits === null) leave("leaving");
        return;
      }
      if (gone() < FLICK || up.timeStamp - began > 600 || (scrolls && event.pointerType === "touch")) return;
      // Too quick to have seen anything: the direction is enough.
      swallowClick(80);
      place = show(pressed, true);
      const first = sliceAt(ringOf(place), angleOf(less(hand, pressed)), 18);
      const item = first === null ? null : items[first];
      if (!item || item.disabled) return put(null);
      if (!item.items && item.tone !== "bad") {
        point({ first, second: null, sub: null });
        return choose(item);
      }
      // There's more to choose, or it can't be undone. That has to be seen.
      show(pressed);
      point({ first, second: null, sub: item.items ? first : null });
    }, () => {
      end();
      if (place) leave("leaving");
    });
    const end = () => {
      clearTimeout(hold);
      stop();
      release.current = null;
    };
    release.current = end;
  };

  /** From the keyboard: over what has the focus, on the first action. */
  const showAt = (element: Element) => {
    const box = element.getBoundingClientRect();
    show({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
    point({ first: 0, second: null, sub: null });
  };
  const press = (event: PointerEvent) => {
    if ((event.target as Element).closest("input, textarea, select, [contenteditable=true]")) return;
    const right = event.button === 2 || (event.button === 0 && event.ctrlKey);
    if (!event.isPrimary || (event.button !== 0 && !right)) return;
    if (opens === "press" && closedBy.current === event.timeStamp) return swallowClick(400);
    follow(event, right || opens === "press" ? 0 : HOLD);
  };
  const pressKey = (event: KeyboardEvent) => {
    if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
    event.preventDefault();
    showAt(event.target as Element);
  };
  const steer = (event: KeyboardEvent) => {
    event.stopPropagation();
    const place = now.current.shown;
    if (!place || event.metaKey || event.ctrlKey || event.altKey) return;
    const { first, second, sub } = now.current.aim;
    const inner = sub !== null && second !== null;
    // What a hand left pointed at is done from the menu itself: that has the focus, and not the action.
    if (event.target === menu.current && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      return first === null ? undefined : settle();
    }
    const list = inner ? items[sub].items! : items;
    const at = (inner ? second : first) ?? -1;
    const go = (index: number) => point(inner ? { first: sub, second: index, sub } : { first: index, second: null, sub: null });
    const ways: Record<string, () => void> = {
      ArrowDown: () => go((at + 1) % list.length),
      ArrowUp: () => go((Math.max(at, 0) + list.length - 1) % list.length),
      [place.mirrored ? "ArrowLeft" : "ArrowRight"]: () => ways.ArrowDown(),
      [place.mirrored ? "ArrowRight" : "ArrowLeft"]: () => ways.ArrowUp(),
      Home: () => go(0),
      End: () => go(list.length - 1),
      Escape: () => (inner ? point({ first: sub, second: null, sub: null }) : leave("leaving")),
      Tab: () => leave("leaving"),
    };
    const way = ways[event.key];
    if (way) {
      event.preventDefault();
      return way();
    }
    if (event.key.length !== 1 || event.key === " ") return;
    const found = list.findIndex((_, index) => list[(at + 1 + index) % list.length].label.toLocaleLowerCase().startsWith(event.key.toLocaleLowerCase()));
    if (found >= 0) go((at + 1 + found) % list.length);
  };

  const steady = useSteady({ leave, aimAt });
  useEffect(() => () => [timer, dwell].forEach(({ current }) => clearTimeout(current)), [timer, dwell]);
  useIsomorphicLayoutEffect(() => {
    const element = menu.current!;
    if (Boolean(shown) !== element.matches(":popover-open")) shown ? element.showPopover() : element.hidePopover();
    // Under a hand it has the focus itself, for Escape and the arrows, and no action is chosen yet.
    if (open && !keyboardInitiated()) focusByHand(element);
  }, [shown, open]);
  useEffect(() => {
    if (open && keyboardInitiated()) menu.current!.querySelector<HTMLElement>(aim.second === null ? `[data-ring="1"][data-index="${aim.first}"]` : `[data-ring="2"][data-index="${aim.second}"]`)?.focus({ preventScroll: true });
  }, [open, aim]);
  useEffect(() => {
    if (!open) return;
    const listening = new AbortController();
    const gone = () => steady.leave("leaving");
    addEventListener("pointerdown", (event) => {
      if (menu.current!.contains(event.target as Node)) return;
      closedBy.current = event.timeStamp;
      gone();
    }, { capture: true, signal: listening.signal });
    // Left open, it points at what a mouse is over.
    addEventListener("pointermove", (event) => {
      if (release.current || event.pointerType !== "mouse" || !now.current.shown || !menu.current!.contains(event.target as Node)) return;
      steady.aimAt({ x: event.clientX, y: event.clientY });
    }, listening);
    addEventListener("blur", gone, listening);
    addEventListener("resize", gone, listening);
    return () => listening.abort();
  }, [open, steady, release]);
  useEffect(() => {
    // What it's round says that there's a menu, and how it opens. Drawn again it may have been given its own attributes, so this looks every time.
    const control = controlIn(root.current);
    if (!control) return;
    control.setAttribute("aria-haspopup", "menu");
    control.setAttribute("aria-keyshortcuts", "Shift+F10");
    if (opens === "press") return control.setAttribute("aria-expanded", String(open));
    const said = (control.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
    if (!said.includes(how)) control.setAttribute("aria-describedby", [...said, how].join(" "));
  });
  useEffect(() => {
    // Once it's open a finger moves in it, and not the page. Only a listener that was there before the finger can say so.
    const element = root.current!;
    const keep = (event: TouchEvent) => now.current.shown?.phase === "open" && event.cancelable && event.preventDefault();
    element.addEventListener("touchmove", keep, { passive: false });
    return () => element.removeEventListener("touchmove", keep);
  }, []);

  const ring = shown && ringOf(shown);
  const sub = aim.sub;
  const next = shown && sub !== null ? nextOf(shown, sub) : null;
  // Not round the finger, a line says whose it is.
  const from = shown ? less(shown.from, shown.over) : EDGES;
  const apart = shown ? Math.hypot(from.x, from.y) / shown.scale : 0;
  const aimed = sub !== null && aim.second !== null ? items[sub].items![aim.second] : aim.first === null ? null : items[aim.first];
  const says = useRef("");
  if (aimed) says.current = aimed.label;
  // Above it all, or below where the window ends.
  const reach = shown && reachOf([{ fan: ring!, far: rings.far }, ...(next ? [{ fan: next, far: rings.last }] : [])], rings.near);
  const below = shown && reach && shown.y + shown.over.y + (reach.top - 44) * shown.scale < 0;
  const entries = (list: Omit<RadialMenuItem, "items">[], fan: Fan, which: 1 | 2, far: number) => {
    // Of many there's a line for each. What's cut short is said whole over the ring.
    const lines = list.length > 5 ? 1 : 2;
    return list.map((item, index) => {
      const on = which === 2 ? aim.second === index : aim.first === index;
      const { x, y } = along(angleAt(fan, index), far);
      const more = which === 1 && Boolean(items[index].items);
      return (
        <button
          key={index}
          type="button"
          role="menuitem"
          tabIndex={-1}
          data-ring={which}
          data-index={index}
          data-on={on || undefined}
          data-bad={item.tone === "bad" || undefined}
          aria-disabled={item.disabled || undefined}
          aria-haspopup={more ? "menu" : undefined}
          aria-expanded={more ? sub === index : undefined}
          onClick={(event) => {
            // A hand is told by its direction, in follow(). This is Enter, or a screen reader.
            if (event.detail || item.disabled) return;
            more ? point({ first: index, second: 0, sub: index }) : choose(item);
          }}
          className="bisel-radial-item text-caption"
          style={{ "--x": `${x.toFixed(1)}px`, "--y": `${y.toFixed(1)}px`, "--late": Math.abs(index - (list.length - 1) / 2), "--wide": `${roomOn(fan, index, far, lines * 14, 76).toFixed(1)}px`, "--lines": lines } as CSSProperties}
        >
          <span className="bisel-radial-icon">{item.icon}</span>
          <span className="bisel-radial-label">{item.label}</span>
        </button>
      );
    });
  };

  return (
    <div
      ref={useMergedRefs(root, ref)}
      data-still={!scrolls || opens === "press" || undefined}
      className={cn("bisel-radial-ground", className)}
      onPointerDown={both(onPointerDown, press)}
      onContextMenu={both(onContextMenu, (event) => {
        if ((event.target as Element).closest("input, textarea, select, [contenteditable=true]")) return;
        event.preventDefault();
        if (keyboardInitiated() && !open) showAt(event.target as Element);
      })}
      onKeyDown={both(onKeyDown, pressKey)}
      onClick={both(onClick, (event) => {
        if (opens === "press" && !event.detail) showAt(event.target as Element);
      })}
      // The press that opens it would move the focus after the menu has taken it.
      onMouseDown={both(onMouseDown, (event) => now.current.shown?.phase === "open" && event.preventDefault())}
      onDragStart={both(onDragStart, (event) => event.preventDefault())}
      {...props}
    >
      {children}
      {opens === "hold" && <span id={how} hidden>{t.menuHow}</span>}
      <div
        ref={menu}
        popover="manual"
        role="menu"
        aria-label={label}
        tabIndex={-1}
        data-phase={shown?.phase}
        data-quick={shown?.quick || undefined}
        data-instant={(shown && still()) || undefined}
        className="bisel-radial"
        style={shown ? ({ left: shown.x, top: shown.y, "--aside": `${shown.over.x}px ${shown.over.y}px`, "--scale": shown.scale } as CSSProperties) : undefined}
        onPointerDown={(event) => {
          event.stopPropagation();
          if (open && event.isPrimary) follow(event, null);
        }}
        onKeyDown={steer}
        onClick={(event) => event.stopPropagation()}
      >
        {shown && ring && (
          <>
            <div className="bisel-radial-turn">
              <span aria-hidden className="bisel-radial-disc" style={{ width: (next ? rings.last : rings.far) * 2, height: (next ? rings.last : rings.far) * 2 }} />
              {next && sub !== null && (
                <div key={sub} role="menu" aria-label={items[sub].label} className="bisel-radial-next">
                  <Band fan={next} near={rings.next} far={rings.last} />
                  <Wedge at={aim.second === null ? null : angleAt(next, aim.second)} bad={items[sub].items![aim.second ?? 0].tone === "bad"} near={rings.next} far={rings.last} step={next.step} />
                  {entries(items[sub].items!, next, 2, (rings.next + rings.last) / 2)}
                </div>
              )}
              <Band fan={ring} near={rings.near} far={rings.far} marks={items.flatMap((item, index) => (item.items ? index : []))} />
              <Wedge at={aim.first === null || items[aim.first].disabled ? null : angleAt(ring, aim.first)} bad={aimed?.tone === "bad"} near={rings.near} far={rings.far} step={ring.step} className={aim.second === null ? undefined : "bisel-radial-passed"} />
              {entries(items, ring, 1, (rings.near + rings.far) / 2)}
              {apart > rings.near - 12 && <span aria-hidden data-on={!next || undefined} className="bisel-radial-line" style={{ width: apart, rotate: `${(angleOf(from) - 90).toFixed(1)}deg` }} />}
              <span aria-hidden className="bisel-radial-nub" />
            </div>
            <span aria-hidden data-on={aimed ? "" : undefined} className="bisel-radial-says" style={{ top: `${((below ? reach!.bottom + 30 : reach!.top - 26) * shown.scale).toFixed(1)}px` }}>
              <span className="floating-surface block rounded-full px-3 py-1 text-small font-medium whitespace-nowrap">{says.current}</span>
            </span>
          </>
        )}
      </div>
    </div>
  );
}
