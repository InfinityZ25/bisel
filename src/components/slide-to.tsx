"use client";

import { useEffect, useId, useRef, useState, type ComponentProps, type PointerEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { both, isOff } from "../lib/events.js";
import { holdCursor, still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { ArrowRight, Check } from "../lib/icons.js";
import { useInstrument, type LampTone } from "../lib/instruments.js";
import { followPress, useRelease } from "../lib/press.js";
import { useMergedRefs } from "../lib/refs.js";
import { onSize } from "../lib/size.js";
import { createSpring, prefersReducedMotion, project, rubberband, velocityTracker, type LiveSpring } from "../lib/spring.js";
import { between } from "../lib/steps.js";

import { useWords } from "./provider.js";
import { Spinner } from "./spinner.js";

/** How long a key is held for it to go across, in milliseconds. */
const HELD = 620;

const slideToWords = { holdHow: say.holdHow, pressAgain: say.pressAgain, stepDone: say.stepDone };

export type SlideToProps = Omit<ComponentProps<"button">, "type" | "onClick" | "children"> & {
  /** What it says while it waits: "Slide to answer". */
  children: ReactNode;
  /** Once, when it lands. Give back a promise and it waits there until that's done; if it fails, it runs back. */
  onSlide: () => void | Promise<unknown>;
  /** What it says when that's done: "Paid". Left out, "Done". */
  done?: ReactNode;
  /** What's on the grip: an arrow, unless you say otherwise. */
  icon?: ReactNode;
  tone?: Extract<LampTone, "accent" | "good" | "bad">;
  size?: "md" | "lg";
  /** How long it stays done before it can be slid again, in milliseconds. `false` leaves it there for good. */
  again?: number | false;
  /** As it reaches the end: for a clack. */
  onLand?: () => void;
  /** As it's back where it began, let go too soon or turned down. */
  onBack?: () => void;
};

/**
 * Something done by sliding it across: to answer, to pay, to switch off. It
 * can't happen by a touch in passing, and it needs no question afterwards. It
 * takes the width it's given. With no room for that, use HoldButton.
 */
export function SlideTo({ children, onSlide, done, icon, tone = "accent", size = "lg", again = 1800, onLand, onBack, disabled, className, ref, ...props }: SlideToProps) {
  const t = useWords(slideToWords);
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState<"ready" | "asked" | "busy" | "done">("ready");
  /** As of now, and not as of the last time it was drawn. */
  const phase = useRef<"ready" | "landing" | "busy" | "done" | "back">("ready");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const release = useRelease();
  const holding = useRef(false);
  const calls = useRef({ onSlide, onLand, onBack, again });
  useIsomorphicLayoutEffect(() => {
    calls.current = { onSlide, onLand, onBack, again };
  });

  const part = (name: string) => button.current!.querySelector<HTMLElement>(`.bisel-slideto-${name}`)!;
  const measure = () => {
    const element = button.current!;
    const grip = part("grip");
    return { way: getComputedStyle(element).direction === "rtl" ? -1 : 1, room: element.clientWidth - grip.offsetWidth - 2 * grip.offsetTop };
  };
  /** Read once for each press, and again when its size changes. */
  const space = useRef({ way: 1, room: 0 });
  const at = useRef<LiveSpring>(null);
  const draw = (value: number) => {
    const { way, room } = space.current;
    if (!button.current) return;
    // It can't leave its track: pulled past an end it's pressed against it.
    const inside = between(value, 0, room);
    const x = way * inside;
    // At rest it's the styles that place it, whichever way the page is read by then.
    const moved = (transform: string) => (value === 0 ? "" : transform);
    part("grip").style.transform = moved(`translateX(${x.toFixed(2)}px) scaleX(${(1 - Math.min(0.12, Math.abs(value - inside) / 90)).toFixed(4)})`);
    // A window with what's lit in it slides one way, and what's in it the other, so that it stands still.
    const hidden = (room - inside) * way;
    const pane = part("lit").firstElementChild as HTMLElement;
    pane.style.transform = moved(`translateX(${(-hidden).toFixed(2)}px)`);
    (pane.firstElementChild as HTMLElement).style.transform = moved(`translateX(${hidden.toFixed(2)}px)`);
    part("words").style.opacity = String(between(1 - (inside / (room || 1)) * 0.5, 0, 1));
    if (phase.current === "back" && at.current?.target === 0 && value === 0) {
      phase.current = "ready";
      calls.current.onBack?.();
    }
    if (phase.current === "landing" && value >= room - 0.5) land();
  };
  const passing = useRef<Animation[]>([]);
  const latest = useRef(draw);
  useIsomorphicLayoutEffect(() => {
    latest.current = draw;
  });
  useIsomorphicLayoutEffect(() => {
    at.current = createSpring(0, (value) => latest.current(value), 0.3);
    const stop = onSize([button.current!], () => {
      space.current = measure();
      const there = phase.current === "busy" || phase.current === "done";
      if (phase.current !== "landing" && !release.current) at.current!.jump(there ? space.current.room : 0);
    });
    return () => {
      stop();
      at.current!.stop();
      passing.current.forEach((each) => each.cancel());
      clearTimeout(timer.current);
    };
  }, []);

  const back = (velocity = 0) => {
    if (phase.current === "ready" && at.current!.value === 0) return;
    phase.current = "back";
    if (still()) at.current!.jump(0);
    else at.current!.to(0, { response: 0.4, damping: 0.78, velocity });
  };
  const finish = () => {
    phase.current = "done";
    setState("done");
    const { again } = calls.current;
    if (again === false) return;
    timer.current = setTimeout(() => {
      setState("ready");
      back();
    }, again);
  };
  function land() {
    if (phase.current === "busy" || phase.current === "done") return;
    phase.current = "busy";
    holding.current = false;
    clearTimeout(timer.current);
    calls.current.onLand?.();
    const result = calls.current.onSlide();
    if (!result) return finish();
    setState("busy");
    result.then(finish, () => {
      if (!button.current) return;
      setState("ready");
      back();
    });
  }
  const goTo = (velocity?: number) => {
    phase.current = "landing";
    if (still()) at.current!.jump(space.current.room);
    else at.current!.to(space.current.room, { response: 0.26, damping: 0.92, velocity });
  };

  const free = () => (phase.current === "ready" || phase.current === "back") && !disabled && !isOff(button.current);
  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 || release.current || !free()) return;
    space.current = measure();
    const { way, room } = space.current;
    if (!(event.target as Element).closest(".bisel-slideto-grip")) {
      // Pressed beside it, it shows what to do by setting off.
      if (!still() && at.current!.value === 0) {
        phase.current = "back";
        at.current!.to(0, { response: 0.42, damping: 0.5, velocity: 420 });
      }
      return;
    }
    clearTimeout(timer.current);
    setState("ready");
    const from = at.current!.value;
    at.current!.jump(from);
    phase.current = "ready";
    const letGoCursor = holdCursor("grabbing");
    const speed = velocityTracker();
    button.current!.setAttribute("data-held", "");
    const onMove = (moved: globalThis.PointerEvent) => {
      const x = from + (moved.clientX - event.clientX) * way;
      speed.add(moved.timeStamp, x);
      const inside = between(x, 0, room);
      at.current!.jump(inside + rubberband(x - inside, 40, 0.3));
    };
    const end = (cancelled: boolean) => {
      release.current = null;
      button.current?.removeAttribute("data-held");
      letGoCursor();
      unfollow();
      const thrown = speed.velocity();
      const reached = at.current!.value;
      if (!cancelled && (reached > room * 0.94 || (thrown > 200 && reached + project(thrown, 0.996) > room))) goTo(Math.max(0, thrown));
      else back(between(thrown, -2400, 2400));
    };
    const unfollow = followPress(event, onMove, (up) => {
      speed.add(up.timeStamp, from + (up.clientX - event.clientX) * way);
      end(false);
    }, () => end(true));
    release.current = () => end(true);
  };

  /** Held down on the keyboard it goes across by itself, and comes back if it's let go. */
  const hold = () => {
    if (!free() || holding.current) return;
    clearTimeout(timer.current);
    setState("ready");
    space.current = measure();
    holding.current = true;
    phase.current = "ready";
    if (!prefersReducedMotion()) at.current!.to(space.current.room * 0.93, { response: HELD / 1000 });
    timer.current = setTimeout(goTo, HELD);
  };
  const letGo = () => {
    if (!holding.current) return;
    holding.current = false;
    clearTimeout(timer.current);
    back();
  };
  /** A screen reader can press but not slide or hold, so for it that's twice. */
  const press = () => {
    if (!free()) return;
    space.current = measure();
    clearTimeout(timer.current);
    if (state === "asked") return goTo();
    setState("asked");
    phase.current = "ready";
    at.current!.to(space.current.room / 2, { response: 0.4 });
    timer.current = setTimeout(() => {
      setState("ready");
      back();
    }, 5000);
  };

  /** The light that goes over the words, the way they're to be slid. A few times as it comes into view, and then it rests. */
  const shine = () => {
    if (!button.current || still() || phase.current !== "ready" || isOff(button.current) || passing.current.some((each) => each.playState === "running")) return;
    const pane = part("shine");
    const { way } = measure();
    const [wide, own] = [button.current.clientWidth, pane.offsetWidth];
    const timing = { duration: 2100, iterations: 3, delay: 350 };
    const [from, to] = [-own * way, wide * way];
    const across = (first: number, last: number) => ({ transform: [`translateX(${first}px)`, `translateX(${last}px)`, `translateX(${last}px)`], offset: [0, 0.62, 1] });
    passing.current = [pane.animate({ ...across(from, to), opacity: [1, 1, 1] }, timing), pane.firstElementChild!.animate(across(-from, -to), timing)];
  };
  useInstrument(button, () => {
    shine();
    return false;
  });
  useEffect(() => {
    if (state !== "ready") passing.current.forEach((each) => each.cancel());
  }, [state]);

  const finished = state === "done";
  const words = finished ? (done ?? t.stepDone) : children;
  return (
    <>
      <button
        ref={useMergedRefs(button, ref)}
        type="button"
        {...props}
        disabled={disabled}
        aria-disabled={state === "busy" || finished || undefined}
        aria-busy={state === "busy" || undefined}
        aria-describedby={[props["aria-describedby"], `${id}-how`].filter(Boolean).join(" ")}
        data-lamp={tone}
        data-size={size}
        data-state={state}
        onPointerDown={both(props.onPointerDown, onPointerDown)}
        onPointerEnter={both(props.onPointerEnter, (event) => event.pointerType === "mouse" && shine())}
        onKeyDown={both(props.onKeyDown, (event) => {
          if (event.key === "Escape") return letGo();
          if (event.key !== " " && event.key !== "Enter") return;
          event.preventDefault();
          if (!event.repeat) hold();
        })}
        onKeyUp={(event) => {
          props.onKeyUp?.(event);
          if (event.key !== " " && event.key !== "Enter") return;
          event.preventDefault();
          letGo();
        }}
        onBlur={(event) => {
          props.onBlur?.(event);
          letGo();
        }}
        onClick={(event) => event.detail === 0 && press()}
        className={cn("bisel-slideto", className)}
      >
        <span className="bisel-slideto-words">{words}</span>
        <span aria-hidden className="bisel-slideto-shine"><span>{words}</span></span>
        <span aria-hidden className="bisel-slideto-lit"><span><span>{words}</span></span></span>
        <span aria-hidden className="bisel-slideto-grip">{state === "busy" ? <Spinner className="size-5" /> : finished ? <Check className="size-5" /> : (icon ?? <ArrowRight className="bisel-slideto-arrow size-5" />)}</span>
        <span id={`${id}-how`} hidden>{t.holdHow}</span>
      </button>
      <span role="status" className="sr-only">{finished ? (done ?? t.stepDone) : state === "asked" ? t.pressAgain : ""}</span>
    </>
  );
}
