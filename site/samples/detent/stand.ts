/*
 * The bench a machine stands on: the picture, the camera and whoever has a hand
 * on either. It draws while something moves and otherwise not at all.
 */
import { createSpring, holdCursor, prefersReducedMotion, still, underLamp, velocityTracker, type LiveSpring } from "@bisel/react";

import { since } from "../../../src/lib/clock.js";
import { onTheme } from "../../../src/lib/plot/ink.js";
import { isDark, toneRgb } from "../../../src/lib/tone.js";
import { rad, type Point } from "./gl/matrix.js";
import { FOCAL, facing, makeView, type Camera, type Inks } from "./gl/view.js";
import type { Hand, Machine, Part } from "./machine.js";
import { makePace } from "./pace.js";

export type Stand = ReturnType<typeof makeStand>;
/** The part of the canvas that nothing lies over, in pixels from its edges. */
export type Free = { top: number; right: number; bottom: number; left: number };

const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function makeStand(canvas: HTMLCanvasElement, { onRead }: { /** After each picture, for what there is to read beside it. */ onRead: (machine: Machine) => void }) {
  /** Without one there's no picture. What there is to read and to press goes on without it. */
  const view = makeView(canvas);
  let machine: Machine | null = null;
  let [width, height] = [0, 0];
  let free: Free = { top: 0, right: 0, bottom: 0, left: 0 };
  let inks: Inks | null = null;
  let frame = 0;
  let last: number | null = null;
  let seen = true;
  const pace = makePace();
  let looked: string | null = null;
  const lamp = { at: [0, 0, 0] as Point, near: 0 };
  let going = false;

  const wake = () => void (frame ||= seen && machine && width ? requestAnimationFrame(tick) : 0);
  const spring = (at: number, fine: number): LiveSpring & { now: number } => {
    const one = Object.assign(createSpring(at, (value) => {
      one.now = value;
      wake();
    }, fine), { now: at });
    return one;
  };
  /** How it's looked at. All of it goes from where it is to where it's wanted. */
  const eye = { around: spring(0.7, 0.0004), above: spring(0.6, 0.0004), x: spring(0, 0.02), y: spring(0, 0.02), z: spring(0, 0.02), share: spring(1, 0.0004), near: spring(0, 0.0008), back: spring(0, 0.002) };

  /** The page's sun, unless it's right overhead: a bench needs a side in the light. */
  const dye = () => {
    const look = getComputedStyle(canvas);
    const sun = Number(look.getPropertyValue("--bisel-sun")) || 0;
    const tone = (name: string) => toneRgb(`var(--bisel-${name})`, canvas);
    inks = { surface: tone("surface"), accent: tone("accent"), "ink-3": tone("ink-3"), canvas: tone("canvas"), lamp: toneRgb("accent", canvas).map((part) => 255 - (255 - part) * 0.35) as Inks["lamp"], night: isDark(canvas), sun: Math.abs(sun) < 0.2 ? -0.35 : sun };
    wake();
  };

  const cameraNow = (): Camera => {
    const [around, above] = [eye.around.now, eye.above.now];
    const { right, up, back } = facing({ around, above });
    const [middle, near] = [machine!.middle(), eye.near.now];
    const at = [eye.x.now, eye.y.now, eye.z.now].map((place, i) => middle[i] + (place - middle[i]) * near) as unknown as Point;
    // As near as it can be with all of it in the picture, and then in the middle of what's free.
    const [wide, tall] = [(width - free.left - free.right) / height, (height - free.top - free.bottom) / height];
    const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const places = machine!.ends().map((end) => {
      const off: Point = [end[0] - at[0], end[1] - at[1], end[2] - at[2]];
      return [dot(off, right), dot(off, up), dot(off, back)];
    });
    let far = machine!.reach.r * FOCAL * 2;
    let [x, y] = [0, 0];
    // What's nearer looks larger, so how far is only known by trying. It's all but right after four.
    for (let i = 0; i < 5; i++) {
      let [left, end, low, high] = [Infinity, -Infinity, Infinity, -Infinity];
      for (const [across, tops, out] of places) {
        const [px, py] = [(across * FOCAL) / (far - out), (tops * FOCAL) / (far - out)];
        [left, end, low, high] = [Math.min(left, px), Math.max(end, px), Math.min(low, py), Math.max(high, py)];
      }
      if (i < 4) far *= Math.max((end - left) / (2 * wide), (high - low) / (2 * tall));
      else [x, y] = [(left + end) / 2, (low + high) / 2];
    }
    const whole = 1 - near;
    return { at, far: far * (1 + (eye.share.now - 1) * near), around, above, x: (free.left + (width - free.left - free.right) / 2) / width - ((x * height) / width / 2) * whole, y: (free.top + (height - free.top - free.bottom) / 2) / height + (y / 2) * whole };
  };
  let camera: Camera | null = null;

  const paint = () => {
    if (!machine || !inks || !width) return;
    camera = cameraNow();
    if (view) {
      for (const mesh of machine.renews?.() ?? []) view.renew(mesh);
      view.draw({ things: machine.things, reach: machine.reach, camera, inks, lamp, looked, back: eye.back.now * 0.86 });
      canvas.dataset.painted = "";
    }
    onRead(machine);
  };
  function tick(now: number) {
    frame = 0;
    if (!machine) return;
    const took = since(last, now);
    if (last && going) pace.next(took);
    else pace.rest();
    if (pace.crawling) view?.lighten();
    last = now;
    going = machine.tick(Math.min(took, 0.05), prefersReducedMotion());
    view?.size(width, height, going ? pace.share : 1);
    paint();
    if (going) wake();
    else last = null;
  }

  const handAt = (event: { clientX: number; clientY: number }, box = canvas.getBoundingClientRect()): Hand => {
    const now = camera ?? cameraNow();
    const { right, up, back } = facing(now);
    const across = (((event.clientX - box.left) / box.width) * 2 - 1 - (now.x * 2 - 1)) * (width / height);
    const down = 1 - ((event.clientY - box.top) / box.height) * 2 - (1 - now.y * 2);
    const from = [0, 1, 2].map((i) => now.at[i] + back[i] * now.far);
    const way = [0, 1, 2].map((i) => (right[i] * across + up[i] * down) / FOCAL - back[i]);
    return (at) => {
      const far = (at - from[2]) / way[2];
      return [from[0] + way[0] * far, from[1] + way[1] * far];
    };
  };

  // ---- Hands: on the machine if there's something to take, and otherwise on the bench, to turn it. ----
  const over = new AbortController();
  const { signal } = over;
  let holds: "machine" | "bench" | null = null;
  let pointer = -1;
  let from = { x: 0, y: 0, around: 0, above: 0 };
  const speed = velocityTracker();
  let free_: (() => void) | null = null;
  const ABOVE: readonly [number, number] = [rad(16), rad(88)];
  canvas.addEventListener("pointerdown", (event) => {
    if (event.button || holds || !machine) return;
    const took = machine.take(handAt(event), event.pointerType !== "mouse");
    holds = took ? "machine" : "bench";
    pointer = event.pointerId;
    canvas.setPointerCapture(pointer);
    from = { x: event.clientX, y: event.clientY, around: eye.around.now, above: eye.above.now };
    speed.reset();
    speed.add(event.timeStamp, event.clientX);
    if (!took) for (const one of [eye.around, eye.above]) one.jump(one.now);
    canvas.dataset.holds = holds;
    free_ = event.pointerType === "mouse" ? holdCursor("grabbing") : null;
    wake();
  }, { signal });
  canvas.addEventListener("pointermove", (event) => {
    if (!holds) {
      if (event.pointerType !== "mouse" || !machine) return;
      const hand = handAt(event);
      canvas.toggleAttribute("data-over", machine.over(hand));
      if (machine.hover?.(hand)) wake();
      return;
    }
    if (event.pointerId !== pointer || !machine) return;
    if (holds === "machine") machine.drag(handAt(event));
    else {
      speed.add(event.timeStamp, event.clientX);
      eye.around.jump(from.around + (event.clientX - from.x) * 0.0065);
      eye.above.jump(between(from.above + (event.clientY - from.y) * 0.005, ...ABOVE));
    }
    wake();
  }, { signal });
  const drop = (event: PointerEvent) => {
    if (event.pointerId !== pointer || !holds) return;
    if (holds === "machine") machine?.drop();
    else {
      // Let go of while it's going round, it goes on a little.
      const pushed = event.type === "pointerup" ? speed.velocity() * 0.0065 : 0;
      if (Math.abs(pushed) > 0.3 && !prefersReducedMotion()) eye.around.to(eye.around.now + pushed * 0.28, { response: 0.9, velocity: pushed });
    }
    holds = null;
    pointer = -1;
    delete canvas.dataset.holds;
    free_?.();
    free_ = null;
    wake();
  };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) canvas.addEventListener(type, drop, { signal });

  const stops = [
    onTheme(canvas, dye),
    underLamp(canvas, ({ x, y, near }) => {
      if (!machine || !camera) return;
      const box = { left: 0, top: 0, width, height } as DOMRect;
      const [px, py] = handAt({ clientX: x, clientY: y }, box)((machine.reach.low + machine.reach.high) / 2);
      lamp.at = [px, py, machine.reach.high + machine.reach.r * 0.35];
      lamp.near = near * 0.5;
      wake();
    }, { reach: 60 }),
  ];
  const sight = new IntersectionObserver((entries) => {
    seen = entries[entries.length - 1].isIntersecting;
    last = null;
    wake();
  });
  sight.observe(canvas);
  canvas.addEventListener("webglcontextlost", (event) => event.preventDefault(), { signal });
  canvas.addEventListener("webglcontextrestored", () => {
    view?.begin();
    wake();
  }, { signal });
  dye();

  return {
    /** Whether there's anything to see. */
    draws: view !== null,
    wake,
    /** Where it's seen from, in radians. */
    get around() { return eye.around.now; },
    /** Another machine, looked at from where it's best seen. */
    show(next: Machine) {
      machine = next;
      looked = null;
      const [around, above] = [rad(next.view.around), rad(next.view.above)];
      eye.near.jump(0);
      eye.back.jump(0);
      eye.above.jump(above);
      // It comes round to whoever's in front of it.
      eye.around.jump(around - 0.42);
      eye.around.to(around, { response: 0.95 });
      if (!still()) canvas.animate({ opacity: [0, 1] }, { duration: 260, easing: "ease-out" });
      last = null;
      wake();
    },
    /** One part of it nearer, and the rest a step back. Nothing, and it's all as it was. */
    look(part: Part | null) {
      if (!machine) return;
      const go = (one: LiveSpring, to: number, response = 0.62) => (still() ? one.jump(to) : one.to(to, { response }));
      if (part) {
        // From the whole of it, it's gone straight to. From one part to another, across.
        const far = eye.near.now < 0.02;
        for (const [one, to] of [[eye.x, part.at[0]], [eye.y, part.at[1]], [eye.z, part.at[2]], [eye.share, part.share]] as const) far ? one.jump(to) : go(one, to);
        looked = part.id;
      }
      go(eye.back, part ? 1 : 0, 0.4);
      go(eye.near, part ? 1 : 0);
      wake();
    },
    /** Turned by a button: so many degrees round, or to a height of its own. */
    turn({ around = 0, above }: { around?: number; /** In degrees, or null for where it's best seen from. */ above?: number | null }) {
      const go = (one: LiveSpring, to: number) => (still() ? one.jump(to) : one.to(to, { response: 0.6 }));
      if (around) go(eye.around, eye.around.target + rad(around));
      if (above !== undefined) go(eye.above, rad(above ?? machine?.view.above ?? 35));
      wake();
    },
    /** It has another size, or other things lie over it. */
    fit(wide: number, tall: number, clear: Free) {
      [width, height, free] = [wide, tall, clear];
      if (!machine || !width) return;
      view?.size(width, height, going ? pace.share : 1);
      // A canvas that has changed size is empty until it's drawn, and nobody should see that.
      paint();
      wake();
    },
    stop() {
      cancelAnimationFrame(frame);
      over.abort();
      sight.disconnect();
      stops.forEach((stop) => stop());
      view?.stop();
    },
  };
}
