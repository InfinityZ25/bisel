"use client";

import { useEffect, useRef, useState, type ComponentProps, type Key, type ReactNode } from "react";

import { useBottomBar } from "../lib/bottom.js";
import { cn } from "../lib/cn.js";
import { still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { keyboardInitiated } from "../lib/modality.js";
import { createSpring } from "../lib/spring.js";
import { wordsOf } from "../lib/words.js";

import { Swap } from "./motion.js";

/** The roundest it gets. A bar twice this tall or less is a pill. */
const ROUND = 26;
/** Round the theme's own controls, whatever they are: as much rounder as it stands out from them. */
const roundOf = (element: Element) => {
  const control = getComputedStyle(element).getPropertyValue("--bisel-radius-control").trim();
  return Math.min(ROUND, (Number.parseFloat(control) || 0) * (control.endsWith("rem") ? 16 : 1) + 6);
};

export type FloatingBarProps = Omit<ComponentProps<"div">, "id"> & {
  /** Which shape it has now: "timer", "upload", "call". A new one takes the last one's place. */
  id: Key;
  /** What it shows, with its own padding. With nothing to show, the bar leaves by the bottom edge. */
  children?: ReactNode;
  /** What it's called, for screen readers. */
  label?: string;
  /** At the bottom of the nearest positioned element, not of the window. */
  contained?: boolean;
};

type Shown = { id: Key; children: ReactNode };

/**
 * One small bar at the bottom of the screen for the thing that's going on: a
 * timer, an upload, someone calling. When that changes it's still the same bar.
 * Its width, its height and its corners reach the new shape together, while
 * what it shows blurs into the next. A new shape is read out, and a timer
 * ticking inside one isn't.
 */
export function FloatingBar({ id, label, contained = false, className, children, ...props }: FloatingBarProps) {
  const face = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const here = children !== null && children !== undefined && children !== false;
  useBottomBar(face, "--bisel-bar-space", here && !contained);
  // On its way out it still shows what it showed.
  const [shown, setShown] = useState<Shown | null>(here ? { id, children } : null);
  if (here && (shown?.id !== id || shown.children !== children)) setShown({ id, children });
  useEffect(() => {
    if (here) return;
    const timer = setTimeout(() => setShown(null), 300);
    return () => clearTimeout(timer);
  }, [here]);
  useIsomorphicLayoutEffect(() => {
    face.current?.toggleAttribute("data-instant", still());
  }, [here]);

  useIsomorphicLayoutEffect(() => {
    const [frame, content] = [face.current, body.current];
    if (!frame || !content) return;
    // What it showed last and what it shows now are as big as the bar lets them be on the way, so its edges never cut through their words.
    let [before, after] = [{ width: 0, height: 0 }, { width: 0, height: 0 }];
    let [leaving, showing] = [null as HTMLElement | null, null as HTMLElement | null];
    let reshaping = false;
    const draw = () => {
      const [width, height, round] = springs.map((spring) => Math.max(0, spring.value));
      frame.style.width = `${width}px`;
      frame.style.height = `${height}px`;
      frame.style.borderRadius = `${round}px`;
      const shrink = (element: HTMLElement | null, size: typeof after) => element && (element.style.scale = reshaping ? String(Math.min(1, Math.max(0.5, Math.min(width / size.width, height / size.height)))) : "");
      shrink(leaving, before);
      shrink(showing, after);
    };
    // Three numbers with one character, set off together, so they arrive as one.
    const springs = [0, 1, 2].map(() => createSpring(0, draw, 0.2));
    const fit = () => {
      const now = content.querySelector<HTMLElement>(":scope > * > :not([data-leave])");
      if (now !== showing) {
        before = after;
        leaving = content.querySelector<HTMLElement>(":scope > * > [data-leave]");
      }
      after = { width: content.offsetWidth, height: content.offsetHeight };
      // Nobody has seen it yet, so it arrives in its shape.
      const unseen = !frame.hasAttribute("data-fitted") || !before.width || getComputedStyle(frame).opacity === "0";
      // The same shape with more to say only makes room for it.
      reshaping = !unseen && !still() && (now !== showing || (reshaping && springs[0].velocity !== 0));
      showing = now;
      [after.width, after.height, Math.min(after.height / 2, roundOf(frame))].forEach((target, index) => (unseen || still() ? springs[index].jump(target) : springs[index].to(target, { response: 0.36 })));
      frame.setAttribute("data-fitted", "");
    };
    fit();
    // On the next frame: it changes the size of what's being watched.
    let frameId = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(() => (content.offsetWidth !== after.width || content.offsetHeight !== after.height) && fit());
    });
    observer.observe(content);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frameId);
      springs.forEach((spring) => spring.stop());
      frame.removeAttribute("data-fitted");
    };
  }, []);

  // Pressing something in it often puts another shape there, and the button goes with the old one. The focus stays in the bar.
  const focused = useRef<{ element: HTMLElement; ring: boolean } | null>(null);
  const shape = shown?.id;
  useIsomorphicLayoutEffect(() => {
    if (!focused.current) return;
    const { element: before, ring } = focused.current;
    if (before !== face.current && before.isConnected && !before.closest("[data-leave]")) return;
    focused.current = null;
    if (!ring && !keyboardInitiated()) return;
    const next = [...(body.current?.querySelectorAll<HTMLElement>("button, a[href], input, [tabindex='0']") ?? [])].find((element) => !element.closest("[data-leave]"));
    (next ?? face.current)?.focus({ preventScroll: true });
  }, [shape]);

  const [said, setSaid] = useState("");
  const last = useRef(here ? id : null);
  useEffect(() => {
    const now = here ? id : null;
    if (last.current === now) return;
    last.current = now;
    setSaid(here ? wordsOf(body.current) : "");
  }, [id, here]);

  return (
    <div role={label ? "group" : undefined} aria-label={label} className={cn("bisel-floating-bar pointer-events-none flex justify-center", contained ? "absolute inset-x-3 bottom-3 z-1" : "fixed inset-x-3 z-20 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+var(--bisel-nav-space,0px))]", className)} {...props}>
      <div
        ref={face}
        tabIndex={-1}
        inert={!here}
        data-gone={!here || undefined}
        onFocus={(event) => (focused.current = { element: event.target, ring: event.target.matches(":focus-visible") })}
        onBlur={(event) => event.target.isConnected && !event.target.closest("[data-leave]") && (focused.current = null)}
        className="bisel-floating-bar-face floating-surface pointer-events-auto text-body"
      >
        <div ref={body} className="bisel-floating-bar-body">{shown && <Swap id={shown.id}>{shown.children}</Swap>}</div>
      </div>
      <span role="status" className="sr-only">{said}</span>
    </div>
  );
}
