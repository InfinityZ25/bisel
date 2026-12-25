"use client";

import { createContext, use, useEffect, useMemo, useRef, useState, type ComponentProps, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { holdCursor } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { ChevronLeft, ChevronRight, X } from "../lib/icons.js";
import { keyboardInitiated } from "../lib/modality.js";
import { useMergedRefs } from "../lib/refs.js";
import { cover, mindScrollbar, uncover } from "../lib/scrollbar.js";
import { createSpring, prefersReducedMotion, project, rubberband, unrubberband, velocityTracker } from "../lib/spring.js";

import { QuietIconButton } from "./button.js";
import { useWords } from "./provider.js";

type Entry = { name: string; caption?: ReactNode; ratio?: number; picture: ReactNode; full?: ReactNode; element: HTMLButtonElement };
type Album = { add: (id: symbol, entry: Entry) => void; drop: (id: symbol) => void; open: (element: HTMLButtonElement) => void };

const AlbumContext = createContext<Album | null>(null);

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));
const mix = (from: number, to: number, at: number) => from + (to - from) * at;
/** Past a limit it follows less and less. */
const within = (value: number, low: number, high: number, room: number) => {
  const inside = clamp(value, low, high);
  return inside + rubberband(value - inside, room, 0.5);
};
/** The other way: how far the hand is for it to be drawn there. What's caught past a limit starts from this, so it doesn't jump. */
const without = (drawn: number, low: number, high: number, room: number) => {
  const inside = clamp(drawn, low, high);
  return inside + unrubberband(drawn - inside, room, 0.5);
};

const GAP = 24;
const CLOSER = 2.5;
const CLOSEST = 4;
/** Two fingers past the smallest or the closest: how close it's drawn, and back from that to how far they have gone. */
const eased = (raw: number) => (raw < 1 ? 1 - (1 - raw) * 0.6 : raw > CLOSEST ? CLOSEST + rubberband(raw - CLOSEST, 2) : raw);
const uneased = (drawn: number) => (drawn < 1 ? Math.max(0.01, 1 - (1 - drawn) / 0.6) : drawn > CLOSEST ? CLOSEST + unrubberband(drawn - CLOSEST, 2) : drawn);

type Handlers = { entries: () => Entry[]; at: () => number; onIndex: (index: number) => void; onGone: () => void; onZoom: (zoomed: boolean) => void };

/**
 * Everything that moves. One spring says how far the picture has come from its
 * thumbnail, others where the hand has taken it, and each frame is drawn from
 * all of them together. So it can be caught, turned back or sent on at any
 * moment without a seam.
 */
