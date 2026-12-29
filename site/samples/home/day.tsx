import { cn, createSpring, holdCursor, prefersReducedMotion, project, rubberband, velocityTracker } from "@bisel/react";
import { useEffect, useRef, useState, type PointerEvent } from "react";

import type { Light } from "./light.js";
import { DAY, between, clock, rgb, sunHeight } from "./sky.js";

/** The sun's height over the day: the horizon is in the middle. */
const TALL = 46;
const y = (minute: number) => TALL / 2 - sunHeight(minute) * (TALL / 2 - 9);
const curve = (from: number, to: number) => Array.from({ length: 61 }, (_, index) => { const minute = from + ((to - from) * index) / 60; return `${index ? "L" : "M"}${minute.toFixed(1)} ${y(minute).toFixed(2)}`; }).join("");
const SUNRISE = 7 * 60;
const SUNSET = 19 * 60;
const whole = curve(0, DAY);
const above = `${curve(SUNRISE, SUNSET)}Z`;
const STEP = 5;

const compass = (minute: number) => (sunHeight(minute) <= 0 ? "after dark" : minute < 10 * 60 ? "sun in the east" : minute < 16 * 60 ? "sun in the south" : "sun in the west");

/**
 * The day over the flat. The sun is a slider's thumb on a curve: take it along
 * and the light in every room goes with it.
 */
export function Day({ light, minute, now, onChange, className }: { light: Light; minute: number; now: number; onChange: (minute: number) => void; className?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const time = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLInputElement>(null);
  /** How far the hand has pulled the sun past an end of the day. It springs back. */
  const [over] = useState(() => createSpring(0, (value) => root.current?.style.setProperty("--over", `${value.toFixed(2)}px`), 0.1));
  const release = useRef<(() => void) | null>(null);
  useEffect(() => {
    const stop = light.watch(({ minute: at, sky }) => {
      const { style } = root.current!;
      style.setProperty("--at", (at / DAY).toFixed(5));
      style.setProperty("--high", `${y(at).toFixed(2)}px`);
      style.setProperty("--day", sky.day.toFixed(3));
      style.setProperty("--sun", rgb(sky.sunColour));
      const text = clock(Math.min(DAY - 1, Math.round(at / STEP) * STEP));
      if (time.current!.textContent !== text) time.current!.textContent = text;
    });
    return () => {
      stop();
      release.current?.();
      over.stop();
    };
  }, [light, over]);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const box = root.current!.getBoundingClientRect();
    if (event.button !== 0 || release.current) return;
    const along = (x: number) => ((x - box.left) / box.width) * DAY;
    let at = Number(root.current!.style.getPropertyValue("--at")) * DAY;
    const pressed = along(event.clientX);
    const bySun = Math.abs(((pressed - at) / DAY) * box.width) < 24;
    const grip = bySun ? at - pressed : 0;
    let pointer = pressed;
    let behind = 0;
    const speed = velocityTracker();
    speed.add(event.timeStamp, pressed);
    const follow = () => {
      const raw = pointer + grip;
      const inside = between(raw, 0, DAY - 1);
      at = between(inside + behind, 0, DAY - 1);
      // The moment it is now holds on a little.
      if (Math.abs(inside - now) < 9 && !behind) at = now;
      over.jump(prefersReducedMotion() ? 0 : rubberband(((raw - inside) / DAY) * box.width, 40, 0.4));
      light.hold("minute", at);
      onChange(Math.min(DAY - STEP, Math.abs(at - now) < 0.5 ? now : Math.round(at / STEP) * STEP));
    };
    // Pressed elsewhere on the day, the sun comes to the finger while the finger goes on.
    const approach = createSpring(0, (value) => {
      behind = value;
      follow();
    }, 1);
    const letCursor = holdCursor("grabbing");
    input.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    if (!bySun && !prefersReducedMotion()) {
      approach.jump(at - pressed);
      approach.to(0, { response: 0.28 });
    }
    follow();
    const onMove = (moved: globalThis.PointerEvent) => {
      if (moved.pointerId !== event.pointerId) return;
      pointer = along(moved.clientX);
      speed.add(moved.timeStamp, pointer);
      follow();
    };
    const end = (up?: globalThis.PointerEvent) => {
      if (up && up.pointerId !== event.pointerId) return;
      release.current = null;
      approach.stop();
      letCursor();
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", end);
      removeEventListener("pointercancel", end);
      if (up) speed.add(up.timeStamp, pointer);
      const thrown = up?.type === "pointerup" ? speed.velocity() : 0;
      const landing = between(behind ? pointer + grip : at + project(thrown, 0.996), 0, DAY - STEP);
      const to = Math.abs(landing - now) < 9 ? now : Math.round(landing / STEP) * STEP;
      over.to(0, { response: 0.3, damping: 0.7 });
      light.letGo("minute", to, thrown);
      onChange(to);
    };
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", end);
    addEventListener("pointercancel", end);
    release.current = end;
  };

  return (
    <div className={cn("nido-day relative touch-pan-y select-none", className)} style={{ height: TALL + 18 }} onPointerDown={onPointerDown} onMouseDown={(event) => event.preventDefault()}>
      <div ref={root} className="absolute inset-x-3 top-0 cursor-grab [container-type:inline-size]" style={{ height: TALL, "--at": minute / DAY, "--high": `${y(minute)}px` } as React.CSSProperties}>
        <svg aria-hidden viewBox={`0 0 ${DAY} ${TALL}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          <path d={above} className="fill-warn opacity-10" />
          <path d={whole} fill="none" vectorEffect="non-scaling-stroke" className="stroke-line-strong" strokeWidth="1.75" strokeLinecap="round" />
          <path d={`M${-0.02 * DAY} ${TALL / 2}H${DAY * 1.02}`} vectorEffect="non-scaling-stroke" className="stroke-line-strong" strokeWidth="1" strokeDasharray="2 4" />
        </svg>
        <span aria-hidden className="absolute -ms-0.75 -mt-0.75 size-1.5 rounded-full bg-ink-3" style={{ left: `${(now / DAY) * 100}%`, top: y(now) }} />
        <span aria-hidden className="nido-sun">
          <span style={{ background: "radial-gradient(circle at 45% 40%, #fffdf4, color-mix(in srgb, var(--sun) 70%, #ffc94d))", boxShadow: "0 0 0 1px rgb(138 90 0 / 0.35), 0 0 14px 2px color-mix(in srgb, var(--sun) 60%, transparent)", opacity: "var(--day)" }} />
          <span style={{ background: "radial-gradient(circle at 72% 30%, #46506e 46%, #e9edf7 50%)", boxShadow: "0 0 0 1px rgb(40 50 80 / 0.5), 0 0 10px rgb(180 195 235 / 0.35)", opacity: "calc(1 - var(--day))" }} />
        </span>
        <span aria-hidden ref={time} className="absolute top-full -mt-0.5 text-small leading-5 font-semibold text-ink tabular-nums" style={{ translate: "calc(var(--at) * (100cqi - 100%)) 0" }}>{clock(minute)}</span>
      </div>
      <input
        ref={input}
        type="range"
        aria-label="Time of day"
        aria-valuetext={`${clock(minute)}, ${compass(minute)}`}
        min={0}
        max={DAY - STEP}
        step={STEP}
        value={minute}
        onChange={(event) => onChange(Number(event.target.value))}
        className="pointer-events-none absolute inset-0 m-0 size-full opacity-0"
      />
    </div>
  );
}
