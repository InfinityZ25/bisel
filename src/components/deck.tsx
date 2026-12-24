"use client";

import { memo, useEffect, useRef, useState, type ComponentProps, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

import { swallowClick } from "../lib/click.js";
import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { both } from "../lib/events.js";
import { holdCursor, still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { ArrowLeft, ArrowRight, ArrowUp } from "../lib/icons.js";
import { between, carried, createPose, knobs, lift, middleOf, turned, type Point, type Pose } from "../lib/pose.js";
import { followPress, useRelease } from "../lib/press.js";
import { prefersReducedMotion, project, rubberband, velocityTracker } from "../lib/spring.js";
import { useSteady } from "../lib/steady.js";

import type { Tone } from "./badge.js";
import { useWords } from "./provider.js";

export type DeckWay = "left" | "up" | "right";
/** What throwing a card one way does. */
export type DeckMeaning = {
  /** A word or two, on the card as it goes and on the button that does the same. */
  label: string;
  icon?: ReactNode;
  tone?: Tone;
};

export type DeckProps<Item extends { id: string }> = Omit<ComponentProps<"section">, "children" | "defaultValue"> & {
  /** What the pile is of. */
  label: string;
  /** The whole pile, from the top. What's been thrown stays in the list, so that it can come back. */
  items: Item[];
  renderItem: (item: Item) => ReactNode;
  /** What a card is called, for screen readers. */
  itemName: (item: Item) => string;
  /** Which ways a card can be thrown, and what each means. It gives a little the other ways, and comes back. */
  ways: Partial<Record<DeckWay, DeckMeaning>>;
  /** How many have been thrown. */
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  onThrow?: (item: Item, way: DeckWay) => void;
  /** One has come back, from the way it went. */
  onUndo?: (item: Item, way: DeckWay | null) => void;
  /** Which way the card in the hand would go if it were let go now, each time that changes. */
  onAim?: (way: DeckWay | null) => void;
  /** Wide by tall, as "3 / 4". */
  ratio?: string;
  /** The buttons under it. */
  controls?: boolean;
  /** What's at the bottom of the pile. */
  empty?: ReactNode;
};

/** How many of them are there at once: the one on top, the two whose edges show, and the next. */
const DEEP = 4;
/** How much lower and smaller each is than the one on it. */
const LOWER = 11;
const SMALLER = 0.045;
/** The slowest a card leaves, in pixels a second. */
const SLOWEST = 1150;
const FIELD = "a, button, input, select, textarea, label, summary, [contenteditable=true], [data-no-drag]";

type Place = { x: number; y: number; turn: number };
type Thrown = { id: string; way: DeckWay; from?: Place };
/** A card that's on the page. */
type Sheet = { element: HTMLElement; pose: Pose<Place>; land: (() => void) | null; leaving: ((at: Place) => boolean) | null };

const fills: Record<Tone, string> = {
  neutral: "text-ink-2 data-armed:text-surface data-armed:[--raised-edge:var(--bisel-ink)] data-armed:[--raised-fill:var(--bisel-ink-2)]",
  accent: "text-accent-ink data-armed:text-on-accent",
  highlight: "text-highlight-ink data-armed:text-surface data-armed:[--raised-edge:var(--bisel-highlight-ink)] data-armed:[--raised-fill:var(--bisel-highlight-ink)]",
  good: "text-good data-armed:text-surface data-armed:[--raised-edge:var(--bisel-good)] data-armed:[--raised-fill:var(--bisel-good)]",
  warn: "text-warn data-armed:text-surface data-armed:[--raised-edge:var(--bisel-warn)] data-armed:[--raised-fill:var(--bisel-warn)]",
  bad: "text-bad data-armed:text-on-accent data-armed:[--raised-edge:var(--bisel-bad-fill)] data-armed:[--raised-fill:var(--bisel-bad-fill)]",
};
const arrows: Record<DeckWay, ReactNode> = { left: <ArrowLeft />, up: <ArrowUp />, right: <ArrowRight /> };
const order: DeckWay[] = ["left", "up", "right"];
/** Where each way's words are on the card: at the corner that comes last. */
const stamps: Record<DeckWay, string> = { left: "top-4 end-4 rtl:start-4 rtl:end-auto", right: "top-4 start-4 rtl:start-auto rtl:end-4", up: "inset-x-0 bottom-5 mx-auto w-fit" };

const Undo = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="lucide"><path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></svg>;

type SheetProps<Item> = {
  item: Item;
  renderItem: (item: Item) => ReactNode;
  /** On top, or on its way out. */
  live: boolean;
  /** Its place from the bottom of what's drawn, so that the ones above lie on it. */
  level: number;
  ways: Partial<Record<DeckWay, DeckMeaning>>;
  hold: (id: string, element: HTMLElement | null) => void;
};

const DeckSheet = memo(function DeckSheet<Item extends { id: string }>({ item, renderItem, live, level, ways, hold }: SheetProps<Item>) {
  const root = useRef<HTMLDivElement>(null);
  useIsomorphicLayoutEffect(() => {
    hold(item.id, root.current);
    return () => hold(item.id, null);
  }, [item.id, hold]);
  return (
    <div ref={root} data-sheet={item.id} aria-hidden={!live || undefined} inert={!live} style={{ zIndex: level }} className="bisel-deck-sheet absolute inset-0 rounded-card">
      <div className="bisel-deck-face edge h-full overflow-clip text-ink lifted">{renderItem(item)}</div>
      <span aria-hidden className="bisel-deck-shade" />
      {live && order.map((way) => {
        const what = ways[way];
        return what && <span key={way} aria-hidden data-stamp={way} className={cn("bisel-deck-stamp raised pointer-events-none absolute z-3 inline-flex h-10 max-w-[70%] items-center gap-2 rounded-full ps-3 pe-4 text-title font-semibold data-armed:raised-fill [&_svg]:size-4.5 [&_svg]:shrink-0", stamps[way], fills[what.tone ?? "neutral"])}>{what.icon ?? arrows[way]}<span className="truncate">{what.label}</span></span>;
      })}
    </div>
  );
}) as <Item extends { id: string }>(props: SheetProps<Item>) => ReactNode;

const deckWords = { cardsLeft: say.cardsLeft, putBack: say.putBack, thrown: say.thrown, undo: say.undo };

/**
 * A pile of cards to go through, one at a time. The one on top goes with the
 * hand, swings from where it's held, and leaves at the speed it's thrown. The
 * buttons and the arrow keys throw it too, and it can always be brought back.
 * Only four are ever on the page, however many there are.
 */
export function Deck<Item extends { id: string }>({ label, items, renderItem, itemName, ways, value, defaultValue = 0, onValueChange, onThrow, onUndo, onAim, ratio = "3 / 4", controls = true, empty, className, onKeyDown, ...props }: DeckProps<Item>) {
  const t = useWords(deckWords);
  const pile = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const release = useRelease();
  const [own, setOwn] = useState(defaultValue);
  const at = between(value ?? own, 0, items.length);
  /** What's been thrown, in order, and where each was last seen. */
  const past = useRef<Thrown[]>([]);
  /** Thrown, and still in the air. */
  const [flying, setFlying] = useState<string[]>([]);
  const [said, setSaid] = useState("");

  const sheets = useRef(new Map<string, Sheet>());
  const aimed = useRef<DeckWay | null>(null);
  const latest = useRef({ items, at });
  useIsomorphicLayoutEffect(() => {
    latest.current = { items, at };
  });

  /** How far the pile has risen: the place in the list of what lies on top of it. */
  const [rise] = useState(() => createPose({ top: at }, { precision: { top: 0.002 }, draw: () => sheets.current.forEach((_, id) => draw(id)) }));

  const draw = (id: string) => {
    const sheet = sheets.current.get(id);
    const { items, at } = latest.current;
    if (!sheet) return;
    const { x, y, turn } = sheet.pose.now;
    const index = items.findIndex((item, place) => place >= at - 12 && item.id === id);
    const deep = Math.max(0, index - rise.now.top);
    const { style } = sheet.element;
    style.transform = x || y || turn || deep ? `translate(${x}px, calc(${y + deep * LOWER}px + ${deep * SMALLER * 50}%)) rotate(${turn}deg) scale(${1 - deep * SMALLER})` : "";
    style.opacity = deep > DEEP - 2 ? String(Math.max(0, DEEP - 1 - deep)) : "";
    (sheet.element.children[1] as HTMLElement).style.opacity = String(Math.min(1, deep / 3));
  };

  const [air] = useState(() => {
    let held: { id: string; pointer: Point; grip: Point; middle: Point } | null = null;
    const swing = carried();
    return {
      get held() { return held; },
      hold(now: typeof held) { held = now; },
      /** What a held card does between two pictures: it hangs from the hand, its weight behind it. */
      each(id: string, seconds: number) {
        if (held?.id !== id) return false;
        const { pose } = sheets.current.get(id)!;
        const more = swing.follow(held.pointer, seconds);
        const { x, y } = turned(held.grip, pose.now.turn);
        const lean = between((held.pointer.x - held.middle.x) / 34, -11, 11) * (held.grip.y > 0 ? -1 : 1);
        const drag = between((x * swing.speed.y - y * swing.speed.x) / 9000, -26, 26);
        pose.go({ turn: lean + drag }, { response: 0.34, damping: 0.62 });
        return more;
      },
    };
  });

  const hold = useSteady({
    hold(id: string, element: HTMLElement | null) {
      const known = sheets.current.get(id);
      if (!element) {
        known?.pose.stop();
        sheets.current.delete(id);
        return;
      }
      const pose = createPose<Place>({ x: 0, y: 0, turn: 0 }, { precision: { x: 0.2, y: 0.2, turn: 0.04 }, each: (seconds) => air.each(id, seconds), draw: (now, resting) => move(id, now, resting) });
      sheets.current.set(id, { element, pose, land: null, leaving: null });
      // Back in the pile, it comes from where it went.
      if (undoing.current === id) comeBack(id);
    },
  }).hold;
  /** Which one is being brought back, and from where. */
  const undoing = useRef<string | null>(null);
  const cameFrom = useRef<Place | null>(null);
  const lifted = (sheet: Sheet) => lift(sheet.element, (by) => {
    const { held } = air;
    if (!held || sheets.current.get(held.id) !== sheet) return;
    held.middle = { x: held.middle.x + by.x, y: held.middle.y + by.y };
    sheet.pose.wake();
  });
  const comeBack = (id: string) => {
    const sheet = sheets.current.get(id);
    const from = cameFrom.current;
    undoing.current = null;
    if (!sheet || !from || still()) return;
    sheet.land = lifted(sheet);
    sheet.element.setAttribute("data-held", "");
    sheet.pose.put(from);
    sheet.pose.go({ x: 0, y: 0, turn: 0 }, { response: 0.46, damping: 0.88 });
  };

  const move = (id: string, { x, y }: Place, resting: boolean) => {
    const sheet = sheets.current.get(id);
    if (!sheet) return;
    const { held } = air;
    if (held?.id === id) {
      // It turns about the hand, so the hand stays where it took it.
      const grip = turned(held.grip, sheet.pose.now.turn);
      sheet.pose.now.x = held.pointer.x - held.middle.x - grip.x;
      sheet.pose.now.y = held.pointer.y - held.middle.y - grip.y;
    }
    draw(id);
    if (sheet.leaving) {
      if (sheet.leaving(sheet.pose.now)) land(id);
    } else if (resting && !held && sheet.land && !x && !y) {
      sheet.land();
      sheet.land = null;
      sheet.element.removeAttribute("data-held");
    }
  };
  /** Out of sight, it's forgotten. */
  const land = (id: string) => {
    const sheet = sheets.current.get(id);
    const thrown = past.current.find((each) => each.id === id);
    if (sheet && thrown) thrown.from = { ...sheet.pose.now };
    if (sheet) sheet.leaving = null;
    // Whoever holds the value would rather it stayed.
    const { items, at } = latest.current;
    if (items[at]?.id === id) sheet?.pose.go({ x: 0, y: 0, turn: 0 }, { response: 0.46 });
    else sheet?.pose.stop();
    setFlying((now) => now.filter((each) => each !== id));
  };
  useEffect(() => () => {
    rise.stop();
    sheets.current.forEach(({ pose }) => pose.stop());
  }, [rise]);
  // Thrown, brought back or moved by whoever holds the value: the pile follows.
  useIsomorphicLayoutEffect(() => {
    if (rise.goal("top") === at) return;
    if (still()) rise.put({ top: at });
    else rise.go({ top: at }, { response: 0.42, damping: 1 });
  }, [at, rise]);
  useIsomorphicLayoutEffect(() => sheets.current.forEach((_, id) => draw(id)));

  /** Says on the card and on the buttons which way it's going, and how surely. */
  const aim = (id: string, shares: Record<DeckWay, number>) => {
    const now = order.find((way) => shares[way] >= 1) ?? null;
    for (const way of order) {
      for (const mark of [sheets.current.get(id)?.element.querySelector<HTMLElement>(`[data-stamp="${way}"]`), bar.current?.querySelector<HTMLElement>(`[data-way="${way}"]`)]) {
        if (!mark) continue;
        mark.toggleAttribute("data-armed", now === way);
        if (mark.dataset.stamp) {
          mark.style.opacity = String(between(shares[way] * 1.6 - 0.25, 0, 1));
          mark.style.scale = String(0.8 + 0.2 * Math.min(1, shares[way]) + (now === way ? 0.08 : 0));
        }
      }
    }
    if (now === aimed.current) return;
    aimed.current = now;
    onAim?.(now);
  };
  const sharesOf = (x: number, y: number, box: { width: number; height: number }): Record<DeckWay, number> => {
    const up = ways.up && -y > Math.abs(x) * 0.9 ? -y / (box.height * 0.3) : 0;
    const aside = up ? 0 : Math.abs(x) / Math.min(150, box.width * 0.34);
    return { left: ways.left && x < 0 ? aside : 0, right: ways.right && x > 0 ? aside : 0, up };
  };

  const change = (next: number) => {
    setOwn(next);
    onValueChange?.(next);
  };
  const send = (way: DeckWay, speed?: Point) => {
    const item = items[at];
    const sheet = item && sheets.current.get(item.id);
    if (!item || !sheet || !ways[way]) return;
    const quiet = still();
    past.current.push({ id: item.id, way });
    undoing.current = null;
    aim(item.id, { left: 0, right: 0, up: 0, [way]: 1 });
    aimed.current = null;
    bar.current?.querySelector(`[data-way="${way}"]`)?.removeAttribute("data-armed");
    sheet.land ??= lifted(sheet);
    if (quiet) {
      // Nothing flies: it says what it was, and fades where it lies.
      const fade = sheet.element.animate([{ opacity: 1 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], { duration: 240, easing: "ease-out", fill: "forwards" });
      fade.finished.then(() => land(item.id), () => {});
    } else {
      const box = { width: sheet.element.offsetWidth, height: sheet.element.offsetHeight };
      const { lively } = knobs(sheet.element);
      let go = speed ?? { x: way === "left" ? -SLOWEST : way === "right" ? SLOWEST : 0, y: way === "up" ? -SLOWEST * 1.2 : -170 };
      const along = way === "up" ? -go.y : way === "right" ? go.x : -go.x;
      const least = SLOWEST * (way === "up" ? 1.1 : 1);
      // A card let go of slowly, past the point where it counts, still leaves at a walk.
      if (along < least) go = way === "up" ? { x: go.x + sheet.pose.now.x, y: -least } : { x: way === "right" ? least : -least, y: along > 200 ? (go.y / along) * least : go.y + sheet.pose.now.y };
      const spin = speed ? sheet.pose.speedOf("turn") : 0;
      // Worked out once, however it's turned: asking the browser on every frame would cost a layout each.
      const middle = middleOf(sheet.element);
      const reach = Math.hypot(box.width, box.height) / 2 + 20;
      sheet.leaving = ({ x, y }) => middle.x + x < -reach || middle.x + x > innerWidth + reach || middle.y + y < -reach;
      sheet.element.setAttribute("data-held", "");
      sheet.pose.coast({ x: go.x, y: go.y, turn: between(spin + (way === "up" ? 0 : (go.x / box.width) * 9) * (1 + lively * 0.4), -240, 240) });
    }
    setFlying((now) => [...now.filter((each) => each !== item.id), item.id]);
    change(at + 1);
    onThrow?.(item, way);
    setSaid(`${t.thrown(itemName(item), ways[way]!.label)}. ${items[at + 1] ? itemName(items[at + 1]) : t.cardsLeft(0)}`);
  };
  const undo = () => {
    const item = items[at - 1];
    if (!item) return;
    const last = past.current.at(-1);
    const thrown = last?.id === item.id ? past.current.pop() : undefined;
    const sheet = sheets.current.get(item.id);
    setFlying((now) => now.filter((each) => each !== item.id));
    if (sheet) {
      // Still in the air: it turns round where it is.
      sheet.leaving = null;
      sheet.element.getAnimations().forEach((animation) => animation.cancel());
      if (still()) sheet.pose.put({ x: 0, y: 0, turn: 0 });
      else sheet.pose.go({ x: 0, y: 0, turn: 0 }, { response: 0.46, damping: 0.88 });
    } else {
      const { width, height } = pile.current!.getBoundingClientRect();
      const way = thrown?.way ?? "up";
      undoing.current = item.id;
      cameFrom.current = thrown?.from ?? { x: way === "left" ? -width * 1.5 : way === "right" ? width * 1.5 : 0, y: way === "up" ? -height * 1.4 : 0, turn: 0 };
    }
    change(at - 1);
    onUndo?.(item, thrown?.way ?? null);
    setSaid(t.putBack(itemName(item)));
  };

  const take = (event: PointerEvent<HTMLDivElement>) => {
    const item = items[at];
    const sheet = item && sheets.current.get(item.id);
    if (!sheet || event.button !== 0 || !event.isPrimary || release.current || !sheet.element.contains(event.target as Node) || (event.target as Element).closest(FIELD)) return;
    const { element, pose } = sheet;
    const box = { width: element.offsetWidth, height: element.offsetHeight };
    const start = { x: event.clientX, y: event.clientY };
    const [across, down] = [velocityTracker(), velocityTracker()];
    const hear = (each: { timeStamp: number; clientX: number; clientY: number }) => {
      across.add(each.timeStamp, each.clientX);
      down.add(each.timeStamp, each.clientY);
    };
    let letGoCursor = () => {};
    const hold = (from: Point) => {
      const { x, y, turn } = pose.now;
      // Stopped first: at rest in its place, it would be put down again.
      pose.put({ x, y });
      sheet.land ??= lifted(sheet);
      const middle = middleOf(element);
      const grip = turned({ x: from.x - middle.x - x, y: from.y - middle.y - y }, -turn);
      air.hold({ id: item.id, pointer: from, grip, middle });
      element.setAttribute("data-held", "");
      letGoCursor = holdCursor("grabbing");
    };
    const follow = (to: Point) => {
      const held = air.held!;
      // The ways that lead nowhere give a little.
      let { x, y } = { x: to.x - start.x, y: to.y - start.y };
      if ((x < 0 && !ways.left) || (x > 0 && !ways.right)) x = rubberband(x, box.width * 0.6);
      if (y < 0 && !ways.up) y = rubberband(y, box.height);
      if (y > 0) y = rubberband(y, box.height, 0.8);
      held.pointer = { x: start.x + x, y: start.y + y };
      pose.wake();
      move(item.id, pose.now, false);
      const shares = sharesOf(x, y, box);
      aim(item.id, shares);
      rise.put({ top: at + Math.min(1, Math.max(shares.left, shares.right, shares.up)) * 0.9 });
    };
    const onMove = (moved: globalThis.PointerEvent) => {
      const by = { x: moved.clientX - start.x, y: moved.clientY - start.y };
      if (!air.held) {
        // Down is the page's, and so is up when nothing is meant by it.
        if (moved.pointerType === "touch" && (by.y > 8 || (!ways.up && by.y < -8)) && Math.abs(by.y) > Math.abs(by.x)) return stop();
        if (Math.hypot(by.x, by.y) < 5) return;
        hold(start);
      }
      hear(moved);
      follow({ x: moved.clientX, y: moved.clientY });
    };
    const stop = () => {
      unfollow();
      release.current = null;
      letGoCursor();
      air.hold(null);
    };
    const end = (up: globalThis.PointerEvent | null) => {
      const caught = air.held;
      stop();
      if (!caught) return;
      if (up) {
        hear(up);
        swallowClick();
      }
      const speed = up ? { x: across.velocity(), y: down.velocity() } : { x: 0, y: 0 };
      const { x, y } = { x: caught.pointer.x - start.x, y: caught.pointer.y - start.y };
      // Where it would come to rest decides, and not only where it was let go. Pulled back at the last moment, it stays.
      const shares = sharesOf(x + project(speed.x, 0.994), y + project(speed.y, 0.994), box);
      const way = up && order.find((each) => shares[each] >= 1);
      if (way) return send(way, speed);
      aim(item.id, { left: 0, right: 0, up: 0 });
      if (prefersReducedMotion()) {
        pose.put({ x: 0, y: 0, turn: 0 });
        return rise.put({ top: at });
      }
      pose.go({ x: 0, y: 0, turn: 0 }, { response: 0.42, damping: 0.78, speed });
      rise.go({ top: at }, { response: 0.42 });
    };
    release.current = () => end(null);
    const unfollow = followPress(event, onMove, end, () => end(null));
    hear(event);
    // On its way back, it's caught where it is.
    if (!pose.resting && !sheet.leaving) hold(start);
  };

  // Where the styles can't say that only one way is the page's (Safari), it's said as the finger sets off.
  const mine = Boolean(ways.up);
  useEffect(() => {
    if (!mine || CSS.supports("touch-action: pan-up")) return;
    const element = pile.current!;
    let from: Touch | null = null;
    let ours = false;
    const set = ({ touches, target }: TouchEvent) => {
      from = (target as Element).closest(FIELD) ? null : touches[0];
      ours = false;
    };
    const go = (event: TouchEvent) => {
      if (!from || event.touches.length > 1) return;
      const [across, down] = [event.touches[0].clientX - from.clientX, event.touches[0].clientY - from.clientY];
      if (!ours && down > Math.abs(across)) return void (from = null);
      ours = true;
      if (event.cancelable) event.preventDefault();
    };
    element.addEventListener("touchstart", set, { passive: true });
    element.addEventListener("touchmove", go, { passive: false });
    return () => {
      element.removeEventListener("touchstart", set);
      element.removeEventListener("touchmove", go);
    };
  }, [mine]);

  const press = (event: KeyboardEvent<HTMLElement>) => {
    if ((event.target as Element).closest("input, select, textarea, [contenteditable=true]")) return;
    if (event.key === "Backspace" || (event.key.toLowerCase() === "z" && (event.metaKey || event.ctrlKey) && !event.shiftKey)) {
      event.preventDefault();
      return undo();
    }
    const way = ({ ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up" } as Record<string, DeckWay>)[event.key];
    if (!way || !ways[way] || event.altKey || event.ctrlKey || event.metaKey || !items[at]) return;
    event.preventDefault();
    send(way);
  };

  const [first, last] = [items.slice(0, at).findIndex((item) => flying.includes(item.id)), Math.min(items.length, at + DEEP)];
  const shown = items.slice(first < 0 ? at : first, last).map((item, place) => ({ item, index: place + (first < 0 ? at : first) })).filter(({ item, index }) => index >= at || flying.includes(item.id));
  const count = items.length - at;
  /** Three of them stand close, and so do their words. */
  const many = order.every((way) => ways[way]);
  return (
    <section aria-label={label} onKeyDown={both(onKeyDown, press)} className={cn("bisel-deck @container grid w-full min-w-0 gap-6", className)} {...props}>
      <div ref={pile} tabIndex={0} role="group" aria-label={`${label}: ${items[at] ? `${itemName(items[at])}, ` : ""}${t.cardsLeft(count)}`} onPointerDown={take} onDragStart={(event) => event.preventDefault()} style={{ aspectRatio: ratio }} className={cn("bisel-deck-pile focus-ring relative mb-3 w-full rounded-card outline-offset-4 select-none", ways.up ? "bisel-deck-up" : "touch-pan-y")}>
        <div className="bisel-deck-floor absolute inset-0 grid place-items-center rounded-card p-6 text-center text-body text-ink-2" inert={count > 0}>{count === 0 && empty}</div>
        {shown.map(({ item, index }) => <DeckSheet key={item.id} item={item} renderItem={renderItem} live={index <= at} level={at + DEEP - index} ways={ways} hold={hold} />)}
      </div>
      {controls && (
        <div ref={bar} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start">
          <button type="button" aria-label={t.undo} aria-disabled={at === 0 || undefined} onClick={undo} className="press focus-ring raised mt-1.5 grid size-11 justify-self-start shrink-0 cursor-pointer place-items-center rounded-full text-ink-2 hover:bg-control-hover hover:text-ink aria-disabled:cursor-default aria-disabled:opacity-45 @max-[17rem]:mt-0.5 [&_svg]:size-4.5"><Undo /></button>
          <div className={cn("flex", many && "@max-[17rem]:gap-1.5")}>
          {order.map((way) => {
            const what = ways[way];
            return what && (
              <button key={way} type="button" aria-disabled={count === 0 || undefined} onClick={() => send(way)} className={cn("group/way grid cursor-pointer content-start justify-items-center gap-1.5 text-micro font-medium text-ink-2 outline-none aria-disabled:cursor-default aria-disabled:opacity-45", many ? "w-16 @max-[17rem]:w-12" : "w-20 @max-[17rem]:w-18")}>
                <span data-way={way} className={cn("bisel-deck-way raised grid size-14 place-items-center @max-[17rem]:size-12 rounded-full outline-offset-2 outline-focus group-hover/way:bg-control-hover group-focus-visible/way:outline-2 data-armed:raised-fill [&_svg]:size-6", fills[what.tone ?? "neutral"])}>{what.icon ?? arrows[way]}</span>
                <span className={cn("line-clamp-3 w-max text-center text-balance", many ? "max-w-17 @max-[17rem]:max-w-14" : "max-w-full")}>{what.label}</span>
              </button>
            );
          })}
          </div>
        </div>
      )}
      <span role="status" className="sr-only">{said}</span>
    </section>
  );
}
