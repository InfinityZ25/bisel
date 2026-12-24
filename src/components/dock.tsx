"use client";

import { useEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode, type RefObject } from "react";
import { flushSync } from "react-dom";

import { useBottomBar } from "../lib/bottom.js";
import { swallowClick } from "../lib/click.js";
import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { beneath, holdCursor, still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { onceAFrame } from "../lib/flow.js";
import { followPress } from "../lib/press.js";
import { useMergedRefs } from "../lib/refs.js";
import { onSize } from "../lib/size.js";
import { createSpring, prefersReducedMotion, velocityTracker, type LiveSpring } from "../lib/spring.js";
import { swell } from "../lib/swell.js";

import { PlaceBadge, PlaceLink, PlaceNews, placeId, usePlaces, type Place, type WhereProps } from "./place.js";
import { useWords } from "./provider.js";
import { rove } from "./thumb.js";

export type DockItem = Omit<Place, "group" | "chosenIcon"> & {
  /** Marked as running. The place you're in is marked further. */
  open?: boolean;
  /** Wants attention, or is on its way: it hops three times, and its mark lights up until this is over. */
  asking?: boolean;
};

export type DockProps = Omit<ComponentProps<"nav">, "children" | "defaultValue"> &
  WhereProps & {
    /** In order. A "line" goes between two groups of them. */
    items: (DockItem | "line")[];
    /** How much what's under the hand swells: 0 not at all, 1 to more than twice its size. */
    magnify?: number;
    /** What they stand on. A ledge has depth, and they throw their shadows on it. At the side of a screen it's solid. */
    shelf?: "solid" | "glass" | "ledge";
    side?: "bottom" | "start" | "end";
    /** How big each is at rest, in pixels. Where that many don't fit they're smaller, and once they'd be too small to aim at it's longer than its room: it slides along under the hand. */
    size?: number;
    /** At the edge of the nearest positioned element, not of the window. */
    contained?: boolean;
    /** The items in their new order, once one has been put down. With it they can be dragged, or moved with Alt and an arrow. */
    onReorder?: (items: (DockItem | "line")[]) => void;
    /** Another one has come under the finger, or been dragged past: for a tick. */
    onDetent?: (item: DockItem) => void;
    className?: string;
  };

/** How far from the hand they swell, in items. */
const REACH = 2.7;
/** How long a finger rests on one before it has it. Any less, and it was on its way along. */
const HOLD_MS = 480;
/** Any less than this and a finger has only rolled. */
const SLOP = 8;
/** Further from the shelf than this a finger has changed its mind. */
const AWAY = 96;
/** What's far from the hand makes way for what's near it, down to this. Under a finger less: you can't aim at what you can't see. */
const LEAST = 0.6;
const LEAST_BY_HAND = 0.8;

const between = (low: number, at: number, high: number) => Math.max(low, Math.min(at, high));

type Cell = {
  id: string;
  line: boolean;
  item: HTMLElement;
  /** What swells. */
  body: HTMLElement;
  mark: HTMLElement | null;
  label: HTMLElement | null;
  shade: HTMLElement | null;
  middle: number;
  half: number;
  /** Which stretch between two lines it's in. */
  part: number;
  /** How far from its place it's drawn, while things change places. */
  slide: LiveSpring;
  drawn: string;
  /** How wide its label is, once anyone has needed to know. */
  wide: number;
  tall: number;
};
type Latest = Pick<DockProps, "items" | "magnify" | "onReorder" | "onDetent"> & { current: string | undefined };

const idOf = (item: DockItem) => placeId(item);

/** Everything about a dock that moves. React draws it at rest, and from there on this has it. */
function machine(root: HTMLElement, latest: RefObject<Latest>) {
  const body = root.firstElementChild as HTMLElement;
  const list = body.querySelector("ul")!;
  const all = (name: string) => [...body.querySelectorAll<HTMLElement>(name)];
  const [starts, ends] = [all("[data-end=low] > .bisel-dock-face"), all("[data-end=high] > .bisel-dock-face")];
  const lens = body.querySelector<HTMLElement>(".bisel-dock-lens");
  const [nearGlints, farGlints] = [all("[data-end=low] .bisel-dock-glint"), all("[data-end=high] .bisel-dock-glint")];
  const upright = root.dataset.side !== "bottom";
  /** Which way is off the shelf, on the screen. */
  let off = -1;
  let cells: Cell[] = [];
  let length = 0;
  let room: [number, number] = [0, 0];
  /** Where the shelf ends at rest: with the band, or sooner with its room. */
  let rim: [number, number] = [0, 0];
  let pads = 0;
  /** Longer than its room, this is how far it stands from where its middle would be in the middle. */
  let stands = 0;
  let long = false;
  /** Whether it's longer than its room at least while it's swollen. */
  let pans = false;
  /** Where the hand first was. */
  let landed = 0;
  let waiting: ReturnType<typeof setTimeout> | undefined;
  /** Where the band begins, in the window. */
  let origin = 0;
  /** The same inside the dock's own box, which is there still when the page has been scrolled. */
  let start = 0;
  let peak = 1;
  let least = LEAST;
  let unit = 1;
  /** How much bigger things are laid out than they're drawn at rest, so that they're sharp when they're at their biggest. */
  let laid = 1;
  let lively = 0;

  let hand = 0;
  let inside = false;
  let hot: Cell | null = null;
  let held: { cell: Cell; x: number; y: number; order: Cell[]; /** How far that is from where the band has its place. */ slid: number; /** How big it would be if it weren't held. */ size: number } | null = null;
  /** Where the band begins as it's drawn. */
  let begins = 0;
  /** What's been let go of keeps its height and its size until it's down. */
  let landing: Cell | null = null;

  let asked = 0;
  /** However many things move, it's drawn once a frame, and once more when one has arrived. */
  const { ask, together } = onceAFrame(draw);
  const later = () => {
    asked ||= requestAnimationFrame(() => {
      asked = 0;
      ask();
    });
  };
  const amount = createSpring(0, ask, 0.002);
  /** How much the hand has to say about which part of it is seen. */
  const steer = createSpring(0, ask, 0.002);
  /** Caught again somewhere else before it was flat: from where it was to where the hand is. */
  const lag = createSpring(0, ask, 0.2);
  /** Which part of it is seen, less the part the hand is at. Once the hand has been along it, that's nothing. */
  const drift = createSpring(0, () => (ask(), held && sort()), 0.0005);
  /** The same for the whole of it, when it has another place at rest. */
  const ride = createSpring(0, ask, 0.2);
  const lift = createSpring(0, ask, 0.2);
  const grown = createSpring(0, ask, 0.002);
  /** How big what's carried is. */
  const bulk = createSpring(1, ask, 0.002);
  /** A press is only a drag a few pixels on, and by then what's taken is that much behind the hand. It catches up. */
  const owed = [createSpring(0, ask, 0.2), createSpring(0, ask, 0.2)];
  const edges = [createSpring(0, ask, 0.2), createSpring(0, ask, 0.2)];
  const resting = (spring: LiveSpring) => spring.velocity === 0 && spring.value === spring.target;

  const put = (element: HTMLElement | null | undefined, to: string) => element && (element.style.transform = to);
  const move = (x: number, y = 0) => (upright ? `translate3d(${y}px,${x}px,0)` : `translate3d(${x}px,${y}px,0)`);

  /** Which part of the room that is. */
  const share = (to: number) => between(0, (to - room[0]) / Math.max(1, room[1] - room[0]), 1);
  const band = () => {
    const at = hand + lag.value;
    return swell({ length, hand: at, reach: REACH * unit, most: peak, much: Math.max(0, amount.value), least, room, pan: [share(at) + drift.value, Math.min(1, steer.value)] });
  };

  /** Puts its name over it. Words stand on whole pixels, or they'd blur, and are whole, also over the first and the last. */
  function name(cell: Cell, shift = 0, up = 0, tall = 0) {
    if (!cell.label) return;
    cell.wide ||= cell.label.offsetWidth;
    cell.tall ||= cell.label.offsetHeight;
    if (upright) return put(cell.label, `translate(${Math.round(off * tall + up)}px,${Math.round(shift - cell.tall / 2)}px)`);
    const from = cell.middle + shift - cell.wide / 2;
    const inward = Math.max(room[0] - from, 0) || Math.min(room[1] - from - cell.wide, 0);
    put(cell.label, `translate(${Math.round(shift - cell.wide / 2 + inward)}px,${Math.round(up - tall)}px)`);
  }

  function draw() {
    if (landing && [lift, grown, landing.slide].every(resting)) landing = null;
    const { place, under } = band();
    const inRoom = (at: number) => between(room[0], at, room[1]);
    // Where there's more of it past an end of its room, it goes round a corner there: what comes last gets smaller until it's gone. Never what's under the hand.
    const calm = 1 - Math.min(1, amount.value);
    const [before, after] = [[room[0] - place(0), place(under - unit / 2) - room[0]], [place(length) - room[1], room[1] - place(under + unit / 2)]].map(([more, clear]) => Math.max(0, Math.min(unit, more / 2, Math.max(0, clear) + calm * unit)));
    const round = (at: number) => {
      const [low, high] = [room[0] + before, room[1] - after];
      if (at < low) return before < 0.1 ? low : low - before * (1 - Math.exp((at - low) / before));
      if (at > high) return after < 0.1 ? high : high + after * (1 - Math.exp((high - at) / after));
      return at;
    };
    const now = held ? held.cell : inside ? (cells.find((cell) => !cell.line && Math.abs(under - cell.middle) <= cell.half) ?? null) : null;
    const changed = now !== hot;
    if (changed) {
      hot?.item.removeAttribute("data-hot");
      now?.item.setAttribute("data-hot", "");
      hot = now;
    }
    begins = place(0);
    for (const cell of cells) {
      const slid = ride.value + cell.slide.value;
      const [low, high] = [place(cell.middle - cell.half) + slid, place(cell.middle + cell.half) + slid];
      const [from, to] = held?.cell === cell ? [low, high] : [round(low), round(high)];
      const seen = Math.round((100 * (to - from)) / (high - low)) / 100;
      let shift = (from + to) / 2 - cell.middle;
      let size = (to - from) / (2 * cell.half);
      let up = 0;
      if (held?.cell === cell) {
        // Where the hand is, whatever the rest is doing.
        const [x, y] = [held.x + owed[0].value, held.y + owed[1].value];
        held.slid = x - shift + cell.slide.value;
        held.size = size;
        [shift, up, size] = [x, y, bulk.value];
      }
      if (landing === cell) {
        size *= 1 + grown.value;
        up = lift.value;
      }
      const drawn = `${shift.toFixed(2)} ${size.toFixed(4)} ${up.toFixed(1)}`;
      if (drawn !== cell.drawn) {
        cell.drawn = drawn;
        // On a shelf it gets smaller round its own middle, and not where it would stand.
        const level = cell.shade ? 0 : (off * unit * size * (1 / Math.max(0.01, seen) - 1)) / 2;
        put(cell.body, cell.line ? `${move(shift)} scale(${seen})` : `${move(shift, up + level)} scale(${size / laid})`);
        put(cell.mark, `${move(shift)} scale(${seen})`);
        put(cell.shade, `${move(shift)} scale(${size})`);
        // Too small to be told from any other, it's nothing.
        const faint = seen < 0.75 ? String(between(0, seen * 2.5 - 0.875, 1)) : "";
        cell.item.style.opacity = faint;
        if (cell.shade) cell.shade.style.opacity = up || held?.cell === cell ? "0" : faint;
      }
      if (cell === hot) name(cell, shift, up, (size - 1) * unit);
    }
    const [near, far] = [inRoom(place(0) + ride.value) - rim[0] + edges[0].value, inRoom(place(length) + ride.value) - rim[1] + edges[1].value];
    starts.forEach((face) => put(face, move(near)));
    ends.forEach((face) => put(face, move(far)));
    put(lens, `${move(near)} ${upright ? "scaleY" : "scaleX"}(${1 + (far - near) / (rim[1] - rim[0] + pads)})`);
    // The light on the cut follows the hand. In each half it's measured from that half's own end.
    const lit = inRoom(place(under) + ride.value);
    nearGlints.forEach((glint) => put(glint, move(lit - rim[0] - near)));
    farGlints.forEach((glint) => put(glint, move(lit - rim[1] - far)));
    const over = !inside && !held && !landing && [amount, steer, lag, ride, ...edges, ...cells.map((cell) => cell.slide)].every(resting) && amount.value === 0;
    root.toggleAttribute("data-live", !over);
    root.toggleAttribute("data-lit", inside);
    // Flat again, it's as it was drawn: sharp, and with nothing of ours on it.
    if (over) rest();
  }

  /** Everything where the page put it. Of what's longer than its room, the ends stay as they are: some of it is past them. */
  function rest(all = false) {
    for (const cell of cells) {
      // Its name is measured again next time: the letters may be others by then.
      [cell.wide, cell.tall] = [0, 0];
      cell.label?.style.removeProperty("transform");
      if (long && !all) continue;
      cell.drawn = "";
      cell.item.style.removeProperty("opacity");
      for (const element of [cell.body, cell.mark, cell.shade]) element?.style.removeProperty("transform");
    }
    for (const element of [...starts, ...ends, lens]) element?.style.removeProperty("transform");
  }

  /** Reads where everything is at rest. */
  function measure() {
    const outer = root.getBoundingClientRect();
    const items = [...list.children] as HTMLElement[];
    const boxes = items.map((item) => item.getBoundingClientRect());
    if (!boxes.length) boxes.push(list.getBoundingClientRect());
    // Longer than its room, it goes on past both ends of the list it's in.
    let first = Math.min(...boxes.map((box) => (upright ? box.top : box.left)));
    const last = Math.max(...boxes.map((box) => (upright ? box.bottom : box.right)));
    const [box, around] = [getComputedStyle(body), getComputedStyle(root)];
    const [before, after] = upright ? [parseFloat(box.paddingTop), parseFloat(box.paddingBottom)] : [parseFloat(box.paddingLeft), parseFloat(box.paddingRight)];
    [length, pads] = [last - first, before + after];
    room = upright ? [outer.top + parseFloat(around.paddingTop) - first + before, outer.bottom - parseFloat(around.paddingBottom) - first - after] : [outer.left + parseFloat(around.paddingLeft) - first + before, outer.right - parseFloat(around.paddingRight) - first - after];
    const space = room[1] - room[0];
    long = length > space + 0.5;
    const spare = long ? (length - space) / 2 : 0;
    const by = between(-spare, stands, spare) - stands;
    if (by) stand(by);
    [origin, start] = [first + by, first + by - (upright ? outer.top : outer.left)];
    room = [room[0] - by, room[1] - by];
    rim = [Math.max(0, room[0]), Math.min(length, room[1])];
    off = upright && root.dataset.side === (around.direction === "rtl" ? "end" : "start") ? 1 : -1;
    const known = new Map(cells.map((cell) => [cell.item, cell]));
    const shades = all(".bisel-dock-shade:not([data-line])");
    let part = 0;
    let shaded = 0;
    cells = items.map((item, index) => {
      const at = boxes[index];
      const [from, to] = upright ? [at.top - first, at.bottom - first] : [at.left - first, at.right - first];
      const line = item.hasAttribute("data-line");
      if (line) part++;
      return {
        id: item.dataset.id ?? `line ${index}`,
        line,
        item,
        body: item.firstElementChild as HTMLElement,
        mark: item.querySelector<HTMLElement>(":scope > .bisel-dock-mark"),
        label: item.querySelector<HTMLElement>(":scope > .bisel-dock-label"),
        shade: line ? null : (shades[shaded++] ?? null),
        middle: (from + to) / 2,
        half: (to - from) / 2,
        part,
        slide: known.get(item)?.slide ?? createSpring(0, ask, 0.2),
        drawn: "",
        wide: 0,
        tall: 0,
      };
    });
    unit = 2 * (cells.find((cell) => !cell.line)?.half ?? 24);
    lively = Number(around.getPropertyValue("--bisel-lively")) || 0;
    // Under a thumb, whatever is small swells until it can be seen round it.
    const most = 1 + 1.25 * (latest.current.magnify ?? 0.6);
    const byHand = matchMedia("(pointer: coarse)").matches;
    peak = most > 1 && byHand ? Math.min(3.2, Math.max(most, 72 / unit)) : most;
    least = byHand ? LEAST_BY_HAND : LEAST;
    pans = least * (length - REACH * unit) + peak * REACH * unit > space + 0.5;
    laid = Math.max(1, peak);
    root.style.setProperty("--most", String(laid));
  }
  const stand = (by: number) => root.style.setProperty("--stands", `${(stands += by).toFixed(2)}px`);
  /** Whatever it changes, what's drawn goes on from where it is. */
  function seamless(change: () => void) {
    const middle = () => start + band().place(length / 2);
    const was = middle();
    change();
    const by = was - middle();
    if (Math.abs(by) < 0.5) return;
    const { velocity } = ride;
    ride.jump(ride.value + by);
    ride.to(0, { velocity, response: 0.3 });
  }
  /** Longer than its room, it has another place at rest: that much further along. */
  function settle(by: number) {
    const spare = (length - room[1] + room[0]) / 2;
    const to = between(-spare, stands + by, spare) - stands;
    if (long && Math.abs(to) > 0.5) seamless(() => {
      stand(to);
      [origin, start, hand] = [origin + to, start + to, hand - to];
      room = [room[0] - to, room[1] - to];
      rim = [Math.max(0, room[0]), Math.min(length, room[1])];
    });
  }
  /** So that this one can be seen: where the hand has let go of it, or no further than it has to. */
  function show(id: string | undefined, centred = false) {
    const cell = long && cells.find((each) => each.id === id);
    if (!cell) return;
    const spare = Math.min(1.5 * unit, (room[1] - room[0]) / 2);
    const to = centred ? (room[0] + room[1]) / 2 : between(room[0] + spare, inside ? hand : cell.middle, room[1] - spare);
    settle(to - cell.middle);
    if (centred || still()) ride.jump(0);
    draw();
  }
  measure();
  show(latest.current.current, true);
  if (long) draw();
  root.setAttribute("data-ready", "");

  /** Where a hand is along the band. */
  const at = (event: { clientX: number; clientY: number }) => (upright ? event.clientY : event.clientX) - origin;
  const looser = () => ({ damping: 1 - 0.17 * lively, response: 0.26 + 0.05 * lively });

  function enter(to: number) {
    if (inside) return;
    inside = true;
    // Flat, it's looked at again: letters may have come, or the page has turned round since.
    if (!root.hasAttribute("data-live")) measure();
    if (amount.value > 0.02 && !prefersReducedMotion()) {
      lag.jump(hand + lag.value - to);
      lag.to(0, { response: 0.2 });
    }
    const steers = () => {
      hand = landed = to;
      if (!pans) return;
      // What's under it is what's meant, so that stays there, and all of it is seen. Which part is seen is made up as the hand goes along.
      const taken = cells.find((cell) => Math.abs(to - cell.middle) <= cell.half);
      const aim = taken ? Math.min(Math.max(to, taken.middle + taken.half - (room[1] - to) / peak), taken.middle - taken.half + (to - room[0]) / peak) : to;
      const { part, over } = swell({ length, hand: aim, reach: REACH * unit, most: peak, least, room });
      together(() => drift.jump(part + (aim - to) / Math.max(1, over) - share(to)));
    };
    if (pans) seamless(steers);
    else steers();
    // With less motion they still swell, and are simply there.
    amount.to(1, looser());
    steer.to(1, { damping: 1, response: 0.26 });
    later();
  }
  function leave() {
    if (!inside) return;
    inside = false;
    clearTimeout(waiting);
    if (drift.velocity) drift.jump(drift.value);
    amount.to(0, { damping: 1, response: 0.34 });
    steer.to(0, { damping: 1, response: 0.34 });
    later();
  }
  /** The hand goes on to there. Longer than its room, the band comes to meet it: at either end of the room is the end of the band. */
  function along(to: number) {
    const [was, now] = [between(room[0], hand, room[1]), between(room[0], to, room[1])];
    hand = to;
    later();
    if (!pans) return;
    clearTimeout(waiting);
    // Not for a finger that only rolls.
    if (now !== was && Math.abs(to - landed) > SLOP) {
      const [ahead, before] = now > was ? [room[1] - now, room[1] - was] : [now - room[0], was - room[0]];
      drift.jump(drift.value * Math.min((ahead + 48) / (before + 48), Math.exp(-Math.abs(now - was) / 90)));
    } else if (drift.velocity) drift.jump(drift.value);
    // Held at an end where there's more past it, that comes by itself.
    const more = (now > room[1] - 24 && drift.value < -0.002) || (now < room[0] + 24 && drift.value > 0.002);
    if (more) waiting = setTimeout(() => drift.to(0, { response: 1.1 }), 180);
  }

  const listening = new AbortController();
  const hear = <K extends keyof HTMLElementEventMap>(type: K, on: (event: HTMLElementEventMap[K]) => void) => body.addEventListener(type, on, listening);
  const hovers = (event: PointerEvent) => event.pointerType !== "touch" && !held && !pressing;
  /** Where it begins in the window by now. */
  const begin = () => {
    const box = root.getBoundingClientRect();
    origin = start + (upright ? box.top : box.left);
  };
  const follow = (event: PointerEvent) => {
    if (!hovers(event)) return;
    if (!inside) {
      begin();
      return enter(at(event));
    }
    along(at(event));
  };
  hear("pointerenter", follow);
  hear("pointermove", follow);
  hear("pointerleave", (event) => hovers(event) && leave());
  // Where the keyboard goes has to be seen, and says its name whole.
  hear("focusin", (event) => {
    const cell = cells.find((each) => each.item.contains(event.target as Node));
    if (!cell || !(event.target as Element).matches(":focus-visible")) return;
    show(cell.id);
    if (!root.hasAttribute("data-live")) name(cell);
  });
  addEventListener("scroll", () => inside && begin(), { capture: true, passive: true, signal: listening.signal });

  /* ---- Pressing, sliding along and carrying ---- */
  let pressing: (() => void) | null = null;
  let touched = Number.NEGATIVE_INFINITY;

  hear("dragstart", (event) => event.preventDefault());
  hear("contextmenu", (event) => pressing && event.preventDefault());
  // The browser's own click after a finger has been seen to: what it was let go on has opened already.
  body.addEventListener("click", (event) => {
    if (!event.isTrusted || performance.now() - touched > 600) return;
    event.preventDefault();
    event.stopPropagation();
  }, { capture: true, signal: listening.signal });

  hear("pointerdown", (event) => {
    const finger = event.pointerType === "touch";
    if (event.button !== 0 || pressing || (!finger && !latest.current.onReorder)) return;
    const own = body.getBoundingClientRect();
    const shelf = upright ? [own.left, own.right] : [own.top, own.bottom];
    const from = { x: event.clientX, y: event.clientY };
    const now = { ...from };
    const speed = { x: velocityTracker(), y: velocityTracker() };
    begin();
    const under = hot;
    const stood = shiftOf(under);
    let calm = true;
    let letGo = () => {};
    let passed: Cell | null = null;
    if (finger) enter(at(event));

    const pick = () => {
      const cell = finger ? hot : under;
      if (!cell || cell.line || !latest.current.onReorder) return;
      landing = null;
      const [shift, size] = [shiftOf(cell), Number(cell.drawn.split(" ")[1]) || 1];
      // A finger has rested on it, and it's taken from there. A mouse has had it since it was pressed.
      if (finger) Object.assign(from, now);
      grip.x = finger ? shift : stood;
      const [main, cross] = upright ? [now.y - from.y, now.x - from.x] : [now.x - from.x, now.y - from.y];
      held = { cell, x: grip.x + main, y: cross, slid: 0, size, order: cells.filter((each) => each.part === cell.part && !each.line) };
      together(() => {
        owed[0].jump(shift - held!.x);
        owed[1].jump(-cross);
        bulk.jump(size);
      });
      owed.forEach((spring) => spring.to(0, { response: 0.14 }));
      cell.item.setAttribute("data-held", "");
      letGo = holdCursor("grabbing");
      // It stays as big as it was in the hand, and under a finger it grows until it's seen round it.
      bulk.to(Math.max(size, finger ? 56 / unit : 1.16), { response: 0.24, damping: 0.8 });
      // The others lie flat while one is carried over them.
      amount.to(0, { response: 0.3 });
      later();
    };
    const grip = { x: 0 };
    const timer = finger && latest.current.onReorder ? setTimeout(() => calm && pick(), HOLD_MS) : undefined;

    const stop = followPress(event, (moved) => {
      Object.assign(now, { x: moved.clientX, y: moved.clientY });
      speed.x.add(moved.timeStamp, moved.clientX);
      speed.y.add(moved.timeStamp, moved.clientY);
      const gone = Math.hypot(now.x - from.x, now.y - from.y);
      if (gone > SLOP) calm = false;
      if (!held && !finger && gone > 6) pick();
      if (held) {
        const [main, cross] = upright ? [now.y - from.y, now.x - from.x] : [now.x - from.x, now.y - from.y];
        held.x = grip.x + main;
        held.y = cross;
        // With more of it than there's room for, it slides along under what's carried.
        if (long) along(at(moved));
        sort();
        return later();
      }
      if (!finger) return;
      const beyond = upright ? Math.max(shelf[0] - now.x, now.x - shelf[1]) : Math.max(shelf[0] - now.y, now.y - shelf[1]);
      if (beyond > AWAY) return leave();
      if (!inside) enter(at(moved));
      along(at(moved));
      if (hot !== passed && hot) {
        if (passed) tell(hot);
        passed = hot;
      }
    }, (up) => {
      clearTimeout(timer);
      stop();
      pressing = null;
      letGo();
      if (finger) touched = performance.now();
      if (held) return drop(up, { x: speed.x.velocity(), y: speed.y.velocity() });
      if (!finger) return void (over(up) || leave());
      // Where it was let go is what counts, not the last place that was drawn.
      if (inside && up.type === "pointerup") {
        draw();
        hot?.body.click();
      }
      leave();
    });
    pressing = () => {
      clearTimeout(timer);
      stop();
      letGo();
    };
  });

  /** How far from its place it's drawn. */
  const shiftOf = (cell: Cell | null) => Number(cell?.drawn.split(" ")[0]) || 0;
  const over = (event: PointerEvent) => {
    const element = beneath(event.clientX, event.clientY);
    return Boolean(element && body.contains(element));
  };
  const tell = (cell: Cell) => {
    const item = latest.current.items.find((each) => each !== "line" && idOf(each) === cell.id);
    if (item && item !== "line") latest.current.onDetent?.(item);
  };

  /** What's carried goes in where it's over, and the others make room. */
  function sort() {
    const { cell, order, x } = held!;
    const slots = [...order].map((each) => each.middle).sort((a, b) => a - b);
    const over = cell.middle + x - (long ? begins : 0);
    const to = slots.reduce((best, slot, index) => (Math.abs(slot - over) < Math.abs(slots[best] - over) ? index : best), 0);
    if (order[to] === cell) return;
    held!.order = order.filter((each) => each !== cell).toSpliced(to, 0, cell);
    held!.order.forEach((each, index) => each !== cell && each.slide.to(slots[index] - each.middle, { response: 0.3, damping: 1 - 0.12 * lively }));
    tell(cell);
  }

  /** The items with some of one stretch in another order. */
  const reordered = (order: Cell[]) => {
    const { items } = latest.current;
    const next = order.map((cell) => items.find((item) => item !== "line" && idOf(item) === cell.id)!);
    const moving = new Set<DockItem | "line">(next);
    return items.map((item) => (item !== "line" && moving.has(item) ? next.shift()! : item));
  };

  function drop(up: PointerEvent, speed: { x: number; y: number }) {
    const { cell, order, slid, size } = held!;
    const y = held!.y + owed[1].value;
    const slots = [...order].map((each) => each.middle).sort((a, b) => a - b);
    held = null;
    landing = cell;
    clearTimeout(waiting);
    if (drift.velocity) drift.jump(drift.value);
    cell.item.removeAttribute("data-held");
    if (up.pointerType !== "touch") swallowClick();
    const [main, cross] = upright ? [speed.y, speed.x] : [speed.x, speed.y];
    const flung = { response: 0.34, damping: 0.86 };
    together(() => {
      cell.slide.jump(slid);
      lift.jump(y);
      grown.jump(bulk.value / size - 1);
    });
    // Longer than its room, it stays with the part that's seen now.
    settle(begins);
    cell.slide.to(slots[order.indexOf(cell)] - cell.middle, { ...flung, velocity: main });
    lift.to(0, { ...flung, velocity: cross });
    grown.to(0, { response: 0.3 });
    inside = false;
    if (up.pointerType !== "touch" && over(up)) enter(at(up));
    later();
    if (cells.filter((each) => order.includes(each)).some((each, index) => each !== order[index])) flushSync(() => latest.current.onReorder?.(reordered(order)));
    // It's where the app has put it, or on its way back.
    for (const each of cells) if (each.slide.target !== 0) each.slide.to(0, flung);
  }

  return {
    reordered,
    cells: () => cells,
    show,
    /** After React has changed what's there: what stood somewhere else goes to its new place from where it was seen. */
    relay(glides: boolean) {
      const before = `${length} ${room}`;
      const seen = new Map(cells.map((cell) => [cell.item, start + cell.middle]));
      const was = rim.map((end) => start + end);
      measure();
      // Told of the size it was given a moment ago, it has nothing to do.
      if (!glides && before === `${length} ${room}`) return;
      const instant = !glides || still();
      const shift = (spring: LiveSpring, by: number) => {
        if (instant) return spring.jump(0);
        const { velocity } = spring;
        if (Math.abs(by) < 0.5) return;
        spring.jump(spring.value + by);
        spring.to(0, { velocity, response: 0.34 });
      };
      together(() => {
        for (const cell of cells) {
          const stood = seen.get(cell.item);
          if (stood !== undefined) shift(cell.slide, stood - start - cell.middle);
          else if (seen.size && !instant && !cell.line) cell.body.firstElementChild?.animate([{ scale: 0, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 320, easing: "cubic-bezier(0.34, 1.4, 0.64, 1)" });
        }
        rim.forEach((end, index) => shift(edges[index], was[index] - start - end));
      });
      draw();
    },
    stop() {
      listening.abort();
      pressing?.();
      cancelAnimationFrame(asked);
      clearTimeout(waiting);
      for (const spring of [amount, steer, drift, lag, ride, lift, grown, bulk, ...owed, ...edges, ...cells.map((cell) => cell.slide)]) spring.stop();
      rest(true);
      root.style.removeProperty("--stands");
      root.removeAttribute("data-ready");
    },
  };
}

/** Up as if it had been thrown, and down as things fall. Told to stop, it lands first. */
function hops(element: HTMLElement, side: DockProps["side"]) {
  const mirrored = getComputedStyle(element).direction === "rtl";
  const to = side === "bottom" ? "0 -46%" : (side === "start") !== mirrored ? "46% 0" : "-46% 0";
  const flat = side === "bottom" ? "1.05 .93" : ".93 1.05";
  const hop = element.animate([{ translate: "0 0", scale: flat, easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" }, { scale: "1 1", offset: 0.14 }, { translate: to, scale: "1 1", offset: 0.5, easing: "cubic-bezier(0.6, 0, 0.8, 0.3)" }, { translate: "0 0", scale: "1 1", offset: 0.92, easing: "ease-out" }, { translate: "0 0", scale: flat }], { duration: 620, iterations: 3 });
  return () => hop.effect?.updateTiming({ iterations: Math.min(3, Math.ceil(Number(hop.currentTime ?? 0) / 620)) });
}

type FaceProps = { item: DockItem; current: boolean; side: DockProps["side"]; go: (place: Place) => void; keys?: string };

function DockCell({ item, current, side, go, keys }: FaceProps) {
  const hop = useRef<HTMLSpanElement>(null);
  const { asking = false } = item;
  useEffect(() => {
    if (!asking || !hop.current || prefersReducedMotion()) return;
    return hops(hop.current, side);
  }, [asking, side]);
  return (
    <li className="bisel-dock-item" data-id={idOf(item)}>
      <PlaceLink place={item} current={current} go={go} aria-keyshortcuts={keys} className="bisel-dock-place">
        <span ref={hop} className="bisel-dock-body">
          <span aria-hidden className="bisel-dock-icon">{item.icon}</span>
          <PlaceBadge>{item.badge}</PlaceBadge>
        </span>
        <span className="sr-only">{item.label}</span>
        <PlaceNews>{item.badge}</PlaceNews>
      </PlaceLink>
      <span aria-hidden className="bisel-dock-mark" data-open={item.open || undefined} data-asking={asking || undefined} data-current={current || undefined} />
      <span aria-hidden className="bisel-dock-label">{item.label}</span>
    </li>
  );
}

const dockWords = { putDown: say.putDown };

/**
 * Icons on a shelf that swell under the pointer. They're one band, thicker
 * where the hand is: what you point at stays where it is, and the rest makes
 * room. A finger slides along it and opens what it's let go on.
 */
export function Dock({ label, items, value, defaultValue, onValueChange, magnify = 0.6, shelf = "solid", side = "bottom", size = 48, contained = false, onReorder, onDetent, className, style, ref, onKeyDown, ...props }: DockProps) {
  const t = useWords(dockWords);
  const root = useRef<HTMLElement>(null);
  const engine = useRef<ReturnType<typeof machine> | null>(null);
  const [current, go] = usePlaces({ value, defaultValue, onValueChange });
  const [said, setSaid] = useState("");
  const latest = useRef<Latest>({ items, magnify, onReorder, onDetent, current });
  useIsomorphicLayoutEffect(() => {
    latest.current = { items, magnify, onReorder, onDetent, current };
  });
  // At the side of a screen nothing can stand on a ledge.
  const stands = shelf === "ledge" && side !== "bottom" ? "solid" : shelf;
  useIsomorphicLayoutEffect(() => {
    const element = root.current!;
    const made = machine(element, latest);
    engine.current = made;
    // The first size it's told of is the one it has just measured.
    let first = true;
    const stop = onSize([element, element.firstElementChild!], () => {
      if (first) return void (first = false);
      return () => made.relay(false);
    });
    return () => {
      engine.current = null;
      stop();
      made.stop();
    };
  }, [side, stands]);
  const order = items.map((item) => (item === "line" ? "" : idOf(item))).join("\n");
  const before = useRef<string | null>(null);
  useIsomorphicLayoutEffect(() => {
    // The first time it has only just been measured.
    if (before.current !== null) engine.current?.relay(before.current !== order);
    before.current = order;
  }, [order, magnify, size]);
  useIsomorphicLayoutEffect(() => engine.current?.show(current), [current]);
  useBottomBar(root, "--bisel-nav-space", side === "bottom" && !contained);

  /** With the keyboard, one place along in its own stretch. */
  const shift = (id: string, by: number) => {
    const made = engine.current;
    const cell = made?.cells().find((each) => each.id === id);
    if (!made || !cell || !onReorder) return;
    const part = made.cells().filter((each) => each.part === cell.part && !each.line);
    const to = part.indexOf(cell) + by;
    if (to < 0 || to >= part.length) return;
    flushSync(() => onReorder(made.reordered(part.filter((each) => each !== cell).toSpliced(to, 0, cell))));
    cell.body.focus();
    const item = items.find((each) => each !== "line" && idOf(each) === id) as DockItem;
    setSaid(t.putDown(item.label, to + 1, part.length));
  };

  const lines = items.filter((item) => item === "line").length;
  const vars = { "--units": items.length - lines, "--lines": lines, "--dock-size": `${size}px`, "--most": 1 + 1.25 * magnify, ...style } as CSSProperties;
  const halves = (["low", "high"] as const).map((end) => <span key={end} data-end={end} className="bisel-dock-half"><span className="bisel-dock-face">{stands !== "solid" && <span className="bisel-dock-glint" />}</span></span>);
  return (
    <nav
      {...props}
      ref={useMergedRefs(root, ref)}
      aria-label={label}
      data-side={side}
      data-shelf={stands}
      data-contained={contained || undefined}
      data-sorts={onReorder ? "" : undefined}
      style={vars}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        const at = (event.target as Element).closest<HTMLElement>(".bisel-dock-place");
        if (event.defaultPrevented || !at || !root.current) return;
        const places = [...root.current.querySelectorAll<HTMLElement>(".bisel-dock-place")];
        const next = rove(event.key, places.indexOf(at), places.length, root.current);
        if (next === null) return;
        event.preventDefault();
        if (event.altKey && /^Arrow/.test(event.key)) shift(at.parentElement!.dataset.id!, Math.sign(next - places.indexOf(at)) * (Math.abs(next - places.indexOf(at)) > 1 ? -1 : 1));
        else places[next].focus();
      }}
      className={cn("bisel-dock", className)}
    >
      <div className="bisel-dock-stand">
        {stands === "glass" && <span aria-hidden className="bisel-dock-lens" />}
        {stands === "ledge" ? (
          <>
            <span aria-hidden className="bisel-dock-plane">
              {halves}
              <span className="bisel-dock-shades">{items.map((item, index) => (item === "line" ? <span key={`line ${index}`} data-line="" className="bisel-dock-shade" /> : <span key={idOf(item)} className="bisel-dock-shade" />))}</span>
            </span>
            <span aria-hidden className="bisel-dock-lip">{halves}</span>
          </>
        ) : (
          <span aria-hidden className="bisel-dock-shelf">{halves}</span>
        )}
        <ul>
          {items.map((item, index) => (item === "line" ? <li key={`line ${index}`} aria-hidden data-line="" className="bisel-dock-item"><span className="bisel-dock-line" /></li> : <DockCell key={idOf(item)} item={item} current={current === idOf(item)} side={side} go={go} keys={onReorder ? (side === "bottom" ? "Alt+ArrowLeft Alt+ArrowRight" : "Alt+ArrowUp Alt+ArrowDown") : undefined} />))}
        </ul>
      </div>
      <span role="status" className="sr-only">{said}</span>
    </nav>
  );
}

export type DockTileProps = ComponentProps<"span"> & {
  /** What it's made of. In colour, it's the main colour turned round the wheel. */
  paint?: "color" | "paper" | "ink";
  /** How far round the wheel from the main colour, in degrees. */
  turn?: number;
  children?: ReactNode;
};

/** A body for an icon, for a Dock or wherever an app has a face: a small machined tile. Its colours are the theme's, so a row of them is a family. */
export function DockTile({ paint = "color", turn = 0, className, style, ...props }: DockTileProps) {
  return <span data-paint={paint} className={cn("bisel-dock-tile", className)} style={{ "--turn": turn, ...style } as CSSProperties} {...props} />;
}
