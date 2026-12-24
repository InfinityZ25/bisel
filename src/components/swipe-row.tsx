"use client";

import { MoreHorizontal } from "lucide-react";
import { useEffect, useRef, useState, type ComponentProps, type PointerEvent, type ReactNode } from "react";

import { swallowClick } from "../lib/click.js";
import { cn } from "../lib/cn.js";
import { holdCursor } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { useMergedRefs } from "../lib/refs.js";
import { createSpring, project, rubberband, velocityTracker, type LiveSpring } from "../lib/spring.js";

import type { Tone } from "./badge.js";
import { IconButton } from "./button.js";
import { Menu, MenuItem } from "./menu.js";
import { useBisel } from "./provider.js";

export type SwipeAction = {
  label: string;
  icon: ReactNode;
  tone?: Tone;
  onSelect: () => void;
  /** The row leaves with it, as when it's archived or deleted: a long swipe carries it all the way instead of letting it come back. */
  away?: boolean;
};

export type SwipeRowProps = Omit<ComponentProps<"div">, "children"> & {
  /** What the row is, for its menu. */
  name: string;
  /** Behind its end. The first is at the edge, and a long swipe does it. */
  actions?: SwipeAction[];
  /** Behind its start, the first at the edge again. */
  startActions?: SwipeAction[];
  children: ReactNode;
};

type Side = "start" | "end";

/** A button behind the row, the space around it, and how far past them all a long swipe is. */
const WIDTH = 64;
const GAP = 6;
const PAST = 56;

const reach = (count: number) => (count ? count * (WIDTH + GAP) + GAP : 0);

const inks: Record<Tone, string> = {
  neutral: "text-ink-2 data-armed:text-surface data-armed:[--raised-edge:var(--bisel-ink)] data-armed:[--raised-fill:var(--bisel-ink-2)]",
  accent: "text-accent-ink data-armed:text-on-accent",
  highlight: "text-highlight-ink data-armed:text-surface data-armed:[--raised-edge:var(--bisel-highlight-ink)] data-armed:[--raised-fill:var(--bisel-highlight-ink)]",
  good: "text-good data-armed:text-surface data-armed:[--raised-edge:var(--bisel-good)] data-armed:[--raised-fill:var(--bisel-good)]",
  warn: "text-warn data-armed:text-surface data-armed:[--raised-edge:var(--bisel-warn)] data-armed:[--raised-fill:var(--bisel-warn)]",
  bad: "text-bad data-armed:text-on-accent data-armed:[--raised-edge:var(--bisel-bad-fill)] data-armed:[--raised-fill:var(--bisel-bad-fill)]",
};

/** Closes the row that's open. There's never more than one. */
let closeOpen: (() => void) | null = null;

/**
 * A row with things to do behind it. Slide it aside and they're there; slide it
 * a long way and the first is done. They're in its menu too, on its button or a
 * right click, so nobody has to find the gesture. One row is open at a time.
 */
