/*
 * How it ends. Won, and the sun finds the edge of the snow: the light runs along
 * it both ways, and then it comes over everything at once, once. Lost, and there's
 * the moon. Either way it stands still after that, and costs nothing.
 */
import { prefersReducedMotion } from "@bisel/react";

import { inksOf } from "./inks.js";
import { frontAt, layValley, printMorning, printNight, type Laid } from "./valley.js";

/** Milliseconds of nothing, and then until it's day. */
const [QUIET, DAY] = [520, 1700];
const RATE = 1000 / 30;

export function makeThaw(root: HTMLElement, board: HTMLCanvasElement, won: boolean) {
  const pen = board.getContext("2d")!;
  let laid: Laid | null = null;
  let dots = 1;
  let night: OffscreenCanvas | null = null;
  let morning: OffscreenCanvas | null = null;
  let frame = 0;

  const show = (picture: OffscreenCanvas) => {
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.drawImage(picture, 0, 0);
  };
  /** Lays it out for the room as it is now. Says whether there's a room. */
  const lay = () => {
    const [width, height] = [board.clientWidth, board.clientHeight];
    if (!width) return false;
    const style = getComputedStyle(board);
    const part = (name: string) => Number(style.getPropertyValue(name));
    dots = Math.min(2, devicePixelRatio || 1);
    [board.width, board.height] = [Math.round(width * dots), Math.round(height * dots)];
    laid = layValley({ width, height, edge: Math.round(height * part("--horizon")), sun: width * part("--sunrise"), dish: height * part("--dish"), size: part("--near") * Math.max(1, width / 1500) });
    return true;
  };
  /** As it is in the end. */
  const settle = () => {
    cancelAnimationFrame(frame);
    if (!lay()) return;
    const inks = inksOf(root);
    show(won ? printMorning(laid!, inks, dots) : printNight(laid!, inks, dots, true));
    night = morning = null;
  };
  return {
    settle,
    /** Morning, from the beginning. Calls when the light has come most of the way. */
    begin(come: () => void) {
      if (!won || prefersReducedMotion() || document.hidden || !lay()) {
        settle();
        return come();
      }
      const inks = inksOf(root);
      night = printNight(laid!, inks, dots, false);
      show(night);
      const start = performance.now();
      let [shown, told] = [-1, false];
      const go = (now: number) => {
        // The other print is made while it's quiet, so that nothing waits for it.
        morning ??= printMorning(laid!, inks, dots);
        const part = Math.min(1, (now - start - QUIET) / DAY);
        const picture = Math.floor((now - start) / RATE);
        if (part > 0 && (picture !== shown || part === 1)) {
          shown = picture;
          show(night!);
          pen.setTransform(dots, 0, 0, dots, 0, 0);
          // It's warm a little before it's light.
          pen.fillStyle = inks.glow;
          pen.globalAlpha = 0.85;
          pen.fill(frontAt(laid!, part, 1.16));
          pen.globalAlpha = 1;
          pen.save();
          pen.clip(frontAt(laid!, part));
          show(morning!);
          pen.restore();
        }
        if (part > 0.5 && !told) {
          told = true;
          come();
        }
        if (part < 1) return void (frame = requestAnimationFrame(go));
        show(morning!);
        night = morning = null;
      };
      frame = requestAnimationFrame(go);
    },
    stop: () => cancelAnimationFrame(frame),
  };
}
