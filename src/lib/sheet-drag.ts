"use client";

import { useEffect, useState, type FocusEvent, type PointerEvent, type RefObject } from "react";

import { holdCursor } from "./flip.js";
import { useIsomorphicLayoutEffect } from "./floating.js";
import { PHONE } from "./keyboard-fit.js";
import { createSpring, project, rubberband, velocityTracker } from "./spring.js";

type Options = {
  enabled: boolean;
  dismissible: boolean;
  /** The heights it rests at, as shares of the tallest, lowest first. Without them, its own. */
  detents?: number[];
  onDismiss: () => void;
};

const FIELD = "input, select, textarea, [contenteditable=true]";
const CONTROL = `a, button, [role=button], ${FIELD}`;
const between = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));

/**
 * Moving a sheet by its top ([data-sheet-handle]), or by any part of it that
 * the finger finds in motion. It follows the finger one to one, gives a little
 * when pulled past its height, and the page behind lightens in step with it.
 * Let go, it goes to the nearest place to rest, or away, whichever the throw
 * was heading for, starting at the speed the finger had. It can be caught
 * again on the way.
 */
export function useSheetDrag(dialog: RefObject<HTMLDialogElement | null>, options: Options) {
  const [drag] = useState(() => {
    let latest = options;
    let gesture: { pointer: number; startY: number; base: number; held: boolean; letGo?: () => void } | null = null;
    /** Its heights at rest, in pixels, lowest first. */
    let stops = [1];
    /** What to do once it gets where it's going. */
    let arrive: (() => void) | null = null;
    let leaving = false;
    const speed = velocityTracker();

    /** The one thing that moves: how much of the sheet shows, in pixels. */
    const shown = createSpring(0, (height, velocity) => {
      const element = dialog.current;
      if (!element) return;
      const [low, high] = [stops[0], stops[stops.length - 1]];
      if (latest.detents) element.style.height = `${between(height, low, high)}px`;
      element.style.transform = `translateY(${height < low ? low - height : Math.min(0, high - height)}px)`;
      element.style.setProperty("--dim", String(between(height / low, 0, 1)));
      // The last few pixels of a spring take as long as the rest, and the page is waiting.
      if (leaving && arrive && height > 0 && height < 8) return shown.jump(0);
      if (velocity || height !== shown.target || !arrive) return;
      const done = arrive;
      arrive = null;
      done();
    });

    const measure = (element: HTMLElement) => {
      const tallest = parseFloat(getComputedStyle(element).maxHeight) || element.offsetHeight;
      stops = latest.detents ? latest.detents.map((share) => tallest * share) : [element.offsetHeight];
      return element.offsetHeight - new DOMMatrixReadOnly(getComputedStyle(element).transform).m42;
    };
    /** Hands the sheet back to the stylesheet, at one of its heights. */
    const rest = (index: number) => {
      const element = dialog.current;
      if (!element) return;
      for (const property of ["transform", "transition", "height", "--dim"]) element.style.removeProperty(property);
      if (!latest.detents) return;
      element.style.setProperty("--detent", String(latest.detents[index]));
      element.toggleAttribute("data-full", index === latest.detents.length - 1);
    };
    const goTo = (index: number, velocity = 0) => {
      leaving = false;
      arrive = () => rest(index);
      shown.to(stops[index], { response: 0.34, damping: Math.abs(velocity) > 500 ? 0.86 : 1, velocity });
    };
    const leave = (velocity: number) => {
      leaving = true;
      arrive = () => {
        latest.onDismiss();
        // Whoever holds it open may have kept it so.
        setTimeout(() => dialog.current?.open && !gesture && shown.value === 0 && goTo(0), 60);
      };
      shown.to(0, { response: 0.26, velocity });
    };
    /** Goes to one of its heights by itself. */
    const snap = (index: number) => {
      const element = dialog.current;
      if (!element || !latest.detents || !matchMedia(PHONE).matches) return;
      arrive = null;
      shown.jump(measure(element));
      element.style.transition = "none";
      goTo(index);
    };
    /** From here on the sheet is the hand's, wherever it was going. */
    const take = (element: HTMLElement) => {
      if (!gesture || gesture.held) return;
      arrive = null;
      gesture.held = true;
      gesture.base = measure(element);
      shown.jump(gesture.base);
      element.style.transition = "none";
      element.setPointerCapture(gesture.pointer);
      gesture.letGo = holdCursor("grabbing");
    };

    return {
      update(next: Options) {
        latest = next;
      },
      /** Before it opens: at its first height, with nothing left over from the last time. */
      reset() {
        arrive = null;
        shown.stop();
        gesture?.letGo?.();
        gesture = null;
        rest(0);
      },
      stop() {
        shown.stop();
        gesture?.letGo?.();
      },
      /** A press on its handle: the next height up, and from the top back to the first. */
      next() {
        const element = dialog.current;
        if (!element || !latest.detents) return;
        const now = latest.detents.indexOf(Number(element.style.getPropertyValue("--detent")));
        snap((now + 1) % latest.detents.length);
      },
      onFocus(event: FocusEvent<HTMLDialogElement>) {
        // The keyboard is about to take half the screen.
        if (latest.detents && (event.target as Element).matches(FIELD)) snap(latest.detents.length - 1);
      },
      onPointerDown(event: PointerEvent<HTMLDialogElement>) {
        const element = event.currentTarget;
        const target = event.target as Element;
        if (gesture || !latest.enabled || event.button !== 0 || !matchMedia(PHONE).matches) return;
        const moving = shown.velocity !== 0 || element.getAnimations().some((animation) => animation.playState === "running");
        if (moving && event.clientY < element.getBoundingClientRect().top) return;
        const control = target.closest(CONTROL);
        const byHandle = target.closest("[data-sheet-handle]") && (!control || control.hasAttribute("data-sheet-grabber"));
        // Below its full height there's nothing to scroll yet: a finger anywhere moves the sheet.
        const byBody = latest.detents && event.pointerType === "touch" && !element.hasAttribute("data-full") && target.closest("[data-panel-body]") && !target.closest(FIELD);
        if (!moving && !byHandle && !byBody) return;
        speed.reset();
        speed.add(event.timeStamp, event.clientY);
        gesture = { pointer: event.pointerId, startY: event.clientY, base: 0, held: false };
        // On something that can be pressed, it waits to see whether it's a press.
        if (!control || moving) take(element);
      },
      onPointerMove(event: PointerEvent<HTMLDialogElement>) {
        if (event.pointerId !== gesture?.pointer) return;
        speed.add(event.timeStamp, event.clientY);
        const moved = gesture.startY - event.clientY;
        if (!gesture.held && Math.abs(moved) < 6) return;
        take(event.currentTarget);
        const raw = gesture.base + moved;
        const [low, high] = [stops[0], stops[stops.length - 1]];
        shown.jump(raw > high ? high + rubberband(raw - high, 48) : raw < low && !latest.dismissible ? low - rubberband(low - raw, 160) : Math.max(0, raw));
      },
      onPointerUp(event: PointerEvent<HTMLDialogElement>) {
        if (event.pointerId !== gesture?.pointer) return;
        const { held, letGo } = gesture;
        gesture = null;
        letGo?.();
        if (!held) return;
        // Held still before letting go is not a throw.
        if (event.type === "pointerup") speed.add(event.timeStamp, event.clientY);
        const velocity = event.type === "pointerup" ? -speed.velocity() : 0;
        const landing = shown.value + project(velocity);
        const nearest = stops.reduce((best, stop, index) => (Math.abs(stop - landing) < Math.abs(stops[best] - landing) ? index : best), 0);
        if (latest.dismissible && landing < stops[0] / 2) leave(velocity);
        else goTo(nearest, velocity);
      },
    };
  });
  useIsomorphicLayoutEffect(() => drag.update(options));
  useEffect(() => () => drag.stop(), [drag]);
  return drag;
}
