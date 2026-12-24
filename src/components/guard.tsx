"use client";

import { useEffect, useId, useRef, useState, type ComponentProps, type CSSProperties, type PointerEvent, type ReactNode } from "react";

import { swallowClick } from "../lib/click.js";
import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { both, isOff } from "../lib/events.js";
import { holdCursor, still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { spring, useInstrument, type LampTone } from "../lib/instruments.js";
import { keyboardInitiated } from "../lib/modality.js";
import { focusByHand, followPress, useRelease } from "../lib/press.js";
import { useMergedRefs } from "../lib/refs.js";
import { rubberband, velocityTracker } from "../lib/spring.js";
import { between } from "../lib/steps.js";

import { useField, useFormReset } from "./field.js";
import { useWords } from "./provider.js";

/* The box over the switch, in ems, as it's drawn in gauges.css: how long and how deep it is, how far the eye is, and how far below the hinge that looks. */
const [LONG, DEEP, EYE, LOOK] = [6.1, 2, 34, 1.5];
/** Where it stays open by itself, and as far as it goes, in degrees. */
const [UP, MOST] = [112, 124];
const radians = (angle: number) => (angle * Math.PI) / 180;

/** How far below the hinge something so far along the box is seen, turned so far. */
function seenAt(angle: number, along: number) {
  const [sin, cos] = [Math.sin(radians(angle)), Math.cos(radians(angle))];
  return LOOK + (along * cos - DEEP * sin - LOOK) * (EYE / (EYE - along * sin - DEEP * cos));
}
/** The other way round: how far it's turned for that to be seen there. */
function turnedTo(seen: number, along: number) {
  let [low, high] = [0, MOST];
  for (let i = 0; i < 18; i++) {
    const middle = (low + high) / 2;
    if (seenAt(middle, along) > seen) low = middle;
    else high = middle;
  }
  return low;
}

const guardWords = { guardShut: say.guardShut, guardOpen: say.guardOpen, guardFell: say.guardFell };

export type GuardedSwitchProps = Omit<ComponentProps<"input">, "type" | "size" | "children"> & {
  /** Engraved on the plate. Say what happens: "Cut the power". */
  label?: ReactNode;
  onCheckedChange?: (checked: boolean) => void;
  /** "glass" lets you see how the switch stands. "striped" is metal, for what's worse. */
  cover?: "glass" | "striped";
  /** The colour of the glass, and of the lamp that's lit while it's on. */
  tone?: LampTone;
  /** How long the cover stays up when nobody's there, in milliseconds. After a throw it falls sooner. */
  shutAfter?: number;
  /** How wide the plate is, in pixels. Open, its cover stands three quarters of that above it: leave it the room, or have it with `room`. */
  size?: number;
  /** Keeps that room free above it. For a card, a dialog, or whatever else cuts off what stands out of it. */
  room?: boolean;
  /** As the cover goes up: for a creak. */
  onLift?: () => void;
  /** As it hits the plate again: for a clack. */
  onShut?: () => void;
};

/**
 * A switch under a cover, for what must never happen by accident. The first
 * press lifts the cover, or lift it by hand; the second throws the switch. Then
 * it falls shut by itself. For something held a moment, use HoldButton; for an
 * everyday setting, Switch.
 */
export function GuardedSwitch({ label, onCheckedChange, onChange, cover = "glass", tone = "bad", shutAfter = 4000, size = 104, room = false, onLift, onShut, className, style, onKeyDown, onBlur, ref, ...props }: GuardedSwitchProps) {
  const t = useWords(guardWords);
  const id = useId();
  const field = useField(props);
  const root = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [fell, setFell] = useState(false);
  /** Whether a press goes to the switch, as of now and not as of the last time it was drawn. */
  const isOpen = useRef(false);
  const lid = useRef({ at: 0, speed: 0, doing: "rest" as "rest" | "hand" | "up" | "down" });
  const lifted = useRef(Number.NEGATIVE_INFINITY);
  const above = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const release = useRelease();

  const draw = () => {
    const { at } = lid.current;
    const scene = root.current;
    if (!scene) return;
    const [box, shade, glint] = ["cover", "shade", "glint"].map((name) => scene.querySelector<HTMLElement>(`.bisel-guard-${name}`)!);
    box.style.transform = `rotateX(${at.toFixed(2)}deg)`;
    // Its shadow runs up the plate with it, and is gone once it stands clear.
    const near = Math.max(0, Math.cos(radians(at)));
    shade.style.transform = `translateY(${((1 - near) * 0.9).toFixed(3)}em) scaleY(${(0.16 + 0.84 * near).toFixed(3)})`;
    shade.style.opacity = Math.sqrt(near).toFixed(3);
    glint.style.transform = `translateY(${(at * 0.055).toFixed(3)}em)`;
  };
  const settle = (next: boolean) => {
    if (isOpen.current === next) return;
    isOpen.current = next;
    setOpen(next);
    (next ? onLift : onShut)?.();
  };
  const go = useInstrument(root, (seconds) => {
    const it = lid.current;
    let going = true;
    if (it.doing === "up") {
      spring(it, UP, seconds, 0.42, 0.68);
      going = Math.abs(it.at - UP) > 0.05 || Math.abs(it.speed) > 1;
    } else if (it.doing === "down") {
      // It has weight and a spring in its hinge: slow to set off, and it lands with a clack.
      it.speed -= (900 * Math.sin(radians(it.at)) + 300) * seconds;
      it.at += it.speed * seconds;
      if (it.at <= 0) {
        settle(false);
        it.at = 0;
        it.speed *= -0.27;
        going = it.speed > 24;
      }
    } else going = false;
    if (!going && it.doing !== "hand") Object.assign(it, { doing: "rest", speed: 0, at: it.doing === "up" ? UP : it.at });
    draw();
    return going;
  }, () => {
    const it = lid.current;
    if (it.doing === "up" || it.doing === "down") Object.assign(it, { at: it.doing === "up" ? UP : 0, speed: 0, doing: "rest" });
    if (it.at === 0) settle(false);
    draw();
  });

  const move = (doing: "up" | "down") => {
    clearTimeout(timer.current);
    lid.current.doing = doing;
    if (doing === "up") settle(true);
    if (!still()) return go();
    Object.assign(lid.current, { at: doing === "up" ? UP : 0, speed: 0, doing: "rest" });
    if (doing === "down") settle(false);
    draw();
  };
  /** Falls in a while, unless a mouse is over it: then from when it leaves. */
  const wait = (time: number) => {
    clearTimeout(timer.current);
    if (above.current && time >= shutAfter) return;
    timer.current = setTimeout(() => {
      setFell(true);
      move("down");
    }, time);
  };
  const lift = (patient: boolean) => {
    setFell(false);
    lifted.current = performance.now();
    move("up");
    // Whoever can't see it needs time to be told, and to find the key again.
    wait(patient ? Math.max(shutAfter, 30000) : shutAfter);
  };

  /** Twice in a hurry is still one press: the cover, and nothing else. */
  const hurried = () => performance.now() - lifted.current < 280;
  const press = useRef((_event: MouseEvent) => {});
  useIsomorphicLayoutEffect(() => {
    press.current = (event) => {
      if (event.target !== input.current) {
        // The lip and the bat lie over the switch, so that a finger can take them. Pressed, it's the switch that's meant.
        const pressed = (event.target as Element).closest(isOpen.current ? ".bisel-guard-bat" : ".bisel-guard-lip");
        if (!pressed || isOff(input.current)) return;
        event.stopImmediatePropagation();
        if (isOpen.current) input.current!.click();
        else lift(false);
        return;
      }
      // Coming down, it's in the way already.
      const free = isOpen.current && lid.current.doing !== "down";
      if (free && !hurried()) return wait(1500);
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!free && !isOff(input.current)) lift(event.detail === 0);
    };
  });
  useEffect(() => {
    const element = root.current!;
    // Before React hears of it: a click that's taken back would still count as a change to it.
    const onClick = (event: MouseEvent) => press.current(event);
    element.addEventListener("click", onClick, true);
    return () => {
      element.removeEventListener("click", onClick, true);
      clearTimeout(timer.current);
    };
  }, []);
  // The browser puts it back by itself when its form is reset; React has to be told.
  useFormReset(input, () => {
    if (input.current) input.current.checked = props.checked ?? input.current.checked;
  });

  const onPointerDown = (event: PointerEvent<HTMLSpanElement>) => {
    const element = root.current!;
    if (event.button !== 0 || release.current || isOff(input.current)) return;
    const on = event.target as Element;
    const onCover = !isOpen.current || lid.current.doing === "down" || Boolean(on.closest(".bisel-guard-cover"));
    // A finger anywhere else is on its way down the page, and mustn't lift a thing.
    const takes = event.pointerType === "mouse" || Boolean(on.closest(".bisel-guard-lip, .bisel-guard-bat"));
    const em = parseFloat(getComputedStyle(element.querySelector(".bisel-guard-scene")!).fontSize);
    const hinge = element.querySelector(".bisel-guard-hinge")!.getBoundingClientRect();
    const middle = hinge.top + hinge.height / 2;
    const it = lid.current;
    // Taken where it's pressed, as far along the box as that is.
    const seen = (event.clientY - middle) / em;
    const along = onCover ? between(LONG * (seen / (seenAt(it.at, LONG) || 1)), 2.4, LONG) : 0;
    const off = seen - seenAt(it.at, along);
    const bat = element.querySelector<HTMLElement>(".bisel-guard-bat")!;
    const from = input.current!.checked ? 1 : -1;
    const speed = velocityTracker();
    let letGoCursor: (() => void) | null = null;
    let at = from;
    let far = 0;
    // It won't come down on a hand that's already at the switch.
    if (!onCover) clearTimeout(timer.current);
    const onMove = (moved: globalThis.PointerEvent) => {
      const gone = moved.clientY - event.clientY;
      far = Math.max(far, Math.hypot(gone, moved.clientX - event.clientX));
      if (!takes) return;
      if (!letGoCursor) {
        if (Math.abs(gone) < 4) return;
        letGoCursor = holdCursor("grabbing");
        clearTimeout(timer.current);
        if (onCover) Object.assign(it, { doing: "hand", speed: 0 });
        else bat.setAttribute("data-held", "");
      }
      if (onCover) {
        it.at = turnedTo((moved.clientY - middle) / em - off, along);
        speed.add(moved.timeStamp, it.at);
        draw();
      } else {
        at = from - gone / (2.1 * em);
        const inside = between(at, -1, 1);
        bat.style.setProperty("--thrown", String(inside + rubberband((at - inside) * 40, 12) / 40));
      }
    };
    const end = (cancelled: boolean) => {
      release.current = null;
      letGoCursor?.();
      unfollow();
      if (!letGoCursor) {
        // Pressed and not moved, an open cover is simply shut, but not while it's still going up. The switch hears of its own click.
        if (!onCover) wait(shutAfter);
        else if (isOpen.current && !cancelled && far < 8 && it.at > 90 && !hurried()) move("down");
        return;
      }
      if (onCover) {
        const thrown = speed.velocity();
        it.speed = between(thrown, -1400, 1400);
        if (!cancelled && it.at + thrown * 0.12 > 58) lift(false);
        else move("down");
      } else {
        bat.removeAttribute("data-held");
        bat.style.removeProperty("--thrown");
        // Thrown by hand it's meant, however soon after the cover.
        lifted.current = Number.NEGATIVE_INFINITY;
        if (!cancelled && at > 0 !== input.current!.checked) input.current!.click();
        else wait(shutAfter);
      }
      // Only now: this one is ours, and the browser's own, if there is one, comes after.
      swallowClick();
    };
    const unfollow = followPress(event, onMove, (up) => {
      speed.add(up.timeStamp, it.at);
      end(false);
    }, () => end(true));
    release.current = () => end(true);
  };

  return (
    <span
      ref={root}
      data-cover={cover}
      data-lamp={tone}
      data-open={open || undefined}
      data-disabled={field.disabled || undefined}
      className={cn("bisel-guard", className)}
      style={{ "--across": `${size}px`, ...style } as CSSProperties}
      data-room={room || undefined}
      onPointerDown={onPointerDown}
      onMouseDown={(event) => {
        if (event.target === input.current) return;
        // The focus goes to the switch, whichever part of it is pressed.
        event.preventDefault();
        if (!isOff(input.current)) focusByHand(input.current);
      }}
      onPointerEnter={(event) => {
        above.current = event.pointerType === "mouse";
      }}
      onPointerLeave={(event) => {
        above.current = false;
        // A finger leaves each time it's lifted. In a hand, it isn't left alone.
        if (event.pointerType === "mouse" && isOpen.current && !release.current) wait(Math.min(shutAfter, 1500));
      }}
    >
      <input
        {...field}
        ref={useMergedRefs(input, ref)}
        id={field.id ?? id}
        type="checkbox"
        role="switch"
        aria-describedby={[field["aria-describedby"], `${id}-how`].filter(Boolean).join(" ")}
        onChange={(event) => {
          root.current?.toggleAttribute("data-at-once", keyboardInitiated());
          onChange?.(event);
          onCheckedChange?.(event.target.checked);
        }}
        onKeyDown={both(onKeyDown, (event) => {
          if (event.key !== "Escape" || !isOpen.current) return;
          // What it's in stays open: Escape was for the cover.
          event.preventDefault();
          event.stopPropagation();
          move("down");
        })}
        onBlur={(event) => {
          onBlur?.(event);
          if (isOpen.current && !above.current && !release.current) wait(Math.min(shutAfter, 1500));
        }}
        className="bisel-guard-input"
      />
      <span aria-hidden className="bisel-guard-scene">
        <span className="bisel-guard-screw" /><span className="bisel-guard-screw" />
        <span className="bisel-guard-mark" /><span className="bisel-guard-mark" />
        <span className="bisel-guard-nut" />
        <span className="bisel-guard-bat"><span><i /><b /></span><i /><b /></span>
        <span className="bisel-guard-shade" />
        <span className="bisel-guard-hinge" />
        <span className="bisel-guard-cover">
          <span data-side="start" /><span data-side="end" /><span data-side="far" />
          <span data-side="inside" />
          <span data-side="front"><span className="bisel-guard-glint" /></span>
          <span data-side="tab" className="bisel-guard-lip" />
        </span>
      </span>
      <span className="bisel-guard-legend">
        <span aria-hidden className="bisel-guard-lamp" />
        {label && <label htmlFor={field.id ?? id}>{label}</label>}
      </span>
      <span id={`${id}-how`} hidden>{open ? t.guardOpen : t.guardShut}</span>
      <span role="status" className="sr-only">{open ? t.guardOpen : fell ? t.guardFell : ""}</span>
    </span>
  );
}