export function SwipeRow({ name, actions = [], startActions = [], className, children, ref, ...props }: SwipeRowProps) {
  const { t } = useBisel();
  const root = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<Side | null>(null);
  const latest = useRef({ end: actions, start: startActions });
  useIsomorphicLayoutEffect(() => {
    latest.current = { end: actions, start: startActions };
  });

  const slide = useRef<LiveSpring>(null!);
  /** From 0 to 1, how far the first action has spread over the others. */
  const spread = useRef<LiveSpring>(null!);
  const drag = useRef<{ follow: () => void; stop: () => void } | null>(null);
  /** What's being done, once the row has gone. */
  const leaving = useRef<SwipeAction | null>(null);
  const mirrored = () => getComputedStyle(root.current!).direction === "rtl";
  const sideOf = (x: number): Side => (x < 0 === mirrored() ? "start" : "end");
  /** Which way a side opens: the row goes the other way. */
  const wayOf = (side: Side) => ((side === "end") === mirrored() ? 1 : -1);

  const draw = () => {
    const row = root.current;
    if (!row || !face.current) return;
    const x = slide.current.value;
    const moved = Math.abs(x);
    const side = sideOf(x);
    face.current.style.translate = `${x}px 0`;
    row.toggleAttribute("data-moved", moved > 0.5);
    row.style.setProperty("--round", `${Math.min(14, moved / 2)}px`);
    for (const group of row.querySelectorAll<HTMLElement>("[data-behind]")) {
      const here = group.dataset.behind === side && moved > 0.5;
      group.style.visibility = here ? "visible" : "hidden";
      if (!here) continue;
      const buttons = [...group.children] as HTMLElement[];
      const further = Math.max(0, moved - reach(buttons.length));
      buttons.forEach((button, index) => {
        // Each comes up as the row uncovers it, never cut by the row's edge.
        const place = GAP + index * (WIDTH + GAP);
        button.style.scale = String(Math.max(0, Math.min(1, (moved - place - GAP) / WIDTH)));
        if (index) {
          button.style.translate = `${wayOf(side) * further}px 0`;
          button.style.opacity = String(1 - spread.current.value);
        } else button.style.width = `${WIDTH + further + (moved - 2 * GAP - WIDTH - further) * spread.current.value}px`;
      });
    }
    const done = leaving.current;
    if (done && moved >= row.offsetWidth - 1) {
      leaving.current = null;
      done.onSelect();
      // Still here two frames on, it wasn't taken away: it comes back.
      requestAnimationFrame(() => requestAnimationFrame(() => root.current && close()));
    }
  };
  useIsomorphicLayoutEffect(() => {
    slide.current = createSpring(0, draw, 0.3);
    spread.current = createSpring(0, () => (drag.current ? drag.current.follow() : draw()), 0.002);
    return () => {
      drag.current?.stop();
      slide.current.stop();
      spread.current.stop();
      if (closeOpen === close) closeOpen = null;
    };
  }, []);

  const arm = (side: Side, on: boolean) => {
    const first = root.current?.querySelector<HTMLElement>(`[data-behind="${side}"] > :first-child`);
    if (!first || first.hasAttribute("data-armed") === on) return;
    first.toggleAttribute("data-armed", on);
    spread.current.to(on ? 1 : 0, { response: 0.26 });
  };
  const [close] = useState(() => (velocity?: number) => {
    setOpen(null);
    if (closeOpen === close) closeOpen = null;
    arm("start", false);
    arm("end", false);
    slide.current.to(0, { response: 0.34, velocity });
  });
  const settle = (side: Side, velocity: number) => {
    setOpen(side);
    closeOpen = close;
    slide.current.to(wayOf(side) * reach(latest.current[side].length), { response: 0.32, velocity });
  };
  /** The first action, by a long swipe or a press: the row is carried off if it's leaving, and comes back if it isn't. */
  const act = (side: Side, action: SwipeAction, velocity?: number) => {
    if (!action.away) {
      close(velocity);
      return action.onSelect();
    }
    setOpen(null);
    if (closeOpen === close) closeOpen = null;
    leaving.current = action;
    arm(side, true);
    slide.current.to(wayOf(side) * root.current!.offsetWidth, { response: 0.3, velocity });
  };

  useEffect(() => {
    if (!open) return;
    const outside = (event: globalThis.PointerEvent) => !root.current?.contains(event.target as Node) && close();
    const onKeyDown = (event: KeyboardEvent) => event.key === "Escape" && close();
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, close]);

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || !event.isPrimary || drag.current || leaving.current || (event.target as Element).closest("input, select, textarea, [popover]")) return;
    const row = root.current!;
    const width = row.offsetWidth;
    const wasOpen = open;
    const start = { x: event.clientX, y: event.clientY };
    let base = slide.current.value;
    let pointer = start.x;
    let caught = false;
    let letGoCursor = () => {};
    const speed = velocityTracker();
    const long = (side: Side) => Math.min(width * 0.85, Math.max(width * 0.55, reach(latest.current[side].length) + PAST));

    /** How far it's drawn past the last of them, for a hand that far past. It holds back until it's far enough to act; then it comes to the hand. */
    const give = (past: number, count: number) => {
      const held = rubberband(past, width * 0.5, count ? 0.5 : 0.25);
      return count ? held + (past - held) * spread.current.value : held;
    };
    /** The other way round: where the hand would be, for it to be drawn there. */
    const handAt = (x: number) => {
      const count = latest.current[sideOf(x)].length;
      const past = Math.abs(x) - reach(count);
      if (past <= 0) return x;
      let [low, high] = [past, width * 8];
      for (let step = 0; step < 24; step += 1) {
        const middle = (low + high) / 2;
        if (give(middle, count) < past) low = middle;
        else high = middle;
      }
      return Math.sign(x) * (reach(count) + low);
    };
    const follow = () => {
      const raw = base + pointer - start.x;
      const side = sideOf(raw);
      const count = latest.current[side].length;
      const pulled = Math.abs(raw);
      const past = Math.max(0, pulled - reach(count));
      const first = row.querySelector(`[data-behind="${side}"] > :first-child`);
      if (count) arm(side, pulled > long(side) - (first?.hasAttribute("data-armed") ? 24 : 0));
      arm(side === "end" ? "start" : "end", false);
      slide.current.jump(Math.sign(raw) * (pulled - past + give(past, count)));
    };
    const take = (at: number) => {
      caught = true;
      start.x = pointer = at;
      base = handAt(slide.current.value);
      if (closeOpen && closeOpen !== close) closeOpen();
      closeOpen = close;
      drag.current = { follow, stop };
      letGoCursor = holdCursor("grabbing");
    };
    const stop = () => {
      letGoCursor();
      drag.current = null;
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointercancel", onCancel);
    };
    const onMove = (moved: globalThis.PointerEvent) => {
      if (moved.pointerId !== event.pointerId) return;
      if (!caught) {
        const [x, y] = [Math.abs(moved.clientX - start.x), Math.abs(moved.clientY - start.y)];
        if (y > 8 && y > x) return stop();
        if (x < 6 || x < y) return;
        // A finger has been held back by the browser for a moment; a mouse takes it from where it began to move.
        take(event.pointerType === "touch" ? moved.clientX : start.x + Math.sign(moved.clientX - start.x) * 6);
      }
      pointer = moved.clientX;
      speed.add(moved.timeStamp, moved.clientX);
      follow();
    };
    const onUp = (up: globalThis.PointerEvent) => {
      if (up.pointerId !== event.pointerId) return;
      stop();
      if (!caught) {
        // A press on a row that's open only puts it back.
        if (wasOpen) {
          swallowClick();
          close();
        }
        return;
      }
      swallowClick();
      speed.add(up.timeStamp, up.clientX);
      const velocity = speed.velocity();
      const x = slide.current.value;
      const side = sideOf(x);
      const [first] = latest.current[side];
      if (first && row.querySelector(`[data-behind="${side}"] > [data-armed]`)) return act(side, first, velocity);
      const heading = (x + project(velocity, 0.99)) * wayOf(side);
      if (first && heading > reach(latest.current[side].length) / 2) settle(side, velocity);
      else close(velocity);
    };
    const onCancel = (cancelled: globalThis.PointerEvent) => {
      if (cancelled.pointerId !== event.pointerId) return;
      stop();
      if (caught || wasOpen) close();
    };
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onCancel);
    // Still on its way somewhere, it's caught there and then.
    if (slide.current.velocity !== 0) {
      take(event.clientX);
      slide.current.jump(slide.current.value);
    }
  };

  const behind = (side: Side, list: SwipeAction[]) =>
    list.length > 0 && (
      <div data-behind={side} inert={open !== side} className="invisible absolute inset-0 bg-well shadow-well">
        {list.map((action, index) => (
          <button
            key={action.label}
            type="button"
            onClick={() => {
              if (index === 0) return act(side, action);
              close();
              action.onSelect();
            }}
            style={{ [side === "end" ? "insetInlineEnd" : "insetInlineStart"]: GAP + index * (WIDTH + GAP), width: WIDTH }}
            className={cn(
              "bisel-swipe-action focus-ring-inset raised absolute inset-y-1.5 flex cursor-pointer flex-col items-center justify-center gap-0.5 overflow-hidden rounded-item text-micro font-medium select-none data-armed:raised-fill",
              index === 0 && "z-1",
              side === "end" ? "origin-right rtl:origin-left" : "origin-left rtl:origin-right",
              inks[action.tone ?? "neutral"],
            )}
          >
            <span aria-hidden className="bisel-swipe-icon [&_svg]:size-4.5">{action.icon}</span>
            <span className="max-w-full truncate px-1">{action.label}</span>
          </button>
        ))}
      </div>
    );

  const all = [...startActions, ...actions];
  return (
    <div ref={useMergedRefs(root, ref)} className={cn("bisel-swipe relative min-w-0 overflow-clip", className)} {...props}>
      {behind("start", startActions)}
      {behind("end", actions)}
      <div ref={face} onPointerDown={onPointerDown} onDragStart={(event) => event.preventDefault()} className="bisel-swipe-face relative flex min-h-15 touch-pan-y items-center gap-2 bg-surface ps-4 pe-2">
        <div className="min-w-0 flex-1 py-2.5">{children}</div>
        {all.length > 0 && (
          <Menu label={`${t.actions}: ${name}`} area={() => face.current} trigger={<IconButton size="sm" tip={false} label={`${t.actions}: ${name}`}><MoreHorizontal aria-hidden /></IconButton>}>
            {all.map((action) => <MenuItem key={action.label} icon={action.icon} tone={action.tone === "bad" ? "bad" : "default"} onSelect={action.onSelect}>{action.label}</MenuItem>)}
          </Menu>
        )}
      </div>
    </div>
  );
}
