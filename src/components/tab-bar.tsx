"use client";

import { useEffect, useRef, type ComponentProps, type CSSProperties, type ReactElement, type ReactNode, type RefObject } from "react";

import { useBottomBar } from "../lib/bottom.js";
import { swallowClick } from "../lib/click.js";
import { cn } from "../lib/cn.js";
import { still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { createFlow, dropPath } from "../lib/flow.js";
import { useMergedRefs } from "../lib/refs.js";
import { followPress } from "../lib/press.js";
import { onSize } from "../lib/size.js";
import { velocityTracker } from "../lib/spring.js";

import { PlaceBadge, PlaceIcon, PlaceLink, PlaceNews, placeId, usePlaces, type Place, type WhereProps } from "./place.js";
import { rove } from "./thumb.js";

export type TabBarProps = Omit<ComponentProps<"nav">, "children" | "defaultValue"> &
  WhereProps & {
    /** Three to five of them. More than that belong behind one that says so. */
    places: Place[];
    /** What it's made of. "bar" goes from edge to edge, with a lamp that slides under the place you're in. "float" is glass above the page, and the selection a drop inside it. In "notch" the bar is cut, and the cut travels with the icon it lifts out. "blocks" are printed keys, and the one you're in stays down. */
    variant?: "bar" | "float" | "notch" | "blocks";
    /** Something to do, not somewhere to go. It stands in the middle. */
    action?: { label: string; icon: ReactNode; onSelect: () => void };
    /** What an icon does when it's chosen: it fills from below, draws itself again, or neither. */
    icons?: "fill" | "draw" | "still";
    /** Goes out of the way while the page is read, and comes back at the first scroll up. */
    hides?: boolean;
    /** At the bottom of the nearest positioned element, not of the window. */
    contained?: boolean;
    /** Puts something round a place's link, or in its stead: a Menu that it opens, say. */
    wrap?: (link: ReactElement, place: Place) => ReactNode;
    /** Another place has come under the finger: for a tick. */
    onDetent?: (place: Place) => void;
    className?: string;
  };

/** Further than this and a finger is sliding, not pressing. */
const SLOP = 8;
/** What was let go on has this long to become the place you're in. */
const PATIENCE = 500;

type Cell = {
  element: HTMLElement;
  /** The same one, in the colours of what passes over it. */
  copy: HTMLElement | null;
  /** What gets out of the way of the cut, and the badge that what's lifted out of it has in its stead. */
  icon: HTMLElement | null;
  badge: HTMLElement | null;
  id?: string;
  from: number;
  to: number;
  middle: number;
  /** How far from there it was when the words changed places. Of a printed key, which has two edges to be seen, how much wider. */
  off: number;
};
type Latest = { variant: NonNullable<TabBarProps["variant"]>; current: string | undefined; passed: (id: string) => void };

/** What travels from place to place. React draws where it starts, and from there on this has it. */
function runner(root: HTMLElement, latest: RefObject<Latest>) {
  const row = root.querySelector("ul")!;
  const piece = (name: string) => root.querySelector<HTMLElement>(`.bisel-tabbar-${name}`);
  const [lamp, beam, over, inner, strip, ball, glow] = ["lamp", "beam", "over", "over > .bisel-tabbar-row", "strip", "ball", "glow"].map(piece);
  let cells: Cell[] = [];
  let height = 0;
  let inset = 0;
  let round = 0;
  let lively = 0;
  let sliding = false;
  let aimed: Cell | null = null;
  let hand = 0;

  const flow = createFlow(draw);
  /** From where it was to where the finger is. */
  const lag = flow.spring();
  /** How far a finger pulls it out of shape. */
  const pull = flow.spring();
  /** Where only one has room for its word the others move over for it: how much of that is still to do. */
  const shift = flow.spring(0.004);

  const places = () => cells.filter((cell) => cell.id !== undefined);
  const chosen = () => cells.find((cell) => cell.id !== undefined && cell.id === latest.current.current) ?? null;
  const put = (element: HTMLElement | null, to: string) => element && (element.style.transform = to);

  /** Drawn that far off, or that much wider. */
  function make({ element, copy, from, to }: Cell, off: number) {
    if (latest.current.variant === "blocks") return void (element.style.flex = off ? `0 0 ${to - from + off}px` : "");
    for (const each of [element, copy]) put(each, off ? `translateX(${off}px)` : "");
  }

  function draw() {
    if (sliding) {
      const [first, last] = [cells[0], cells[cells.length - 1]];
      const at = Math.max(Math.min(first.middle, last.middle), Math.min(Math.max(first.middle, last.middle), hand)) + lag.value;
      const half = (aimed!.to - aimed!.from) / 2;
      flow.put(at - half - Math.max(0, pull.value), at + half - Math.min(0, pull.value));
    }
    const { at, low, high } = flow;
    const speed = sliding ? pull.value * 12 : flow.speed;
    const { variant } = latest.current;
    for (const cell of cells) if (cell.off) make(cell, cell.off * shift.value);
    if (variant === "bar") {
      put(lamp, `translateX(${at}px) scaleX(${1 + Math.min(0.9, Math.abs(speed) / 1800)})`);
      // The light trails what throws it.
      put(beam, `translateX(${at}px) skewX(${Math.max(-26, Math.min(26, speed / 40))}deg)`);
    }
    if (variant === "float" && over) {
      const rest = aimed ? aimed.to - aimed.from : 1;
      const stretch = (Math.max(0, high - low - rest) / (rest * 1.3)) * (speed < 0 ? -1 : 1);
      over.style.clipPath = `path("${dropPath({ low, high, middle: height / 2, half: height / 2 - inset, round, stretch })}")`;
      put(glow, `translateX(${at}px)`);
      // Its light has its shape only at rest.
      if (glow) glow.style.opacity = String(Math.max(0, 1 - 3 * Math.abs(stretch)));
    }
    if (variant === "notch") {
      put(strip, `translateX(${at}px)`);
      // It sinks a little as it goes, and comes up where it's going.
      const dip = Math.min(7, Math.abs(speed) / 160);
      put(ball, `translate(${at}px,${dip}px)`);
      put(inner, `translate(${-at}px,${-dip}px)`);
      for (const { icon, badge, middle } of cells) {
        const near = Math.max(0, 1 - Math.abs(at - middle) / 44);
        // It's with the icon it belongs to, on the bar and on the ball.
        put(badge, `translateX(${middle - at}px)`);
        if (badge) badge.style.opacity = String(Math.max(0, Math.min(1, near * 2 - 0.7)));
        if (!icon) continue;
        icon.style.transform = near ? `translateY(${near * 14}px) scale(${1 - near * 0.4})` : "";
        icon.style.opacity = near ? String(Math.max(0, 1 - near * 1.6)) : "";
      }
    }
  }

  function measure() {
    const outer = row.getBoundingClientRect();
    const zoom = outer.width / row.offsetWidth || 1;
    height = outer.height / zoom;
    lively = Number(getComputedStyle(root).getPropertyValue("--bisel-lively")) || 0;
    const copies = root.querySelectorAll<HTMLElement>(".bisel-tabbar-over .bisel-tabbar-cell");
    const badges = root.querySelectorAll<HTMLElement>(".bisel-tabbar-carried");
    let counted = 0;
    cells = [...row.children].map((each, index) => {
      const element = each as HTMLElement;
      const at = each.getBoundingClientRect();
      const { id } = element.dataset;
      const [from, to] = [(at.left - outer.left) / zoom, (at.right - outer.left) / zoom];
      return { element, copy: copies[index] ?? null, icon: each.querySelector<HTMLElement>(id === undefined ? ".bisel-tabbar-place" : ".bisel-tabbar-key"), badge: id === undefined ? null : (badges[counted++] ?? null), id, from, to, middle: (from + to) / 2, off: 0 };
    });
    if (over) [inset, round] = [parseFloat(getComputedStyle(over).getPropertyValue("--inset")) || 0, parseFloat(getComputedStyle(over).borderRadius) || 0];
  }

  /** React does this too, once the place has changed. Under a finger it's a moment earlier. */
  const light = (at: Cell | null) => cells.forEach((cell) => cell.element.toggleAttribute("data-on", cell === at));

  /** On its way to a place, or there at once. */
  function go(to: Cell | null, instant: boolean, speed?: number) {
    aimed = to;
    light(to);
    root.toggleAttribute("data-nowhere", !to);
    if (!to) return;
    if (instant) {
      flow.put(to.from, to.to);
      return draw();
    }
    flow.to(to.from, to.to, { lively, velocity: speed, trails: latest.current.variant === "float" });
  }
  /** What's under the drop at rest, for its light. */
  const lit = () => glow && aimed && (glow.style.width = `${aimed.to - aimed.from}px`);
  /** The words have changed places, and there's another width for everything. It goes there from how it's drawn. */
  function move(instant: boolean) {
    const printed = latest.current.variant === "blocks";
    const size = (cell: Cell) => (printed ? cell.to - cell.from : cell.middle);
    const was = new Map(cells.map((cell) => [cell.element, size(cell) + cell.off * shift.value]));
    for (const cell of cells) if (cell.off) make(cell, 0);
    measure();
    if (!instant) for (const cell of cells) cell.off = (was.get(cell.element) ?? size(cell)) - size(cell);
    if (cells.every((cell) => Math.abs(cell.off) < 0.5 && !(cell.off = 0))) return;
    shift.jump(1);
    shift.to(0, { response: 0.26 });
  }

  const listening = new AbortController();
  let release: (() => void) | null = null;
  let waiting: ReturnType<typeof setTimeout> | undefined;

  row.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" || release || !cells.length) return;
    const start = event.clientX;
    const speed = velocityTracker();
    let calm: ReturnType<typeof setTimeout> | undefined;
    const left = row.getBoundingClientRect().left;
    const nearest = () => places().reduce((best, cell) => (Math.abs(cell.middle - hand) < Math.abs(best.middle - hand) ? cell : best));
    const done = () => {
      clearTimeout(calm);
      release?.();
      release = null;
      sliding = false;
    };
    const stop = followPress(event, (moved) => {
      hand = moved.clientX - left;
      speed.add(moved.timeStamp, moved.clientX);
      if (!sliding) {
        if (Math.abs(moved.clientX - start) < SLOP) return;
        clearTimeout(waiting);
        sliding = true;
        root.removeAttribute("data-at-once");
        flow.together(() => {
          lag.jump(aimed ? flow.at - hand : 0);
          pull.jump(0);
        });
        lag.to(0, { response: 0.16 });
      }
      const now = nearest();
      if (now !== aimed) {
        root.removeAttribute("data-nowhere");
        latest.current.passed(now.id!);
        light((aimed = now));
      }
      pull.to(Math.max(-48, Math.min(48, speed.velocity() * 0.05)), { response: 0.18 });
      clearTimeout(calm);
      calm = setTimeout(() => pull.to(0, { response: 0.3 }), 50);
      flow.ask();
    }, () => {
      const [slid, to] = [sliding, aimed];
      done();
      if (!slid || !to) return;
      go(to, still(), speed.velocity());
      to.element.querySelector<HTMLElement>(".bisel-tabbar-place")?.click();
      // Slid only a little, the browser thinks the first one was pressed.
      swallowClick(80);
      // Let go on a place that didn't take you there, it goes back to where you are.
      waiting = setTimeout(() => go(chosen(), still()), PATIENCE);
    }, () => {
      const slid = sliding;
      done();
      if (slid) go(chosen(), still());
    });
    release = stop;
  }, listening);

  measure();
  go(chosen(), true);
  lit();
  root.setAttribute("data-ready", "");
  return {
    /** The app has gone somewhere else. */
    changed() {
      if (sliding) return;
      const instant = still();
      root.toggleAttribute("data-at-once", instant);
      root.setAttribute("data-went", "");
      move(instant);
      const [was, to] = [aimed, chosen()];
      // A finger has taken it there already, unless its word has only now made room for itself.
      if (!instant && was && to && to.id === was.id && Math.abs(to.from - was.from) + Math.abs(to.to - was.to) < 1) return void (aimed = to);
      clearTimeout(waiting);
      go(to, instant || !aimed);
      lit();
    },
    /** It has another size, or other places in it. */
    resized() {
      move(true);
      if (sliding) return;
      go(chosen(), true);
      lit();
    },
    stop() {
      listening.abort();
      release?.();
      clearTimeout(waiting);
      for (const spring of [flow, lag, pull, shift]) spring.stop();
      for (const cell of cells) make(cell, 0);
    },
  };
}

