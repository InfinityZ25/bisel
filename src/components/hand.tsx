"use client";

import { memo, useEffect, useRef, useState, type ComponentProps, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode, type RefObject } from "react";
import { flushSync } from "react-dom";

import { swallowClick } from "../lib/click.js";
import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { both } from "../lib/events.js";
import { holdCursor, still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { keyboardInitiated } from "../lib/modality.js";
import { between, carried, createPose, lift, middleOf, turned, type Point, type Pose } from "../lib/pose.js";
import { followPress, useRelease } from "../lib/press.js";
import { useMergedRefs } from "../lib/refs.js";
import { onSize } from "../lib/size.js";
import { prefersReducedMotion, project, velocityTracker } from "../lib/spring.js";
import { useSteady } from "../lib/steady.js";

import { useWords } from "./provider.js";

/* ---- Where the cards of a fan are ---- */

/** In the fan a card is drawn smaller than it is. The one that comes up is then at its own size, and sharp. */
const SMALL = 0.84;
/** How much of a card shows beside the next one, when there's room. */
const SHOWN = 0.64;
/** What's left free at the ends, for corners that stick out. */
const ENDS = 20;
/** The most degrees between two cards, and between the first and the last. */
const APART = 5;
const OPEN = 26;

const anglesOf = (count: number) => Math.min(APART, OPEN / Math.max(1, count - 1));

/** The middle of each card from the middle of the fan, and how it's turned, with one of them raised and the others making room for it. */
export function fan(count: number, width: number, card: number, raised: number | null = null) {
  const small = card * SMALL;
  const half = Math.max(0, width - small - ENDS) / 2;
  const step = count > 1 ? Math.min(small * SHOWN, (half * 2) / (count - 1)) : 0;
  const places = Array.from({ length: count }, (_, at) => (at - (count - 1) / 2) * step);
  if (raised !== null && places[raised] !== undefined) {
    const at = places[raised];
    // The next one clears the raised card, as far as those beyond it can close up without going out of sight.
    const part = (side: 1 | -1, clear: number) => {
      const many = side > 0 ? count - 1 - raised : raised;
      const free = half - side * at;
      const first = Math.max(step, Math.min(clear, free - (many - 1) * Math.min(step, 11)));
      const each = many > 1 ? Math.min(step, (free - first) / (many - 1)) : 0;
      for (let far = 1; far <= many; far++) places[raised + side * far] = at + side * (first + (far - 1) * each);
    };
    part(1, ((card + small) / 2) * 0.94);
    part(-1, Math.max(step + card * 0.12, ((card + small) / 2) * 0.66));
  }
  const radius = step ? step / ((anglesOf(count) * Math.PI) / 180) : 1;
  return places.map((x) => ({ x, y: radius * (1 - Math.cos(x / radius)), turn: (x / radius) * (180 / Math.PI) }));
}

/* ---- Cards that go from one place to another ---- */

type Seen = Point & { width: number; turn: number; over: number; speed: Point; time: number };
/** Where a card was drawn as it left the page. Whatever shows it next takes it on from there. */
const seen = new Map<string, Seen>();
const SOON = 700;

function leave(id: string, pose: Pose<Place>, { x, y }: Point, width: number) {
  const time = performance.now();
  for (const [each, { time: then }] of seen) if (time - then > SOON) seen.delete(each);
  if (!width) return;
  const speed = pose.resting ? { x: 0, y: 0 } : { x: pose.speedOf("x"), y: pose.speedOf("y") };
  seen.set(id, { x, y, width: width * pose.now.size, turn: pose.now.turn, over: pose.now.over, speed, time });
}
const drawnAt = (element: HTMLElement): Point => {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
};
function arrive(id: string): Seen | null {
  const from = seen.get(id);
  seen.delete(id);
  return from && performance.now() - from.time < SOON ? from : null;
}

/** `over` is how far it's turned on its face, from 0 to 180. The leans are towards and away from whoever looks. */
type Place = { x: number; y: number; turn: number; size: number; leanX: number; leanY: number; over: number };
const flat: Place = { x: 0, y: 0, turn: 0, size: 1, leanX: 0, leanY: 0, over: 0 };
const precision = { x: 0.2, y: 0.2, turn: 0.04, size: 0.001, leanX: 0.05, leanY: 0.05, over: 0.4 };

function drawCard(element: HTMLElement, { x, y, turn, size, leanX, leanY, over }: Place) {
  const away = over > 90;
  const round = leanY + (away ? over - 180 : over);
  // Only what leans is in 3D: at rest its words are as sharp as any.
  const lean = Math.abs(leanX) > 0.05 || Math.abs(round) > 0.05 ? ` perspective(50rem) rotateX(${leanX}deg) rotateY(${round}deg)` : "";
  element.style.transform = `translate(${x}px, ${y}px)${lean} rotate(${turn}deg) scale(${size})`;
  element.toggleAttribute("data-away", away);
  const { style } = element.lastElementChild!.firstElementChild as HTMLElement;
  style.opacity = lean ? String(Math.min(1, (Math.abs(leanX) + Math.abs(round)) / 14)) : "0";
  if (lean) style.translate = `${between(leanX * 3 - round * 5, -120, 120)}%`;
}

/* ---- What a card is played to ---- */

type Target = { name: string; label: () => string; element: HTMLElement; accepts: (card: string) => boolean; show: (state: Aim) => void };
type Aim = { open: boolean; aimed: boolean; /** Chosen with the keys or a press instead of a drag. */ choose?: { card: string; play: () => void; cancel: () => void } };
const targets = new Set<Target>();
const shut: Aim = { open: false, aimed: false };

export type HandTargetProps = Omit<ComponentProps<"div">, "children"> & {
  /** What a hand's onPlay calls it. */
  name: string;
  /** What it's called, for whoever chooses it with the keyboard. */
  label: string;
  /** Whether this card can go here. Anything can, unless you say. */
  accepts?: (card: string) => boolean;
  /** Without the recess, for something with a look of its own. It still lights up for a card it would take. */
  bare?: boolean;
  /** Give it a function to know whether a card it would take is in the hand, and whether it's being aimed here. */
  children?: ReactNode | ((state: { open: boolean; aimed: boolean }) => ReactNode);
};

const handTargetWords = { playOn: say.playOn };

/**
 * Somewhere to put a card from a Hand. While one it would take is in the hand
 * it says so, and more so when it's aimed at. A card can be thrown at it from
 * afar. It's a recess, unless you dress it as something else.
 */
export function HandTarget({ name, label, accepts, bare = false, children, className, onClick, onKeyDown, ref, ...props }: HandTargetProps) {
  const t = useWords(handTargetWords);
  const root = useRef<HTMLDivElement>(null);
  const [aim, setAim] = useState(shut);
  const latest = useRef({ accepts, label });
  useIsomorphicLayoutEffect(() => {
    latest.current = { accepts, label };
  });
  useEffect(() => {
    const target: Target = { name, element: root.current!, label: () => latest.current.label, accepts: (card) => latest.current.accepts?.(card) ?? true, show: setAim };
    targets.add(target);
    return () => void targets.delete(target);
  }, [name]);
  const { choose, open, aimed } = aim;
  return (
    <div
      ref={useMergedRefs(root, ref)}
      data-target={name}
      data-bare={bare || undefined}
      data-open={open || undefined}
      data-aimed={aimed || undefined}
      {...(choose ? { role: "button", tabIndex: 0, "aria-label": t.playOn(choose.card, label) } : { role: "group", "aria-label": label })}
      onClick={both(onClick, () => choose?.play())}
      onKeyDown={both(onKeyDown, (event: KeyboardEvent) => {
        if (!choose) return;
        if (event.key === "Escape") choose.cancel();
        else if (event.key === "Enter" || event.key === " ") choose.play();
        else return;
        event.preventDefault();
        event.stopPropagation();
      })}
      className={cn("bisel-hand-target focus-ring relative isolate rounded-card", choose && "cursor-pointer", className)}
      {...props}
    >
      {typeof children === "function" ? children({ open, aimed }) : children}
    </div>
  );
}

export type PlayedCardProps = Omit<ComponentProps<"div">, "id" | "children"> & {
  /** The same as in the hand it comes from, or goes to. */
  id: string;
  /** What's on its back. */
  back?: ReactNode;
  /** On its face, with its back showing. */
  down?: boolean;
  children: ReactNode;
};

/**
 * A card outside a hand: on the table, on a pile, waiting to be drawn. Shown
 * with an id that has just left somewhere else, it goes on from there, at the
 * speed it had, and turns over on the way if it has to. Its size is yours.
 */
export function PlayedCard({ id, back, down = false, className, children, ref, ...props }: PlayedCardProps) {
  const root = useRef<HTMLDivElement>(null);
  const [backed, setBacked] = useState(down);
  const land = useRef<(() => void) | null>(null);
  const [pose] = useState(() => createPose<Place>({ ...flat, over: down ? 180 : 0 }, {
    precision,
    draw(now, resting) {
      const element = root.current;
      if (!element) return;
      drawCard(element, now);
      element.toggleAttribute("data-flying", !resting);
      if (!resting) return;
      land.current?.();
      land.current = null;
      element.style.transform = "";
      setBacked(now.over > 90);
    },
  }));
  useIsomorphicLayoutEffect(() => {
    const element = root.current!;
    const from = arrive(id);
    if (from && !still()) {
      const { x, y } = middleOf(element);
      if (from.over > 90) setBacked(true);
      pose.put({ ...flat, x: from.x - x, y: from.y - y, turn: from.turn, size: from.width / element.offsetWidth, over: from.over });
      // On its way nothing around it cuts it off. One that holds a place open for itself stays in it.
      if (getComputedStyle(element).position === "absolute") land.current = lift(element);
      pose.go({ x: 0, y: 0, turn: 0, size: 1, over: down ? 180 : 0 }, { response: 0.42, damping: 0.84, speed: from.speed });
    }
    return () => {
      leave(id, pose, drawnAt(element), element.offsetWidth);
      pose.stop();
    };
  }, [id, pose]);
  useIsomorphicLayoutEffect(() => {
    const over = down ? 180 : 0;
    if (pose.goal("over") === over) return;
    setBacked(true);
    if (still()) pose.put({ over });
    else pose.go({ over }, { response: 0.46 });
  }, [down, pose]);
  return (
    <div ref={useMergedRefs(root, ref)} data-away={down || undefined} className={cn("bisel-card relative aspect-5/7 rounded-card", className)} {...props}>
      <CardSides back={back} backed={backed} away={down}>{children}</CardSides>
    </div>
  );
}

function CardSides({ back, backed, away = false, children }: { back: ReactNode; backed: boolean; away?: boolean; children: ReactNode }) {
  return (
    <>
      <span className="bisel-card-front edge block h-full overflow-clip text-start text-ink lifted" aria-hidden={away || undefined}>{children}</span>
      {backed && <span aria-hidden className="bisel-card-back edge absolute inset-0 block overflow-clip lifted">{back}</span>}
      <span aria-hidden className="bisel-card-light"><span /></span>
    </>
  );
}

/* ---- The hand ---- */

export type HandProps<Card extends { id: string }> = Omit<ComponentProps<"div">, "children" | "onPlay"> & {
  /** Whose cards, or what they are. */
  label: string;
  cards: Card[];
  /** The front of a card. What tells it from the others goes in its top corner, which shows when it's held with them. */
  renderCard: (card: Card) => ReactNode;
  /** What a card is called, for screen readers. */
  cardName: (card: Card) => string;
  /** What's on their backs. Cards that come from a pile turn over on the way. */
  back?: ReactNode;
  /** The pile new cards are drawn from. Those that were just a PlayedCard come from where that was. */
  from?: RefObject<HTMLElement | null>;
  /** Which targets it plays to, by name. All of them on the page unless you say. */
  targets?: string[];
  /** Whether a card can be played now. The others stay a little lower and darker, and can still be looked at. */
  playable?: (card: Card) => boolean;
  /** A card has been put on a target, thrown at it, or pressed. Take it out of the cards and show it there as a PlayedCard; leave it in and it comes back. With no targets, it's null. */
  onPlay?: (card: Card, target: string | null) => void;
  /** Lets them be put in another order, by hand or with Alt and an arrow. */
  onReorder?: (cards: Card[]) => void;
  /** Which one is being looked at, each time that changes: the one that has come up, or the one in the hand. */
  onRaise?: (card: Card | null) => void;
  /** One has been taken out of the fan. */
  onTake?: (card: Card) => void;
  /** What the card in the hand would land on now, each time that changes. */
  onAim?: (target: string | null) => void;
  /** How wide a card is, as any CSS length. It's a little smaller in the fan. */
  cardWidth?: string;
};

type Slot = { id: string; element: HTMLElement; pose: Pose<Place>; land: (() => void) | null; fresh: boolean; index: number; showBack: (shown: boolean) => void };
type Latest = { ids: string[]; count: number; width: number; card: number; tall: number };

type HandCardProps<Card> = {
  card: Card;
  name: string;
  renderCard: (card: Card) => ReactNode;
  back: ReactNode;
  dim: boolean;
  first: boolean;
  style: CSSProperties;
  acts: { slot: (id: string, element: HTMLElement | null, showBack: (shown: boolean) => void) => void; press: (id: string, presses: number) => void; focus: (id: string, element: HTMLElement) => void };
};

const HandCard = memo(function HandCard<Card extends { id: string }>({ card, name, renderCard, back, dim, first, style, acts }: HandCardProps<Card>) {
  const root = useRef<HTMLLIElement>(null);
  const [backed, setBacked] = useState(false);
  // Where it starts, for the picture that comes from the server. After that the fan moves it.
  const [start] = useState(style);
  useIsomorphicLayoutEffect(() => {
    acts.slot(card.id, root.current, setBacked);
    return () => acts.slot(card.id, null, setBacked);
  }, [card.id, acts]);
  return (
    <li ref={root} data-card={card.id} data-dim={dim || undefined} style={start} className="bisel-card bisel-hand-card absolute rounded-card">
      <button type="button" aria-label={name} aria-disabled={dim || undefined} tabIndex={first ? 0 : -1} onClick={(event) => acts.press(card.id, event.detail)} onFocus={(event) => acts.focus(card.id, event.currentTarget)} className="bisel-hand-button absolute inset-0 z-4 cursor-grab outline-offset-3 outline-focus focus-visible:outline-2" />
      <CardSides back={back} backed={backed}>{renderCard(card)}</CardSides>
    </li>
  );
}) as <Card extends { id: string }>(props: HandCardProps<Card>) => ReactNode;

const handWords = { cannotPlay: say.cannotPlay, chooseWhere: say.chooseWhere, played: say.played };

/** Pulled up with a finger so far, or half as far when it's plainly upwards, a card comes out of the fan. */
const PULLED = 26;
/** Until then it's held by the others, and follows a little less than the finger goes. */
const pull = (by: number) => by * (0.6 + 0.4 * Math.min(1, by / PULLED));
/** The focus goes there, and it's brought into sight. */
const focusOn = (element: HTMLElement | null | undefined) => {
  element?.focus({ preventScroll: true });
  element?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: still() ? "auto" : "smooth" });
};

