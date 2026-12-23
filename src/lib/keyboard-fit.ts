"use client";

import { useEffect, type RefObject } from "react";

const FIELD = "input:not([type=hidden], :disabled), select:not(:disabled), textarea:not(:disabled)";
export const PHONE = "(width < 40rem)";

/**
 * Keeps a sheet above a phone's keyboard. Mobile keyboards can shrink only the
 * visual viewport, leaving dvh and fixed positioning as they were; the sheet is
 * sized to what is really visible, and the field being typed in is brought into
 * its body without panning the page behind it.
 */
export function useKeyboardFit(dialog: RefObject<HTMLDialogElement | null>, enabled: boolean, full: boolean) {
  useEffect(() => {
    const element = dialog.current;
    const viewport = window.visualViewport;
    if (!enabled || !element || !viewport) return;
    let frame = 0;
    let fitFrame = 0;
    let lastHeight = viewport.height;
    let dismissed = false;
    let pendingDismiss = false;
    let pointerDown = false;
    const activeField = () => {
      const field = document.activeElement;
      return field instanceof HTMLElement && field.matches(FIELD) && element.contains(field) ? field : null;
    };
    const reveal = () => {
      const field = activeField();
      const body = field?.closest<HTMLElement>("[data-panel-body]");
      if (!field || !body || dismissed || !matchMedia(PHONE).matches || viewport.scale !== 1) return;
      const area = body.getBoundingClientRect();
      const box = field.getBoundingClientRect();
      const label = (field as HTMLInputElement).labels?.[0]?.getBoundingClientRect();
      const top = area.top + 8;
      const bottom = area.bottom - 8;
      const start = label && box.bottom - label.top <= bottom - top ? Math.min(label.top, box.top) : box.top;
      if (start < top) body.scrollTop += start - top;
      else if (box.bottom > bottom) body.scrollTop += Math.min(start - top, box.bottom - bottom);
    };
    const revealSoon = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(reveal);
    };
    const reset = () => {
      for (const property of ["height", "max-height", "top", "bottom", "margin-top", "margin-bottom"]) element.style.removeProperty(property);
      element.removeAttribute("data-keyboard");
    };
    const fit = () => {
      const shrinking = viewport.height < lastHeight - 1;
      if (pendingDismiss && !pointerDown) {
        pendingDismiss = false;
        // Done blurs before Safari reports the taller viewport: let go of the old bounds now.
        if (!activeField()) dismissed = true;
      }
      lastHeight = viewport.height;
      if (!matchMedia(PHONE).matches || viewport.scale !== 1 || (full && dismissed)) return reset();
      element.toggleAttribute("data-keyboard", window.innerHeight - viewport.height > 120);
      element.style[full ? "height" : "maxHeight"] = `calc(${viewport.height}px - max(env(safe-area-inset-top), 0.75rem) - 0.5rem)`;
      if (full) {
        // The top is anchored directly: the two viewports can update in different frames, and a computed bottom would jump.
        element.style.top = `calc(${viewport.offsetTop}px + max(env(safe-area-inset-top), 0.75rem) + 0.5rem)`;
        element.style.bottom = "auto";
        element.style.marginBlock = "0";
      } else {
        element.style.bottom = `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`;
      }
      if (shrinking) revealSoon();
    };
    const fitSoon = () => {
      cancelAnimationFrame(fitFrame);
      fitFrame = requestAnimationFrame(fit);
    };
    const onFocus = () => {
      if (!activeField()) return;
      dismissed = pendingDismiss = false;
      fitSoon();
      revealSoon();
    };
    // A focus that moves to a button must not move that button before the click lands.
    const onBlur = (event: FocusEvent) => {
      if (event.relatedTarget !== null) return;
      pendingDismiss = true;
      fitSoon();
    };
    const onDown = () => (pointerDown = true);
    const onUp = () => {
      pointerDown = false;
      if (pendingDismiss) fitSoon();
    };
    element.addEventListener("focusin", onFocus);
    element.addEventListener("focusout", onBlur);
    element.addEventListener("pointerdown", onDown);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onUp);
    viewport.addEventListener("resize", fitSoon);
    viewport.addEventListener("scroll", fitSoon);
    fit();
    return () => {
      element.removeEventListener("focusin", onFocus);
      element.removeEventListener("focusout", onBlur);
      element.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointercancel", onUp);
      viewport.removeEventListener("resize", fitSoon);
      viewport.removeEventListener("scroll", fitSoon);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(fitFrame);
      reset();
    };
  }, [dialog, enabled, full]);
}