/** Which way the page is being read. Going down the bar isn't needed; going up, the reader's looking for something. */
function useAway(root: RefObject<HTMLElement | null>, on: boolean, contained: boolean) {
  useEffect(() => {
    const element = root.current;
    if (!on || !element) return;
    let known = new WeakMap<EventTarget, number>();
    const away = (yes: boolean) => {
      if (yes) element.removeAttribute("data-at-once");
      element.toggleAttribute("data-away", yes);
    };
    const onScroll = ({ target }: Event) => {
      const scroller = target === document ? document.scrollingElement! : (target as Element);
      // What it's in, going along with all of it, is nothing to a bar that has a page of its own. Nor is a list in a corner of that page.
      if (contained && scroller.contains(element)) return;
      if (target !== document && !(element.parentElement!.contains(scroller) && scroller.clientHeight > element.parentElement!.clientHeight / 2)) return;
      const { scrollTop: top, scrollHeight, clientHeight } = scroller;
      const before = known.get(scroller);
      if (before === undefined) return void known.set(scroller, top);
      // Pulled past its ends, it isn't being read.
      if (top <= 8 || top >= scrollHeight - clientHeight - 1) {
        known.set(scroller, top);
        return top <= 8 ? away(false) : undefined;
      }
      if (Math.abs(top - before) < 10) return;
      known.set(scroller, top);
      away(top > before && !element.contains(document.activeElement));
    };
    const back = () => away(false);
    // From the keyboard it's there at once: the browser would bring it into view by moving the page it's in.
    const focused = () => {
      if (element.hasAttribute("data-away")) element.setAttribute("data-at-once", "");
      back();
    };
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    element.addEventListener("focusin", focused);
    return () => {
      known = new WeakMap();
      document.removeEventListener("scroll", onScroll, true);
      element.removeEventListener("focusin", focused);
      back();
    };
  }, [root, on, contained]);
}

