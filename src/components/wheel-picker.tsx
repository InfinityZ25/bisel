"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { holdCursor } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { keyboardInitiated } from "../lib/modality.js";
import { createSpring, project, rubberband, velocityTracker, type LiveSpring } from "../lib/spring.js";
import { between } from "../lib/steps.js";
import { WHEEL_REST, wheelBeganIn, wheelDistance } from "../lib/wheel.js";

import { useField } from "./field.js";

/** A row's height, and how much of the drum it takes. The drum is as big as that makes it. */
const ROW = 36;
const ANGLE = 21;
const RADIUS = ROW / ((ANGLE * Math.PI) / 180);
/** Nothing past this is drawn: it's round the back. */
const EDGE = 84;

export type WheelOption = { value: string; label: string };

export type WheelPickerProps = {
  /** What is being chosen. Read aloud with the row in the middle. */
  label: string;
  /** Words, or words with a value of their own. */
  options: (WheelOption | string)[];
  value?: string;
  defaultValue?: string;
  /** For every row that passes the middle. */
  onValueChange?: (value: string) => void;
  /** Once, when it comes to rest: the moment to save. */
  onValueCommit?: (value: string) => void;
  /** Goes round: after the last one comes the first, as with minutes. */
  loop?: boolean;
  /** Stays beside the row in the middle: "h", "min". */
  unit?: ReactNode;
  /** How many rows show at once: 3, 5 or 7. */
  rows?: number;
  name?: string;
  disabled?: boolean;
  className?: string;
};

const Joined = createContext(false);

/** Where a row is on the drum, when it's this many rows from the middle. In the band there's only room for the nearest. */
function onDrum(away: number, inBand: boolean) {
  const angle = away * ANGLE;
  const turned = (angle * Math.PI) / 180;
  if (Math.abs(angle) > (inBand ? ANGLE * 1.2 : EDGE)) return { visibility: "hidden" } as const;
  return {
    visibility: "visible",
    opacity: Math.max(0, Math.cos(turned) ** 1.6).toFixed(3),
    transform: `translate3d(0, ${(RADIUS * Math.sin(turned)).toFixed(2)}px, ${(RADIUS * (Math.cos(turned) - 1)).toFixed(2)}px) rotateX(${(-angle).toFixed(2)}deg)`,
  } as const;
}

/** How far an index is from a place, the short way round if the list goes round. */
function distance(index: number, place: number, count: number, loop: boolean) {
  const away = index - place;
  return loop ? away - Math.round(away / count) * count : away;
}

/**
 * A drum of choices to throw. It keeps the speed it's let go at, slows as it
 * would if it were real, and always stops on a row. Press a row to bring it to
 * the middle; type to go straight to one.
 */
