"use client";

import { useEffect, useRef, useState, type ComponentProps, type ElementType, type Key, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { digitAt, restTicker, turnTicker } from "../lib/digits.js";
import { glideMoved, placeKeeper, still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { useMergedRefs } from "../lib/refs.js";
import { onSize } from "../lib/size.js";
import { springEasing } from "../lib/spring.js";

export type TickerProps = Omit<ComponentProps<"span">, "children"> & {
  /** Already formatted: "$1,240.50", "12:45", "3 of 8". */
  children: string | number;
};

/**
 * A figure whose digits roll to their new value, the way the number went. Give
 * it the text as you'd print it, in any format; it reads aloud as that text.
 * Following a hand, as beside a slider, it keeps up instead.
 */
export function Ticker({ children, className, ...props }: TickerProps) {
  const text = String(children);
  const [state, setState] = useState(() => restTicker(text));
  if (state.text !== text) setState(turnTicker(state, text, performance.now(), still()));
  useEffect(() => {
    if (!state.parts) return;
    const timer = setTimeout(() => setState((now) => restTicker(now.text, now.at)), 600);
    return () => clearTimeout(timer);
  }, [state]);

  return (
    <span className={cn("bisel-ticker", className)} {...props}>
      {/* The same element either way, so that a change is read aloud once. */}
      <span className={state.parts ? "sr-only" : "bisel-ticker-face"}>{text}</span>
      {state.parts && <span aria-hidden className="bisel-ticker-face">
        {state.parts.map((part) => {
          const shown = { "data-enter": part.entering || undefined, "data-leave": part.leaving || undefined };
          if (part.roll === null) return <span key={part.key} className="bisel-ticker-text" {...shown}><span>{part.char}</span></span>;
          const [low, base] = [part.low!, part.base!];
          return (
            <span key={part.key} className="bisel-digit" {...shown}>
              <span>
                <span className="bisel-digit-room">0</span>
                <span className="bisel-digit-strip" style={{ "--roll": part.roll - base, "--was": (part.was ?? part.roll) - base } as React.CSSProperties}>
                  {Array.from({ length: part.high! - low + 1 }, (_, index) => <span key={low + index} style={{ "--at": low + index - base } as React.CSSProperties}>{digitAt(low + index)}</span>)}
                </span>
              </span>
            </span>
          );
        })}
      </span>}
    </span>
  );
}

export type RevealProps = ComponentProps<"div"> & {
  open: boolean;
};

/**
 * Something that opens in the middle of a page: the rest makes room for it and
 * closes up after it. What's inside is only there while it's open. For a panel
 * with its own heading, use Disclosure.
 */
export function Reveal({ open, className, children, ref, ...props }: RevealProps) {
  const root = useRef<HTMLDivElement>(null);
  const merged = useMergedRefs(root, ref);
  const [mounted, setMounted] = useState(open);
  // Open from the start, it is simply there.
  const [played, setPlayed] = useState(false);
  const latest = useRef(open);
  if (open && !mounted) {
    setMounted(true);
    setPlayed(!still());
  }
  useIsomorphicLayoutEffect(() => {
    latest.current = open;
    const element = root.current;
    if (open || !element) return;
    if (still()) return setMounted(false);
    Promise.allSettled(element.getAnimations().map((animation) => animation.finished)).then(() => !latest.current && setMounted(false));
  }, [open]);
  if (!mounted) return null;
  return (
    <div {...props} ref={merged} inert={!open} data-open={open || undefined} data-enter={played || undefined} className="bisel-reveal">
      <div className={cn("bisel-reveal-body", className)}>{children}</div>
    </div>
  );
}

export type AutoSizeProps = ComponentProps<"div">;

/**
 * As tall as what's in it, and when that changes it grows or shrinks to the new
 * height instead of jumping: a dialog between steps, a card whose list got
 * longer. A window being resized isn't a change.
 */
export function AutoSize({ className, children, ref, ...props }: AutoSizeProps) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const frame = outer.current;
    const content = inner.current;
    if (!frame || !content) return;
    let last: { width: number; height: number } | null = null;
    let motion: Animation | null = null;
    const stop = onSize([content], () => {
      const next = { width: content.offsetWidth, height: content.offsetHeight };
      const before = last;
      last = next;
      if (!before || before.height === next.height) return;
      const from = motion?.playState === "running" ? frame.offsetHeight : before.height;
      return () => {
        motion?.cancel();
        if (before.width !== next.width || still()) return;
        motion = frame.animate([{ height: `${from}px`, overflow: "clip" }, { height: `${next.height}px`, overflow: "clip" }], { duration: 360, easing: springEasing });
      };
    });
    return () => {
      stop();
      motion?.cancel();
    };
  }, []);
  return (
    <div ref={useMergedRefs(outer, ref)} className={className} {...props}>
      <div ref={inner} className="flow-root">{children}</div>
    </div>
  );
}

export type RearrangeProps<As extends ElementType = "div"> = Omit<ComponentProps<As>, "as"> & {
  /** The element that holds the children: "ul", "ol", "div". Not a table's parts. */
  as?: As;
};

