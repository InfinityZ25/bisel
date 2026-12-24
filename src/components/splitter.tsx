"use client";

import { Children, Fragment, isValidElement, useEffect, useId, useRef, useState, type ComponentProps, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactElement, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { holdCursor } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { useMergedRefs } from "../lib/refs.js";
import { createSpring, prefersReducedMotion, rubberband, unrubberband, type LiveSpring } from "../lib/spring.js";

import { useBisel } from "./provider.js";

export type SplitterPaneProps = ComponentProps<"div"> & {
  /** Its share of the whole to begin with, out of 100. Those left out divide what remains. */
  defaultSize?: number;
  /** In pixels. Pushed further, it gives a little and comes back. */
  min?: number;
  max?: number;
  /** Pushed to half its least size, it shuts. Its handle stays, to open it again. */
  collapsible?: boolean;
};

export type SplitterProps = Omit<ComponentProps<"div">, "children"> & {
  /** Two or three SplitterPanes. */
  children: ReactNode;
  /** Side by side, or one over the other. Give it a height. */
  direction?: "horizontal" | "vertical";
  /** Remembers the sizes in this browser under this name. */
  name?: string;
  /** The shares, out of 100, once a handle is let go. 0 is shut. */
  onSizesChange?: (sizes: number[]) => void;
  /** What a handle is called. "Resize" when left out. */
  handleLabel?: string;
};

/** How far past a limit a pane gives, at most, and how readily. */
const GIVE = [90, 0.4] as const;
const between = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));
const sum = (values: number[]) => values.reduce((whole, value) => whole + value, 0);

/** One part of a Splitter. What's in it is never drawn again while a handle moves. */
export function SplitterPane({ defaultSize: _size, min: _min, max: _max, collapsible: _collapsible, ...props }: SplitterPaneProps) {
  return <div {...props} />;
}

function shareOut(panes: SplitterPaneProps[]): number[] {
  const given = sum(panes.map((pane) => pane.defaultSize ?? 0));
  const open = panes.filter((pane) => pane.defaultSize === undefined).length;
  const shares = panes.map((pane) => pane.defaultSize ?? Math.max(0, 100 - given) / open);
  const whole = sum(shares) || 1;
  return shares.map((share) => share / whole);
}

/**
 * Panes with a handle between them that follows the pointer exactly. Past its
 * limit a pane gives a little; one that can shut snaps shut, and springs open
 * when the handle comes back. Twice on a handle puts it where it began.
 */
