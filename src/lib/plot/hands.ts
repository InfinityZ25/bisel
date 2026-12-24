import { velocityTracker } from "../spring.js";
import { WHEEL_REST, wheelBeganIn, wheelDistance } from "../wheel.js";

import type { View } from "./view.js";

/** Where a hand is in the plot, in pixels from its top left corner. */
export type Spot = { x: number; y: number; touch: boolean };

export type HandsOptions = {
  /** What moves along the width, and along the height. A chart may have one, both or none. */
  x?: View;
  y?: View;
  /** The plot inside the element, when it's not all of it. */
  plot?: () => { left: number; top: number; width: number; height: number };
  /** Whether time runs from the right here. */
  mirrored?: () => boolean;
  /** What dragging does: takes the view along, picks out a stretch, or only reads. A finger alone reads unless it's flicked, and two always move. `rested` says whether it was held still first: what's only for somebody who means it waits for that. */
  drag?: (event: PointerEvent, rested: boolean) => "move" | "stretch" | "read";
  /** Somebody points there. null when they've gone. */
  onRead?: (spot: Spot | null) => void;
  /** A stretch being picked out, from where it was begun, and once more when it's done. */
  onStretch?: (from: Spot, to: Spot, done: boolean) => void;
  /** Pressed and let go without moving. */
  onTap?: (spot: Spot) => void;
  /** A double click, or a double tap: back to where one was. Everything, if it isn't said. */
  onBack?: () => void;
  /** The wheel went by over the chart and scrolled the page. Say how to get closer, once. */
  onPass?: () => void;
  /** A hand has taken hold of the view, or let go. */
  onHold?: (held: boolean) => void;
};

/** A finger that hasn't moved for this long is reading, not flicking. */
const REST = 150;
/** And one that's only passing over to scroll the page hasn't been down for this. */
const PASS = 70;
const SLOP = 4;

/**
 * Hands on a chart: a mouse, a trackpad or fingers, on an element whose
 * touch-action is pan-y. A finger that sets off up or down is on its way
 * through the page, and the chart lets go of it. The wheel scrolls the page as it does everywhere,
 * unless Ctrl or Cmd is held or the chart has the focus. Sideways it moves the
 * view. Gives back what takes the hands off it.
 */
