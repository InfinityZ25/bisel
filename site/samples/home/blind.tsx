import { cn, holdCursor, prefersReducedMotion, project, rubberband, Ticker, velocityTracker } from "@bisel/react";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";

import type { RoomId } from "./flat.js";
import type { Light } from "./light.js";
import { DAY, between, rgb } from "./sky.js";

/** The bar at the foot of the cloth stays in sight when it's all the way up. */
const BAR = 12;

/**
 * A window with a view, and a blind to pull down over it. The cloth goes
 * exactly where the hand does, and a flick sends it up or down.
 */
export function Blind({ light, room, name, value, onChange, className }: { light: Light; room: RoomId; name: string; /** How far down, from 0 to 100. */ value: number; onChange: (value: number) => void; className?: string }) {
  const glass = useRef<HTMLDivElement>(null);
  const cloth = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const release = useRef<(() => void) | null>(null);
  // Only the first render says where it is. After that the light does.
  const [first] = useState(value);
  useEffect(() => {
    const stop = light.watch((now) => {
      const { sky, minute } = now;
      cloth.current!.style.setProperty("--down", (now.cloth(room) / 100).toFixed(4));
      const view = glass.current!.style;
      view.setProperty("--top", rgb(sky.top));
      view.setProperty("--low", rgb(sky.low));
      view.setProperty("--dark", (1 - sky.day).toFixed(3));
      view.setProperty("--sun", rgb(sky.sunColour));
      view.setProperty("--sun-x", `${((minute / DAY - 0.28) / 0.44) * 100}%`);
      view.setProperty("--sun-y", `${88 - Math.max(-0.4, Math.cos((2 * Math.PI * (minute - 780)) / DAY)) * 70}%`);
    });
    return () => {
      stop();
      release.current?.();
    };
  }, [light, room]);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || release.current) return;
    const travel = glass.current!.offsetHeight - BAR;
    const drawn = new DOMMatrixReadOnly(getComputedStyle(cloth.current!).transform).m42;
    const from = drawn + travel;
    const speed = velocityTracker();
    let at = from;
    let moved = false;
    const what = `${room} blind` as const;
    // Caught on its way, it stays where it is.
    light.hold(what, (from / travel) * 100);
    const letCursor = holdCursor("grabbing");
    input.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    const onMove = (move: globalThis.PointerEvent) => {
      if (move.pointerId !== event.pointerId) return;
      moved ||= Math.abs(move.clientY - event.clientY) > 3;
      if (!moved) return;
      const raw = from + move.clientY - event.clientY;
      const inside = between(raw, 0, travel);
      at = inside + (prefersReducedMotion() ? 0 : rubberband(raw - inside, 26, 0.4));
      speed.add(move.timeStamp, move.clientY);
      light.hold(what, (at / travel) * 100);
      onChange(Math.round((inside / travel) * 100));
    };
    const end = (up?: globalThis.PointerEvent) => {
      if (up && up.pointerId !== event.pointerId) return;
      release.current = null;
      letCursor();
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", end);
      removeEventListener("pointercancel", end);
      if (up) speed.add(up.timeStamp, up.clientY);
      const thrown = up?.type === "pointerup" && moved ? speed.velocity() : 0;
      // Pressed on the glass without pulling, it comes down to the finger.
      const pressed = up && !moved ? event.clientY - glass.current!.getBoundingClientRect().top - BAR / 2 : at + project(thrown, 0.994);
      const to = Math.round((between(pressed, 0, travel) / travel) * 100);
      light.letGo(what, to, (thrown / travel) * 100);
      onChange(to);
    };
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", end);
    addEventListener("pointercancel", end);
    release.current = end;
  };

  return (
    <div className={cn("grid grid-rows-[minmax(0,1fr)_auto] justify-items-center gap-2.5", className)}>
      <div onPointerDown={onPointerDown} onMouseDown={(event) => event.preventDefault()} className="nido-blind relative w-full rounded-item bg-control p-1.5 shadow-card ring-1 ring-line-strong">
        <div ref={glass} className="relative size-full overflow-hidden rounded-[3px] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.18)]" style={{ background: "linear-gradient(var(--top, #9cc4d6), var(--low, #dbe9ee) 72%)" }}>
          <span className="absolute -ms-2.5 -mt-2.5 size-5 rounded-full" style={{ left: "var(--sun-x)", top: "var(--sun-y)", background: "var(--sun)", boxShadow: "0 0 24px 8px var(--sun)", opacity: "calc(1 - var(--dark, 0))" }} />
          <svg aria-hidden viewBox="0 0 100 200" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full">
            <g fill="#fff" style={{ opacity: "calc(var(--dark, 0) * 0.8)" }}>{[[16, 22, 0.9], [40, 48, 0.6], [68, 16, 0.8], [84, 60, 1], [28, 82, 0.7], [56, 34, 0.5], [90, 30, 0.6]].map(([cx, cy, r]) => <circle key={cx} cx={cx} cy={cy} r={r} />)}</g>
            <path d="M0 142Q22 122 44 134T100 120V200H0z" fill="#8fb3a4" />
            <path d="M0 158l0 42h100v-38l-10-8-14 10v-14l-16-11-16 11v18l-10-6-16 10v-8z" fill="#c98f6a" />
            <path d="M0 158l9-7 9 7v42H0zM44 150l16-11 16 11v50H44z" fill="#e4d3ba" />
            <path d="M42 151l18-13 18 13M-2 159l11-9 11 9" fill="none" stroke="#a5674a" strokeWidth="3.5" strokeLinejoin="round" />
            <circle cx="33" cy="172" r="12" fill="#6f9b62" /><circle cx="24" cy="180" r="10" fill="#7fa96f" /><circle cx="88" cy="178" r="13" fill="#6f9b62" />
            <path d="M0 0h100v200H0z" fill="#141c36" style={{ opacity: "calc(var(--dark, 0) * 0.72)" }} />
            <g fill="#ffd58a" style={{ opacity: "calc(var(--dark, 0) * 0.95)" }}><path d="M51 158h6v8h-6zM63 158h6v8h-6zM51 174h6v8h-6zM5 168h5v7H5z" /></g>
          </svg>
          <span aria-hidden className="absolute inset-y-0 start-1/2 -ms-0.5 w-1 bg-control shadow-[0_0_0_0.5px_rgb(0_0_0/0.2)]" />
          <div ref={cloth} className="nido-cloth absolute inset-0 shadow-[0_3px_8px_rgb(0_0_0/0.28)]" style={{ "--down": first / 100, transform: `translateY(calc((var(--down) - 1) * (100% - ${BAR}px)))` } as CSSProperties}>
            <span className="absolute inset-0 bg-[#201a16]" style={{ opacity: "calc(var(--dark, 0) * 0.45)" }} />
            <span className="raised absolute inset-x-0 bottom-0 grid h-3 place-items-center"><span className="h-0.5 w-6 rounded-full bg-line-field" /></span>
          </div>
        </div>
        <input
          ref={input}
          type="range"
          aria-label={`${name}, how far down`}
          aria-orientation="vertical"
          aria-valuetext={value === 0 ? "Up" : value === 100 ? "Down" : `${value} % down`}
          min={0}
          max={100}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          onKeyDown={(event) => {
            // Down brings it down, whatever a slider thinks.
            const by = { ArrowDown: 5, ArrowUp: -5 }[event.key];
            if (!by) return;
            event.preventDefault();
            onChange(between(value + by, 0, 100));
          }}
          className="pointer-events-none absolute inset-0 m-0 size-full opacity-0"
        />
      </div>
      <p className="text-center text-small text-ink-2">{name} <Ticker className="font-medium text-ink">{value === 0 ? "up" : value === 100 ? "down" : `${value} %`}</Ticker></p>
    </div>
  );
}