function createStage(dialog: () => HTMLDialogElement | null, latest: { current: Handlers }) {
  let leaving = false;
  /** Which one is, or was last, looked at closer. */
  let near = 0;
  /** Where the hand has hold of it, from its middle. */
  let grip = { x: 0, y: 0 };
  let sizes = { width: 1, height: 1, way: 1 };
  let quiet = false;
  const draw = () => { if (!quiet) paint(); };

  const out = createSpring(0, (value) => {
    // The page is waiting for the last few pixels.
    if (leaving && value > 0 && value < 0.002) return out.jump(0);
    draw();
    if (leaving && value === 0) gone();
  }, 0.0005);
  const page = createSpring(0, draw, 0.3);
  const zoom = createSpring(1, draw, 0.001);
  const [panX, panY, handX, handY] = [0, 0, 0, 0].map(() => createSpring(0, draw, 0.3));
  const all = [out, page, zoom, panX, panY, handX, handY];

  const step = () => sizes.width + GAP;
  const last = () => (latest.current.entries().length - 1) * step();
  const measure = () => {
    const element = dialog();
    if (element) sizes = { width: element.clientWidth || innerWidth, height: element.clientHeight || innerHeight, way: getComputedStyle(element).direction === "rtl" ? -1 : 1 };
  };
  /** Where a picture lies when it's open. */
  const fit = (entry: Entry) => {
    const { width, height } = sizes;
    const image = entry.element.querySelector("img");
    const thumb = entry.element;
    const ratio = entry.ratio ?? (image?.naturalWidth ? image.naturalWidth / image.naturalHeight : thumb.offsetWidth / thumb.offsetHeight || 1);
    const wide = width >= 640;
    const [side, top, bottom] = [wide ? 76 : 0, 60, wide ? 76 : 112];
    const w = Math.min(width - side * 2, (height - top - bottom) * ratio);
    return { w, h: w / ratio, x: width / 2, y: top + (height - top - bottom) / 2 };
  };
  const bounds = (entry: Entry, scale: number) => {
    const { w, h } = fit(entry);
    return { x: Math.max(0, (w * scale - sizes.width) / 2), y: Math.max(0, (h * scale - sizes.height) / 2) };
  };

  function paint() {
    const element = dialog();
    if (!element) return;
    const entries = latest.current.entries();
    const at = latest.current.at();
    const open = out.value;
    const lifted = Math.abs(handY.value) / sizes.height;
    const shrink = 1 - Math.min(1, lifted) * 0.4;
    for (const plate of element.querySelectorAll<HTMLElement>("[data-plate]")) {
      const index = Number(plate.dataset.plate);
      const entry = entries[index];
      if (!entry) continue;
      const own = index === at;
      const rest = fit(entry);
      let [x, y, scale] = [rest.x, rest.y, 1];
      let [cutX, cutY] = [0, 0];
      let round = rest.w < sizes.width - 1 ? 10 : 0;
      if (own && open < 1) {
        const thumb = entry.element.getBoundingClientRect();
        const start = Math.max(thumb.width / rest.w, thumb.height / rest.h) || 0.01;
        const left = Math.max(0, 1 - open);
        x = mix(thumb.left + thumb.width / 2, rest.x, open);
        y = mix(thumb.top + thumb.height / 2, rest.y, open);
        scale = mix(start, 1, open);
        cutX = Math.max(0, ((rest.w - thumb.width / start) / 2) * left);
        cutY = Math.max(0, ((rest.h - thumb.height / start) / 2) * left);
        round = mix((parseFloat(getComputedStyle(entry.element).borderTopLeftRadius) || 0) / start, round, open);
      }
      if (own) {
        x += handX.value + (1 - shrink) * grip.x;
        y += handY.value + (1 - shrink) * grip.y;
        scale *= shrink;
      }
      if (index === near) {
        x += panX.value;
        y += panY.value;
        scale *= zoom.value;
      }
      const along = (index * step() - page.value) * sizes.way;
      plate.style.width = `${rest.w}px`;
      plate.style.height = `${rest.h}px`;
      plate.style.transform = `translate(${x + along - rest.w / 2}px, ${y - rest.h / 2}px) scale(${scale})`;
      plate.style.clipPath = `inset(${cutY}px ${cutX}px round ${round}px)`;
      plate.style.visibility = Math.abs(along) < step() ? "visible" : "hidden";
    }
    const chrome = clamp(open * 2 - 1, 0, 1) * clamp(1 - Math.abs(handY.value) / 70, 0, 1);
    for (const words of element.querySelectorAll<HTMLElement>("[data-words]")) words.style.opacity = String(chrome * clamp(1 - Math.abs(Number(words.dataset.words) * step() - page.value) / step() * 2, 0, 1) * clamp(2 - zoom.value, 0, 1));
    element.style.setProperty("--chrome", String(chrome));
    element.style.setProperty("--dim", String(clamp(open, 0, 1) * (1 - Math.min(1, lifted * 1.6) * 0.85)));
  }

  /** Several at once, drawn once. */
  const together = (change: () => void) => {
    quiet = true;
    change();
    quiet = false;
    paint();
  };
  const settle = () => together(() => {
    zoom.jump(1);
    for (const spring of [panX, panY, handX, handY]) spring.jump(0);
  });
  function gone() {
    if (!leaving) return;
    leaving = false;
    settle();
    latest.current.onGone();
  }
  const calm = () => keyboardInitiated() || prefersReducedMotion();
  /** With reduced motion what changes place is faded in where it's going. */
  const fade = (shown: boolean, then?: () => void) => {
    const element = dialog();
    if (!element || keyboardInitiated()) return then?.();
    const animation = element.animate([{ opacity: shown ? 0 : 1 }, { opacity: shown ? 1 : 0 }], { duration: shown ? 200 : 140, easing: "ease-out", fill: shown ? "none" : "forwards" });
    animation.onfinish = () => {
      then?.();
      animation.cancel();
    };
  };

  const zoomTo = (index: number, to: number, x: number, y: number, atOnce = calm()) => {
    const entry = latest.current.entries()[index];
    if (!entry) return;
    if (near !== index) near = index;
    const rest = fit(entry);
    const next = clamp(to, 1, CLOSEST);
    const limit = bounds(entry, next);
    // The point under the pointer stays under it.
    const [u, v] = [(x - rest.x - panX.value) / zoom.value, (y - rest.y - panY.value) / zoom.value];
    const goals: [typeof zoom, number][] = [[zoom, next], [panX, clamp(x - rest.x - u * next, -limit.x, limit.x)], [panY, clamp(y - rest.y - v * next, -limit.y, limit.y)]];
    if (atOnce) together(() => goals.forEach(([spring, goal]) => spring.jump(goal)));
    else goals.forEach(([spring, goal]) => spring.to(goal, { response: 0.36 }));
    latest.current.onZoom(next > 1);
  };

  const stage = {
    /** Out of its thumbnail and up to its place. One that was on its way back turns round. */
    open() {
      measure();
      const again = leaving;
      leaving = false;
      const at = latest.current.at();
      if (!again) together(() => {
        for (const spring of all) spring.jump(spring === zoom ? 1 : 0);
        page.jump(at * step());
        near = at;
      });
      if (calm()) {
        out.jump(1);
        fade(true);
      } else out.to(1, { response: 0.36 });
    },
    close(speed?: { x: number; y: number }) {
      if (leaving) return;
      latest.current.onZoom(false);
      if (keyboardInitiated()) {
        leaving = true;
        return out.value === 0 ? gone() : out.jump(0);
      }
      if (prefersReducedMotion()) return fade(false, () => {
        leaving = true;
        out.jump(0);
      });
      leaving = true;
      out.to(0, { response: 0.28 });
      zoom.to(1, { response: 0.28 });
      panX.to(0, { response: 0.28 });
      panY.to(0, { response: 0.28 });
      handX.to(0, { response: 0.28, velocity: speed?.x });
      handY.to(0, { response: 0.28, velocity: speed?.y });
      page.to(latest.current.at() * step(), { response: 0.28 });
    },
    /** Without a speed of its own it keeps the one it has. */
    go(index: number, velocity?: number) {
      const to = clamp(index, 0, latest.current.entries().length - 1);
      // Only another picture starts from the whole of it. A press while they're still sliding ends here too, and leaves this one as close as it was.
      if (zoom.target !== 1 && to !== latest.current.at()) {
        zoom.to(1);
        panX.to(0);
        panY.to(0);
        latest.current.onZoom(false);
      }
      latest.current.onIndex(to);
      if (calm()) {
        settle();
        page.jump(to * step());
        fade(true);
      } else page.to(to * step(), { response: 0.36, velocity });
    },
    /** Something it's drawn from has changed: the window, or what's in it. */
    redraw() {
      const at = latest.current.at();
      const before = step();
      measure();
      if (before !== step()) page.jump(at * step());
      paint();
    },
    nudge: (by: number) => zoomTo(latest.current.at(), by === 0 ? 1 : zoom.target * by, sizes.width / 2, sizes.height / 2),
    onWheel(event: WheelEvent) {
      if (leaving || out.target !== 1) return;
      event.preventDefault();
      const at = latest.current.at();
      const entry = latest.current.entries()[at];
      if (event.ctrlKey) return zoomTo(at, zoom.value * Math.exp(-clamp(event.deltaY, -40, 40) * 0.012), event.clientX, event.clientY, true);
      if (zoom.value <= 1 || !entry) return;
      const limit = bounds(entry, zoom.value);
      together(() => {
        panX.jump(clamp(panX.value - event.deltaX, -limit.x, limit.x));
        panY.jump(clamp(panY.value - event.deltaY, -limit.y, limit.y));
      });
    },
    ...gestures(),
    stop: () => all.forEach((spring) => spring.stop()),
  };

  function gestures() {
    type Mode = "swipe" | "throw" | "pan" | "none";
    const fingers = new Map<number, { x: number; y: number }>();
    let mode: Mode | null = null;
    let from = { x: 0, y: 0 };
    let base = { x: 0, y: 0, page: 0, index: 0 };
    let pinch: { apart: number; zoom: number; u: number; v: number } | null = null;
    let outside = false;
    /** Pressed, and not moved since. */
    let still = false;
    let tapped = { time: 0, x: 0, y: 0 };
    /** What it was last touched with. */
    let by = "";
    let letGoCursor: (() => void) | null = null;
    const speed = { x: velocityTracker(), y: velocityTracker() };

    const begin = (next: Mode, at: { x: number; y: number }) => {
      mode = next;
      from = { ...at };
      const entry = latest.current.entries()[latest.current.at()];
      const moving = next === "pan" ? [panX, panY] : next === "throw" ? [handX, handY, out] : [page];
      // Caught on its way back to its thumbnail, it stays with the hand.
      if (next === "throw") leaving = false;
      moving.forEach((spring) => spring.jump(spring.value));
      const limit = entry && bounds(entry, zoom.target);
      const pan = limit ? { x: without(panX.value, -limit.x, limit.x, sizes.width), y: without(panY.value, -limit.y, limit.y, sizes.height) } : { x: 0, y: 0 };
      const hand = next === "pan" ? pan : { x: handX.value, y: handY.value };
      base = { ...hand, page: without(page.value, 0, last(), sizes.width), index: Math.round(page.value / step()) };
      if (next === "throw" && entry && handY.value === 0) {
        const rest = fit(entry);
        grip = { x: at.x - rest.x, y: at.y - rest.y };
      }
      letGoCursor ??= holdCursor("grabbing");
    };
    const spread = () => {
      const [one, other] = [...fingers.values()];
      return { apart: Math.hypot(one.x - other.x, one.y - other.y) || 1, x: (one.x + other.x) / 2, y: (one.y + other.y) / 2 };
    };

    const onMove = (event: globalThis.PointerEvent) => {
      if (!fingers.has(event.pointerId)) return;
      const now = { x: event.clientX, y: event.clientY };
      fingers.set(event.pointerId, now);
      const at = latest.current.at();
      const entry = latest.current.entries()[at];
      if (!entry) return;
      const { width, height, way } = sizes;
      if (pinch && fingers.size > 1) {
        const two = spread();
        const scale = eased((pinch.zoom * two.apart) / pinch.apart);
        const rest = fit(entry);
        latest.current.onZoom(scale > 1.05);
        return together(() => {
          zoom.jump(scale);
          panX.jump(two.x - rest.x - pinch!.u * scale);
          panY.jump(two.y - rest.y - pinch!.v * scale);
        });
      }
      speed.x.add(event.timeStamp, now.x);
      speed.y.add(event.timeStamp, now.y);
      const [dx, dy] = [now.x - from.x, now.y - from.y];
      const moved = Math.hypot(dx, dy) >= 5;
      if (moved) still = false;
      if (!mode) {
        if (!moved) return;
        // On its way back from being looked at closer, it's already a picture to turn or throw.
        begin(zoom.target > 1.01 ? "pan" : Math.abs(dx) > Math.abs(dy) ? "swipe" : "throw", now);
      } else if (mode === "swipe") page.jump(within(base.page - dx * way, 0, last(), width));
      else if (mode === "throw") together(() => {
        handX.jump(base.x + dx);
        handY.jump(base.y + dy);
      });
      else if (mode === "pan") {
        const limit = bounds(entry, zoom.target);
        together(() => {
          panX.jump(within(base.x + dx, -limit.x, limit.x, width));
          panY.jump(within(base.y + dy, -limit.y, limit.y, height));
        });
      }
    };
    const closer = (x: number, y: number) => zoomTo(latest.current.at(), zoom.target > 1 ? 1 : CLOSER, x, y);
    const tap = (event: globalThis.PointerEvent) => {
      if (outside) return stage.close();
      const [x, y] = [event.clientX, event.clientY];
      // How quick a mouse's double click has to be is set on the computer, and the browser says when there's been one.
      const twice = event.pointerType !== "mouse" && event.timeStamp - tapped.time < 320 && Math.hypot(x - tapped.x, y - tapped.y) < 28;
      tapped = { time: twice ? 0 : event.timeStamp, x, y };
      if (twice) closer(x, y);
    };
    const onEnd = (event: globalThis.PointerEvent) => {
      if (!fingers.delete(event.pointerId)) return;
      const lost = event.type === "pointercancel";
      const at = latest.current.at();
      const entry = latest.current.entries()[at];
      if (pinch) {
        const squeezed = zoom.value;
        pinch = null;
        const [left] = fingers.values();
        if (squeezed < 0.8) {
          mode = "none";
          stage.close();
        } else {
          if (entry) zoomTo(at, squeezed, sizes.width / 2, sizes.height / 2, false);
          // The finger that stays goes on moving it.
          if (left && zoom.target > 1) begin("pan", left);
          else mode = "none";
        }
        if (fingers.size) return;
      }
      if (fingers.size) return;
      const was = mode;
      mode = null;
      letGoCursor?.();
      letGoCursor = null;
      listen(false);
      if (!was) return lost ? undefined : tap(event);
      if (!lost) {
        // Held still before letting go is not a throw.
        speed.x.add(event.timeStamp, event.clientX);
        speed.y.add(event.timeStamp, event.clientY);
      }
      const [vx, vy] = lost ? [0, 0] : [speed.x.velocity(), speed.y.velocity()];
      if (was === "swipe" && still) {
        // Only a press while they were sliding: they carry on to where they were going, and it counts towards a double one.
        stage.go(at);
        if (!outside && !lost) tap(event);
      } else if (was === "swipe") {
        const landing = Math.round((page.value + project(-vx * sizes.way)) / step());
        stage.go(clamp(landing, base.index - 1, base.index + 1), -vx * sizes.way);
      } else if (was === "throw") {
        const landing = handY.value + project(vy);
        const away = !lost && Math.abs(landing) > sizes.height * 0.2 && landing * handY.value > 0;
        if (away) return stage.close({ x: vx, y: vy });
        out.to(1, { response: 0.36 });
        handX.to(0, { response: 0.36, velocity: vx });
        handY.to(0, { response: 0.36, velocity: vy });
      } else if (was === "pan" && entry) {
        const limit = bounds(entry, zoom.target);
        panX.to(clamp(panX.value + project(vx) * 0.6, -limit.x, limit.x), { response: 0.45, velocity: vx });
        panY.to(clamp(panY.value + project(vy) * 0.6, -limit.y, limit.y), { response: 0.45, velocity: vy });
      }
    };
    const listen = (on: boolean) => {
      const change = on ? addEventListener : removeEventListener;
      change("pointermove", onMove as EventListener);
      change("pointerup", onEnd as EventListener);
      change("pointercancel", onEnd as EventListener);
    };
    return {
      onDoubleClick(event: MouseEvent<HTMLElement>) {
        if (by === "mouse" && !leaving && (event.target as Element).closest("[data-plate]")) closer(event.clientX, event.clientY);
      },
      onPointerDown(event: PointerEvent<HTMLElement>) {
        if (event.button !== 0 || (event.target as Element).closest("button, a, [data-words]")) return;
        by = event.pointerType;
        const at = { x: event.clientX, y: event.clientY };
        const entry = latest.current.entries()[latest.current.at()];
        if (!entry || fingers.size > 1) return;
        const onPicture = Boolean((event.target as Element).closest("[data-plate]"));
        if (leaving && !onPicture) return;
        fingers.set(event.pointerId, at);
        if (fingers.size === 2) {
          const two = spread();
          const rest = fit(entry);
          if (mode === "swipe") page.to(latest.current.at() * step());
          if (mode === "throw") {
            out.to(1);
            [handX, handY].forEach((spring) => spring.to(0));
          }
          near = latest.current.at();
          mode = "none";
          [zoom, panX, panY].forEach((spring) => spring.jump(spring.value));
          pinch = { apart: two.apart, zoom: uneased(zoom.value), u: (two.x - rest.x - panX.value) / zoom.value, v: (two.y - rest.y - panY.value) / zoom.value };
          return;
        }
        from = at;
        outside = !onPicture;
        still = true;
        mode = null;
        speed.x.reset();
        speed.y.reset();
        speed.x.add(event.timeStamp, at.x);
        speed.y.add(event.timeStamp, at.y);
        listen(true);
        // Whatever is still moving is the hand's from here on.
        if (leaving || handY.velocity) begin("throw", at);
        else if (page.velocity) begin("swipe", at);
        // Not while it's coming closer or going back: a second double click turns that round.
        else if ((panX.velocity || panY.velocity) && !zoom.velocity) begin("pan", at);
      },
      release() {
        listen(false);
        fingers.clear();
        pinch = null;
        mode = null;
        letGoCursor?.();
        letGoCursor = null;
      },
    };
  }
  return stage;
}

