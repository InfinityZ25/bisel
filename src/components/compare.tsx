"use client";

import { ChevronsLeftRight } from "lucide-react";
import { useEffect, useRef, useState, type ComponentProps, type CSSProperties, type PointerEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { both } from "../lib/events.js";
import { holdCursor, still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { setNativeValue, useMergedRefs } from "../lib/refs.js";
import { createSpring, type LiveSpring } from "../lib/spring.js";

import { useBisel } from "./provider.js";

export type CompareProps = Omit<ComponentProps<"div">, "onChange" | "defaultValue" | "children"> & {
  /** What is being compared. Read out as its name. */
  label: string;
  /** Two pictures of the same thing from the same place. They're cut to fill the same room, so give that one a shape, like `aspect-3/2`. */
  before: ReactNode;
  after: ReactNode;
  /** What each one is, in a word. Without them, "Before" and "After". */
  beforeLabel?: ReactNode;
  afterLabel?: ReactNode;
  /** How much of the first is seen, from 0 to 100. */
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  /** Its name in a form. */
  name?: string;
};

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));

/** One picture over another, with an edge between them to drag. Press anywhere else and the edge goes there. */
export function Compare({ label, before, after, beforeLabel, afterLabel, value, defaultValue = 50, onValueChange, name, className, style, onPointerDown: heard, ref, ...props }: CompareProps) {
  const { t } = useBisel();
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [own, setOwn] = useState(defaultValue);
  const [held, setHeld] = useState(false);
  const [focused, setFocused] = useState(false);
  const at = clamp(value ?? own, 0, 100);
  // Only the first render says where the edge is; after that its spring does.
  const [first] = useState(at);
  const spring = useRef<LiveSpring | null>(null);
  const holding = useRef(false);
  const release = useRef<(() => void) | null>(null);

  const draw = (share: number) => {
    const element = root.current;
    if (!element) return;
    const width = element.clientWidth;
    const x = share * width;
    element.style.setProperty("--at", `${(share * 100).toFixed(3)}%`);
    // At either end the grip stays where it can be taken again.
    const grip = element.querySelector<HTMLElement>(".bisel-compare-grip")!;
    const room = Math.min(grip.offsetWidth / 2 + 8, width / 2);
    grip.style.setProperty("--in", `${clamp(x, room, width - room) - x}px`);
    // A label gets out of the way before the edge runs over it.
    const [one, other] = element.querySelectorAll<HTMLElement>(".bisel-compare-label");
    one.style.opacity = String(clamp((x - one.offsetWidth - 20) / 20, 0, 1));
    other.style.opacity = String(clamp((width - x - other.offsetWidth - 20) / 20, 0, 1));
  };
  useIsomorphicLayoutEffect(() => {
    const made = (spring.current = createSpring(first / 100, draw, 0.0004));
    const observer = new ResizeObserver(() => draw(made.value));
    observer.observe(root.current!);
    draw(made.value);
    return () => {
      observer.disconnect();
      made.stop();
    };
  }, []);
  useEffect(() => () => release.current?.(), []);
  useIsomorphicLayoutEffect(() => {
    const now = spring.current;
    // The edge stays exactly where a hand left it, though the value is a whole number.
    if (!now || holding.current || Math.round(now.target * 100) === Math.round(at)) return;
    if (still()) now.jump(at / 100);
    else now.to(at / 100, { response: 0.36 });
  }, [at]);

  const say = (share: number) => {
    const next = String(Math.round(share * 100));
    if (input.current && input.current.value !== next) setNativeValue(input.current, next);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const element = root.current;
    const now = spring.current;
    if (!element || !now || event.button !== 0 || holding.current) return;
    const box = element.getBoundingClientRect();
    const mirrored = getComputedStyle(element).direction === "rtl";
    const along = (x: number) => (mirrored ? box.right - x : x - box.left) / box.width;
    const onGrip = Boolean((event.target as Element).closest(".bisel-compare-grip")) || Math.abs(along(event.clientX) - now.value) * box.width < 12;
    const start = { x: event.clientX, y: event.clientY };
    let pointer = along(event.clientX);
    // Taken by the edge, it keeps the distance it was taken at. Pressed elsewhere, the edge closes the distance while the hand goes on.
    let apart = 0;
    let closing: LiveSpring | null = null;
    let letGoCursor: (() => void) | null = null;
    let taken = false;
    const follow = () => {
      const share = clamp(pointer + apart, 0, 1);
      now.jump(share);
      say(clamp(onGrip ? share : pointer, 0, 1));
    };
    const take = () => {
      taken = true;
      holding.current = true;
      setHeld(true);
      setFocused(false);
      letGoCursor = holdCursor("ew-resize");
      input.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
      apart = now.value - pointer;
      if (!onGrip) {
        closing = createSpring(apart, (value) => {
          apart = value;
          follow();
        }, 0.0004);
        closing.to(0, { response: 0.3, velocity: now.velocity });
      }
      follow();
    };
    const onMove = (moved: globalThis.PointerEvent) => {
      if (moved.pointerId !== event.pointerId) return;
      if (!taken) {
        // A finger on a picture may be about to scroll the page.
        const [across, down] = [Math.abs(moved.clientX - start.x), Math.abs(moved.clientY - start.y)];
        if (across < 5 || across < down) return;
        take();
      }
      pointer = along(moved.clientX);
      follow();
    };
    const end = (cancelled: boolean) => {
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onCancel);
      release.current = null;
      if (!taken && cancelled) return;
      if (!taken) take();
      const speed = closing?.velocity ?? 0;
      closing?.stop();
      letGoCursor?.();
      holding.current = false;
      setHeld(false);
      // The value has been there since the press, so the edge goes too, whoever ended it.
      if (closing) now.to(clamp(pointer, 0, 1), { response: 0.3, velocity: cancelled ? 0 : speed });
    };
    const onUp = (up: globalThis.PointerEvent) => up.pointerId === event.pointerId && end(false);
    const onCancel = (gone: globalThis.PointerEvent) => gone.pointerId === event.pointerId && end(true);
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onCancel);
    release.current = () => end(true);
    if (event.pointerType !== "touch" || onGrip) take();
  };

  return (
    <div
      ref={useMergedRefs(root, ref)}
      onPointerDown={both(heard, onPointerDown)}
      onDragStart={(event) => event.preventDefault()}
      onMouseDown={(event) => event.preventDefault()}
      data-held={held || undefined}
      data-focus={focused || undefined}
      className={cn("bisel-compare relative isolate cursor-ew-resize overflow-hidden rounded-card select-none", className)}
      style={{ ...style, "--at": `${first}%` } as CSSProperties}
      {...props}
    >
      <div className="bisel-compare-picture absolute inset-0">{after}</div>
      <div className="bisel-compare-picture bisel-compare-before absolute inset-0">{before}</div>
      <span aria-hidden className="bisel-compare-label absolute start-3 bottom-3">{beforeLabel ?? t.before}</span>
      <span aria-hidden className="bisel-compare-label absolute end-3 bottom-3">{afterLabel ?? t.after}</span>
      <input
        ref={input}
        type="range"
        name={name}
        aria-label={label}
        aria-valuetext={`${Math.round(at)}%`}
        min={0}
        max={100}
        value={Math.round(at)}
        onChange={(event) => {
          setOwn(Number(event.target.value));
          onValueChange?.(Number(event.target.value));
        }}
        onFocus={(event) => setFocused(event.target.matches(":focus-visible"))}
        onKeyDown={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="pointer-events-none absolute inset-0 m-0 size-full opacity-0"
      />
      <span aria-hidden className="bisel-compare-edge pointer-events-none absolute inset-0">
        <span className="bisel-compare-grip pointer-events-auto absolute grid size-9 place-items-center rounded-full touch:size-11"><ChevronsLeftRight className="size-4" /></span>
      </span>
    </div>
  );
}