/**
 * Cards held in a fan. The one you point at comes up and the others make room.
 * Take it and it leaves the fan with your hand, leaning into the way it goes:
 * put it on a target, throw it at one, or let it go and it comes back. With a
 * finger, slide along the fan to look and pull one up to take it. Drawn,
 * played and shuffled, every card goes from where it is.
 */
export function Hand<Card extends { id: string }>({ label, cards, renderCard, cardName, back, from, targets: names, playable, onPlay, onReorder, onRaise, onTake, onAim, cardWidth = "clamp(5.75rem, 27cqi, 9rem)", className, onKeyDown, onPointerMove, onPointerLeave, onPointerDown, ref, ...props }: HandProps<Card>) {
  const t = useWords(handWords);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const release = useRelease();
  const [tab, setTab] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  /** The same thing twice is said twice: what reads the page aloud only hears of a change. */
  const say = (words: string) => setSaid((now) => (now === words ? `${words}\u00a0` : words));
  const count = cards.length;

  const latest = useRef({ cards, playable, onPlay, onReorder, onRaise, onTake, onAim, cardName, names, from, words: t });
  useIsomorphicLayoutEffect(() => {
    latest.current = { cards, playable, onPlay, onReorder, onRaise, onTake, onAim, cardName, names, from, words: t };
  });
  const cardOf = (id: string) => latest.current.cards.find((card) => card.id === id);

  /** Everything that changes without React hearing of it. */
  const [table] = useState(() => {
    const slots = new Map<string, Slot>();
    const swing = carried();
    let size: Latest = { ids: [], count: 0, width: 0, card: 0, tall: 0 };
    let up: string | null = null;
    /** Raised by a finger, it comes up clear of it. */
    let touched = false;
    /** How much further up the finger has it, before it's out of the fan. */
    let pulled = 0;
    let held: { id: string; pointer: Point; grip: Point; middle: Point; /** Where it would go back in, or null out of the fan. */ gap: number | null; aimed: Target | null } | null = null;
    /** The places they're all going to. */
    let spots: ReturnType<typeof fan> = [];
    /** Put somewhere, and waiting to be taken out of the hand. */
    let playing: string | null = null;
    /** The one somebody's looking at, as far as whoever listens knows. */
    let told: string | null = null;
    const tell = () => {
      const now = held?.id ?? up;
      if (now === told) return;
      told = now;
      latest.current.onRaise?.((now && cardOf(now)) || null);
    };
    /** The middle of the cards that lie in the fan, before it's spread. Only good while some of them are being taken away. */
    let home: Point | null = null;

    const mine = () => [...targets].filter((target) => latest.current.names?.includes(target.name) ?? true);
    const open = (id: string) => (latest.current.onPlay ? mine().filter((target) => target.accepts(id)) : []);
    const lifted = (slot: Slot) => lift(slot.element, (by) => {
      if (held?.id !== slot.id) return;
      held.middle.x += by.x;
      held.middle.y += by.y;
      slot.pose.wake();
    });
    const canPlay = (id: string) => {
      const card = cardOf(id);
      return card !== undefined && (latest.current.playable?.(card) ?? true);
    };
    /** How much of a card's height is left free above the fan, for the one that comes up. */
    let head = 0;

    /** Sends everything to its place. */
    const arrange = ({ quiet = still(), kick = false } = {}) => {
      if (!size.width) return;
      const others = size.ids.filter((id) => id !== held?.id && id !== playing);
      const order = held && held.gap !== null ? [...others.slice(0, held.gap), held.id, ...others.slice(held.gap)] : others;
      const raised = held ? -1 : order.indexOf(up ?? "");
      spots = fan(order.length, size.width, size.card, raised < 0 ? null : raised);
      let late = 0;
      order.forEach((id, at) => {
        const slot = slots.get(id);
        if (!slot || id === held?.id) return;
        const moved = slot.index !== at;
        slot.index = at;
        const top = at === raised;
        const dim = !canPlay(id);
        const { x, y, turn } = spots[at];
        const to: Partial<Place> = { x, y: top ? y - size.tall * (touched ? 0.42 : 0.17) : y + (dim ? size.tall * 0.05 : 0), turn: top ? 0 : turn, size: top ? 1 : SMALL, over: 0 };
        if (!top) Object.assign(to, { leanX: 0, leanY: 0 });
        slot.element.style.zIndex = top ? "40" : "";
        slot.element.toggleAttribute("data-up", top);
        if (slot.fresh) {
          slot.fresh = false;
          if (quiet) return slot.pose.put({ ...flat, ...to });
          begin(slot, late);
          slot.pose.go(to, { response: 0.46, damping: 0.86, wait: late++ * 0.08 });
          return;
        }
        if (quiet) return slot.pose.put(to);
        // Changing places they hop, so that they go over and not through one another.
        if (kick && moved) slot.pose.go(to, { response: 0.44, damping: 0.8, speed: { y: -size.tall * (2.4 + (at % 3) * 0.9), turn: at % 2 ? 90 : -90 } });
        else slot.pose.go(to, slot.land ? { response: 0.42, damping: 0.8 } : top ? { response: 0.26, damping: 0.76 } : { response: 0.32, damping: 0.94 });
      });
    };
    /** One that's new starts where it was, or on the pile, or below the others. */
    const begin = (slot: Slot, late: number) => {
      const { id, element, pose, showBack } = slot;
      const was = arrive(id);
      const pile = latest.current.from?.current;
      const { x, y } = middleOf(element);
      if (was) {
        showBack(was.over > 90);
        pose.put({ ...flat, x: was.x - x, y: was.y - y, turn: was.turn, size: was.width / size.card, over: was.over });
      } else if (pile) {
        const box = pile.getBoundingClientRect();
        showBack(true);
        pose.put({ ...flat, x: box.left + box.width / 2 - x, y: box.top + box.height / 2 - y, size: pile.offsetWidth / size.card, over: 180 });
      } else return pose.put({ ...flat, x: (late % 2 ? 1 : -1) * 20, y: size.tall * 0.9, turn: 8, size: SMALL });
      slot.land = lifted(slot);
    };
    /** Not pulled any more, it goes on from where it was pulled to. */
    const ease = () => {
      const slot = up && pulled ? slots.get(up) : undefined;
      const by = pulled;
      pulled = 0;
      if (slot) slot.pose.put({ y: slot.pose.now.y - by });
    };

    const raise = (id: string | null, byTouch = false) => {
      if (id === up && byTouch === touched) return;
      const changed = id !== up;
      if (changed) ease();
      up = id;
      touched = byTouch;
      arrange();
      tell();
    };

    const draw = (slot: Slot, resting: boolean) => {
      const { pose } = slot;
      if (held?.id === slot.id) {
        const grip = turned(held.grip, pose.now.turn, pose.now.size);
        pose.now.x = held.pointer.x - held.middle.x - grip.x;
        pose.now.y = held.pointer.y - held.middle.y - grip.y;
      }
      drawCard(slot.element, pulled && up === slot.id ? { ...pose.now, y: pose.now.y - pulled } : pose.now);
      if (!resting) return;
      if (slot.land && held?.id !== slot.id && playing !== slot.id) {
        slot.land();
        slot.land = null;
        slot.element.removeAttribute("data-held");
      }
      if (!pose.now.over) slot.showBack(false);
    };

    const aim = (target: Target | null) => {
      if (!held || held.aimed === target) return;
      const opened = open(held.id);
      held.aimed = target;
      for (const each of opened) each.show({ open: true, aimed: each === target });
      latest.current.onAim?.(target?.name ?? null);
    };
    const over = ({ x, y }: Point, target: Target, near = 0) => {
      const box = target.element.getBoundingClientRect();
      return x > box.left - near && x < box.right + near && y > box.top - near && y < box.bottom + near;
    };

    return {
      get up() { return up; },
      get held() { return held; },
      get pulled() { return pulled; },
      open,
      canPlay,
      raise,
      arrange,
      slot(id: string, element: HTMLElement | null, showBack: Slot["showBack"]) {
        const known = slots.get(id);
        if (!element) {
          if (!known) return;
          if (known.land) leave(id, known.pose, drawnAt(known.element), size.card);
          else {
            // The browser is asked once for all that go together: the others lie about the same place.
            if (!home) queueMicrotask(() => (home = null));
            home ??= middleOf(known.element);
            leave(id, known.pose, { x: home.x + known.pose.now.x, y: home.y + known.pose.now.y }, size.card);
          }
          known.pose.stop();
          slots.delete(id);
          if (up === id) up = null;
          if (playing === id) playing = null;
          if (held?.id === id) release.current?.();
          return;
        }
        const slot: Slot = {
          id, element, land: null, fresh: true, index: -1, showBack,
          pose: createPose<Place>(flat, {
            precision,
            each(seconds) {
              if (held?.id !== id) return false;
              const more = swing.follow(held.pointer, seconds);
              const { x, y } = swing.speed;
              // Its weight trails behind the hand.
              slot.pose.go({ leanY: between(x / 45, -28, 28), leanX: between(-y / 60, -22, 22), turn: between(x / 120, -9, 9) }, { response: 0.24, damping: 0.7 });
              return more;
            },
            draw: (_, resting) => draw(slot, resting),
          }),
        };
        slots.set(id, slot);
      },
      slotOf: (id: string) => slots.get(id),
      measure() {
        const inside = list.current;
        const [any] = slots.values();
        if (!inside) return;
        const [width, card] = [inside.clientWidth, any?.element.offsetWidth ?? size.card];
        // A fan of more cards is a little taller, and nothing else about it has changed: whatever's in the air stays there.
        if (width === size.width && card === size.card) return;
        size = { ...size, width, card, tall: any?.element.offsetHeight ?? size.tall };
        arrange({ quiet: true });
      },
      /** The list is new. */
      deal(ids: string[], first: boolean) {
        const before = size.ids;
        const [any] = slots.values();
        size = { ...size, ids, card: any?.element.offsetWidth ?? 0, tall: any?.element.offsetHeight ?? 0, width: list.current!.clientWidth };
        head = any ? any.element.offsetTop / size.tall : 0;
        const same = before.length === ids.length && before.every((id) => ids.includes(id));
        arrange({ quiet: first || still(), kick: same });
        // The one that was up may have gone.
        tell();
      },
      /** Which card is under the pointer, as they'll lie once they've settled. What's raised keeps the pointer as long as it's over it. */
      under(x: number, y: number) {
        const box = list.current!.getBoundingClientRect();
        const [across, down] = [x - box.left - box.width / 2, y - box.top - size.tall * head];
        const small = size.card * SMALL;
        const order = size.ids.filter((id) => id !== playing);
        const at = order.indexOf(up ?? "");
        const lowest = Math.max(0, ...spots.map((spot) => spot.y)) + size.tall;
        if (down > lowest) return null;
        if (at >= 0 && spots[at] && Math.abs(across - spots[at].x) < size.card / 2 && down > spots[at].y - size.tall * 0.17 - 2) return up;
        for (let each = order.length - 1; each >= 0; each--) if (spots[each] && Math.abs(across - spots[each].x) < small / 2 && down > spots[each].y + size.tall * 0.06) return order[each];
        return null;
      },
      /** Under a finger it's the strip of the card that shows that counts, wherever the raised one has pushed it. */
      along(x: number) {
        const box = list.current!.getBoundingClientRect();
        const rest = fan(size.ids.length, size.width, size.card);
        const across = x - box.left - box.width / 2 + (size.card * SMALL) / 2;
        return size.ids[Math.max(0, rest.findLastIndex((spot) => spot.x <= across))] ?? null;
      },
      /** The one that's up looks at the pointer. */
      look(x: number, y: number) {
        const slot = up ? slots.get(up) : undefined;
        const spot = slot && spots[slot.index];
        if (!spot || held || prefersReducedMotion()) return;
        const box = list.current!.getBoundingClientRect();
        const [aside, down] = [(x - box.left - box.width / 2 - spot.x) / (size.card / 2), (y - box.top - size.tall * (head + 0.5 - 0.17) - spot.y) / (size.tall / 2)];
        slot.pose.go({ leanY: between(aside, -1, 1) * 10, leanX: between(-down, -1, 1) * 8 }, { response: 0.22, damping: 0.9 });
      },
      /** The finger pulls at the one that's up. */
      pull(by: number) {
        const slot = up ? slots.get(up) : undefined;
        if (!slot || by === pulled) return;
        pulled = by;
        draw(slot, false);
      },
      /** It has let go of it. */
      ease() {
        if (!pulled) return;
        ease();
        arrange();
      },
      take(id: string, at: Point) {
        ease();
        const slot = slots.get(id)!;
        const { element, pose } = slot;
        const { x, y, turn, size: big } = pose.now;
        // Stopped first: at rest in the fan, it would be put down again.
        pose.put({ x, y });
        slot.land ??= lifted(slot);
        const middle = middleOf(element);
        const grip = turned({ x: at.x - middle.x - x, y: at.y - middle.y - y }, -turn, 1 / big);
        const gap = size.ids.indexOf(id);
        held = { id, pointer: at, grip, middle, gap, aimed: null };
        up = null;
        element.setAttribute("data-held", "");
        element.removeAttribute("data-up");
        element.style.zIndex = "50";
        pose.go({ size: 1.04 }, { response: 0.24, damping: 0.8 });
        for (const each of open(id)) if (canPlay(id)) each.show({ open: true, aimed: false });
        arrange();
        tell();
      },
      carry(to: Point) {
        if (!held) return;
        const { id } = held;
        const slot = slots.get(id)!;
        held.pointer = to;
        slot.pose.wake();
        draw(slot, false);
        const centre = { x: held.middle.x + slot.pose.now.x, y: held.middle.y + slot.pose.now.y };
        const able = canPlay(id) ? open(id) : [];
        const target = able.find((each) => over(centre, each)) ?? able.find((each) => over(to, each)) ?? null;
        if (target !== held.aimed) {
          aim(target);
          slot.pose.go({ size: target ? 0.94 : 1.04 }, { response: 0.24, damping: 0.8 });
        }
        const box = list.current!.getBoundingClientRect();
        // Held over a place that won't have it, it isn't being put in another order: it goes back where it was.
        const inside = !target && ![...targets].some((each) => over(to, each)) && centre.y > box.top - size.tall * 0.35 && centre.y < box.bottom + size.tall * 0.4 && centre.x > box.left - size.card / 2 && centre.x < box.right + size.card / 2;
        const rest = fan(size.ids.length, size.width, size.card);
        const across = centre.x - box.left - box.width / 2;
        const gap = !inside ? null : latest.current.onReorder ? rest.reduce((best, spot, each) => (Math.abs(spot.x - across) < Math.abs(rest[best].x - across) ? each : best), 0) : size.ids.indexOf(id);
        if (gap === held.gap) return;
        held.gap = gap;
        arrange();
      },
      /** Where a card let go of at this speed would come down, if that's on a target. */
      drop(speed: Point): Target | null {
        if (!held || !canPlay(held.id)) return null;
        if (held.aimed) return held.aimed;
        const { pose } = slots.get(held.id)!;
        const [x, y] = [held.middle.x + pose.now.x, held.middle.y + pose.now.y];
        const [far, high] = [project(speed.x, 0.993), project(speed.y, 0.993)];
        if (Math.hypot(far, high) < 40) return null;
        const able = open(held.id);
        for (let part = 1; part <= 10; part++) {
          // Thrown at it is enough: nobody throws to the pixel.
          const target = able.find((each) => over({ x: x + (far * part) / 10, y: y + (high * part) / 10 }, each, size.card * 0.35));
          if (target) return target;
        }
        return null;
      },
      letGo(speed: Point, target: Target | null) {
        if (!held) return;
        const { id, gap, pointer } = held;
        const slot = slots.get(id);
        // Put down where it can't go, it's told so.
        const wrong = latest.current.onPlay && !target ? mine().find((each) => over(pointer, each)) : undefined;
        for (const each of targets) each.show(shut);
        if (held.aimed) latest.current.onAim?.(null);
        held = null;
        const { ids } = size;
        if (slot && !prefersReducedMotion()) slot.pose.coast(speed);
        if (target) {
          this.play(id, target);
          return tell();
        }
        const next = gap === null ? ids : [...ids.filter((each) => each !== id).slice(0, gap), id, ...ids.filter((each) => each !== id).slice(gap)];
        if (gap !== null && next.some((each, at) => each !== ids[at])) latest.current.onReorder?.(next.flatMap((each) => cardOf(each) ?? []));
        size = { ...size, ids: next };
        arrange();
        tell();
        if (wrong) this.refuse(id, wrong);
      },
      play(id: string, target: Target | null) {
        const card = cardOf(id);
        if (!card) return;
        const name = latest.current.cardName(card);
        playing = id;
        flushSync(() => latest.current.onPlay?.(card, target?.name ?? null));
        setTimeout(() => {
          if (playing !== id) return say(latest.current.words.played(name, target?.label() ?? null));
          // Still in the hand, nobody wanted it.
          playing = null;
          arrange();
          this.refuse(id, target);
        });
      },
      /** It stays, shakes its head and says why. */
      refuse(id: string, where: Target | null = null) {
        const slot = slots.get(id);
        const card = cardOf(id);
        if (!slot || !card) return;
        say(latest.current.words.cannotPlay(latest.current.cardName(card), where?.label() ?? null));
        if (!still()) slot.pose.go({ turn: slot.pose.goal("turn") }, { response: 0.16, damping: 0.24, speed: { turn: 260 } });
      },
      stop() {
        slots.forEach(({ pose }) => pose.stop());
      },
    };
  });

  const ids = cards.map((card) => card.id);
  const dealt = useRef(false);
  /** The place a card was played from with the keys: the focus goes to the one that takes it. */
  const refocus = useRef<number | null>(null);
  const signature = JSON.stringify([ids, cards.map((card) => playable?.(card) ?? true)]);
  useIsomorphicLayoutEffect(() => {
    table.deal(ids, !dealt.current);
    dealt.current = true;
    const at = refocus.current;
    refocus.current = null;
    const next = at === null || !ids.length ? null : buttonOf(ids[Math.min(at, ids.length - 1)]);
    // Played with a press, there's one in the air: the page holds still under it.
    if (keyboardInitiated()) focusOn(next);
    else next?.focus({ preventScroll: true });
  }, [signature]);
  useEffect(() => {
    const stop = onSize([list.current!], () => () => table.measure());
    return () => {
      stop();
      table.stop();
    };
  }, [table]);
  const buttonOf = (id: string) => table.slotOf(id)?.element.querySelector("button");

  /** Chosen without dragging: with one place to go it goes there, with several they ask. */
  const act = (id: string) => {
    if (!onPlay) return;
    if (!table.canPlay(id)) return table.refuse(id);
    const able = table.open(id);
    const at = ids.indexOf(id);
    if (document.activeElement === buttonOf(id)) refocus.current = at;
    const anywhere = [...targets].some((target) => names?.includes(target.name) ?? true);
    if (!able.length && anywhere) return table.refuse(id);
    if (able.length < 2) return table.play(id, able[0] ?? null);
    const name = cardName(cards[at]);
    const done = () => {
      for (const each of able) each.show(shut);
      removeEventListener("pointerdown", away, true);
    };
    const cancel = () => {
      done();
      focusOn(buttonOf(id));
    };
    const away = (event: Event) => !able.some((each) => each.element.contains(event.target as Node)) && done();
    flushSync(() => {
      for (const each of able) each.show({ open: true, aimed: false, choose: { card: name, cancel, play: () => { done(); refocus.current = at; table.play(id, each); } } });
      say(t.chooseWhere);
    });
    addEventListener("pointerdown", away, true);
    focusOn(able[0].element);
  };
  const acts = useSteady({
    slot: table.slot,
    /** From the keys, or from whatever reads the page aloud. A hand's has been seen to already, as it was let go. */
    press(id: string, presses: number) {
      if (!presses) act(id);
    },
    focus(id: string, element: HTMLElement) {
      setTab(id);
      if (element.matches(":focus-visible")) table.raise(id);
    },
  });

  const take = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || !event.isPrimary || release.current) return;
    const byTouch = event.pointerType === "touch";
    const id = (event.target as Element).closest<HTMLElement>("[data-card]")?.dataset.card;
    if (!id) return;
    const start = { x: event.clientX, y: event.clientY };
    const wasUp = table.up;
    let slid = false;
    /** The lowest the finger has been on the card it's on. From there it pulls. */
    let lowest = start.y;
    const [across, down] = [velocityTracker(), velocityTracker()];
    const hear = (each: { timeStamp: number; clientX: number; clientY: number }) => {
      across.add(each.timeStamp, each.clientX);
      down.add(each.timeStamp, each.clientY);
    };
    let letGoCursor = () => {};
    table.raise(byTouch ? table.along(start.x) : table.under(start.x, start.y) ?? id, byTouch);
    const hold = (at: Point) => {
      const chosen = table.up;
      if (!chosen) return;
      table.take(chosen, at);
      letGoCursor = holdCursor("grabbing");
      const card = cardOf(chosen);
      if (card) latest.current.onTake?.(card);
    };
    const onMove = (moved: globalThis.PointerEvent) => {
      const at = { x: moved.clientX, y: moved.clientY };
      hear(moved);
      if (!table.held) {
        if (byTouch) {
          lowest = Math.max(lowest, at.y);
          const by = lowest - at.y;
          if (by > (-down.velocity() > Math.abs(across.velocity()) * 1.2 ? PULLED / 2 : PULLED)) hold(at);
          else {
            const next = table.along(at.x);
            if (next !== table.up) {
              slid = true;
              lowest = at.y;
            }
            table.raise(next, true);
            return table.pull(pull(lowest - at.y));
          }
        } else if (Math.hypot(at.x - start.x, at.y - start.y) < 5) return;
        else hold(start);
      }
      table.carry(at);
    };
    const stop = () => {
      unfollow();
      release.current = null;
      letGoCursor();
      removeEventListener("keydown", onEscape, true);
    };
    const end = (up: globalThis.PointerEvent | null) => {
      stop();
      if (!table.held) {
        // Pulled at and let go, it wasn't a tap.
        if (table.pulled > 4) slid = true;
        table.ease();
        const chosen = table.up;
        // A finger's first tap brings it up to look at. The second plays it.
        if (up && chosen && (byTouch ? !slid && chosen === wasUp : chosen === table.under(up.clientX, up.clientY))) act(chosen);
        return;
      }
      if (up) {
        hear(up);
        swallowClick();
      }
      const speed = up ? { x: across.velocity(), y: down.velocity() } : { x: 0, y: 0 };
      table.letGo(speed, up && table.drop(speed));
    };
    const onEscape = (pressedKey: globalThis.KeyboardEvent) => {
      if (pressedKey.key !== "Escape" || !table.held) return;
      pressedKey.stopPropagation();
      end(null);
    };
    release.current = () => end(null);
    addEventListener("keydown", onEscape, true);
    const unfollow = followPress(event, onMove, end, () => end(null));
    hear(event);
  };
  // Looked at with a finger, it goes back down when something else is touched.
  useEffect(() => {
    const away = (event: globalThis.PointerEvent) => event.pointerType === "touch" && !release.current && !root.current?.contains(event.target as Node) && table.raise(null);
    addEventListener("pointerdown", away);
    return () => removeEventListener("pointerdown", away);
  }, [table, release]);

  const point = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === "touch" || release.current || event.buttons) return;
    table.raise(table.under(event.clientX, event.clientY));
    table.look(event.clientX, event.clientY);
  };
  const press = (event: KeyboardEvent<HTMLElement>) => {
    const at = ids.findIndex((id) => buttonOf(id) === event.target);
    if (at < 0 || event.ctrlKey || event.metaKey) return;
    // Left is left whichever way the page is read: a hand of cards isn't mirrored.
    const to = event.key === "Home" ? 0 : event.key === "End" ? count - 1 : event.key === "ArrowRight" ? at + 1 : event.key === "ArrowLeft" ? at - 1 : null;
    if (event.key === "Escape") return table.raise(null);
    if (to === null) return;
    event.preventDefault();
    const place = between(to, 0, count - 1);
    if (!event.altKey) return focusOn(buttonOf(ids[place]));
    if (!onReorder || place === at) return;
    const next = [...cards];
    next.splice(place, 0, ...next.splice(at, 1));
    refocus.current = place;
    onReorder(next);
  };

  // Drawn on the server too: the same fan, in the browser's own arithmetic.
  const angle = anglesOf(count);
  const each = (angle * Math.PI) / 180;
  const drop = (at: number) => (each ? (1 - Math.cos((at - (count - 1) / 2) * each)) / each : 0);
  const first = tab !== null && ids.includes(tab) ? tab : ids[0];
  return (
    <div
      ref={useMergedRefs(root, ref)}
      role="group"
      aria-label={label}
      className={cn("bisel-hand @container relative isolate w-full select-none", className)}
      onPointerMove={both(onPointerMove, point)}
      onPointerLeave={both(onPointerLeave, (event) => event.pointerType !== "touch" && !release.current && table.raise(null))}
      onPointerDown={both(onPointerDown, take)}
      onKeyDown={both(onKeyDown, press)}
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && !event.relatedTarget?.closest("[data-target]") && !release.current && table.raise(null)}
      onDragStart={(event) => event.preventDefault()}
      onContextMenu={(event: MouseEvent) => release.current && event.preventDefault()}
      {...props}
    >
      <ul ref={list} className="relative" style={{ "--card": cardWidth, "--small": `calc(var(--card) * ${SMALL})`, "--step": count > 1 ? `min(var(--small) * ${SHOWN}, (100cqi - var(--small) - ${ENDS}px) / ${count - 1})` : "0px", height: `calc(var(--card) * (1.4 + var(--head)) + var(--step) * ${drop(0).toFixed(4)} + 0.5rem)` } as CSSProperties}>
        {cards.map((card, at) => (
          <HandCard key={card.id} card={card} name={cardName(card)} renderCard={renderCard} back={back} dim={playable ? !playable(card) : false} first={card.id === first} acts={acts} style={{ transform: `translate(calc(var(--step) * ${(at - (count - 1) / 2).toFixed(2)}), calc(var(--step) * ${drop(at).toFixed(4)})) rotate(${((at - (count - 1) / 2) * angle).toFixed(3)}deg) scale(${SMALL})` }} />
        ))}
      </ul>
      <span role="status" className="sr-only">{said}</span>
    </div>
  );
}
