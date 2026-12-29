/*
 * The sheet the picture is on, and how it gets from one place to the next. It's
 * one element, moved from slot to slot: it starts where the last one was, or
 * looks exactly like the poster it's coming out of, and settles from there.
 */
import { createPose, still } from "@bisel/react";

import { boxOf, WHOLE, type Box, type Seat } from "./seat.js";

/** No picture is drawn larger than this, in pixels across: past it nobody sees the difference, except the battery. */
const MOST = 1600;
type From = Pick<Seat, "place" | "crop" | "round">;

/** `paint` draws the picture again, once the canvas is another size. */
export function createCarrier(canvas: HTMLCanvasElement, paint: () => void) {
  const sheet = document.createElement("div");
  sheet.className = "noct-sheet";
  sheet.append(canvas);

  /** With several, it's in the last one, and goes back to the one before. */
  const slots: HTMLElement[] = [];
  let corner = 0;
  let size: Box = { left: 0, top: 0, width: 0, height: 0 };
  let arrive: (() => void) | null = null;
  let arrival: Promise<void> = Promise.resolve();
  /** From where it hangs: how far, how much smaller, and how much of it isn't seen yet. */
  const pose = createPose({ x: 0, y: 0, size: 1, round: 0, ...WHOLE }, {
    precision: { x: 0.2, y: 0.2, size: 0.001, round: 0.2, top: 0.001, right: 0.001, bottom: 0.001, left: 0.001 },
    draw({ x, y, size: k, round, top, right, bottom, left }, resting) {
      const { style } = sheet;
      const whole = Math.max(Math.abs(top), Math.abs(right), Math.abs(bottom), Math.abs(left)) < 0.002;
      const done = resting && whole && Math.abs(k - 1) < 0.01;
      style.transform = done ? "" : `translate(${x}px, ${y}px) scale(${k})`;
      const cut = (much: number, of: number) => `${Math.max(0, much * of).toFixed(2)}px`;
      style.clipPath = done ? "" : `inset(${cut(top, size.height)} ${cut(right, size.width)} ${cut(bottom, size.height)} ${cut(left, size.width)} round ${Math.max(0, round / k)}px)`;
      if (!resting || !arrive) return;
      const told = arrive;
      arrive = null;
      told();
    },
  });

  const measure = (slot: HTMLElement) => {
    const { left, top } = slot.getBoundingClientRect();
    size = { left, top, width: slot.offsetWidth, height: slot.offsetHeight };
    corner = parseFloat(getComputedStyle(slot).borderTopLeftRadius) || 0;
  };
  /** As many pixels as it's seen at, and never fewer than it needs where it's coming from. */
  const fit = (atLeast = 0) => {
    // Some places are smaller than what's shown of them somewhere else.
    const sharp = Number(slots.at(-1)?.dataset.sharp ?? 0);
    const width = Math.min(MOST, Math.round(Math.max(size.width, sharp, atLeast) * Math.min(2, devicePixelRatio)));
    if (!width || canvas.width === width) return;
    canvas.width = width;
    canvas.height = Math.round(width / 2);
    paint();
  };
  const watching = new ResizeObserver(() => {
    const slot = slots.at(-1);
    if (!slot) return;
    measure(slot);
    if (pose.resting) fit();
  });
  /** How it has to stand, from the slot it's in, to be seen where something else is. */
  const posed = ({ place, crop, round }: From) => ({
    x: place.left + place.width / 2 - (size.left + size.width / 2),
    y: place.top + place.height / 2 - (size.top + size.height / 2),
    size: place.width / size.width,
    round,
    ...crop,
  });
  const at = () => ({ ...WHOLE, x: 0, y: 0, size: 1, round: corner });

  const hangIn = (slot: HTMLElement, from: From | null) => {
    slot.append(sheet);
    measure(slot);
    // Never blurred on its way to a smaller place: it's drawn anew once it's there.
    fit(from?.place.width);
    watching.disconnect();
    watching.observe(slot);
    if (!from?.place.width || !size.width || still()) {
      pose.put(at());
      return;
    }
    pose.put(posed(from));
    arrival = new Promise((done) => {
      arrive = () => {
        fit();
        done();
      };
    });
    const { x, y, size: k, ...opened } = at();
    pose.go({ x, y, size: k }, { response: 0.52, damping: 0.94 });
    // It comes forward first, and opens on the way.
    pose.go(opened, { response: 0.5, damping: 1, wait: from.crop.left > 0.2 ? 0.06 : 0 });
  };
  /** How it was a moment ago, for the next place to take it from. */
  let was: From | null = null;
  const asItIs = (): From => {
    const { round, top, right, bottom, left } = pose.now;
    return { place: boxOf(canvas), round, crop: { top, right, bottom, left } };
  };

  return {
    sheet,
    /** Told once it's where it was going. */
    get arrival() {
      return arrival;
    },
    /** Hangs in a place, coming out of something, or from wherever it was. */
    hang(slot: HTMLElement, from: Seat | null) {
      const start = from ?? was ?? (sheet.isConnected ? asItIs() : null);
      slots.push(slot);
      hangIn(slot, start);
    },
    unhang(slot: HTMLElement) {
      const index = slots.indexOf(slot);
      if (index < 0) return;
      const last = index === slots.length - 1;
      if (last && sheet.isConnected && !was) {
        was = asItIs();
        requestAnimationFrame(() => (was = null));
      }
      slots.splice(index, 1);
      if (!last) return;
      if (slots.length) hangIn(slots.at(-1)!, was);
      else {
        watching.disconnect();
        pose.stop();
        // It won't get to where it was going, and nobody should go on waiting for that.
        arrive?.();
        arrive = null;
      }
    },
    /** Goes until it looks like this seat, and no further. */
    goTo(seat: Seat) {
      const slot = slots.at(-1);
      if (slot) measure(slot);
      const { x, y, size: k, ...closed } = posed(seat);
      return new Promise<void>((done) => {
        arrive = done;
        pose.go(closed, { response: 0.36, damping: 1 });
        pose.go({ x, y, size: k }, { response: 0.46, damping: 0.96 });
      });
    },
    /** Gone from where it is, when there's nowhere to take it, or nobody who wants to watch it go. */
    fade: () => sheet.animate({ opacity: 0 }, { duration: 240, easing: "ease-out", fill: "forwards" }).finished,
    take() {
      for (const each of sheet.getAnimations()) each.cancel();
      sheet.remove();
    },
  };
}