/** How the cut in a bar goes: a circle round what stands in it, and at each side a smaller one that lets the edge down into it. */
function cut(radius: number, up: number, shoulder: number, height: number, spare: number) {
  const reach = radius + shoulder;
  const x = Math.sqrt(reach * reach - (shoulder + up) ** 2);
  const [tx, ty] = [(x * radius) / reach, -up + ((shoulder + up) * radius) / reach];
  const n = (value: number) => value.toFixed(3);
  const line = `M${-spare} 0H${n(-x)}A${shoulder} ${shoulder} 0 0 1 ${n(-tx)} ${n(ty)}A${radius} ${radius} 0 0 0 ${n(tx)} ${n(ty)}A${shoulder} ${shoulder} 0 0 1 ${n(x)} 0H${spare}`;
  return { line, face: `${line}V${height}H${-spare}Z` };
}
/** Drawn a good way past the cut on both sides, where the plain bar takes over from it. */
const NOTCH = cut(31, 3, 13, 120, 150);
/** The light on its edge runs half a pixel further in, all the way round: the same circles, that much larger and smaller. */
const NOTCH_LIGHT = cut(31.5, 3.5, 12.5, 120, 150).line;

/**
 * The places of an app along the bottom of a phone, or of anything. What shows
 * where you are travels: a finger slides it along and lets go on the next.
 */
