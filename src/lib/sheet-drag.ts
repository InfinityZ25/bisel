"use client";

import { useEffect, useState, type FocusEvent, type PointerEvent, type RefObject } from "react";

import { holdCursor } from "./flip.js";
import { useIsomorphicLayoutEffect } from "./floating.js";
import { PHONE } from "./keyboard-fit.js";
import { keyboardInitiated } from "./modality.js";
import { createSpring, project, rubberband, unrubberband, velocityTracker } from "./spring.js";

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
/** How much it gives when it's pulled past its height, and pushed down when it can't be sent away. */
const OVER = 48;
const UNDER = 160;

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
    let gesture: { pointer: number; startY: number; base: number; floor: number; held: boolean; moved: boolean; letGo?: () => void } | null = null;
    /** Its heights at rest, in pixels, lowest first. */
    let stops = [1];
    /** What to do once it gets where it's going. */
    let arrive: (() => void) | null = null;
    let leaving = false;
    /** Which of its heights it's at, or on its way to. */
    let heading = 0;
    let check = 0;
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
    /** From here on it's drawn from here: the stylesheet moves neither the sheet nor the shade behind it. */
    const hold = (element: HTMLElement) => {
      element.style.transition = "none";
      element.setAttribute("data-held", "");
    };
    const letGo = (element: HTMLElement) => {
      for (const property of ["transform", "transition", "--dim"]) element.style.removeProperty(property);
      element.removeAttribute("data-held");
    };
    /** Hands the sheet back to the stylesheet, at one of its heights. */
    const rest = (index: number) => {
      const element = dialog.current;
      heading = index;
      if (!element) return;
      letGo(element);
      element.style.removeProperty("height");
      if (!latest.detents) return;
      element.style.setProperty("--detent", String(latest.detents[index]));
      element.toggleAttribute("data-full", index === latest.detents.length - 1);
    };
    const goTo = (index: number, velocity?: number) => {
      leaving = false;
      heading = index;
      arrive = () => rest(index);
      shown.to(stops[index], { response: 0.34, damping: Math.abs(velocity ?? 0) > 500 ? 0.86 : 1, velocity });
    };
    const leave = (velocity: number) => {
      leaving = true;
      arrive = () => {
        latest.onDismiss();
        // Whoever holds it open may have kept it so.
        check = window.setTimeout(() => dialog.current?.open && !gesture && shown.value === 0 && goTo(0), 60);
      };
      shown.to(0, { response: 0.26, velocity });
    };
    /** Goes to one of its heights by itself. */
    const snap = (index: number) => {
      const element = dialog.current;
      if (!element || !latest.detents || !matchMedia(PHONE).matches) return;
      arrive = null;
      if (keyboardInitiated()) {
        shown.stop();
        return rest(index);
      }
      // Already on its way, it turns round from there, with the speed it has.
      const drawn = measure(element);
      if (!element.hasAttribute("data-held")) shown.jump(drawn);
      hold(element);
      goTo(index);
    };
    /** From here on the sheet is the hand's, wherever it was going. */
    const take = (element: HTMLElement, pressed: Element = element) => {
      if (!gesture || gesture.held) return;
      arrive = null;
      gesture.held = true;
      const drawn = measure(element);
      const high = stops[stops.length - 1];
      // Past its height it's drawn less far than the hand has gone.
      gesture.base = drawn > high ? high + unrubberband(drawn - high, OVER) : drawn;
      // Caught lower than it can be pushed, it gives from there.
      gesture.floor = latest.dismissible ? 0 : Math.min(stops[0], drawn);
      hold(element);
      shown.jump(drawn);
      pressed.setPointerCapture(gesture.pointer);
      gesture.letGo = holdCursor("grabbing");
    };

    return {
      update(next: Options) {
        latest = next;
      },
      /** Before it opens: at its first height, with nothing left over from the last time. */
      reset() {
        clearTimeout(check);
        arrive = null;
        shown.stop();
        gesture?.letGo?.();
        gesture = null;
        rest(0);
      },
      /** It's being closed. The stylesheet takes it down, from wherever it is. */
      close() {
        arrive = null;
        shown.stop();
        gesture?.letGo?.();
        gesture = null;
        if (dialog.current) letGo(dialog.current);
      },
      stop() {
        clearTimeout(check);
        shown.stop();
        gesture?.letGo?.();
      },
      /** A press on its handle: the next height up, and from the top back to the first. */
      next() {
        if (latest.detents) snap((heading + 1) % latest.detents.length);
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
        gesture = { pointer: event.pointerId, startY: event.clientY, base: 0, floor: 0, held: false, moved: false };
        // On something that can be pressed, it waits to see whether it's a press. Until it moves, the press belongs to what's under it.
        if (!control || moving) take(element, target);
      },
      onPointerMove(event: PointerEvent<HTMLDialogElement>) {
        if (event.pointerId !== gesture?.pointer) return;
        speed.add(event.timeStamp, event.clientY);
        const moved = gesture.startY - event.clientY;
        if (!gesture.moved && Math.abs(moved) >= 6) {
          gesture.moved = true;
          if (gesture.held) event.currentTarget.setPointerCapture(event.pointerId);
          else take(event.currentTarget);
        }
        if (!gesture.held) return;
        const raw = gesture.base + moved;
        const [low, high] = [gesture.floor, stops[stops.length - 1]];
        shown.jump(Math.max(0, raw > high ? high + rubberband(raw - high, OVER) : raw < low ? low - rubberband(low - raw, UNDER) : raw));
      },
      onPointerUp(event: PointerEvent<HTMLDialogElement>) {
        if (event.pointerId !== gesture?.pointer) return;
        // What was pressed has only handed the pointer over to the sheet.
        if (event.type === "lostpointercapture" && event.currentTarget.hasPointerCapture(event.pointerId)) return;
        const { held, moved, letGo } = gesture;
        gesture = null;
        letGo?.();
        if (!held) return;
        // A press that went nowhere only stopped it for a moment.
        if (!moved && !leaving) return goTo(heading);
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
