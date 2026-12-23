"use client";

import { useState, type PointerEvent, type RefObject } from "react";

import { useIsomorphicLayoutEffect } from "./floating.js";
import { PHONE } from "./keyboard-fit.js";
import { animateSpring, prefersReducedMotion, project, rubberband, velocityTracker, type SpringAnimation } from "./spring.js";

type Options = { enabled: boolean; dismissible: boolean; onDismiss: () => void };

/**
 * Dragging a sheet by its top ([data-sheet-handle]). It follows the finger one
 * to one, resists being pulled up, and on release settles back or, thrown far
 * enough, leaves. Where it would land comes from the release speed, and the
 * spring starts at that speed, so the throw and what follows are one motion.
 * Grabbed again mid-flight, it is caught.
 */
export function useSheetDrag(dialog: RefObject<HTMLDialogElement | null>, options: Options) {
  const [drag] = useState(() => {
    let latest = options;
    let gesture: { pointer: number; startY: number; base: number; height: number } | null = null;
    let offset = 0;
    let animation: SpringAnimation | null = null;
    const tracker = velocityTracker();
    const apply = (value: number) => {
      offset = value;
      if (dialog.current) dialog.current.style.transform = `translateY(${value}px)`;
    };
    const release = () => {
      if (!dialog.current) return;
      dialog.current.style.transform = "";
      dialog.current.style.transition = "";
    };
    return {
      update(next: Options) {
        latest = next;
      },
      reset() {
        animation?.stop();
        animation = gesture = null;
        offset = 0;
        release();
      },
      onPointerDown(event: PointerEvent<HTMLDialogElement>) {
        const target = event.target as Element;
        if (gesture || !latest.enabled || event.button !== 0 || !matchMedia(PHONE).matches) return;
        if (!target.closest("[data-sheet-handle]") || target.closest("a, button, input, select, textarea, [role=button]")) return;
        const element = event.currentTarget;
        animation?.stop();
        animation = null;
        element.style.transition = "none";
        gesture = { pointer: event.pointerId, startY: event.clientY, base: offset, height: element.offsetHeight };
        tracker.reset();
        tracker.add(event.timeStamp, event.clientY);
        element.setPointerCapture(event.pointerId);
      },
      onPointerMove(event: PointerEvent<HTMLDialogElement>) {
        if (event.pointerId !== gesture?.pointer) return;
        tracker.add(event.timeStamp, event.clientY);
        const raw = gesture.base + event.clientY - gesture.startY;
        apply(raw < 0 || !latest.dismissible ? rubberband(raw, gesture.height) : raw);
      },
      onPointerUp(event: PointerEvent<HTMLDialogElement>) {
        if (event.pointerId !== gesture?.pointer) return;
        const { height } = gesture;
        gesture = null;
        const velocity = event.type === "pointerup" ? tracker.velocity() : 0;
        const leaves = latest.dismissible && offset + project(velocity) > height / 2;
        if (prefersReducedMotion()) {
          if (leaves) latest.onDismiss();
          else release();
          offset = 0;
          return;
        }
        const running = animateSpring(offset, leaves ? height : 0, apply, { damping: 1, response: leaves ? 0.25 : 0.3, velocity });
        animation = running;
        running.finished.then((completed) => {
          if (!completed) return;
          animation = null;
          if (leaves) latest.onDismiss();
          else release();
        });
      },
    };
  });
  useIsomorphicLayoutEffect(() => drag.update(options));
  return drag;
}