export function WheelPicker({ label, options, value, defaultValue, onValueChange, onValueCommit, loop = false, unit, rows = 5, name, disabled = false, className }: WheelPickerProps) {
  const joined = useContext(Joined);
  const field = useField<{ id?: string; name?: string; "aria-describedby"?: string }>({ name });
  const list = useMemo(() => options.map((option) => (typeof option === "string" ? { value: option, label: option } : option)), [options]);
  const count = list.length;
  const goesRound = loop && count > rows;
  const [own, setOwn] = useState(defaultValue ?? list[0]?.value);
  const now = value ?? own;
  const at = Math.max(0, list.findIndex((option) => option.value === now));
  const [first] = useState(at);
  const [held, setHeld] = useState(false);
  const [focused, setFocused] = useState(false);

  const root = useRef<HTMLDivElement>(null);
  const select = useRef<HTMLSelectElement>(null);
  const spring = useRef<LiveSpring>(null);
  /** Who is moving it. What it passes is only news when that's a hand, or the throw it gave. */
  const mover = useRef<"hand" | "throw" | null>(null);
  const passed = useRef(at);
  const latest = useRef({ list, goesRound, onValueChange, onValueCommit });
  useIsomorphicLayoutEffect(() => {
    latest.current = { list, goesRound, onValueChange, onValueCommit };
  });

  const draw = (place: number) => {
    const { list: all, goesRound: round } = latest.current;
    for (const layer of root.current?.querySelectorAll<HTMLElement>(".bisel-wheel-rows") ?? []) {
      const inBand = Boolean(layer.closest(".bisel-wheel-near"));
      for (let index = 0; index < layer.children.length; index += 1) {
        const row = layer.children[index] as HTMLElement;
        const look = onDrum(distance(index, place, all.length, round), inBand);
        if (look.visibility === "hidden" && row.style.visibility === "hidden") continue;
        Object.assign(row.style, look);
      }
    }
  };
  useIsomorphicLayoutEffect(() => {
    const made = createSpring(first, (place, speed) => {
      draw(place);
      const { list: all, onValueChange: change, onValueCommit: commit } = latest.current;
      if (!mover.current || !all.length) return;
      const index = between(((Math.round(place) % all.length) + all.length) % all.length, 0, all.length - 1);
      const middle = latest.current.goesRound ? index : between(Math.round(place), 0, all.length - 1);
      if (middle !== passed.current) {
        passed.current = middle;
        setOwn(all[middle].value);
        change?.(all[middle].value);
      }
      if (mover.current === "throw" && speed === 0 && place === spring.current?.target) {
        mover.current = null;
        commit?.(all[middle].value);
      }
    }, 0.002);
    spring.current = made;
    return () => made.stop();
  }, []);

  // Changed by anything but the hand on it, it turns there, the short way round.
  useIsomorphicLayoutEffect(() => {
    if (!spring.current || passed.current === at) return;
    passed.current = at;
    mover.current = null;
    const to = goesRound ? Math.round(spring.current.target) + distance(at, Math.round(spring.current.target), count, true) : at;
    if (keyboardInitiated()) spring.current.jump(to);
    else spring.current.to(to, { response: 0.45 });
  }, [at, count, goesRound]);
  // A different list is drawn where it stands.
  useIsomorphicLayoutEffect(() => {
    if (spring.current) draw(spring.current.value);
  }, [list, goesRound, unit]);

  const inside = (place: number) => (goesRound ? place : between(place, 0, count - 1));
  /** Lets it go at a speed, in rows a second. */
  const letGo = (speed: number) => {
    const from = spring.current!.value;
    const to = inside(Math.round(from + (Math.abs(speed) < 1.5 ? 0 : project(speed, 0.995))));
    const way = to - from;
    // On this spring a speed and a distance that agree make one long, even slowing down, with no pull at the end of it.
    const response = way * speed > 0 ? between((2 * Math.PI * way) / speed, 0.35, 3) : 0.35;
    mover.current = "throw";
    spring.current!.to(to, { response, velocity: speed });
  };

  const release = useRef<(() => void) | null>(null);
  useEffect(() => () => release.current?.(), []);
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const element = root.current;
    if (disabled || !element || event.button !== 0 || release.current) return;
    const box = element.getBoundingClientRect();
    const moving = Math.abs(spring.current!.velocity) > 1.5;
    const start = event.clientY;
    const from = spring.current!.value;
    const speed = velocityTracker();
    speed.add(event.timeStamp, from);
    let gone = 0;
    // Caught, even in the middle of a throw.
    mover.current = "hand";
    spring.current!.jump(from);
    setHeld(true);
    const letGoCursor = holdCursor("grabbing");
    select.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    const onMove = (moved: globalThis.PointerEvent) => {
      if (moved.pointerId !== event.pointerId) return;
      gone = Math.max(gone, Math.abs(moved.clientY - start));
      const wanted = from + (start - moved.clientY) / ROW;
      const kept = inside(wanted);
      spring.current!.jump(kept + rubberband((wanted - kept) * ROW, 26, 0.4) / ROW);
      speed.add(moved.timeStamp, spring.current!.value);
    };
    const end = () => {
      release.current = null;
      setHeld(false);
      letGoCursor();
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onUp);
    };
    const onUp = (up: globalThis.PointerEvent) => {
      if (up.pointerId !== event.pointerId) return;
      end();
      // Held still before it's let go, it isn't thrown.
      speed.add(up.timeStamp, spring.current!.value);
      if (gone >= 4 || moving) return letGo(up.type === "pointerup" ? speed.velocity() : 0);
      // Pressed on a row, that one comes to the middle.
      const high = between((up.clientY - box.top - box.height / 2) / RADIUS, -1, 1);
      const pressed = Math.round(((Math.asin(high) * 180) / Math.PI) / ANGLE);
      mover.current = "throw";
      spring.current!.to(inside(Math.round(from) + pressed), { response: 0.36 });
    };
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onUp);
    release.current = end;
  };

  useEffect(() => {
    const element = root.current;
    if (!element || disabled) return;
    let timer = 0;
    let place = 0;
    let quiet = 0;
    let whose: "wheel" | "page" | null = null;
    const rest = () => {
      whose = null;
    };
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || release.current || !wheelBeganIn(element)) return;
      const by = between(wheelDistance(event) / ROW, -1, 1);
      if (whose === null) {
        place = spring.current!.value;
        // Nothing more that way: it's the page that moves.
        whose = !latest.current.goesRound && ((by > 0 && place >= latest.current.list.length - 1) || (by < 0 && place <= 0)) ? "page" : "wheel";
      }
      clearTimeout(timer);
      timer = window.setTimeout(rest, WHEEL_REST);
      if (whose === "page") return;
      event.preventDefault();
      place = latest.current.goesRound ? place + by : between(place + by, 0, latest.current.list.length - 1);
      mover.current = "hand";
      spring.current!.to(place, { response: 0.14 });
      clearTimeout(quiet);
      quiet = window.setTimeout(() => {
        mover.current = "throw";
        place = Math.round(place);
        spring.current!.to(place, { response: 0.3 });
      }, 90);
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      clearTimeout(timer);
      clearTimeout(quiet);
      element.removeEventListener("wheel", onWheel);
    };
  }, [disabled]);

  const longest = list.reduce((long, option) => (option.label.length > long.length ? option.label : long), "");
  const height = Math.round(2 * RADIUS * Math.sin((Math.min(EDGE, (rows / 2) * ANGLE) * Math.PI) / 180));
  // The quiet rows are only drawn: they fade as they go round, and the select is where they're read.
  const drum = (quiet: boolean) => (
    <span className="bisel-wheel-rows">
      {list.map((option, index) => <span key={option.value} data-row={quiet ? option.label : undefined} style={onDrum(distance(index, first, count, goesRound), !quiet) as React.CSSProperties}>{quiet ? null : option.label}</span>)}
    </span>
  );
  return (
    <div
      ref={root}
      data-held={held || undefined}
      data-focus={(focused && !held) || undefined}
      data-disabled={disabled || undefined}
      onPointerDown={onPointerDown}
      onMouseDown={(event) => event.preventDefault()}
      className={cn("bisel-wheel text-title", className)}
      style={{ height }}
    >
      {!joined && <span aria-hidden className="bisel-wheel-band raised" />}
      <select
        ref={select}
        // Open as a list, the keys and typing move through it without a menu.
        size={rows}
        aria-label={label}
        value={now}
        disabled={disabled}
        onChange={(event) => {
          setOwn(event.target.value);
          onValueChange?.(event.target.value);
          onValueCommit?.(event.target.value);
        }}
        onFocus={(event) => setFocused(event.currentTarget.matches(":focus-visible"))}
        onKeyDown={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="bisel-wheel-select"
        {...field}
      >
        {list.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <span aria-hidden className="bisel-wheel-column">
        <span className="invisible h-0 overflow-hidden px-4">{longest}</span>
        <span className="bisel-wheel-far">{drum(true)}</span>
        <span className="bisel-wheel-near">{drum(false)}</span>
      </span>
      {unit && <span aria-hidden className="bisel-wheel-unit">{unit}</span>}
    </div>
  );
}

export type WheelPickerGroupProps = {
  /** What the columns say together: "Starts at". */
  label: string;
  /** WheelPickers, side by side. */
  children: ReactNode;
  className?: string;
};

/** Several wheels behind one band: hours and minutes, a day and a month. */
export function WheelPickerGroup({ label, children, className }: WheelPickerGroupProps) {
  return (
    <div role="group" aria-label={label} className={cn("bisel-wheels", className)}>
      <span aria-hidden className="bisel-wheel-band raised" />
      <Joined value={true}>{children}</Joined>
    </div>
  );
}
