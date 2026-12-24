"use client";

import { useEffect, useId, useRef, useState, type ComponentProps, type PointerEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { both, isOff } from "../lib/events.js";
import { holdCursor } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { keyboardInitiated } from "../lib/modality.js";
import { useMergedRefs, setNativeValue } from "../lib/refs.js";
import { createSpring, prefersReducedMotion, rubberband, unrubberband, type LiveSpring } from "../lib/spring.js";
import { between, detent, snap, undetent } from "../lib/steps.js";
import { WHEEL_REST, wheelBeganIn, wheelDistance } from "../lib/wheel.js";

import { useField, useFormReset } from "./field.js";

/** The arc runs three quarters of the way round, open at the bottom. Angles are clockwise from the top. */
const SWEEP = 270;
const START = -SWEEP / 2;
/** How far a hand goes up or down to turn a knob from one end to the other. */
const TRAVEL = 200;
const FINE = 1 / 8;
/** How far it goes past an end, for a hand that is this far past it, in pixels. */
const GIVE = [70, 0.4] as const;

const round = (value: number) => Math.round(value * 100) / 100;
const angleOf = (share: number) => START + share * SWEEP;
/** From one angle to another, the short way round. */
const turnTo = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;

function arc(centre: number, radius: number, from: number, to: number) {
  const point = (share: number) => {
    const angle = (angleOf(share) * Math.PI) / 180;
    return `${round(centre + radius * Math.sin(angle))} ${round(centre - radius * Math.cos(angle))}`;
  };
  // An arc of no length isn't drawn at all; a very short one is a dot.
  const end = Math.max(to, from + 0.0004);
  return `M${point(from)}A${radius} ${radius} 0 ${(end - from) * SWEEP > 180 ? 1 : 0} 1 ${point(end)}`;
}

/** Everything's place, from the size alone, in pixels: strokes stay sharp and small knobs keep a cap you can hold. */
function plan(size: number, ring: boolean, ticked: boolean) {
  const centre = size / 2;
  if (ring) {
    const width = round(between(size * 0.058, 7, 16));
    const thumb = round(between(size * 0.105, 18, 30));
    const radius = round(centre - thumb / 2 - 1);
    const tick = ticked ? round(between(size * 0.035, 4, 10)) : 0;
    const ticks = round(radius - width / 2 - between(size * 0.03, 4, 9) - tick / 2);
    return { centre, width, thumb, radius, tick, ticks, inner: round(ticked ? ticks - tick / 2 - 4 : radius - width / 2 - 6) };
  }
  const width = round(between(size * 0.055, 2, 6));
  const tick = ticked ? round(between(size * 0.06, 3, 8)) : 0;
  const ticks = round(centre - tick / 2);
  const radius = round(centre - width / 2 - (ticked ? tick + between(size * 0.03, 2, 5) : 0));
  return { centre, width, thumb: 0, radius, tick, ticks, inner: round(radius - width / 2 - between(size * 0.055, 2.5, 7)) };
}

export type DialProps = Omit<ComponentProps<"input">, "type" | "value" | "defaultValue" | "onChange" | "min" | "max" | "step" | "size" | "children"> & {
  /** "knob" is one of many on a desk. "ring" is the one thing on a card, with room in the middle. */
  look?: "knob" | "ring";
  value?: number;
  /** Where it starts, and where a double click takes it back to. */
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  /** On every step of the way. */
  onValueChange?: (value: number) => void;
  /** Once, when it's let go: the moment to save. */
  onValueCommit?: (value: number) => void;
  /** Writes the value with its unit, for the bubble and for screen readers: 21 → "21 °C". */
  format?: (value: number) => string;
  /** Where the light starts, when it isn't the lowest value: 0 for a balance, the present temperature for a heater. */
  origin?: number;
  /** A second place on the scale that nobody turns: the temperature it is, against the one that's wanted. */
  mark?: number;
  /** A line every so many units. */
  ticks?: number;
  /** Shows the value over a knob while it's held. */
  bubble?: boolean;
  /** Across, in pixels: from 32 to 280. It never outgrows its column. */
  size?: number;
  /** In the middle of a ring: a figure, a button. */
  children?: ReactNode;
};

/**
 * A number you turn. Drag a knob up or down, or go round it, and it follows
 * whichever you do; hold Shift to be exact, and double-click to take it back.
 * A ring has a thumb to pull along its arc.
 */
export function Dial({ look = "knob", value, defaultValue, min = 0, max = 100, step = 1, onValueChange, onValueCommit, format = String, origin, mark, ticks, bubble = false, size = look === "ring" ? 240 : 56, disabled, onKeyUp, onKeyDown, onFocus, onBlur, className, style, children, ref, ...props }: DialProps) {
  const ring = look === "ring";
  const id = useId();
  const field = useField({ ...props, disabled });
  const [own, setOwn] = useState(defaultValue ?? origin ?? min);
  const now = value ?? own;
  const span = max - min || 1;
  const share = (each: number) => (between(each, min, max) - min) / span;
  const place = plan(size, ring, Boolean(ticks));

  const root = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [held, setHeld] = useState(false);
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(false);
  // Only the first render says where things are; after that their springs do.
  const [first] = useState(() => ({ at: share(now), from: share(origin ?? min), mark: share(mark ?? min) }));

  const draw = () => {
    const element = root.current;
    if (!element) return;
    const at = turn.current!.value + pull.current!.value;
    const from = start.current!.value;
    const [low, high] = [Math.min(at, from), Math.max(at, from)];
    // Pulled past its end, the track gives with the thumb.
    const whole = ring ? arc(place.centre, place.radius, Math.min(0, at), Math.max(1, at)) : null;
    const lit = arc(place.centre, place.radius, low, high);
    for (const path of element.querySelectorAll<SVGPathElement>("path[data-draws]")) {
      if (path.dataset.draws === "ticks") path.setAttribute("d", arc(place.centre, place.ticks, low, high));
      else if (path.dataset.draws === "lit") path.setAttribute("d", lit);
      else if (whole) path.setAttribute("d", whole);
    }
    element.style.setProperty("--lit", String(origin === undefined && !ring ? between((high - low) * 60, 0, 1) : 1));
    element.style.setProperty("--turn", `${round(angleOf(at))}deg`);
  };
  const latest = useRef({ draw, share, onValueCommit });
  useIsomorphicLayoutEffect(() => {
    latest.current = { draw, share, onValueCommit };
  });
  const turn = useRef<LiveSpring>(null);
  const pull = useRef<LiveSpring>(null);
  const start = useRef<LiveSpring>(null);
  const second = useRef<LiveSpring>(null);
  useIsomorphicLayoutEffect(() => {
    const redraw = () => latest.current.draw();
    // Each is made before any of them draws.
    const springs = [first.at, 0, first.from].map((at) => createSpring(at, redraw, 0.0004));
    [turn.current, pull.current, start.current] = springs;
    second.current = createSpring(first.mark, (at) => root.current?.style.setProperty("--second", `${round(angleOf(at))}deg`), 0.0004);
    return () => [...springs, second.current!].forEach((spring) => spring.stop());
  }, []);
  useIsomorphicLayoutEffect(() => latest.current.draw(), [size, look, Boolean(ticks), origin === undefined]);

  // Changed by anything but the hand on it, it turns to its new place.
  const holding = useRef(false);
  const go = (spring: LiveSpring | null, to: number) => {
    if (!spring || spring.target === to) return;
    if (keyboardInitiated()) spring.jump(to);
    else spring.to(to, { response: 0.4 });
  };
  const [target, source, other] = [share(now), share(origin ?? min), share(mark ?? min)];
  useIsomorphicLayoutEffect(() => {
    if (!holding.current) go(turn.current, target);
  }, [target]);
  useIsomorphicLayoutEffect(() => go(start.current, source), [source]);
  useIsomorphicLayoutEffect(() => go(second.current, other), [other]);

  const say = (next: number) => {
    if (input.current && Number(input.current.value) !== next) setNativeValue(input.current, String(next));
  };
  const each = step / span;
  const coarse = each * SWEEP > 11;
  /** What a hand here, which may be past an end, makes of it. `length` is the arc's, in pixels. */
  const seat = (raw: number, length: number) => {
    const inside = between(raw, 0, 1);
    const next = snap(min + inside * span, min, max, step);
    const near = share(next);
    return { next, at: coarse ? near + detent((inside - near) / each) * each : inside, past: prefersReducedMotion() ? 0 : rubberband((raw - inside) * length, ...GIVE) / length };
  };
  /** The other way: where the hand would be for it to be drawn here. */
  const under = (drawn: number, length: number) => {
    const inside = between(drawn, 0, 1);
    if (drawn !== inside) return inside + unrubberband((drawn - inside) * length, ...GIVE) / length;
    const near = share(snap(min + inside * span, min, max, step));
    return coarse ? near + undetent((inside - near) / each) * each : inside;
  };
  const follow = (raw: number, length: number, behind = 0, meant = true) => {
    const { next, at, past } = seat(raw, length);
    turn.current!.jump(at + behind);
    if (past !== 0 || pull.current!.value !== 0) pull.current!.jump(past);
    if (meant) say(next);
  };
  const settle = () => {
    pull.current!.to(0, { response: 0.32, damping: 0.62 });
    turn.current!.to(latest.current.share(Number(input.current?.value)), { response: 0.24 });
    latest.current.onValueCommit?.(Number(input.current?.value));
  };

  const release = useRef<(() => void) | null>(null);
  useEffect(() => () => release.current?.(), []);
  /** Ends what the wheel is doing, for a hand to take over. */
  const unwheel = useRef<(() => void) | null>(null);
  /** The last tap that held still on the thumb: what with, and when. */
  const tapped = useRef({ by: "", at: Number.NEGATIVE_INFINITY });
  const home = defaultValue ?? origin;
  useFormReset(input, () => {
    // A value that the page keeps is the page's to put back, unless it says what to.
    const back = defaultValue ?? (value === undefined ? (origin ?? min) : now);
    if (back === now) return;
    setOwn(back);
    onValueChange?.(back);
  });

  const goHome = () => {
    if (home === undefined) return;
    say(snap(home, min, max, step));
    latest.current.onValueCommit?.(Number(input.current?.value));
  };
  const onPointerDown = (event: PointerEvent<HTMLSpanElement>) => {
    const element = root.current;
    if (!element || isOff(element) || event.button !== 0 || release.current || (event.target as Element).closest(".bisel-dial-centre")) return;
    unwheel.current?.();
    const box = element.getBoundingClientRect();
    const scale = box.width / size;
    const centre = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    const seen = (at: { clientX: number; clientY: number }) => ({ angle: (Math.atan2(at.clientX - centre.x, centre.y - at.clientY) * 180) / Math.PI, away: Math.hypot(at.clientX - centre.x, at.clientY - centre.y) });
    const pressed = seen(event);
    const onThumb = !ring || Boolean((event.target as Element).closest(".bisel-dial-thumb"));
    const length = (place.radius * scale * SWEEP * Math.PI) / 180;

    /** Round, by the angle; or along a line, up and down or across. A knob finds out which from the hand. */
    let way: "round" | "line" | null = ring || pressed.away > place.inner * scale + 1 ? "round" : null;
    let axis: "x" | "y" = "y";
    const drawn = () => turn.current!.value + pull.current!.value;
    // Pressed in the opening at the bottom it goes to the nearer end.
    let raw = onThumb ? under(drawn(), length) : between((turnTo(0, pressed.angle) - START) / SWEEP, 0, 1);
    const begun = raw;
    // Caught on its way somewhere it stops, but that alone says nothing: it only takes a new value if it's turned.
    const going = turn.current!.value !== turn.current!.target;
    let meant = !onThumb;
    let behind = 0;
    let approach: LiveSpring | null = null;
    let caught = false;
    let letGoCursor: (() => void) | null = null;
    let before = { ...pressed, x: event.clientX, y: event.clientY };
    const taken = before;
    // How far it has gone round the middle, and how far its direction has turned meanwhile: both together make a circle.
    let swept = 0;
    let turned = 0;
    let heading: { angle: number | null; x: number; y: number } = { angle: null, x: event.clientX, y: event.clientY };

    /** What's on screen catches up with a sudden change of `raw` while the hand goes on. */
    const close = () => {
      const { at, past } = seat(raw, length);
      const gap = drawn() - at - past;
      approach?.stop();
      behind = 0;
      if (prefersReducedMotion() || Math.abs(gap) < 0.002) return;
      approach = createSpring(gap, (left) => {
        behind = left;
        follow(raw, length, behind, meant);
      }, 0.001);
      behind = gap;
      approach.to(0, { response: 0.26 });
    };
    const take = () => {
      caught = true;
      holding.current = true;
      setHeld(true);
      setFocused(false);
      letGoCursor = holdCursor(way === "round" ? "grabbing" : "ns-resize");
      input.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
      if (!onThumb) close();
      follow(raw, length, behind, meant);
    };
    const isCircle = (x: number, y: number, angle: number) => {
      if (Math.hypot(x - heading.x, y - heading.y) >= 5) {
        const next = (Math.atan2(y - heading.y, x - heading.x) * 180) / Math.PI;
        if (heading.angle !== null) turned += turnTo(heading.angle, next);
        heading = { angle: next, x, y };
      }
      swept += turnTo(before.angle, angle);
      return Math.abs(swept) > 32 && Math.abs(turned) > 32 && swept * turned > 0;
    };
    const onMove = (moved: globalThis.PointerEvent) => {
      if (moved.pointerId !== event.pointerId) return;
      const at = { ...seen(moved), x: moved.clientX, y: moved.clientY };
      const [dx, dy] = [at.x - taken.x, at.y - taken.y];
      if (!caught) {
        // A finger on the ring, but not on its thumb, may be about to scroll the page.
        if (Math.hypot(dx, dy) > 8) release.current?.();
        return;
      }
      if (way === null) {
        if (Math.hypot(dx, dy) < 3) return;
        way = "line";
        axis = Math.abs(dx) > Math.abs(dy) * 1.2 ? "x" : "y";
        letGoCursor?.();
        letGoCursor = holdCursor(axis === "x" ? "ew-resize" : "ns-resize");
      }
      meant ||= !going || Math.hypot(dx, dy) >= 4;
      const rate = moved.shiftKey ? FINE : 1;
      if (way === "round") {
        const by = turnTo(before.angle, at.angle);
        raw += (by / SWEEP) * rate;
        // Once round past an end is the same place again.
        if (raw > 1 + 360 / SWEEP) raw -= 360 / SWEEP;
        else if (raw < -360 / SWEEP) raw += 360 / SWEEP;
        // Across the middle the angle flips over: it's followed, not jumped to.
        if (Math.abs(by) > 40) close();
      } else {
        raw = between(raw + ((axis === "x" ? at.x - before.x : before.y - at.y) / TRAVEL) * rate, -0.4, 1.4);
        if (!ring && isCircle(at.x, at.y, at.angle)) {
          way = "round";
          letGoCursor?.();
          letGoCursor = holdCursor("grabbing");
          raw = begun + (swept / SWEEP) * rate;
          close();
        }
      }
      before = at;
      follow(raw, length, behind, meant);
    };
    const end = () => {
      approach?.stop();
      release.current = null;
      holding.current = false;
      setHeld(false);
      letGoCursor?.();
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onCancel);
      if (caught) settle();
    };
    const onUp = (up: globalThis.PointerEvent) => {
      if (up.pointerId !== event.pointerId) return;
      if (!caught) take();
      end();
      // Twice in one place, on what turns and not beside it, takes it back.
      const still = onThumb && Math.hypot(up.clientX - taken.x, up.clientY - taken.y) < 4;
      // How quick a mouse's double click has to be is set on the computer, and the browser says when there's been one.
      const twice = still && up.pointerType !== "mouse" && up.timeStamp - tapped.current.at < 350;
      tapped.current = { by: still ? up.pointerType : "", at: still && !twice ? up.timeStamp : Number.NEGATIVE_INFINITY };
      if (twice) goHome();
    };
    const onCancel = (cancel: globalThis.PointerEvent) => cancel.pointerId === event.pointerId && end();
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onCancel);
    release.current = end;
    if (event.pointerType !== "touch" || onThumb) take();
  };

  // The wheel turns it only while it has the focus, and only for a movement that began on it.
  const scroll = useRef(follow);
  const finish = useRef(settle);
  useIsomorphicLayoutEffect(() => {
    scroll.current = follow;
    finish.current = settle;
  });
  useEffect(() => {
    const element = root.current;
    if (!active || !element || field.disabled) return;
    let timer = 0;
    let raw = 0;
    let whose: "dial" | "page" | null = null;
    const rest = () => {
      if (whose === "dial") {
        holding.current = false;
        finish.current();
      }
      whose = null;
    };
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || release.current || isOff(element) || !wheelBeganIn(element)) return;
      const by = -wheelDistance(event);
      if (whose === null) {
        raw = turn.current!.target;
        // Already at that end, it's the page that moves.
        whose = (by > 0 && raw >= 1) || (by < 0 && raw <= 0) ? "page" : "dial";
      }
      clearTimeout(timer);
      timer = window.setTimeout(rest, WHEEL_REST);
      if (whose === "page") return;
      event.preventDefault();
      holding.current = true;
      raw = between(raw + by * Math.max(1 / 700, step / span / 80), 0, 1);
      scroll.current(raw, 1);
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    const stop = () => {
      clearTimeout(timer);
      rest();
    };
    unwheel.current = stop;
    return () => {
      stop();
      unwheel.current = null;
      element.removeEventListener("wheel", onWheel);
    };
  }, [active, field.disabled, step, span]);

  const { centre, width, radius, inner } = place;
  // The lit upper edge of the light, and the shaded one of the groove.
  const lip = round(Math.min(1.5, width * 0.28));
  const whole = arc(centre, radius, 0, 1);
  const lit = { "data-draws": "lit", d: arc(centre, radius, Math.min(first.at, first.from), Math.max(first.at, first.from)) };
  const percent = (each: number) => `${round((each / size) * 100)}%`;
  const lines = ticks ? Array.from({ length: Math.min(181, Math.floor(span / ticks + 1e-6) + 1) }, (_, index) => ((index * ticks) / span) * SWEEP + START) : [];
  return (
    <span
      ref={root}
      data-look={look}
      data-held={held || undefined}
      data-focus={(focused && !held) || undefined}
      data-disabled={field.disabled || undefined}
      onPointerDown={onPointerDown}
      onDoubleClick={() => tapped.current.by === "mouse" && goHome()}
      // The press must not take the focus away again, nor start a selection.
      onMouseDown={(event) => !(event.target as Element).closest(".bisel-dial-centre") && event.preventDefault()}
      className={cn("bisel-dial", className)}
      style={{ "--turn": `${round(angleOf(first.at))}deg`, "--second": `${round(angleOf(first.mark))}deg`, "--lit": origin === undefined && !ring ? between(Math.abs(first.at - first.from) * 60, 0, 1) : 1, width: size, ...style } as React.CSSProperties}
    >
      <input
        ref={useMergedRefs(input, ref)}
        type="range"
        // Clockwise is more, whichever way the text runs.
        dir="ltr"
        min={min}
        max={max}
        step={step}
        value={now}
        aria-valuetext={format === String ? undefined : format(now)}
        onChange={(event) => {
          const next = Number(event.target.value);
          setOwn(next);
          onValueChange?.(next);
        }}
        onKeyUp={both(onKeyUp, (event) => void (/^(Arrow|Page|Home|End|Backspace|Delete)/.test(event.key) && onValueCommit?.(now)))}
        onFocus={both(onFocus, (event) => {
          setActive(true);
          setFocused(event.currentTarget.matches(":focus-visible"));
        })}
        onKeyDown={both(onKeyDown, (event) => {
          if (event.key !== "Shift") setFocused(true);
          if ((event.key === "Backspace" || event.key === "Delete") && home !== undefined) say(snap(home, min, max, step));
        })}
        onBlur={both(onBlur, () => {
          setActive(false);
          setFocused(false);
        })}
        className="bisel-dial-input"
        {...field}
      />
      {!ring && <svg aria-hidden viewBox={`0 0 ${size} ${size}`} fill="none" strokeLinecap="round" className="bisel-dial-glow" style={{ filter: `blur(${round(width * 0.9)}px)` }}><path {...lit} strokeWidth={round(width * 1.6)} /></svg>}
      <svg aria-hidden viewBox={`0 0 ${size} ${size}`} fill="none" strokeLinecap="round">
        {lines.length > 0 && (
          <>
            <mask id={`${id}-ticks`} maskUnits="userSpaceOnUse" x="0" y="0" width={size} height={size}>
              {lines.map((angle) => <line key={angle} x1={centre} x2={centre} y1={round(centre - place.ticks - place.tick / 2)} y2={round(centre - place.ticks + place.tick / 2)} transform={`rotate(${round(angle)} ${centre} ${centre})`} stroke="white" strokeLinecap="butt" className="bisel-dial-tick" />)}
            </mask>
            <g mask={`url(#${id}-ticks)`} strokeLinecap="butt" strokeWidth={place.tick + 2}>
              <circle cx={centre} cy={centre} r={place.ticks} className="bisel-dial-ticks" />
              <path data-draws="ticks" d={arc(centre, place.ticks, Math.min(first.at, first.from), Math.max(first.at, first.from))} className="bisel-dial-ticks-lit" />
            </g>
          </>
        )}
        <path data-draws="track" d={whole} strokeWidth={width} className="bisel-dial-groove" />
        <path data-draws="track" d={whole} strokeWidth={round(width - lip)} transform={`translate(0 ${lip / 2})`} className="bisel-dial-track" />
        {/* On a ring the light ends under the thumb, and starts flat against its mark. */}
        <g strokeLinecap={ring && origin !== undefined ? "butt" : "round"}>
          <path {...lit} strokeWidth={width} className="bisel-dial-edge" />
          <path {...lit} strokeWidth={round(width - lip)} transform={`translate(0 ${lip / 2})`} className="bisel-dial-lit" />
        </g>
      </svg>
      {mark !== undefined && <span aria-hidden className="bisel-dial-second"><span style={{ top: percent(centre - radius - width / 2), height: percent(width) }} /></span>}
      {ring ? (
        <>
          <span aria-hidden className="bisel-dial-arm"><span className="bisel-dial-thumb" style={{ width: percent(place.thumb), height: percent(place.thumb), top: percent(centre - radius - place.thumb / 2) }} /></span>
          {children && <span className="bisel-dial-centre" style={{ inset: percent(centre - inner) }}>{children}</span>}
        </>
      ) : (
        <span aria-hidden className="bisel-dial-cap" style={{ inset: percent(centre - inner) }}>
          <span className="bisel-dial-line" />
          {bubble && <span className="bisel-dial-bubble">{format(now)}</span>}
        </span>
      )}
    </span>
  );
}
