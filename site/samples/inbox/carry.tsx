import { Count, createSpring, prefersReducedMotion, velocityTracker, type LiveSpring } from "bisel";
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";

import type { Thread } from "./data.js";
import { hold, mix, swallowClick } from "./hand.js";
import { rowOf } from "./rows.js";

const WIDTH = 248;
const HEIGHT = 56;
/** Carried, it hangs a little below the pointer, so what it's over can be read. */
const HANG = { x: 18, y: -12 };

type Carried = { threads: Thread[]; id: string };
type Flight = { x: LiveSpring; y: LiveSpring; /** 0 is the row it was, 1 what's carried. */ small: LiveSpring; /** 1 once it has gone into what it was dropped on. */ into: LiveSpring; row: { width: number; height: number }; grip: { x: number; y: number } };

/**
 * Taking conversations by hand to the first pane. The row that's pressed
 * becomes a small card under the pointer, with the others behind it. Let go
 * over a folder, a name or a label and it goes in; anywhere else, it goes back.
 */
export function useCarry(whatFor: (id: string) => Thread[], onDrop: (target: string, ids: string[]) => void) {
  const [carried, setCarried] = useState<Carried | null>(null);
  const [holding, setHolding] = useState(false);
  const [over, setOver] = useState<string | null>(null);
  const [got, setGot] = useState<string | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const flight = useRef<Flight | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const latest = useRef({ whatFor, onDrop });
  useLayoutEffect(() => {
    latest.current = { whatFor, onDrop };
  });

  const draw = () => {
    const [element, now] = [card.current, flight.current];
    if (!element || !now) return;
    const small = now.small.value;
    const { row, grip, into } = now;
    const [width, height] = [mix(row.width, WIDTH, small), mix(row.height, HEIGHT, small)];
    // Where on the card the hand has it, which was somewhere on the row.
    const at = { x: mix(grip.x, HANG.x, small), y: mix(grip.y, HANG.y, small) };
    element.style.width = `${width}px`;
    element.style.height = `${height}px`;
    element.style.transform = `translate(${now.x.value - at.x}px, ${now.y.value - at.y}px) scale(${1 - 0.75 * into.value})`;
    element.style.transformOrigin = `${at.x}px ${at.y}px`;
    element.style.opacity = String(1 - into.value ** 2);
    element.style.setProperty("--small", String(small));
  };
  // Drawn before it's first seen, so it starts out exactly over its row.
  useLayoutEffect(() => {
    if (!carried || !card.current) return;
    if (!card.current.matches(":popover-open")) card.current.showPopover();
    draw();
  }, [carried]);
  useEffect(() => () => stop.current?.(), []);

  const clear = () => {
    if (flight.current) for (const spring of [flight.current.x, flight.current.y, flight.current.small, flight.current.into]) spring.stop();
    flight.current = null;
    setCarried(null);
  };

  const onHold = (event: PointerEvent<HTMLElement>, id: string) => {
    if (event.button !== 0 || event.pointerType === "touch" || (event.target as Element).closest("input, button")) return;
    stop.current?.();
    const element = event.currentTarget;
    const start = { x: event.clientX, y: event.clientY };
    const pointer = { ...start };
    const [across, down] = [velocityTracker(), velocityTracker()];
    let taken: string[] = [];
    let target: string | null = null;
    let letGo = () => {};
    const seek = () => {
      const under = document.elementFromPoint(pointer.x, pointer.y)?.closest<HTMLElement>("[data-takes]")?.dataset.takes ?? null;
      if (under !== target) setOver((target = under));
    };
    const take = () => {
      clear();
      const box = element.getBoundingClientRect();
      const threads = latest.current.whatFor(id);
      taken = threads.map((thread) => thread.id);
      const grip = { x: start.x - box.left, y: start.y - box.top };
      const quiet = prefersReducedMotion();
      flight.current = { row: { width: box.width, height: box.height }, grip, x: createSpring(pointer.x, draw), y: createSpring(pointer.y, draw), small: createSpring(quiet ? 1 : 0, draw, 0.002), into: createSpring(0, draw, 0.002) };
      flight.current.small.to(1, { response: 0.3 });
      letGo = hold("grabbing");
      setCarried({ threads, id });
      setHolding(true);
    };
    const onMove = (move: globalThis.PointerEvent) => {
      if (move.pointerId !== event.pointerId) return;
      pointer.x = move.clientX;
      pointer.y = move.clientY;
      across.add(move.timeStamp, move.clientX);
      down.add(move.timeStamp, move.clientY);
      if (!taken.length) {
        if (Math.hypot(pointer.x - start.x, pointer.y - start.y) < 5) return;
        take();
      }
      flight.current?.x.jump(pointer.x);
      flight.current?.y.jump(pointer.y);
      seek();
    };
    const finish = () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointercancel", onCancel);
      document.removeEventListener("keydown", onKey, true);
      letGo();
      stop.current = null;
      setHolding(false);
      setOver(null);
    };
    const goHome = (velocity = { x: 0, y: 0 }) => {
      const now = flight.current;
      const row = rowOf(id)?.firstElementChild?.getBoundingClientRect();
      if (!now || !row || prefersReducedMotion()) return clear();
      const from = now;
      now.small.to(0, { response: 0.32 });
      now.x.to(row.left + now.grip.x, { response: 0.32, velocity: velocity.x });
      now.y.to(row.top + now.grip.y, { response: 0.32, velocity: velocity.y });
      const watch = () => {
        if (flight.current !== from) return;
        if (from.x.velocity === 0 && from.y.velocity === 0 && from.small.velocity === 0) return clear();
        requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    };
    const goIn = (to: string) => {
      const now = flight.current;
      const icon = document.querySelector(`[data-takes="${to}"] [data-icon]`)?.getBoundingClientRect();
      latest.current.onDrop(to, taken);
      setGot(to);
      setTimeout(() => setGot((now) => (now === to ? null : now)), 160);
      if (!now || !icon || prefersReducedMotion()) return clear();
      now.x.to(icon.left + icon.width / 2, { response: 0.26 });
      now.y.to(icon.top + icon.height / 2, { response: 0.26 });
      now.into.to(1, { response: 0.26 });
      setTimeout(() => flight.current === now && clear(), 260);
    };
    const onUp = (up: globalThis.PointerEvent) => {
      if (up.pointerId !== event.pointerId) return;
      finish();
      if (!taken.length) return;
      swallowClick();
      if (target) goIn(target);
      else goHome({ x: across.velocity(), y: down.velocity() });
    };
    const onCancel = () => {
      finish();
      if (taken.length) goHome();
    };
    const onKey = (key: globalThis.KeyboardEvent) => {
      if (key.key !== "Escape" || !taken.length) return;
      key.preventDefault();
      key.stopPropagation();
      onCancel();
      // The button is still down, and its click will come.
      addEventListener("pointerup", () => swallowClick(), { once: true });
    };
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onCancel);
    document.addEventListener("keydown", onKey, true);
    stop.current = () => {
      finish();
      clear();
    };
  };

  const face = carried && (
    <div ref={card} popover="manual" aria-hidden className="pointer-events-none fixed inset-0 m-0 overflow-visible border-0 bg-transparent p-0">
      {carried.threads.slice(1, 3).map((thread, index) => (
        <div key={thread.id} style={{ transform: `translateY(calc(var(--small) * ${(index + 1) * 6}px)) scale(calc(1 - var(--small) * ${(index + 1) * 0.045}))`, zIndex: -index - 1, opacity: "var(--small)" }} className="floating-surface absolute inset-0 rounded-card" />
      ))}
      <div className="floating-surface absolute inset-0 flex items-center gap-3 overflow-clip rounded-card px-3.5">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body font-semibold text-ink">{carried.threads.find((thread) => thread.id === carried.id)!.who}</span>
          <span className="block truncate text-small text-ink-3">{carried.threads.find((thread) => thread.id === carried.id)!.subject}</span>
        </span>
        {carried.threads.length > 1 && <Count tone="accent" className="h-6 min-w-6 text-caption">{carried.threads.length}</Count>}
      </div>
    </div>
  );
  return { onHold, over, got, carried: holding ? (carried?.threads ?? null) : null, held: carried ? carried.threads.map((thread) => thread.id) : [], face };
}