export type LightboxProps = ComponentProps<"div"> & {
  /** What the pictures are of. Read out as the name of the view they open in. */
  label: string;
};

const lightboxWords = { close: say.close, next: say.next, previous: say.previous, progress: say.progress };

/**
 * Pictures that open to fill the window, each out of its own thumbnail and
 * back into it. Put any number of LightboxPicture inside, laid out any way: the
 * order is the order on the page.
 */
export function Lightbox({ label, className, children, ...props }: LightboxProps) {
  const t = useWords(lightboxWords);
  const dialog = useRef<HTMLDialogElement>(null);
  const known = useRef(new Map<symbol, Entry>());
  const [album, setAlbum] = useState<Entry[]>([]);
  const [at, setAt] = useState<number | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const shown = useRef({ album, at });

  const show = (next: { album?: Entry[]; at?: number | null }) => {
    // Read by the drawing at once, before React has got round to it.
    shown.current = { ...shown.current, ...next } as typeof shown.current;
    setAlbum(shown.current.album);
    setAt(shown.current.at);
  };
  const latest = useRef<Handlers>({
    entries: () => shown.current.album,
    at: () => shown.current.at ?? 0,
    onIndex: (index) => {
      show({ at: index });
      // Behind the pictures, the page follows, so there's a thumbnail to go back to.
      shown.current.album[index]?.element.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    },
    onGone: () => {
      const thumb = shown.current.album[shown.current.at ?? 0]?.element;
      dialog.current?.close();
      show({ at: null });
      thumb?.focus({ preventScroll: true, focusVisible: keyboardInitiated() } as FocusOptions);
    },
    onZoom: setZoomed,
  });
  const [stage] = useState(() => createStage(() => dialog.current, latest));

  const context = useMemo<Album>(() => {
    const inOrder = () => [...known.current.values()].sort((one, other) => (one.element.compareDocumentPosition(other.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    const refresh = () => {
      if (shown.current.at === null) return;
      const current = shown.current.album[shown.current.at]?.element;
      const next = inOrder();
      const index = next.findIndex((entry) => entry.element === current);
      if (next.length) show({ album: next, at: index < 0 ? Math.min(shown.current.at, next.length - 1) : index });
    };
    return {
      add: (id, entry) => {
        known.current.set(id, entry);
        refresh();
      },
      drop: (id) => {
        known.current.delete(id);
        refresh();
      },
      open: (element) => {
        const next = inOrder();
        show({ album: next, at: next.findIndex((entry) => entry.element === element) });
      },
    };
  }, []);

  const open = at !== null;
  useIsomorphicLayoutEffect(() => {
    const element = dialog.current;
    if (!open || !element) return;
    if (!element.open) {
      mindScrollbar();
      element.showModal();
    }
    cover(element);
    // The cross has the focus only for those who will use it: Safari would ring it for a pointer too.
    if (!keyboardInitiated()) element.focus({ preventScroll: true });
    stage.open();
    const observer = new ResizeObserver(() => stage.redraw());
    observer.observe(element);
    const onWheel = (event: WheelEvent) => stage.onWheel(event);
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      observer.disconnect();
      element.removeEventListener("wheel", onWheel);
      stage.release();
      uncover(element);
    };
  }, [open]);
  // New neighbours are put in their places before they're seen.
  useIsomorphicLayoutEffect(() => {
    if (open) stage.redraw();
  }, [at, album]);
  useEffect(() => () => stage.stop(), [stage]);
  const away = open ? album[at]?.element : null;
  useIsomorphicLayoutEffect(() => {
    if (!away) return;
    away.setAttribute("data-away", "");
    return () => away.removeAttribute("data-away");
  }, [away]);

  const onKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (at === null || event.altKey || event.ctrlKey || event.metaKey) return;
    const forward = getComputedStyle(event.currentTarget).direction === "rtl" ? "ArrowLeft" : "ArrowRight";
    const to = event.key === "Home" ? 0 : event.key === "End" ? album.length - 1 : event.key === forward ? at + 1 : event.key === "ArrowLeft" || event.key === "ArrowRight" ? at - 1 : null;
    if (to !== null) {
      event.preventDefault();
      if (to !== at && to >= 0 && to < album.length) stage.go(to);
    } else if (event.key === "+" || event.key === "=") stage.nudge(1.5);
    else if (event.key === "-") stage.nudge(1 / 1.5);
    else if (event.key === "0") stage.nudge(0);
  };
  const turn = (to: number, name: string, icon: ReactNode, place: string) => (
    <QuietIconButton variant="secondary" label={name} aria-disabled={to < 0 || to >= album.length || undefined} onClick={() => to >= 0 && to < album.length && stage.go(to)} className={cn("pointer-events-auto over:absolute bottom-6 aria-disabled:opacity-40 sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2", place)}>{icon}</QuietIconButton>
  );

  return (
    <div className={className} {...props}>
      <AlbumContext value={context}>{children}</AlbumContext>
      <dialog
        ref={dialog}
        tabIndex={-1}
        aria-label={label}
        data-zoomed={zoomed || undefined}
        className="bisel-lightbox"
        onKeyDown={onKeyDown}
        onPointerDown={(event) => stage.onPointerDown(event)}
        onDoubleClick={(event) => stage.onDoubleClick(event)}
        onDragStart={(event) => event.preventDefault()}
        onCancel={(event) => {
          event.preventDefault();
          stage.close();
        }}
        onClose={() => shown.current.at !== null && stage.close()}
      >
        <div aria-hidden className="bisel-lightbox-dim" />
        {open && album.map((entry, index) => Math.abs(index - at) <= 2 && (
          <figure key={index} aria-hidden={index !== at || undefined} inert={index !== at} className="contents">
            <div data-plate={index} role="img" aria-label={entry.name} className="bisel-lightbox-plate">
              {entry.picture}
              {entry.full}
            </div>
            <figcaption data-words={index} className="absolute inset-x-18 bottom-6 grid min-h-control-md place-content-center text-center text-body text-ink sm:inset-x-20">
              <span className="line-clamp-2">{entry.caption ?? entry.name}</span>
            </figcaption>
          </figure>
        ))}
        {open && (
          <div className="pointer-events-none absolute inset-0 opacity-(--chrome)">
            <span aria-hidden className="absolute start-5 top-3 flex h-control-md items-center text-small text-ink-2 tabular-nums transition-opacity duration-150 in-data-zoomed:opacity-0">{t.progress(at + 1, album.length)}</span>
            <QuietIconButton variant="secondary" label={t.close} onClick={() => stage.close()} className="pointer-events-auto over:absolute end-3 top-3"><X aria-hidden /></QuietIconButton>
            {album.length > 1 && turn(at - 1, t.previous, <ChevronLeft aria-hidden className="rtl:-scale-x-100" />, "start-4")}
            {album.length > 1 && turn(at + 1, t.next, <ChevronRight aria-hidden className="rtl:-scale-x-100" />, "end-4")}
            <span role="status" className="sr-only">{`${album[at]?.name}. ${t.progress(at + 1, album.length)}`}</span>
          </div>
        )}
      </dialog>
    </div>
  );
}

export type LightboxPictureProps = Omit<ComponentProps<"button">, "name"> & {
  /** What the picture shows, in words. */
  name: string;
  /** Under it, once it's open. Its name, unless you say otherwise. */
  caption?: ReactNode;
  /** Its width over its height. An `<img>` is measured; anything else needs it, unless its thumbnail has the same shape. */
  ratio?: number;
  /** A larger version, for when it's open. Until it has loaded, the small one is seen. */
  full?: ReactNode;
  /** The picture: an `<img>` or an `<svg>`. The thumbnail cuts it to its own shape. */
  children: ReactNode;
};

/** A thumbnail, and the picture it opens. Its class names say what shape the thumbnail is. */
export function LightboxPicture({ name, caption, ratio, full, className, children, onClick, ref, ...props }: LightboxPictureProps) {
  const album = use(AlbumContext);
  const button = useRef<HTMLButtonElement>(null);
  const [id] = useState(() => Symbol());
  useIsomorphicLayoutEffect(() => {
    if (button.current) album?.add(id, { name, caption, ratio, picture: children, full, element: button.current });
  });
  useIsomorphicLayoutEffect(() => () => album?.drop(id), [album, id]);
  return (
    <button
      ref={useMergedRefs(button, ref)}
      type="button"
      aria-haspopup="dialog"
      aria-label={name}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) album?.open(event.currentTarget);
      }}
      className={cn("bisel-lightbox-thumb focus-ring relative block cursor-zoom-in overflow-hidden rounded-item bg-surface-3", className)}
      {...props}
    >
      {children}
    </button>
  );
}