/**
 * A list or grid whose children glide when their order changes, make room for
 * a new one, and close up when one goes. Give each child a key, as always;
 * there's nothing else to say. It places its children itself, so it needs no
 * wrapper around them.
 */
export function Rearrange<As extends ElementType = "div">({ as, className, children, ref, ...props }: RearrangeProps<As>) {
  const Tag: ElementType = as ?? "div";
  const root = useRef<HTMLElement>(null);
  const seen = useRef<Map<HTMLElement, DOMRect> | null>(null);
  const [keeper] = useState(placeKeeper);
  useIsomorphicLayoutEffect(() => keeper.stop, [keeper]);
  useIsomorphicLayoutEffect(() => {
    const parent = root.current;
    if (!parent) return;
    const quiet = still();
    const present = [...parent.children].filter((child): child is HTMLElement => child instanceof HTMLElement && !child.hasAttribute("data-leaving"));
    const before = seen.current;
    const fresh = glideMoved(present, { instant: quiet });
    if (before && !quiet) {
      for (const child of fresh) child.animate([{ opacity: 0, scale: 0.97 }, { opacity: 1, scale: 1 }], { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
      const now = new Set(present);
      for (const [child, box] of before) if (!now.has(child)) leave(parent, child, box);
    }
    const measure = () => {
      seen.current = new Map(present.map((child) => [child, new DOMRect(child.offsetLeft, child.offsetTop, exact(child), child.offsetHeight)]));
    };
    measure();
    keeper.keep(parent, present, measure);
  });
  return <Tag ref={useMergedRefs<HTMLElement>(root, ref)} className={cn("relative", className)} {...props}>{children}</Tag>;
}

/** Its width to the fraction, unless it's being scaled: a copy that's half a pixel narrower would wrap its words. */
const exact = (child: HTMLElement) => {
  const { width } = child.getBoundingClientRect();
  return Math.abs(width - child.offsetWidth) < 1 ? width : child.offsetWidth;
};

/** What React has taken away fades where it stood, as a picture of itself. */
function leave(parent: HTMLElement, child: HTMLElement, box: DOMRect) {
  const copy = child.cloneNode(true) as HTMLElement;
  copy.removeAttribute("id");
  copy.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
  copy.setAttribute("data-leaving", "");
  copy.setAttribute("aria-hidden", "true");
  copy.inert = true;
  Object.assign(copy.style, { position: "absolute", left: `${box.x}px`, top: `${box.y}px`, width: `${box.width}px`, height: `${box.height}px`, margin: "0", pointerEvents: "none" });
  parent.append(copy);
  const fade = copy.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.97 }], { duration: 140, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "forwards" });
  const done = () => copy.remove();
  fade.finished.then(done, done);
}

export type SwapProps = {
  /** What is showing. A new one takes its place. */
  id: Key;
  /** Which way it goes: forward (1) comes in from the end, back (-1) from the start, 0 stays put. */
  direction?: 1 | 0 | -1;
  /** "span" where only words may go: in a paragraph, a badge, a button. */
  as?: "div" | "span";
  className?: string;
  children: ReactNode;
};

type Shown = { id: Key; children: ReactNode };

/**
 * What this was at first, once it has become something else, and null until
 * then. Most things never change, and those can stay as plain as they are.
 */
export function useTurned(id: Key, children: ReactNode): Shown | null {
  const [first] = useState<Shown>({ id, children });
  const [turned, setTurned] = useState(false);
  if (!turned && id !== first.id) setTurned(true);
  return turned ? first : null;
}

/**
 * One thing taking the place of another: a step of a form, a label that
 * changes, the panel of a tab. The old one goes as the new one arrives, and
 * can be interrupted by a third. Put it in an AutoSize when they differ in height.
 */
export function Swap(props: SwapProps) {
  return <Turn {...props} />;
}

/** A Swap that can start with a change: from what was there before it. */
export function Turn({ id, direction = 0, as: Tag = "div", className, children, from = null }: SwapProps & { from?: Shown | null }) {
  const [{ now, old, animated }, setShown] = useState<{ now: Shown; old: Shown | null; animated: boolean }>(() => {
    const animated = from !== null && !still();
    return { now: { id, children }, old: animated ? from : null, animated };
  });
  if (now.id !== id) {
    const quiet = still();
    setShown({ now: { id, children }, old: quiet ? null : now, animated: !quiet });
  } else if (now.children !== children) setShown({ now: { id, children }, old, animated });
  useEffect(() => {
    if (!old) return;
    const timer = setTimeout(() => setShown((state) => (state.old === old ? { ...state, old: null } : state)), 200);
    return () => clearTimeout(timer);
  }, [old]);
  return (
    <Tag className={cn("bisel-swapped", className)} style={{ "--way": direction } as React.CSSProperties}>
      {old && <Tag key={String(old.id)} inert aria-hidden data-leave className="bisel-turn">{old.children}</Tag>}
      <Tag key={String(now.id)} data-enter={animated || undefined} className="bisel-turn">{children}</Tag>
    </Tag>
  );
}

export { Glide, type GlideProps } from "./thumb.js";