export function TabBar({ label, places, value, defaultValue, onValueChange, variant = "bar", action, icons = "fill", hides = false, contained = false, wrap = (link) => link, onDetent, className, style, ref, onKeyDown, ...props }: TabBarProps) {
  const root = useRef<HTMLElement>(null);
  const engine = useRef<ReturnType<typeof runner> | null>(null);
  const [current, go] = usePlaces({ value, defaultValue, onValueChange });
  const latest = useRef<Latest>({ variant, current, passed: () => {} });
  useIsomorphicLayoutEffect(() => {
    const passed = (id: string) => onDetent?.(places.find((place) => placeId(place) === id)!);
    latest.current = { variant, current, passed };
  });
  useIsomorphicLayoutEffect(() => engine.current?.changed(), [current]);
  const list = places.map(placeId).join("\n");
  useIsomorphicLayoutEffect(() => {
    const element = root.current!;
    const row = element.querySelector("ul")!;
    /** With words too long for it, only the place you're in says its own. */
    const fit = () => {
      element.removeAttribute("data-tight");
      element.toggleAttribute("data-tight", row.scrollWidth > row.clientWidth + 1);
    };
    fit();
    const made = runner(element, latest);
    engine.current = made;
    let wide = row.clientWidth;
    // What passes over the row is a hair smaller inside where the theme is rounder: that's how a new shape is heard of.
    const over = element.querySelector(".bisel-tabbar-over");
    const stop = onSize(over ? [row, over] : [row], () => {
      const other = row.clientWidth !== wide;
      wide = row.clientWidth;
      return () => {
        if (other) fit();
        made.resized();
      };
    });
    // Letters that come later are another width.
    let gone = false;
    document.fonts?.ready.then(() => {
      if (gone) return;
      fit();
      made.resized();
    });
    return () => {
      gone = true;
      engine.current = null;
      stop();
      made.stop();
      element.removeAttribute("data-ready");
    };
  }, [variant, list, Boolean(action)]);
  useBottomBar(root, "--bisel-nav-space", !contained);
  useAway(root, hides, contained);

  const half = Math.ceil(places.length / 2);
  const before = places.findIndex((place) => placeId(place) === current);
  const at = before < 0 ? 0 : before + (action && before >= half ? 1 : 0);
  const twice = variant === "float" || variant === "notch";
  /** The same row twice in some: once to press, and once in the colours of what passes over it. */
  const row = (copy: boolean) => {
    const cells = places.map((place) => {
      const id = placeId(place);
      const on = id === current;
      const inside = (
        <>
          <span className="bisel-tabbar-key">
            {twice && !copy ? <PlaceIcon place={{ ...place, chosenIcon: undefined }} look="still" /> : <PlaceIcon place={place} look={copy && icons === "fill" ? "solid" : icons} />}
            <PlaceBadge>{place.badge}</PlaceBadge>
          </span>
          <span className="bisel-tabbar-word">{place.label}</span>
          {!copy && <PlaceNews>{place.badge}</PlaceNews>}
        </>
      );
      if (copy) return <span key={id} data-on={on ? "" : undefined} data-says={on ? "" : undefined} className="bisel-tabbar-cell"><span className="bisel-tabbar-place">{inside}</span></span>;
      return <li key={id} data-id={id} data-on={on ? "" : undefined} data-says={on ? "" : undefined} className="bisel-tabbar-cell">{wrap(<PlaceLink place={place} current={on} go={go} className="bisel-tabbar-place">{inside}</PlaceLink>, place)}</li>;
    });
    if (action) {
      const face = <span className="bisel-tabbar-key"><span aria-hidden className="bisel-place-icon">{action.icon}</span></span>;
      cells.splice(half, 0, copy ? <span key="action" data-action="" className="bisel-tabbar-cell"><span className="bisel-tabbar-place" /></span> : <li key="action" data-action="" className="bisel-tabbar-cell"><button type="button" aria-label={action.label} onClick={action.onSelect} className="bisel-tabbar-place">{face}</button></li>);
    }
    return cells;
  };
  return (
    <nav
      {...props}
      ref={useMergedRefs(root, ref)}
      aria-label={label}
      data-variant={variant}
      data-contained={contained || undefined}
      data-nowhere={before < 0 || undefined}
      style={{ "--at": (at + 0.5) / (places.length + (action ? 1 : 0)), "--cells": places.length + (action ? 1 : 0), ...style } as CSSProperties}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        const from = (event.target as Element).closest<HTMLElement>(".bisel-tabbar-place");
        if (event.defaultPrevented || !from || !root.current) return;
        const all = [...root.current.querySelectorAll<HTMLElement>("ul .bisel-tabbar-place")];
        const next = rove(event.key, all.indexOf(from), all.length, root.current);
        if (next === null) return;
        event.preventDefault();
        all[next].focus();
      }}
      className={cn("bisel-tabbar", className)}
    >
      <div className="bisel-tabbar-body">
        <div className="bisel-tabbar-stage">
          {variant === "bar" && <span aria-hidden className="bisel-tabbar-slot"><span className="bisel-tabbar-beam" /><span className="bisel-tabbar-lamp" /></span>}
          {variant === "notch" && (
            <span aria-hidden className="bisel-tabbar-strip">
              <svg width="300">
                <g transform="translate(150 60)">
                  <path d={NOTCH.line} className="bisel-tabbar-rim" />
                  <path d={NOTCH.face} className="bisel-tabbar-face" />
                  <path d={NOTCH_LIGHT} transform="translate(0 .5)" className="bisel-tabbar-edge" />
                </g>
              </svg>
            </span>
          )}
          {variant === "float" && <span aria-hidden className="bisel-tabbar-glow" />}
          <ul className="bisel-tabbar-row">{row(false)}</ul>
          {variant === "float" && <span aria-hidden className="bisel-tabbar-over"><span className="bisel-tabbar-row">{row(true)}</span></span>}
          {variant === "notch" && <span aria-hidden className="bisel-tabbar-ball"><span className="bisel-tabbar-over"><span className="bisel-tabbar-row">{row(true)}</span></span>{places.map((place, index) => <span key={placeId(place)} data-on={index === before ? "" : undefined} className="bisel-tabbar-carried"><PlaceBadge>{place.badge}</PlaceBadge></span>)}</span>}
        </div>
      </div>
    </nav>
  );
}