export function attachHands(element: HTMLElement, options: HandsOptions): () => void {
  const { x: across, y: up, drag = () => "move", onRead, onStretch, onTap, onPass, onHold } = options;
  const views = [across, up].filter((view) => view !== undefined);
  const over = new AbortController();
  const listen = <K extends keyof HTMLElementEventMap>(type: K, hear: (event: HTMLElementEventMap[K]) => void, passive = true) => element.addEventListener(type, hear, { signal: over.signal, passive });
  let seen: DOMRect | undefined;
  let seenAt = Number.NEGATIVE_INFINITY;
  const plot = () => {
    // A trackpad says a dozen things in a frame. To be asked where it is each time would have the browser lay the page out a dozen times.
    const now = performance.now();
    if (!seen || now - seenAt > 12) [seen, seenAt] = [element.getBoundingClientRect(), now];
    const box = seen;
    const inner = options.plot?.();
    return inner ? { left: box.left + inner.left, top: box.top + inner.top, width: inner.width, height: inner.height } : box;
  };
  const spotOf = (event: { clientX: number; clientY: number }, touch: boolean): Spot => {
    const { left, top } = plot();
    return { x: event.clientX - left, y: event.clientY - top, touch };
  };
  const mirrored = () => options.mirrored?.() ?? false;

  type Down = { x: number; y: number; time: number };
  const downs = new Map<number, Down>();
  /** "pass" is a finger that's scrolling the page, and nothing to the chart until it's lifted or another joins it. */
  let doing: "wait" | "move" | "stretch" | "read" | "pass" | null = null;
  /** Where the hands were and what was shown when the number of them last changed. */
  let base: { x: number; y: number; apart: number; across?: readonly [number, number]; up?: readonly [number, number] };
  let first: Spot;
  let moved = false;
  let hover: { clientX: number; clientY: number } | null = null;
  let waiting: ReturnType<typeof setTimeout> | undefined;
  let tapped = Number.NEGATIVE_INFINITY;
  const speeds = [velocityTracker(), velocityTracker()];

  const middle = () => {
    const all = [...downs.values()];
    const [x, y] = [all.reduce((sum, each) => sum + each.x, 0) / all.length, all.reduce((sum, each) => sum + each.y, 0) / all.length];
    return { x, y, apart: all.length > 1 ? Math.max(24, Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y)) : 0 };
  };
  const rebase = () => {
    views.forEach((view) => view.grab());
    // Getting closer isn't going anywhere, so a pinch throws nothing: only what one finger does after it.
    speeds.forEach((speed) => speed.reset());
    base = { ...middle(), across: across && [across.from, across.to], up: up && [up.from, up.to] };
  };
  const take = () => {
    doing = "move";
    rebase();
    onHold?.(true);
  };
  const follow = (time: number) => {
    const now = middle();
    const box = plot();
    const times = base.apart && now.apart ? base.apart / now.apart : 1;
    const put = (view: View | undefined, range: readonly [number, number] | undefined, was: number, is: number, speed: ReturnType<typeof velocityTracker>) => {
      if (!view || !range) return;
      const width = range[1] - range[0];
      // What was under the hands stays under them.
      const held = range[0] + was * width;
      view.hold(held - is * width * times, held + (1 - is) * width * times);
      if (downs.size === 1) speed.add(time, view.from);
    };
    const share = (at: number) => (mirrored() ? 1 - (at - box.left) / box.width : (at - box.left) / box.width);
    put(across, base.across, share(base.x), share(now.x), speeds[0]);
    // A height counts from below.
    const height = (at: number) => 1 - (at - box.top) / box.height;
    put(up, base.up, height(base.y), height(now.y), speeds[1]);
  };
  const letGo = (thrown: boolean) => {
    [across, up].forEach((view, index) => view?.release(thrown ? speeds[index].velocity() : 0));
    onHold?.(false);
  };

  listen("pointerdown", (event) => {
    if (event.button !== 0 || (event.target as Element).closest("button, a, input, [data-own-hands]")) return;
    const touch = event.pointerType === "touch";
    downs.set(event.pointerId, { x: event.clientX, y: event.clientY, time: event.timeStamp });
    clearTimeout(waiting);
    if (downs.size === 2 && views.length) {
      if (doing === "stretch") onStretch?.(first, first, true);
      onRead?.(null);
      moved = true;
      return doing === "move" ? rebase() : take();
    }
    if (downs.size > 1) return;
    element.setPointerCapture(event.pointerId);
    first = spotOf(event, touch);
    moved = false;
    // Whatever was still going stops under the hand.
    views.forEach((view) => view.moving && view.grab());
    doing = "wait";
    if (touch) waiting = setTimeout(() => onRead?.(first), PASS);
    else onRead?.(first);
  });
  listen("pointermove", (event) => {
    const touch = event.pointerType === "touch";
    if (!touch) hover = event;
    const down = downs.get(event.pointerId);
    if (!down) {
      if (!touch && !doing) onRead?.(spotOf(event, false));
      return;
    }
    [down.x, down.y] = [event.clientX, event.clientY];
    const now = spotOf(event, touch);
    if (doing === "wait") {
      const far = Math.hypot(now.x - first.x, now.y - first.y);
      if (far < SLOP) return;
      moved = true;
      clearTimeout(waiting);
      const rested = event.timeStamp - down.time >= REST;
      const wants = drag(event, rested);
      if (wants === "stretch") doing = "stretch";
      else if (touch && !rested && Math.abs(now.y - first.y) > Math.abs(now.x - first.x)) {
        // Up or down is the page's. Nothing here has been taken yet, so the browser scrolls as it does over anything else.
        doing = "pass";
        return onRead?.(null);
      }
      // A finger reads, unless it's flicked: then it means to go somewhere.
      else if (wants === "move" && (!touch || !rested)) {
        if (touch) onRead?.(null);
        take();
        // What it took to be sure isn't made up for, or the chart would jump. The rest is, however far the first step was.
        base.x = event.clientX - (now.x - first.x) * (1 - SLOP / far);
        base.y = event.clientY - (now.y - first.y) * (1 - SLOP / far);
      } else doing = "read";
    }
    if (doing === "move") follow(event.timeStamp);
    else if (doing === "stretch") onStretch?.(first, now, false);
    else if (doing === "read") onRead?.(now);
  });
  const ended = (event: PointerEvent) => {
    const down = downs.get(event.pointerId);
    if (!down) return;
    downs.delete(event.pointerId);
    clearTimeout(waiting);
    const touch = event.pointerType === "touch";
    if (downs.size) return doing === "move" ? rebase() : undefined;
    const was = doing;
    doing = null;
    const gone = event.type === "pointercancel";
    if (was === "move") {
      // Held still before it's let go, it isn't thrown.
      speeds.forEach((speed, index) => (index ? up : across) && speed.add(event.timeStamp, (index ? up : across)!.from));
      letGo(!gone);
    } else if (was === "stretch") onStretch?.(first, spotOf(event, touch), true);
    else if (gone) onRead?.(null);
    else if (!moved) {
      const spot = spotOf(event, touch);
      if (touch) onRead?.(spot);
      if (touch && event.timeStamp - tapped < 320) {
        tapped = Number.NEGATIVE_INFINITY;
        back();
      } else {
        tapped = touch ? event.timeStamp : tapped;
        onTap?.(spot);
      }
    }
  };
  listen("pointerup", ended);
  listen("pointercancel", ended);
  listen("pointerleave", (event) => {
    if (event.pointerType === "touch" || doing) return;
    hover = null;
    onRead?.(null);
  });
  // The page may scroll under a finger until it's the chart's, and not under two.
  listen("touchmove", (event) => event.cancelable && (event.touches.length > 1 || (doing && doing !== "wait" && doing !== "pass")) && event.preventDefault(), false);
  const back = () => (options.onBack ? options.onBack() : views.forEach((view) => view.home()));
  listen("dblclick", (event) => (event.target as Element).closest("button, a, [data-own-hands]") || back());

  /** Closer or further, about where the hand is. */
  const zoom = (times: number, at: { clientX: number; clientY: number }, smoothly: boolean) => {
    const { x, y } = spotOf(at, false);
    const { width, height } = plot();
    const about = (view: View, share: number) => (smoothly ? view.goal[0] : view.from) + share * (smoothly ? view.goal[1] - view.goal[0] : view.to - view.from);
    if (across) across.zoom(times, about(across, mirrored() ? 1 - x / width : x / width), smoothly);
    if (up) up.zoom(times, about(up, 1 - y / height), smoothly);
  };
  let passed = 0;
  listen("wheel", (event) => {
    if (!views.length) return;
    const down = wheelDistance(event);
    const along = event.deltaX * (event.deltaMode === 1 ? 16 : 1);
    const asked = event.ctrlKey || event.metaKey;
    if (!asked && across && Math.abs(along) > Math.abs(down)) {
      const by = ((mirrored() ? -along : along) / plot().width) * (across.to - across.from);
      const [from] = across.goal;
      if (by > 0 ? across.goal[1] < across.whole[1] : from > across.whole[0]) {
        event.preventDefault();
        across.pan(by);
      }
      return;
    }
    if (!asked && !(element.contains(document.activeElement) && wheelBeganIn(element))) {
      // Told once for each time someone tries, not for each step of the wheel.
      if (event.timeStamp - passed > WHEEL_REST * 4) onPass?.();
      passed = event.timeStamp;
      return;
    }
    const further = down > 0;
    // All the way out, the page goes on.
    if (!asked && further && views.every((view) => view.isWhole)) return;
    event.preventDefault();
    const notch = Math.abs(down) >= 40;
    const amount = Math.max(-0.6, Math.min(0.6, down * (notch ? 0.0024 : asked ? 0.011 : 0.006)));
    zoom(Math.exp(amount), event, notch);
  }, false);
  // Two fingers on a trackpad are an event of their own in Safari.
  let pinch = 1;
  const gesture = (event: Event) => {
    const { scale, clientX, clientY } = event as Event & { scale: number; clientX: number; clientY: number };
    if (downs.size || !views.length) return;
    event.preventDefault();
    if (event.type === "gesturechange") zoom(pinch / scale, { clientX, clientY }, false);
    pinch = scale;
  };
  for (const type of ["gesturestart", "gesturechange"]) element.addEventListener(type, gesture, { signal: over.signal, passive: false });

  // The chart goes by under a hand that's still: what's read is what's there now.
  const following = views.map((view) => view.subscribe(() => !doing && hover && onRead?.(spotOf(hover, false))));
  over.signal.addEventListener("abort", () => {
    clearTimeout(waiting);
    following.forEach((stop) => stop());
    if (doing === "move") letGo(false);
  });
  return () => over.abort();
}

/** The keys every chart shares: + and − get closer and back, about a place, and 0 shows everything. Says whether it was one of them. */
export function viewKeys(event: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; preventDefault: () => void }, view: View, about?: number): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  const times = { "+": 1 / 1.6, "=": 1 / 1.6, "-": 1.6, _: 1.6 }[event.key];
  if (times) view.zoom(times, about, true);
  else if (event.key === "0") view.home();
  else return false;
  event.preventDefault();
  return true;
}