export function Splitter({ direction = "horizontal", name, onSizesChange, handleLabel, className, children, ref, ...props }: SplitterProps) {
  const { t } = useBisel();
  const id = useId();
  const across = direction === "horizontal";
  const elements = Children.toArray(children).filter((child): child is ReactElement<SplitterPaneProps> => isValidElement(child));
  const panes = elements.map((element) => element.props);
  const count = panes.length;
  // This only says how big they are to begin with; after that the handles do.
  const [first, setFirst] = useState(() => shareOut(panes));
  if (first.length !== count) setFirst(shareOut(panes));
  const shares = useRef(first);
  const keys = elements.map((element) => String(element.key));
  const known = useRef(keys);
  const root = useRef<HTMLDivElement>(null);
  const springs = useRef<LiveSpring[]>([]);
  const release = useRef<(() => void) | null>(null);
  const latest = useRef({ panes, onSizesChange });
  useIsomorphicLayoutEffect(() => {
    latest.current = { panes, onSizesChange };
  });

  const parts = (kind: "pane" | "handle") => [...(root.current?.children ?? [])].filter((child): child is HTMLElement => child instanceof HTMLElement && kind in child.dataset);
  /** The room there is for panes, in pixels. */
  const room = () => {
    const element = root.current!;
    return (across ? element.clientWidth : element.clientHeight) - sum(parts("handle").map((handle) => (across ? handle.offsetWidth : handle.offsetHeight)));
  };
  const before = (index: number) => sum(shares.current.slice(0, index));
  /** Where there isn't room for all the least sizes, they're all less by the same share. */
  const squeeze = () => Math.min(1, room() / (sum(latest.current.panes.map((pane) => pane.min ?? 0)) || 1));

  const paint = () => {
    const handles = parts("handle");
    parts("pane").forEach((pane, index) => {
      const share = shares.current[index];
      pane.style.flexGrow = String(share * 100);
      pane.inert = share < 0.0005;
    });
    handles.forEach((handle, index) => {
      const [here, next] = [shares.current[index], shares.current[index + 1]];
      handle.setAttribute("aria-valuenow", String(Math.round(here * 100)));
      handle.toggleAttribute("data-shut", here < 0.0005 || next < 0.0005);
      handle.dataset.edge = before(index + 1) < 0.0005 ? "start" : before(index + 1) > 0.9995 ? "end" : "";
    });
  };
  /** Puts a handle somewhere, in pixels from the start. Only the panes beside it change. */
  const place = (index: number, at: number) => {
    const share = at / room();
    const start = before(index);
    const both = shares.current[index] + shares.current[index + 1];
    const next = [...shares.current];
    next[index] = between(share - start, 0, both);
    next[index + 1] = both - next[index];
    shares.current = next;
    paint();
  };
  const position = (index: number) => before(index + 1) * room();

  /** Where a handle can go, and where the panes beside it shut. */
  const reach = (index: number) => {
    const whole = room();
    const least = squeeze();
    const [start, end] = [before(index) * whole, before(index + 2) * whole];
    const [here, next] = [latest.current.panes[index], latest.current.panes[index + 1]];
    const [mine, its] = [(here.min ?? 0) * least, (next.min ?? 0) * least];
    // Where both can't be had, the one before keeps to its most.
    const low = Math.max(start + mine, Math.min(end - (next.max ?? Infinity), start + (here.max ?? Infinity)));
    const high = Math.max(low, Math.min(end - its, start + (here.max ?? Infinity)));
    return { start, end, low, high, shutsLow: here.collapsible ? start + mine / 2 : -Infinity, shutsHigh: next.collapsible ? end - its / 2 : Infinity };
  };

  /** After the room changes: no pane that's open is under its least size while another can give way. */
  const fit = () => {
    const whole = room();
    if (whole <= 0) return;
    const least = squeeze();
    root.current!.style.setProperty("--fit", String(least));
    const limits = latest.current.panes.map(({ min = 0, max = Infinity }, index) => (shares.current[index] < 0.0005 ? [0, 0] : [min * least, Math.max(max, min * least)]));
    let sizes = shares.current.map((share, index) => between(share * whole, limits[index][0], limits[index][1]));
    for (let round = 0; round < count; round += 1) {
      const over = whole - sum(sizes);
      const able = sizes.map((size, index) => (over > 0 ? size < limits[index][1] : size > limits[index][0]) ? size || 1 : 0);
      if (Math.abs(over) < 0.01 || !sum(able)) break;
      sizes = sizes.map((size, index) => between(size + (over * able[index]) / sum(able), limits[index][0], limits[index][1]));
    }
    shares.current = sizes.map((size) => size / sum(sizes));
    paint();
  };

  const save = () => {
    const sizes = shares.current.map((share) => Math.round(share * 1000) / 10);
    latest.current.onSizesChange?.(sizes);
    if (!name) return;
    try {
      localStorage.setItem(`bisel-splitter-${name}`, JSON.stringify(shares.current));
    } catch {
      // Private windows may refuse storage; the sizes still hold for this page.
    }
  };
  /** Goes there and stays: at once from the keyboard, on a spring otherwise. */
  const settle = (index: number, at: number, still = false) => {
    const spring = springs.current[index];
    if (still) spring.jump(at);
    else spring.to(at, { response: 0.32 });
    const held = shares.current;
    place(index, at);
    save();
    if (!still && !prefersReducedMotion()) {
      shares.current = held;
      paint();
    }
  };

  useIsomorphicLayoutEffect(() => {
    if (shares.current.length !== count) {
      // One that has just come takes its share, and the ones that stay divide the rest as they had it.
      const had = new Map(known.current.map((key, index) => [key, shares.current[index]]));
      const stay = keys.map((key) => had.get(key) ?? 0);
      const rest = sum(first.filter((_, index) => had.has(keys[index])));
      shares.current = first.map((share, index) => (had.has(keys[index]) && sum(stay) ? (stay[index] / sum(stay)) * rest : share));
    }
    known.current = keys;
    if (name) {
      try {
        const kept: unknown = JSON.parse(localStorage.getItem(`bisel-splitter-${name}`) ?? "null");
        if (Array.isArray(kept) && kept.length === count && kept.every((share) => typeof share === "number" && share >= 0)) shares.current = kept;
      } catch {
        // Not something of ours: the sizes it was given.
      }
    }
    springs.current = Array.from({ length: count - 1 }, (_, index) => createSpring(0, (at) => root.current && place(index, at), 0.25));
    paint();
    fit();
    const observer = new ResizeObserver(() => {
      if (!release.current && springs.current.every((spring) => spring.value === spring.target)) fit();
    });
    observer.observe(root.current!);
    const made = springs.current;
    return () => {
      release.current?.();
      observer.disconnect();
      made.forEach((spring) => spring.stop());
    };
  }, [count, name, across]);

  const onPointerDown = (event: PointerEvent<HTMLElement>, index: number) => {
    if (event.button !== 0 || release.current) return;
    const spring = springs.current[index];
    const mirrored = across && getComputedStyle(root.current!).direction === "rtl" ? -1 : 1;
    const along = (at: { clientX: number; clientY: number }) => (across ? at.clientX * mirrored : at.clientY);
    const handle = event.currentTarget;
    const from = along(event);
    // Caught on its way somewhere. Only pressed, it goes on there when it's let go.
    const going = spring.value === spring.target ? null : spring.target;
    spring.jump(position(index));
    const begun = spring.value;
    const { start, end, low, high, shutsLow, shutsHigh } = reach(index);
    // Past a limit it's where a hand further out would have it, unless it was shutting or opening.
    const past = begun - between(begun, low, high);
    const hand = begun - past + unrubberband(past, ...GIVE);
    const pulled = Math.abs(past) < GIVE[0] && hand >= shutsLow && hand <= shutsHigh;
    const base = pulled ? hand : begun;
    /** Shut at one side or the other, or in the hand. */
    let state: "start" | "end" | "held" = begun - start < 0.5 && shutsLow > -Infinity ? "start" : end - begun < 0.5 && shutsHigh < Infinity ? "end" : "held";
    let raw = base;
    let moved = false;
    // Opened again it has some way to catch up; from then on it is the hand's exactly.
    let behind = !pulled;
    handle.setAttribute("data-held", "");
    const letGoCursor = holdCursor(across ? "col-resize" : "row-resize");
    const onMove = (move: globalThis.PointerEvent) => {
      if (move.pointerId !== event.pointerId) return;
      const by = along(move) - from;
      if (!moved && Math.abs(by) < 2) return;
      moved = true;
      raw = base + by;
      const now = raw < shutsLow ? "start" : raw > shutsHigh ? "end" : "held";
      if (now !== state) {
        state = now;
        behind = now === "held";
        if (now !== "held") spring.to(now === "start" ? start : end, { response: 0.28 });
      }
      if (now !== "held") return;
      const inside = between(raw, low, high);
      const at = inside + (prefersReducedMotion() ? 0 : rubberband(raw - inside, ...GIVE));
      if (behind && Math.abs(spring.value - at) > 1.5) return spring.to(at, { response: 0.2 });
      behind = false;
      spring.jump(at);
    };
    const finish = () => {
      release.current = null;
      handle.removeAttribute("data-held");
      letGoCursor();
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onUp);
      if (moved) settle(index, state === "start" ? start : state === "end" ? end : between(raw, low, high));
      else if (going !== null) settle(index, going);
    };
    const onUp = (up: globalThis.PointerEvent) => up.pointerId === event.pointerId && finish();
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onUp);
    release.current = finish;
  };
  useEffect(() => () => release.current?.(), []);

  /** Back to the size a pane began with, or as near as its limits let it. */
  const restore = (index: number, still = false) => {
    const { start, low, high } = reach(index);
    settle(index, between(start + first[index] * room(), low, high), still);
  };

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const { start, end, low, high, shutsLow, shutsHigh } = reach(index);
    const at = position(index);
    const mirrored = across && getComputedStyle(root.current!).direction === "rtl";
    const [back, on] = across ? (mirrored ? ["ArrowRight", "ArrowLeft"] : ["ArrowLeft", "ArrowRight"]) : ["ArrowUp", "ArrowDown"];
    const step = event.shiftKey ? 80 : 16;
    const shut = at - start < 0.5 || end - at < 0.5;
    let to: number;
    if (event.key === back) to = at <= low + 0.5 && shutsLow > -Infinity ? start : between(at - step, low, high);
    else if (event.key === on) to = at >= high - 0.5 && shutsHigh < Infinity ? end : between(at + step, low, high);
    else if (event.key === "Home") to = low;
    else if (event.key === "End") to = high;
    else if (event.key === "Enter" && (shutsLow > -Infinity || shutsHigh < Infinity)) {
      event.preventDefault();
      if (shut) return restore(index, true);
      to = shutsLow > -Infinity ? start : end;
    } else return;
    event.preventDefault();
    settle(index, to, true);
  };

  return (
    <div ref={useMergedRefs(root, ref)} className={cn("bisel-splitter flex min-h-0 min-w-0", !across && "flex-col", className)} data-direction={direction} {...props}>
      {elements.map((element, index) => {
        const { defaultSize: _size, min, max: _max, collapsible: _collapsible, className: own, children: content, style, ...rest } = element.props;
        return (
          <Fragment key={element.key}>
            {index > 0 && (
              <div
                role="separator"
                data-handle
                tabIndex={0}
                aria-label={handleLabel ?? t.resize}
                aria-orientation={across ? "vertical" : "horizontal"}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(first[index - 1] * 100)}
                aria-controls={`${id}-${index - 1}`}
                onPointerDown={(event) => onPointerDown(event, index - 1)}
                onDoubleClick={() => restore(index - 1)}
                onKeyDown={(event) => onKeyDown(event, index - 1)}
                className="bisel-splitter-handle"
              />
            )}
            <div id={`${id}-${index}`} data-pane className="min-h-0 min-w-0 overflow-clip" style={{ flex: `${first[index] * 100} 1 0%` }}>
              {/* Below its least size it is covered, not squeezed. */}
              <div {...rest} className={cn("h-full overflow-auto", own)} style={{ [across ? "minWidth" : "minHeight"]: min && `calc(${min}px * var(--fit, 1))`, ...style } as CSSProperties}>{content}</div>
            </div>
          </Fragment>
        );
      })}
    </div>
  );
}
